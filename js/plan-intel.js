"use strict";
/* ================================================================
   v5.22 Planner intelligence.
   - Your energy curve: average focus quality by hour, learned from your
     own sessions, shaded at the timeline's edge. Plan my day puts deep
     work in your peak hours; Today's plan rows carry an energy dot.
   - Re-fit the rest of today: ghost blocks preview where things go
     before anything moves; Apply, and Undo restores the exact times.
   - Buffers: a short break between back-to-back deep blocks, one press,
     or added for you as you plan.
   - Block templates: GRE drill, Manim session, paper reading, and your
     own, dropped in with one press.
================================================================ */
const PI_DAYS = 60; /* how far back the energy curve looks */
const PI_MIN_SESS = 6; /* sessions needed before the curve shows */
const PI_DEEP = 45; /* blocks this long count as deep work for buffers */

/* ---------- the energy curve ---------- */
let PI_CACHE = { key: "", val: null };
function piEnergy() {
  const since = dayKey(addDays(new Date(), -PI_DAYS));
  const list = S.focusSessions.filter(
    (s) =>
      s &&
      s.date >= since &&
      +s.startedAt > 0 &&
      +s.quality > 0 &&
      isFocusSession(s),
  );
  const key =
    list.length +
    ":" +
    (list.length ? list[list.length - 1].id : "") +
    ":" +
    since;
  if (PI_CACHE.key === key) return PI_CACHE.val;
  const hours = Array.from({ length: 24 }, () => ({ w: 0, q: 0, n: 0 }));
  for (const s of list) {
    const h = new Date(+s.startedAt).getHours(),
      w = Math.max(5, +s.minutes || 25);
    hours[h].w += w;
    hours[h].q += w * +s.quality;
    hours[h].n++;
  }
  let val = null;
  if (list.length >= PI_MIN_SESS) {
    const avg = hours.map((x) => (x.n ? x.q / x.w : null));
    const known = avg.filter((x) => x != null);
    const lo = Math.min(...known),
      hi = Math.max(...known);
    const level = avg.map((q) =>
      q == null ? null : hi - lo < 0.05 ? 0.5 : (q - lo) / (hi - lo),
    );
    /* the peak: the best stretch of up to two known hours in a row */
    let best = null;
    for (let h = 0; h < 24; h++) {
      if (avg[h] == null) continue;
      const two =
        avg[h + 1] != null && h < 23 ? (avg[h] + avg[h + 1]) / 2 : avg[h];
      const len = avg[h + 1] != null && h < 23 ? 2 : 1;
      if (!best || two > best.q + 0.001)
        best = { start: h * 60, end: (h + len) * 60, q: two };
    }
    val = {
      avg,
      level,
      n: hours.map((x) => x.n),
      peak: best,
      sessions: list.length,
    };
  }
  PI_CACHE = { key, val };
  return val;
}
const piLevelAt = (min) => {
  const e = piEnergy();
  return e ? e.level[Math.max(0, Math.min(23, Math.floor(min / 60)))] : null;
};
const piWord = (lv) =>
  lv == null ? "" : lv >= 0.67 ? "peak" : lv <= 0.33 ? "dip" : "steady";
function piBandHTML() {
  const e = piEnergy();
  if (!e) return "";
  return `<div class="tl-energy" aria-hidden="true">${e.avg
    .map((q, h) =>
      q == null
        ? ""
        : `<i class="e-${piWord(e.level[h])}" style="top:${h * HOUR_H}px;height:${HOUR_H}px;--lv:${e.level[h].toFixed(2)}" title="${esc(`${minFmt(h * 60)}: focus quality ${q.toFixed(1)} of 5 (${e.n[h]} session${e.n[h] === 1 ? "" : "s"})`)}"></i>`,
    )
    .join("")}</div>`;
}
function piPeakLine() {
  const e = piEnergy();
  if (!e || !e.peak) return "";
  return `<p class="sub pi-peak">${UI_I.zap} Your best hours: <b>${minFmt(e.peak.start)}–${minFmt(e.peak.end)}</b> (focus quality ${e.peak.q.toFixed(1)}). Plan my day puts deep work there.</p>`;
}
/* the day's summary names your best hours */
{
  const base = pvaSummaryHTML;
  pvaSummaryHTML = function (date) {
    return base.apply(this, arguments) + (date >= dayKey() ? piPeakLine() : "");
  };
}
/* the timeline carries the band at its edge */
{
  const base = tlInnerHTML;
  tlInnerHTML = function (date) {
    return piBandHTML() + piBufHintsHTML(date) + base.apply(this, arguments);
  };
}
/* Plan my day: the highlight and high-energy work go into your peak first */
{
  const base = pdPlace;
  pdPlace = function (items, date, nowMin, prefs, existing) {
    const e = piEnergy(),
      p = prefs || pdPrefs();
    if (!e || !e.peak) return base.apply(this, arguments);
    const blocks = existing || S.timelineBlocks.filter((b) => b.date === date);
    const from =
      date === dayKey() ? Math.max(p.workStart, pdRound5(nowMin)) : p.workStart;
    if (e.peak.end <= from) return base.apply(this, arguments);
    const deep = items.filter((it) => it.highlight || it.energy === "high");
    if (!deep.length) return base.apply(this, arguments);
    const occupied = blocks.map((b) => ({
      start: b.start,
      end: b.start + b.dur,
    }));
    const first = pdPlaceInto(
      deep,
      occupied,
      Math.max(from, e.peak.start),
      p.workEnd,
      p,
    );
    const occ2 = occupied.concat(
      first.placed.map((x) => ({ start: x.start, end: x.end })),
    );
    const rest = items.filter((it) => !deep.includes(it)).concat(first.unfit);
    const rank = (it) =>
      it.highlight ? 0 : it.energy === "high" ? 1 : it.energy === "low" ? 3 : 2;
    const second = pdPlaceInto(
      [...rest].sort((a, b) => rank(a) - rank(b)),
      occ2,
      from,
      p.workEnd,
      p,
    );
    return { placed: first.placed.concat(second.placed), unfit: second.unfit };
  };
}
/* Today's plan rows carry an energy dot */
{
  const base = typeof tdPlanHTML === "function" ? tdPlanHTML : null;
  if (base)
    tdPlanHTML = function () {
      const html = base.apply(this, arguments);
      if (!piEnergy()) return html;
      const blocks = todayBlocksSorted(dayKey());
      let i = 0;
      return html.replace(/<span class="td-t mono">/g, (m) => {
        const b = blocks[i++];
        const lv = b && !b.buffer ? piLevelAt(b.start) : null;
        return lv == null
          ? m
          : `<span class="pi-dot e-${piWord(lv)}" title="${esc(piWord(lv) === "peak" ? "One of your best hours" : piWord(lv) === "dip" ? "Usually a low-energy hour" : "A steady hour")}" aria-hidden="true"></span>${m}`;
      });
    };
}

/* ---------- re-fit the rest of today, with a preview ---------- */
let PI_FIT = null; /* {date, plan, unfitChoice} while the preview shows */
function piFitHTML() {
  if (!PI_FIT || route !== "planner" || planDate() !== PI_FIT.date) return "";
  const { plan } = PI_FIT;
  const ghosts = plan.moves
    .map((m) => {
      const b = byId(S.timelineBlocks, m.id);
      const mob = isMobileTl();
      return `<div class="tl-ghost is-fit" style="left:${mob ? "48px" : "64px"};right:${mob ? "36%" : "44%"};top:${(m.to / 60) * HOUR_H}px;height:${Math.max(14, (m.dur / 60) * HOUR_H - 2)}px" aria-hidden="true"><span>${b ? plIcon(b) : ""}${esc(m.title)}</span><small>${minFmt(m.from)} → ${minFmt(m.to)}</small></div>`;
    })
    .join("");
  return ghosts;
}
function piFitBarHTML() {
  if (!PI_FIT) return "";
  const { plan } = PI_FIT;
  const unfit = plan.unfit
    .map((id) => byId(S.timelineBlocks, id))
    .filter(Boolean);
  return `<div class="pi-fit" role="region" aria-label="Re-fit preview">
    <div class="pi-fit-t"><b>Re-fit the rest of today</b><span class="sub">${plan.moves.length ? `${plan.moves.length} block${plan.moves.length === 1 ? "" : "s"} move, shown dashed` : "Nothing needs to move"}. Fixed blocks, breaks and finished work stay.</span></div>
    ${unfit.length ? `<div class="pi-unfit">${unfit.map((b) => `<span class="pi-unfit-i"><span>${esc(b.title)} doesn't fit today</span><span class="seg" role="group" aria-label="What to do with ${esc(b.title)}"><button type="button" data-action="rp-unfit" data-id="${b.id}" data-v="tomorrow" class="sel" aria-pressed="true">Tomorrow</button><button type="button" data-action="rp-unfit" data-id="${b.id}" data-v="drop" aria-pressed="false">Drop</button></span></span>`).join("")}</div>` : ""}
    <div class="pi-fit-a"><button type="button" class="btn btn-ghost btn-sm" data-action="pi-fit-cancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" data-action="pi-fit-apply">${UI_I.check} Apply</button></div>
  </div>`;
}
rpOpen = function () {
  const date = dayKey(),
    plan = rpPlan(date, nowMinutes());
  if (!plan.moves.length && !plan.unfit.length) {
    toast("Your plan still works — nothing to move.");
    return;
  }
  PI_FIT = { date, plan };
  rpState = { date, plan, unfitChoice: {} };
  setPlanDate(null);
  plannerMode = "day";
  PL_SEL = null;
  if (route !== "planner") go("planner");
  else viewPlanner();
};
{
  const base = viewPlanner;
  viewPlanner = function () {
    if (PI_FIT && (plannerMode !== "day" || planDate() !== PI_FIT.date)) {
      PI_FIT = null;
      rpState = null;
    }
    base.apply(this, arguments);
    const card = document.querySelector(".pl-tl-card");
    if (card && PI_FIT) {
      card.insertAdjacentHTML("afterbegin", piFitBarHTML());
      /* the blocks that will move fade behind their dashed new places */
      for (const m of PI_FIT.plan.moves) {
        const el = card.querySelector(`.tl-block[data-bl="${m.id}"]`);
        if (el) el.classList.add("pi-mv");
      }
      const first = PI_FIT.plan.moves.length
        ? Math.min(...PI_FIT.plan.moves.map((m) => Math.min(m.from, m.to)))
        : null;
      const tl = document.getElementById("tl");
      if (tl && first != null)
        requestAnimationFrame(
          () => (tl.scrollTop = Math.max(0, ((first - 45) / 60) * HOUR_H)),
        );
    }
  };
  VIEWS.planner = () => viewPlanner();
  const tl = tlInnerHTML;
  tlInnerHTML = function () {
    return tl.apply(this, arguments) + piFitHTML();
  };
}
Object.assign(Actions, {
  "pi-fit-apply": () => {
    if (!PI_FIT) return;
    PI_FIT = null;
    rpApply(); /* moves, tomorrow or drop, then Undo restores the exact times */
  },
  "pi-fit-cancel": () => {
    PI_FIT = null;
    rpState = null;
    viewPlanner();
  },
});

/* ---------- buffers between back-to-back deep blocks ---------- */
const piBufMin = () => {
  const b = pdPrefs().brBetween;
  return b >= 5 ? b : 10;
};
const piMovable = (b) =>
  !b.done && !b.logged && !b.buffer && !b.fixed && b.actualStart == null;
const piDeep = (b) => !b.buffer && !b.logged && (+b.dur || 0) >= PI_DEEP;
/* pairs of deep blocks with less than the buffer between them, where the later one can move */
function piTightPairs(date) {
  const bl = plannerBlocks(date)
    .filter((b) => !b.logged)
    .sort((a, b) => a.start - b.start);
  const gap = piBufMin(),
    out = [];
  for (let i = 1; i < bl.length; i++) {
    const a = bl[i - 1],
      b = bl[i];
    const between = b.start - (a.start + a.dur);
    if (piDeep(a) && piDeep(b) && between >= 0 && between < gap && piMovable(b))
      out.push([a, b]);
  }
  return out;
}
/* push the later block (and what it then runs into) down to make room */
function piInsertBuffers(date, onlyId) {
  const gap = piBufMin(),
    before = new Map();
  let n = 0;
  commit("buffers", () => {
    const bl = plannerBlocks(date)
      .filter((b) => !b.logged)
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < bl.length; i++) {
      const a = bl[i - 1],
        b = bl[i];
      const end = a.start + a.dur;
      const want =
        piDeep(a) && piDeep(b) && (!onlyId || b.id === onlyId)
          ? end + gap
          : end;
      if (b.start < want && piMovable(b) && b.start >= end - 0) {
        if (!before.has(b.id)) before.set(b.id, b.start);
        const to = Math.min(24 * 60 - b.dur, want);
        if (to !== b.start) {
          b.start = to;
          if (want === end + gap) n++;
        }
      }
    }
  });
  if (!before.size) return 0;
  Undo.push("buffers", () => {
    for (const [id, s] of before) {
      const b = byId(S.timelineBlocks, id);
      if (b) b.start = s;
    }
    if (typeof plRefresh === "function") plRefresh();
  });
  return n;
}
function piBufHintsHTML(date) {
  if (S.autoBuffer || PI_FIT) return "";
  const mob = isMobileTl();
  return piTightPairs(date)
    .map(
      ([a, b]) =>
        `<button type="button" class="tl-buf" style="left:${mob ? "48px" : "64px"};top:${(b.start / 60) * HOUR_H - 11}px" data-action="pi-buf" data-id="${b.id}" title="No break between ${esc(a.title)} and ${esc(b.title)}">+${piBufMin()}m break</button>`,
    )
    .join("");
}
Object.assign(Actions, {
  "pi-buf": (el, ds) => {
    const n = piInsertBuffers(planDate(), ds.id);
    plRefresh();
    if (n) toastUndo(`Added a ${piBufMin()}-minute break`);
  },
  "pi-buf-all": () => {
    const n = piInsertBuffers(planDate());
    plRefresh();
    toast(
      n
        ? `Added ${n} break${n === 1 ? "" : "s"} of ${piBufMin()} min`
        : "Every deep block already has a break after it",
    );
  },
  "pi-auto-buf": () => {
    commit("auto-buffer", () => (S.autoBuffer = !S.autoBuffer));
    if (S.autoBuffer) piInsertBuffers(planDate());
    if (route === "planner") viewPlanner();
    else render();
    toast(
      S.autoBuffer
        ? `Breaks of ${piBufMin()} min are now added for you`
        : "Breaks are no longer added for you",
    );
  },
});
/* added for you: after a block is created, moved or resized on the Planner */
{
  const base = plRefresh;
  plRefresh = function () {
    if (S.autoBuffer && route === "planner") piInsertBuffers(planDate());
    return base.apply(this, arguments);
  };
}

/* ---------- block templates ---------- */
const PI_TPL_DEFAULT = [
  { title: "GRE drill", dur: 60, domain: "GRE Physics" },
  { title: "Manim session", dur: 90, domain: "Content" },
  { title: "Paper reading", dur: 45, domain: "Reading" },
];
const piTemplates = () =>
  Array.isArray(S.blockTemplates) ? S.blockTemplates : PI_TPL_DEFAULT;
function piTplHTML() {
  const list = piTemplates();
  return `<div class="pl-sec"><div class="pl-sec-h"><h4>Templates</h4><span class="sub">one press, or drag</span></div>
    <div class="pi-tpls">${list
      .map(
        (t, i) =>
          `<span class="pi-tpl" draggable="true" data-tpl="${i}"><button type="button" class="pi-tpl-b" data-action="pi-tpl" data-i="${i}" title="Add ${esc(t.title)} (${pvaDur(t.dur)}) at the next free time">${plIcon({ title: t.title, domain: t.domain })}${esc(t.title)} <small class="mono">${pvaDur(t.dur)}</small></button><button type="button" class="pi-tpl-x" data-action="pi-tpl-del" data-i="${i}" aria-label="Remove the ${esc(t.title)} template">${UI_I.x}</button></span>`,
      )
      .join(
        "",
      )}${list.length ? "" : `<span class="sub">Select a block and press Save as template.</span>`}</div></div>`;
}
function piAddFromTpl(i, date, start) {
  const t = piTemplates()[+i];
  if (!t) return null;
  const s = start == null ? plFreeSlot(date, t.dur) : start;
  const b = plNewBlock(date, s, t.dur, t.title, {
    domain: t.domain || "General",
  });
  PL_SEL = b.id;
  plRefresh();
  toast(`${t.title} at ${minFmt(s)}`);
  return b;
}
/* the inspector gains the energy line, buffers and templates */
{
  const day = plDayInspHTML;
  plDayInspHTML = function (date) {
    const pairs = piTightPairs(date).length;
    return (
      day.apply(this, arguments) +
      `${piTplHTML()}
      <div class="pl-sec pi-bufs"><div class="pl-sec-h"><h4>Breaks between deep blocks</h4><span class="sub">${piBufMin()} min</span></div>
        <label class="checkline"><input type="checkbox" data-action="pi-auto-buf"${S.autoBuffer ? " checked" : ""}/> Add them for me as I plan</label>
        ${pairs && !S.autoBuffer ? `<button type="button" class="btn btn-sm" data-action="pi-buf-all">Add ${pairs} missing break${pairs === 1 ? "" : "s"}</button>` : ""}</div>`
    );
  };
  const blk = plBlockInspHTML;
  plBlockInspHTML = function (b) {
    return blk
      .apply(this, arguments)
      .replace(
        `<button class="btn btn-sm" data-action="pl-dup" data-id="${b.id}">`,
        `<button class="btn btn-sm" data-action="pi-tpl-save" data-id="${b.id}">${UI_I.bookmark} Save as template</button><button class="btn btn-sm" data-action="pl-dup" data-id="${b.id}">`,
      );
  };
}
Object.assign(Actions, {
  "pi-tpl": (el, ds) => piAddFromTpl(ds.i, planDate()),
  "pi-tpl-del": (el, ds) => {
    const list = piTemplates().slice(),
      [gone] = list.splice(+ds.i, 1);
    if (!gone) return;
    commit("tpl-del", () => (S.blockTemplates = list));
    Undo.push("template", () => {
      const l = piTemplates().slice();
      l.splice(+ds.i, 0, gone);
      S.blockTemplates = l;
      if (typeof plRefresh === "function") plRefresh();
    });
    plRefresh();
    toastUndo(`Removed the ${gone.title} template`);
  },
  "pi-tpl-save": (el, ds) => {
    const b = byId(S.timelineBlocks, ds.id);
    if (!b) return;
    const list = piTemplates().filter(
      (t) => t.title.toLowerCase() !== String(b.title).toLowerCase(),
    );
    list.unshift({
      title: String(b.title).slice(0, 80),
      dur: b.dur,
      domain: b.domain || "General",
    });
    commit("tpl-save", () => (S.blockTemplates = list.slice(0, 12)));
    plRefresh();
    toast(`Saved ${b.title} as a template`);
  },
});
document.addEventListener("dragstart", (e) => {
  const el = e.target.closest && e.target.closest(".pi-tpl");
  if (!el || !e.dataTransfer) return;
  e.dataTransfer.setData("text/habitus-tpl", el.dataset.tpl);
  e.dataTransfer.effectAllowed = "copy";
});
document.addEventListener("dragover", (e) => {
  const tl = e.target.closest && e.target.closest("#tl");
  if (
    tl &&
    e.dataTransfer &&
    [...e.dataTransfer.types].includes("text/habitus-tpl")
  ) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }
});
document.addEventListener("drop", (e) => {
  const tl = e.target.closest && e.target.closest("#tl");
  if (!tl || !e.dataTransfer) return;
  const i = e.dataTransfer.getData("text/habitus-tpl");
  if (i === "") return;
  e.preventDefault();
  const t = piTemplates()[+i];
  if (!t) return;
  piAddFromTpl(
    i,
    planDate(),
    plClamp(
      0,
      24 * 60 - t.dur,
      Math.floor(plTlMin(tl, e.clientY) / PL_SNAP) * PL_SNAP,
    ),
  );
});
