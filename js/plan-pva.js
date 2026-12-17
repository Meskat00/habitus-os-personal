"use strict";
/* ================================================================
   v5.26 Plan vs Actual, made to be read at a glance.
   - The fidelity ring: how much of the plan was kept, with missed time
     and unplanned time around it. It sweeps from where it last stood,
     so marking a block done grows it in front of you.
   - Variance rows: each block as two bars on one time scale, the plan
     above and what really happened below, with the drift in words.
   - Drift ribbons on the timeline join each planned block to when it
     really ran; their slope is how late or early it started.
   - Lessons from the last two weeks, each with a one-press fix for
     tomorrow and Undo.
================================================================ */
const PVA_PREV =
  {}; /* the ring's last values per day, so it moves from there */
const PVA_RIB_SEEN = {}; /* days whose ribbons have already drawn in */
const PVA_ROWS_SEEN = {}; /* days whose variance rows have already slid in */
const pvaReduced = () =>
  document.documentElement.dataset.motionEffective === "reduced";
const pvaMed = (a) => {
  const s = a.slice().sort((x, y) => x - y),
    m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0;
};
const pvaR5 = (m) => Math.max(5, Math.round(m / 5) * 5);
const pvaR15 = (m) => Math.round(m / 15) * 15;
const pvaKey = (t) =>
  String(t || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

/* ---------- the fidelity ring ---------- */
function pvaRingVals(date) {
  const P = pvaSummary(date);
  const missedMin = P.bl
    .filter((b) => pvaStatus(b, date, P.acts) === "missed")
    .reduce((a, b) => a + (+b.dur || 0), 0);
  const pl = Math.max(1, P.planned);
  const on = P.planned ? Math.min(100, (P.onPlan / pl) * 100) : 0;
  const miss = P.planned ? Math.min(100 - on, (missedMin / pl) * 100) : 0;
  const un = P.planned
    ? Math.min(100, (P.unplanned / pl) * 100)
    : P.unplanned
      ? 100
      : 0;
  return { P, missedMin, on, miss, un, kept: Math.round(on) };
}
pvaSummaryHTML = function (date) {
  const v = pvaRingVals(date),
    P = v.P;
  const prev = !pvaReduced() && PVA_PREV[date];
  const from = prev || { on: 0, miss: 0, un: 0, kept: 0, n: {} };
  const anim =
    !pvaReduced() &&
    (!prev ||
      prev.on !== v.on ||
      prev.miss !== v.miss ||
      prev.un !== v.un ||
      prev.kept !== v.kept);
  const nums = {
    kept: v.kept,
    on: Math.round(P.onPlan),
    planned: Math.round(P.planned),
    un: Math.round(P.unplanned),
    miss: Math.round(v.missedMin),
  };
  PVA_PREV[date] = { on: v.on, miss: v.miss, un: v.un, kept: v.kept, n: nums };
  const st = (a) => (anim ? a : null);
  const arc = (cls, r, len, off, to, toOff) =>
    `<circle class="${cls}" cx="60" cy="60" r="${r}" pathLength="100" stroke-dasharray="${(st(len) ?? to).toFixed(2)} 100" stroke-dashoffset="${(-(st(off) ?? toOff)).toFixed(2)}" data-to="${to.toFixed(2)} 100" data-off="${(-toOff).toFixed(2)}"/>`;
  const num = (k, f, val) =>
    `<b class="mono" data-n="${val}" data-from="${anim ? from.n[k] || 0 : val}" data-f="${f}">${f === "pct" ? (anim ? from.n[k] || 0 : val) + "%" : pvaDur(anim ? from.n[k] || 0 : val)}</b>`;
  const bits = [
    `${P.done} of ${P.total} block${P.total === 1 ? "" : "s"} done`,
  ];
  if (P.measured.length)
    bits.push(`${P.onTime} of ${P.measured.length} on time`);
  if (P.missed) bits.push(`${P.missed} missed`);
  const label = P.planned
    ? `${v.kept}% of the plan kept: ${pvaDur(P.onPlan)} done on plan of ${pvaDur(P.planned)}, ${pvaDur(v.missedMin)} missed, ${pvaDur(P.unplanned)} unplanned`
    : "No plan yet";
  if (anim) requestAnimationFrame(() => requestAnimationFrame(pvaRingRun));
  return `<div class="pvf${anim ? " is-anim" : ""}"${anim ? ' data-anim="1"' : ""}>
    <div class="pvf-ring" role="img" aria-label="${esc(label)}">
      <svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="pvfG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent2)"/></linearGradient></defs>
        <circle class="pvf-track" cx="60" cy="60" r="46"/>
        <circle class="pvf-track2" cx="60" cy="60" r="56"/>
        ${arc("pvf-un", 56, from.un, 0, v.un, 0)}
        ${arc("pvf-miss", 46, from.miss, from.on, v.miss, v.on)}
        ${arc("pvf-on", 46, from.on, 0, v.on, 0)}
      </svg>
      <div class="pvf-c">${P.planned ? num("kept", "pct", v.kept) : `<b class="mono">—</b>`}<span>${P.planned ? "of the plan kept" : "no plan yet"}</span></div>
    </div>
    <ul class="pvf-k">
      <li><i class="k-on"></i><span>Done on plan</span>${num("on", "dur", nums.on)}</li>
      <li><i class="k-pl"></i><span>Planned</span>${num("planned", "dur", nums.planned)}</li>
      <li class="${P.unplanned > 0 && P.unplanned >= P.onPlan ? "warn" : ""}"><i class="k-un"></i><span>Unplanned</span>${num("un", "dur", nums.un)}</li>
      <li class="${v.missedMin ? "bad" : ""}"><i class="k-mi"></i><span>Missed</span>${num("miss", "dur", nums.miss)}</li>
    </ul>
  </div>
  <p class="sub pl-sum-sub">${bits.join(" · ")}</p>${date >= dayKey() && typeof piPeakLine === "function" ? piPeakLine() : ""}${pvaTeaserHTML(date)}`;
};
function pvaRingRun() {
  for (const el of document.querySelectorAll('.pvf[data-anim="1"]')) {
    el.dataset.anim = "0";
    for (const c of el.querySelectorAll("circle[data-to]")) {
      c.style.strokeDasharray = c.dataset.to;
      c.style.strokeDashoffset = c.dataset.off;
    }
    const nums = [...el.querySelectorAll("b[data-n]")];
    const t0 = performance.now(),
      T = 1100;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / T),
        e = 1 - Math.pow(1 - k, 3);
      for (const b of nums) {
        const a = +b.dataset.from,
          z = +b.dataset.n,
          v = Math.round(a + (z - a) * e);
        b.textContent = b.dataset.f === "pct" ? v + "%" : pvaDur(v);
      }
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

/* ---------- variance rows ---------- */
pvaReviewHTML = function (date) {
  const P = pvaSummary(date),
    all = plannerBlocks(date);
  if (!all.length && !P.acts.length)
    return emptyHTML(UI_I.clock, "Nothing planned or tracked on this day yet.");
  const items = [];
  for (const b of all) {
    const w = pvaWindow(b, P.acts),
      st = pvaStatus(b, date, P.acts);
    items.push({ kind: "plan", b, w, st, at: b.start });
  }
  for (const x of P.acts)
    if (x.kind === "logged" || x.kind === "unplanned")
      items.push({ kind: x.kind, x, at: x.start });
  if (!items.length)
    return emptyHTML(UI_I.clock, "Nothing planned or tracked on this day yet.");
  items.sort((a, b) => a.at - b.at);
  /* one time scale for every row, so the rows compare */
  let lo = 1440,
    hi = 0;
  for (const it of items) {
    const ends =
      it.kind === "plan"
        ? [it.b.start, it.b.start + it.b.dur].concat(
            it.w ? [it.w.start, it.w.end] : [],
          )
        : [it.x.start, it.x.end];
    lo = Math.min(lo, ...ends);
    hi = Math.max(hi, ...ends);
  }
  lo = Math.max(0, lo - 15);
  hi = Math.min(1440, hi + 15);
  const span = Math.max(30, hi - lo),
    X = (m) => (((m - lo) / span) * 100).toFixed(2) + "%",
    W = (a, b) => Math.max(0.6, ((b - a) / span) * 100).toFixed(2) + "%";
  const chip = (st) =>
    `<span class="pva-chip ${PVA_ST[st][1]}">${PVA_ST[st][0]}</span>`;
  const delta = (cls, t) => `<span class="pvr-d ${cls}">${t}</span>`;
  const rows = items.map((it, i) => {
    const d = `--d:${Math.min(i, 12) * 55}ms`;
    if (it.kind !== "plan") {
      const x = it.x,
        un = it.kind === "unplanned";
      return `<div class="pvr ${un ? "is-un" : "is-logged"}" style="${d}" ${x.b ? `data-of="${esc(x.b.id)}"` : ""}>
        <div class="pvr-h"><span class="pvr-t">${un ? `<b>${esc(x.title)}</b>` : `<button type="button" class="pva-link" data-action="bl-edit" data-id="${esc(x.b.id)}">${esc(x.title)}</button>`}</span>${un ? `<span class="pva-chip warn">Unplanned</span>` : `<span class="pva-chip good">Logged</span>`}</div>
        <div class="pvr-lane" aria-hidden="true"><i class="pvr-act" style="left:${X(x.start)};width:${W(x.start, x.end)}"></i></div>
        <div class="pvr-m mono"><span>${pvaRange(x.start, x.end)} · ${pvaDur(x.mins)}</span>${un ? delta("warn", "Not on the plan") : ""}</div></div>`;
    }
    const { b, w, st } = it;
    const pp = typeof pvaPausedFor === "function" ? pvaPausedFor(b, date) : 0;
    const ds = w ? w.start - b.start : null,
      dl = w ? w.end - w.start - b.dur : null;
    const fix =
      ["missed", "open"].includes(st) || (b.done && !w)
        ? `<button class="btn btn-ghost btn-xs" data-action="bl-done" data-id="${esc(b.id)}">${b.done ? "Add times" : "Record"}</button>`
        : "";
    const [, bd] = dColor(b.domain);
    const ds_ =
      ds == null
        ? ""
        : Math.abs(ds) <= 5
          ? delta("good", "on time")
          : ds > 0
            ? delta(ds > 10 ? "warn" : "", `${ds} min late`)
            : delta("cool", `${-ds} min early`);
    const dl_ =
      dl == null || Math.abs(dl) <= 5
        ? ""
        : dl > 0
          ? delta(dl > 15 ? "warn" : "", `${dl} min over`)
          : delta("", `${-dl} min short`);
    return `<div class="pvr st-${st}${b.buffer ? " is-buf" : ""}" style="${d};--bd:${bd}" data-of="${esc(b.id)}">
      <div class="pvr-h"><span class="pvr-ico" aria-hidden="true">${typeof plIcon === "function" ? plIcon(b) : ""}</span><span class="pvr-t"><b>${esc(b.title)}</b>${b.varianceReason ? `<small>${esc(b.varianceReason)}</small>` : ""}</span>${chip(st)}${fix}</div>
      <div class="pvr-lane" aria-hidden="true"><i class="pvr-plan" style="left:${X(b.start)};width:${W(b.start, b.start + b.dur)}"></i>${w ? `<i class="pvr-act" style="left:${X(w.start)};width:${W(w.start, w.end)}"></i>` : ""}</div>
      <div class="pvr-m mono"><span>${pvaRange(b.start, b.start + b.dur)}${w ? ` <span class="pvr-ar">→</span> ${pvaRange(w.start, w.end)}` : st === "missed" ? " · didn't happen" : ""}</span>${ds_}${dl_}${pp >= 1 ? delta("", `paused ${pvaDur(pp)}`) : ""}</div></div>`;
  });
  const rowsIn = !pvaReduced() && !PVA_ROWS_SEEN[date];
  PVA_ROWS_SEEN[date] = 1;
  const hours = [];
  for (
    let h = Math.ceil(lo / 60) * 60;
    h <= hi;
    h += span > 600 ? 180 : span > 300 ? 120 : 60
  )
    hours.push(
      `<span style="left:${X(h)}">${minFmt(h).replace(":00", "")}</span>`,
    );
  const late = P.measured
    .map((x) => ({ b: x.b, d: x.w.start - x.b.start }))
    .filter((x) => x.d > 10)
    .sort((a, b) => b.d - a.d)[0];
  const notes = [];
  if (late)
    notes.push(
      `Biggest slip: <b>${esc(late.b.title)}</b> started ${late.d} min late.`,
    );
  if (P.missed)
    notes.push(
      `${P.missed} block${P.missed > 1 ? "s were" : " was"} missed. “Move to tomorrow” carries one forward.`,
    );
  return `<div class="pvr-key" aria-hidden="true"><span><i class="k-plan"></i>Plan</span><span><i class="k-act"></i>What happened</span></div>
    <div class="pvr-scale" aria-hidden="true">${hours.join("")}</div>
    <div class="pvr-list${rowsIn ? " is-in" : ""}">${rows.join("")}</div>
    ${notes.length ? `<p class="sub pva-notes">${notes.join(" ")}</p>` : ""}`;
};

/* ---------- drift ribbons on the timeline ---------- */
tlConnectorsHTML = function (blocks, acts) {
  const g = tlGeom(),
    x1 = g.x1,
    x2 = g.x2,
    xm = (x1 + x2) / 2;
  const date = blocks.length ? blocks[0].date : planDate();
  const fresh = !pvaReduced() && !PVA_RIB_SEEN[date];
  PVA_RIB_SEEN[date] = 1;
  /* a block run as several sessions shares its height between them, in order */
  const by = new Map();
  for (const x of acts || [])
    if (x.b && !x.b.logged && x.kind !== "logged") {
      if (!by.has(x.b)) by.set(x.b, []);
      by.get(x.b).push(x);
    }
  let i = 0;
  const defs = [],
    bands = [];
  for (const [b, list] of by) {
    const tot = list.reduce((a, x) => a + Math.max(1, x.end - x.start), 0);
    let y = b.start;
    const [, bd] = dColor(b.domain);
    for (const x of list) {
      const share = (Math.max(1, x.end - x.start) / tot) * b.dur;
      const a0 = y,
        a1 = y + share;
      y = a1;
      const d = x.start - b.start;
      const tone =
        x.kind === "live"
          ? "live"
          : Math.abs(d) <= 10
            ? "ok"
            : d > 0
              ? "late"
              : "early";
      const id = `rib${i}`;
      defs.push(
        `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${bd}"/><stop offset="1" class="rib-s-${tone}"/></linearGradient>`,
      );
      const top = `M${x1} ${a0} C${xm} ${a0} ${xm} ${x.start} ${x2} ${x.start}`,
        bot = `M${x2} ${x.end} C${xm} ${x.end} ${xm} ${a1} ${x1} ${a1}`;
      bands.push(
        `<g class="rib-g t-${tone}" data-of="${esc(b.id)}" data-s="${x.start}" data-e="${x.end}" style="--d:${Math.min(i, 10) * 90 + 150}ms"><path class="rib-band" d="${top} L${x2} ${x.end} C${xm} ${x.end} ${xm} ${a1} ${x1} ${a1} Z" fill="url(#${id})"/><path class="rib-edge" d="${top}" vector-effect="non-scaling-stroke"/><path class="rib-edge" d="${bot}" vector-effect="non-scaling-stroke"/></g>`,
      );
      i++;
    }
  }
  return `<svg class="tl-connect rib${fresh ? " is-in" : ""}" viewBox="0 0 100 1440" preserveAspectRatio="none" style="height:${24 * HOUR_H}px" aria-hidden="true"><defs>${defs.join("")}</defs>${bands.join("")}</svg>`;
};
/* the actual pieces carry their block's id, so plan, ribbon and actual light up together */
{
  const base = actualItemHTML;
  actualItemHTML = function (x, i) {
    const h = base(x, i);
    return x.b
      ? h.replace(
          ' class="tl-actual',
          ` data-of="${esc(x.b.id)}" class="tl-actual`,
        )
      : h;
  };
}
let PVA_HL = null;
function pvaHighlight(id) {
  if (id === PVA_HL) return;
  for (const el of document.querySelectorAll(".is-hl"))
    el.classList.remove("is-hl");
  PVA_HL = id;
  if (!id) return;
  const q = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
  for (const el of document.querySelectorAll(
    `.tl-block[data-bl="${q}"], [data-of="${q}"]`,
  ))
    el.classList.add("is-hl");
}
document.addEventListener("pointerover", (e) => {
  if (route !== "planner" && route !== "today") return;
  const t =
    e.target.closest && e.target.closest(".tl-block[data-bl], [data-of]");
  pvaHighlight(t ? t.dataset.bl || t.dataset.of : null);
});

/* ---------- lessons from the last two weeks ---------- */
function pvaLessons() {
  const today = dayKey(),
    tmr = dayKey(addDays(new Date(), 1));
  const days = [];
  for (let k = 13; k >= 0; k--) days.push(dayKey(addDays(new Date(), -k)));
  const firstDelay = [],
    unpl = new Map(),
    runs = new Map(),
    eve = { n: 0, missed: 0 },
    week = { n: 0, ok: 0 };
  days.forEach((d, idx) => {
    const bl = plannerBlocks(d).filter((b) => !b.buffer);
    if (!bl.length && !S.focusSessions.some((s) => s.date === d)) return;
    const acts = pvaActuals(d);
    const measured = bl
      .map((b) => ({ b, w: pvaWindow(b, acts) }))
      .filter((x) => x.w);
    if (measured.length) {
      const f = measured[0];
      if (f.b === bl[0]) firstDelay.push(f.w.start - f.b.start);
    }
    for (const m of measured) {
      const k = pvaKey(m.b.title);
      if (!runs.has(k)) runs.set(k, { title: m.b.title, over: [] });
      runs.get(k).over.push(m.w.end - m.w.start - m.b.dur);
      if (idx >= 7) {
        week.n++;
        if (Math.abs(m.w.start - m.b.start) <= 10) week.ok++;
      }
    }
    if (d < today)
      for (const b of bl)
        if (b.start >= 19 * 60) {
          const st = pvaStatus(b, d, acts);
          if (st === "missed") eve.missed++;
          if (["missed", "done", "open", "partial"].includes(st)) eve.n++;
        }
    for (const x of acts)
      if (x.kind === "unplanned") {
        const k = pvaKey(x.title);
        if (!unpl.has(k))
          unpl.set(k, { title: x.title, days: new Set(), at: [], mins: [] });
        const u = unpl.get(k);
        u.days.add(d);
        u.at.push(x.start);
        u.mins.push(Math.max(5, x.end - x.start));
      }
  });
  const tb = plannerBlocks(tmr).filter((b) => !b.buffer);
  const out = [];
  if (firstDelay.length >= 3) {
    const m = pvaMed(firstDelay),
      n = firstDelay.filter((x) => x > 10).length;
    if (m >= 10) {
      const by = pvaR5(m),
        f = tb.find((b) => !b.done && !b.fixed);
      out.push({
        id: "late-start",
        tone: "warn",
        icon: "clock",
        text: `Your first block usually starts about <b>${Math.round(m)} min late</b> (${n} of the last ${firstDelay.length} days).`,
        act: f
          ? {
              label: `Start tomorrow at ${minFmt(f.start + by)}`,
              action: "pvl-shift",
              data: { by },
            }
          : null,
        hint: f
          ? ""
          : `Plan tomorrow's first block ${by} min later, or begin earlier.`,
      });
    }
  }
  for (const [k, u] of unpl) {
    if (u.days.size < 3) continue;
    const at = pvaR15(pvaMed(u.at)),
      dur = Math.max(15, pvaR15(pvaMed(u.mins)));
    const has = tb.some((b) => pvaKey(b.title) === k);
    out.push({
      id: "unpl:" + k,
      tone: "warn",
      icon: "inbox",
      text: `<b>“${esc(u.title)}”</b> came up unplanned on ${u.days.size} days, usually around ${minFmt(at)}.`,
      act: has
        ? null
        : {
            label: `Plan it tomorrow at ${minFmt(at)}`,
            action: "pvl-add",
            data: { title: u.title, start: at, dur },
          },
      hint: has ? "It's on tomorrow's plan." : "",
    });
  }
  for (const [k, r] of runs) {
    if (r.over.length < 3) continue;
    const m = pvaMed(r.over);
    if (m < 15) continue;
    const by = pvaR5(m),
      t = tb.filter((b) => pvaKey(b.title) === k && !b.done);
    out.push({
      id: "over:" + k,
      tone: "warn",
      icon: "timer",
      text: `<b>“${esc(r.title)}”</b> runs about ${Math.round(m)} min longer than planned.`,
      act: t.length
        ? {
            label: `Give tomorrow's ${by} more minutes`,
            action: "pvl-len",
            data: { key: k, by },
          }
        : null,
      hint: t.length ? "" : "Plan it longer next time.",
    });
  }
  if (eve.n >= 4 && eve.missed / eve.n >= 0.6)
    out.push({
      id: "evening",
      tone: "warn",
      icon: "moon",
      text: `Blocks after 7 PM were missed <b>${eve.missed} of ${eve.n}</b> times.`,
      act: null,
      hint: "Put the hard ones earlier in the day.",
    });
  if (week.n >= 5 && week.ok / week.n >= 0.7)
    out.push({
      id: "on-time",
      tone: "good",
      icon: "check",
      text: `<b>${week.ok} of ${week.n}</b> blocks started on time this week.`,
      act: null,
      hint: "Keep it going.",
    });
  const dis = S.insDismiss || {};
  return out
    .filter((l) => !(dis["pvl:" + l.id] && dis["pvl:" + l.id] >= today))
    .sort((a, b) => (a.tone === "good") - (b.tone === "good"))
    .slice(0, 3);
}
function pvaLessonHTML(l, i) {
  return `<li class="pvl t-${l.tone}" style="--d:${i * 80}ms"><span class="pvl-ico" aria-hidden="true">${UI_I[l.icon] || UI_I.spark || ""}</span>
    <div class="pvl-b"><p>${l.text}</p>${l.hint ? `<small>${l.hint}</small>` : ""}${
      l.act
        ? `<button type="button" class="btn btn-xs pvl-go" data-action="${l.act.action}" ${Object.entries(
            l.act.data,
          )
            .map(([k, v]) => `data-${k}="${esc(String(v))}"`)
            .join(" ")}>${l.act.label}</button>`
        : ""
    }</div>
    <button type="button" class="icon-btn pvl-x" data-action="pvl-x" data-id="${esc(l.id)}" aria-label="Hide this for two weeks" title="Hide this for two weeks">${UI_I.x}</button></li>`;
}
function pvaLessonsHTML() {
  const L = pvaLessons();
  if (!L.length) return "";
  return `<div class="pl-sec pvl-sec"><div class="pl-sec-h"><h4>What the last two weeks say</h4></div><ul class="pvl-list">${L.map(pvaLessonHTML).join("")}</ul></div>`;
}
/* the Day tab carries the first lesson, so it is seen without opening Review */
function pvaTeaserHTML(date) {
  if (date > dayKey() || route !== "planner") return "";
  const l = pvaLessons()[0];
  return l && l.tone !== "good"
    ? `<ul class="pvl-list pvl-teaser">${pvaLessonHTML(l, 0)}</ul>`
    : "";
}
{
  const base = plReviewInspHTML;
  plReviewInspHTML = function (date) {
    const h = base(date),
      at = h.indexOf(
        '<div class="pl-sec"><div class="pl-sec-h"><h4>Block by block',
      );
    const L = pvaLessonsHTML();
    return at < 0 ? h + L : h.slice(0, at) + L + h.slice(at);
  };
}
function pvaTomorrow() {
  return dayKey(addDays(new Date(), 1));
}
Object.assign(Actions, {
  "pvl-shift": (el, ds) => {
    const by = Math.max(5, Math.min(180, +ds.by || 0)),
      d = pvaTomorrow();
    const bl = plannerBlocks(d).filter((b) => !b.done && !b.fixed);
    if (!bl.length) return;
    /* the first block and every block that would run into it move together */
    const move = [bl[0]];
    let end = bl[0].start + bl[0].dur + by;
    for (const b of bl.slice(1)) {
      if (b.start >= end) break;
      move.push(b);
      end = b.start + by + b.dur;
    }
    const was = move.map((b) => [b, b.start]);
    commit("lesson-shift", () =>
      move.forEach((b) => (b.start = Math.min(1440 - b.dur, b.start + by))),
    );
    Undo.push("shift tomorrow", () => {
      was.forEach(([b, s]) => (b.start = s));
      plRefresh();
    });
    plRefresh();
    toastUndo(`Tomorrow now starts at ${minFmt(move[0].start)}`);
  },
  "pvl-add": (el, ds) => {
    const d = pvaTomorrow(),
      dur = Math.max(15, +ds.dur || 30);
    let s = Math.max(0, Math.min(1440 - dur, +ds.start || 0));
    const clash = plannerBlocks(d).some(
      (b) => s < b.start + b.dur && b.start < s + dur,
    );
    if (clash) s = plFreeSlot(d, dur);
    const b = plNewBlock(d, s, dur, ds.title || "Block");
    Undo.push("add from lesson", () => {
      S.timelineBlocks = S.timelineBlocks.filter((x) => x !== b);
      plRefresh();
    });
    plRefresh();
    toastUndo(`Planned for tomorrow at ${minFmt(b.start)}`);
  },
  "pvl-len": (el, ds) => {
    const d = pvaTomorrow(),
      by = Math.max(5, Math.min(120, +ds.by || 0));
    const list = plannerBlocks(d).filter(
      (b) => pvaKey(b.title) === ds.key && !b.done,
    );
    if (!list.length) return;
    const was = list.map((b) => [b, b.dur]);
    commit("lesson-len", () =>
      list.forEach((b) => (b.dur = Math.min(1440 - b.start, b.dur + by))),
    );
    Undo.push("lengthen", () => {
      was.forEach(([b, v]) => (b.dur = v));
      plRefresh();
    });
    plRefresh();
    toastUndo(`Tomorrow's “${list[0].title}” is ${by} min longer`);
  },
  "pvl-x": (el, ds) => {
    commit("lesson-hide", () => {
      S.insDismiss = {
        ...(S.insDismiss || {}),
        ["pvl:" + ds.id]: dayKey(addDays(new Date(), 14)),
      };
    });
    plRefresh();
  },
});
