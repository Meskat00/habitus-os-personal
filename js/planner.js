"use strict";
/* ================================================================
   v5.21 Planner. The timeline is the one place each block lives.
   - Day view: the timeline (plan beside actual) and an inspector that
     changes with what you select: the day, a block, or a Review tab with
     only the blocks that need a decision.
   - Direct manipulation: drag on empty time to create (title typed in
     place), drag a block to move, its bottom edge to resize, Alt-drag to
     copy; arrows nudge 15 min, Enter edits, Delete with Undo.
     Tasks drag from the inspector onto the timeline.
   - An icon on every block, from its domain, and changeable.
   - Week view with real times, deadlines on top and capacity per day;
     drag a block across days. Month view with deadlines, rest days and
     how full each day is.
   - Phone: the inspector is a bottom sheet; the week is a strip of days.
================================================================ */
let PL_SEL = null; /* the selected block's id */
let PL_TAB = "day"; /* inspector tab: day | review */
let PL_TAB_FOR = ""; /* the date the tab was chosen for */
const PL_SNAP = 15;
const plSnap = (m) => Math.round(m / PL_SNAP) * PL_SNAP;
const plClamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));

/* ---------- icons ---------- */
const PL_ICON_KEYS = [
  "book",
  "atom",
  "grad",
  "notebook",
  "pen",
  "code",
  "clapper",
  "brain",
  "target",
  "inbox",
  "muscle",
  "coffee",
  "moon",
  "clock",
];
const PL_ICON_RULES = [
  [/\b(sleep|slept|nap|bed)\b/, "moon"],
  [/\b(lunch|dinner|breakfast|meal|coffee|break|tea)\b/, "coffee"],
  [
    /\b(application|applications|sop|statement|phd|berkeley|mit|stanford|caltech|admission|recommendation|cv)\b/,
    "grad",
  ],
  [/\b(manim|video|youtube|content|edit|thumbnail|reel|post)\b/, "clapper"],
  [/\b(code|coding|python|script|debug|program|julia)\b/, "code"],
  [
    /\b(dft|castep|research|simulation|qubit|quantum|lab|experiment|calculation)\b/,
    "atom",
  ],
  [/\b(read|reading|paper|chapter|book|article|nielsen)\b/, "notebook"],
  [/\b(write|writing|draft|essay|thesis|report)\b/, "pen"],
  [/\b(email|mail|meeting|call|admin|inbox)\b/, "inbox"],
  [
    /\b(gre|study|exam|lecture|course|problem|homework|revise|revision|drill)\b/,
    "book",
  ],
  [/\b(gym|exercise|jog|running|workout|health|yoga|swim|walk)\b/, "muscle"],
];
function plIconKey(b) {
  if (!b) return "clock";
  if (b.icon && PL_ICON_KEYS.includes(b.icon)) return b.icon;
  if (b.buffer) return "coffee";
  const t = (
    String(b.domain || "") +
    " " +
    String(b.title || "")
  ).toLowerCase();
  for (const [re, k] of PL_ICON_RULES) if (re.test(t)) return k;
  return "clock";
}
const plIcon = (b) =>
  `<span class="pl-ico" aria-hidden="true">${UI_I[plIconKey(b)] || UI_I.clock}</span>`;

/* ---------- a block on the timeline: icon, title, time; selected; a resize edge ---------- */
blockHTML = function (b, i, date, acts) {
  date = date || b.date;
  acts = acts || pvaActuals(date);
  const [bg, bd] = dColor(b.domain);
  const w = pvaWindow(b, acts),
    st = pvaStatus(b, date, acts),
    [stL, stC] = PVA_ST[st];
  const mob = isMobileTl();
  const vt = w ? pvaStartText(w.start - b.start) : "",
    h = Math.max(30, (b.dur / 60) * HOUR_H - 6),
    compact = h < 50;
  const chip = `<span class="pva-chip ${stC}">${stL}${vt && st !== "now" ? " · " + vt : ""}</span>`;
  const sel = PL_SEL === b.id;
  return `<div class="tl-block st-${st}${b.done ? " done" : ""}${sel ? " is-sel" : ""}${compact ? " compact" : ""}" data-bl="${b.id}" role="listitem" tabindex="-1" style="left:${tlGeom().pl};right:${tlGeom().pr};top:${(b.start / 60) * HOUR_H}px;height:${h}px;background:${bg};border-color:${bd}66;border-left:3px solid ${bd};--d:${(i || 0) * 70}ms" aria-label="${esc(b.title)}, planned ${minFmt(b.start)} for ${b.dur} minutes, ${stL}${w ? `, ran ${minFmt(w.start)} to ${minFmt(w.end)}` : ""}">
    <div class="tl-row">${plIcon(b)}<button type="button" class="tt" data-action="pl-sel" data-id="${b.id}" aria-pressed="${sel}" title="Select (double-click to edit)">${esc(b.title)}</button>${compact ? chip : ""}
    <button class="icon-btn good tl-done" data-action="bl-done" data-id="${b.id}" title="${b.done ? "Reopen block" : "Close block and record what happened"}" aria-label="${b.done ? "Reopen block" : "Close block"}">${b.done ? UI_I.check : "○"}</button></div>
    ${compact ? "" : `<div class="tm mono">${pvaRange(b.start, b.start + b.dur)} · ${b.dur}m${chip}</div>`}
    ${b.logged ? "" : `<span class="tl-resize" data-rs="${b.id}" aria-hidden="true"></span>`}</div>`;
};

/* ---------- the day, in one line ---------- */
pvaSummaryHTML = function (date) {
  const P = pvaSummary(date),
    tracked = P.onPlan + P.unplanned;
  const scale = Math.max(P.planned, tracked, 1),
    pct = (m) => ((m / scale) * 100).toFixed(2) + "%";
  const bits = [
    `${P.done} of ${P.total} block${P.total === 1 ? "" : "s"} done`,
  ];
  if (P.measured.length)
    bits.push(`${P.onTime} of ${P.measured.length} on time`);
  if (P.missed) bits.push(`${P.missed} missed`);
  return `<div class="pl-sum">
    <span class="pl-sum-i"><b class="mono">${pvaDur(P.planned)}</b> planned</span>
    <span class="pl-sum-i"><b class="mono">${pvaDur(P.onPlan)}</b> done on plan</span>
    <span class="pl-sum-i${P.unplanned > 0 && P.unplanned >= P.onPlan ? " warn" : ""}"><b class="mono">${pvaDur(P.unplanned)}</b> unplanned</span>
  </div>
  <div class="pva-meter" role="img" aria-label="${pvaDur(P.onPlan)} done on plan and ${pvaDur(P.unplanned)} unplanned, against ${pvaDur(P.planned)} planned">
    <i class="on" style="width:${pct(P.onPlan)}"></i><i class="un" style="left:${pct(P.onPlan)};width:${pct(P.unplanned)}"></i>${P.planned ? `<i class="mk" style="left:calc(${pct(P.planned)} - 1px)"></i>` : ""}</div>
  <p class="sub pl-sum-sub">${bits.join(" · ")}</p>`;
};

/* ---------- the inspector ---------- */
function plNeedsDecision(date) {
  const acts = pvaActuals(date);
  return plannerBlocks(date).filter(
    (b) => !b.buffer && ["missed", "open"].includes(pvaStatus(b, date, acts)),
  );
}
function plDayOver(date) {
  if (date < dayKey()) return true;
  if (date > dayKey()) return false;
  const p = pdPrefs();
  return fxNowMin() >= p.workEnd;
}
function plToScheduleHTML(date) {
  const linked = new Set(
    S.timelineBlocks
      .filter((b) => b.date === date && b.taskId)
      .map((b) => b.taskId),
  );
  const list = S.tasks
    .filter((x) => !x.done && !linked.has(x.id) && (!x.due || x.due <= date))
    .sort(
      (a, b) =>
        (a.due ? 0 : 1) - (b.due ? 0 : 1) ||
        String(a.due).localeCompare(String(b.due)),
    )
    .slice(0, 6);
  if (!list.length) return "";
  return `<div class="pl-sec"><div class="pl-sec-h"><h4>To schedule</h4><span class="sub">drag onto the timeline</span></div>
    <ul class="pl-tasks">${list
      .map(
        (
          x,
        ) => `<li class="pl-task" draggable="true" data-task="${x.id}"><span class="pl-grip" aria-hidden="true">⋮⋮</span><span class="pl-task-t">${esc(x.title)}${x.due ? `<small>${x.due < dayKey() ? "overdue" : x.due === dayKey() ? "due today" : esc(fmtD(x.due))}</small>` : `<small>Inbox</small>`}</span>
        <button type="button" class="btn btn-ghost btn-xs" data-action="pl-sched" data-id="${x.id}" aria-label="Add to the plan: ${esc(x.title)}">${UI_I.plus} Plan</button></li>`,
      )
      .join("")}</ul></div>`;
}
function plDayInspHTML(date) {
  const t = dayKey(),
    o = oneThing(date);
  return `<div class="pl-sec"><div class="pl-sec-h"><h4>${date === t ? "Today" : esc(fmtD(date))}</h4></div><div id="pvaSummary">${pvaSummaryHTML(date)}</div></div>
    <div class="pl-sec pl-one"><span class="sub">${date === t ? "Today's one thing" : "One thing"}</span>${o ? `<b>${esc(o.title)}</b>${o.done ? " ✓" : ""}` : `<span class="faint">not named yet</span>`}<button class="btn btn-ghost btn-xs" data-action="one-set" data-d="${date}">${o ? "Change" : "Name it"}</button></div>
    ${typeof gaPlannerHTML === "function" ? gaPlannerHTML(date) : ""}
    ${plToScheduleHTML(date)}
    <div class="pl-sec">${weekLineHTML()}</div>`;
}
function plBlockInspHTML(b) {
  const date = b.date,
    acts = pvaActuals(date),
    w = pvaWindow(b, acts),
    st = pvaStatus(b, date, acts),
    [stL, stC] = PVA_ST[st];
  const task = b.taskId ? byId(S.tasks, b.taskId) : null,
    proj = b.projectId ? byId(S.projects, b.projectId) : null;
  const sess = (b.sessionIds || [])
    .map((id) => byId(S.focusSessions, id))
    .filter(Boolean);
  const [, bd] = dColor(b.domain);
  const kv = (k, v) =>
    v
      ? `<div class="kv"><span class="k">${k}</span><span>${v}</span></div>`
      : "";
  return `<div class="pl-blk" style="--bd:${bd}">
    <div class="pl-blk-h"><span class="pl-blk-ico">${UI_I[plIconKey(b)] || UI_I.clock}</span>
      <div><h3 class="font-display">${esc(b.title)}</h3><span class="sub mono">${pvaRange(b.start, b.start + b.dur)} · ${pvaDur(b.dur)}</span></div>
      <button type="button" class="icon-btn pl-x" data-action="pl-desel" aria-label="Back to the day" title="Back to the day (Esc)">${UI_I.x}</button></div>
    <div class="pl-blk-st"><span class="pva-chip ${stC}">${stL}</span>${b.domain && b.domain !== "General" ? `<span class="tag">${esc(b.domain)}</span>` : ""}${b.fixed ? `<span class="tag">fixed</span>` : ""}</div>
    <div class="pl-blk-kv">
      ${kv("Task", task ? esc(task.title) : "")}
      ${kv("Project", proj ? esc(proj.title) : "")}
      ${kv("Intention", b.intention ? esc(b.intention) : "")}
      ${kv("Actual", w ? `<span class="mono">${pvaRange(w.start, w.end)}</span> · ${pvaStartText(w.start - b.start)}` : "")}
      ${kv("Focus", sess.length ? `${sess.length} session${sess.length === 1 ? "" : "s"} · ${pvaDur(sess.reduce((a, s) => a + (+s.minutes || 0), 0))}` : "")}
      ${kv("Outcome", b.outcome ? esc(b.outcome) : "")}
      ${kv("Why it changed", b.varianceReason ? esc(b.varianceReason) : "")}
    </div>
    ${
      b.done || b.logged
        ? ""
        : `<div class="pl-blk-go"><button class="btn" data-action="bl-done" data-id="${b.id}">${UI_I.check} ${st === "missed" || st === "open" ? "Record" : "Mark done"}</button><button class="btn btn-ghost pl-blk-focus" data-action="f-start-block" data-id="${b.id}" title="Open the Focus screen for this block">${UI_I.play} Focus on it</button></div>`
    }
    <div class="pl-sec"><div class="pl-sec-h"><h4>Icon</h4></div><div class="pl-icons" role="radiogroup" aria-label="Block icon">${PL_ICON_KEYS.map((k) => `<button type="button" class="pl-icon-b${plIconKey(b) === k ? " on" : ""}" role="radio" aria-checked="${plIconKey(b) === k}" aria-label="${k}" data-action="pl-icon" data-id="${b.id}" data-v="${k}">${UI_I[k]}</button>`).join("")}</div></div>
    <div class="pl-blk-acts">
      <button class="btn btn-sm" data-action="bl-edit" data-id="${b.id}">${UI_I.pen} Edit</button>
      <button class="btn btn-sm" data-action="pl-dup" data-id="${b.id}">${UI_I.repeat} Duplicate</button>
      ${b.done ? "" : `<button class="btn btn-sm" data-action="pl-tmr" data-id="${b.id}">${UI_I.arrow} Move to tomorrow</button>`}
      <button class="btn btn-sm btn-ghost pl-del" data-action="pl-del" data-id="${b.id}">${UI_I.trash} Delete</button>
    </div>
    <p class="sub pl-keys">↑ ↓ move 15 min · Enter edits · Delete removes · Esc goes back</p>
  </div>`;
}
function plReviewInspHTML(date) {
  const need = plNeedsDecision(date);
  return `<div class="pl-sec"><div class="pl-sec-h"><h4>Needs a decision</h4><span class="sub">${need.length || "none"}</span></div>
    ${
      need.length
        ? `<ul class="pl-need">${need
            .map(
              (
                b,
              ) => `<li><span class="pl-need-t">${plIcon(b)}<span><b>${esc(b.title)}</b><small class="mono">${pvaRange(b.start, b.start + b.dur)}</small></span></span>
          <span class="pl-need-a"><button class="btn btn-xs" data-action="bl-done" data-id="${b.id}">Record</button><button class="btn btn-ghost btn-xs" data-action="pl-tmr" data-id="${b.id}">Move to tomorrow</button></span></li>`,
            )
            .join("")}</ul>`
        : `<p class="sub">Every block is closed or recorded.</p>`
    }</div>
    <div class="pl-sec"><div class="pl-sec-h"><h4>Block by block</h4></div><div id="pvaReview">${pvaReviewHTML(date)}</div></div>`;
}
function plInspCard(selId, id) {
  const date = planDate();
  const b = selId ? byId(S.timelineBlocks, selId) : null;
  if (selId && (!b || b.date !== date)) {
    if (PL_SEL === selId) PL_SEL = null;
    selId = null;
  }
  const need = plNeedsDecision(date).length;
  const tabs = `<div class="seg pl-tabs" role="tablist" aria-label="Inspector"><button type="button" role="tab" aria-selected="${PL_TAB === "day"}" class="${PL_TAB === "day" ? "sel" : ""}" data-action="pl-tab" data-v="day">${date === dayKey() ? "Today" : "Day"}</button><button type="button" role="tab" aria-selected="${PL_TAB === "review"}" class="${PL_TAB === "review" ? "sel" : ""}" data-action="pl-tab" data-v="review">Review${need ? ` <span class="pl-badge">${need}</span>` : ""}</button></div>`;
  const body =
    selId && b
      ? plBlockInspHTML(b)
      : PL_TAB === "review"
        ? plReviewInspHTML(date)
        : plDayInspHTML(date);
  return `<div class="card pl-insp${selId ? " has-sel" : ""}" id="${id}">${selId ? "" : tabs}${body}</div>`;
}
/* on a phone a selected block opens in a sheet; the page keeps the day behind it */
const plSheetOn = () =>
  !!(PL_SEL && isMobileTl() && route === "planner" && plannerMode === "day");
execColHTML = function () {
  return plSheetOn()
    ? plInspCard(null, "plInspBg")
    : plInspCard(PL_SEL, "plInsp");
};
function plSheetSync() {
  let root = document.getElementById("plSheet");
  if (!plSheetOn()) {
    if (root) root.remove();
    document.body.classList.remove("pl-sheet-open");
    return;
  }
  const fresh = !root;
  if (!root) {
    root = document.createElement("div");
    root.id = "plSheet";
    document.body.appendChild(root);
  }
  root.innerHTML = `<div class="pl-scrim" data-action="pl-desel" aria-hidden="true"></div><div class="pl-sheet${fresh ? " enter" : ""}" role="dialog" aria-modal="true" aria-label="Block">${plInspCard(PL_SEL, "plInsp")}</div>`;
  document.body.classList.add("pl-sheet-open");
}

/* ---------- week view: real times, deadlines on top, capacity per day ---------- */
const PL_WK_PX = 34; /* px per hour in the week */
function plWkRange(days) {
  let lo = 8 * 60,
    hi = 20 * 60;
  for (const d of days)
    for (const b of plannerBlocks(d)) {
      lo = Math.min(lo, b.start);
      hi = Math.max(hi, b.start + b.dur);
    }
  return [
    Math.max(0, Math.floor(lo / 60) * 60),
    Math.min(24 * 60, Math.ceil(hi / 60) * 60),
  ];
}
function plCapacity() {
  const p = pdPrefs();
  return Math.max(60, p.workEnd - p.workStart);
}
function plMarks(date) {
  const list =
    typeof upcomingCountdowns === "function" ? upcomingCountdowns() : [];
  return list.filter((c) => c.date === date);
}
plannerWeekHTML = function (anchor) {
  const ws = weekStartOf(anchor);
  const days = Array.from({ length: 7 }, (_, i) =>
    dayKey(addDays(parseD(ws), i)),
  );
  const [lo, hi] = plWkRange(days),
    H = ((hi - lo) / 60) * PL_WK_PX,
    cap = plCapacity();
  const hrs = [];
  for (let m = lo; m < hi; m += 60)
    hrs.push(
      `<span style="top:${((m - lo) / 60) * PL_WK_PX}px">${minFmt(m).replace(":00", "")}</span>`,
    );
  const DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return `<div class="card pl-week"><div class="plan-col-head"><h3 class="font-display">Week</h3><span class="sub">${fmtD(days[0])} – ${fmtD(days[6])} · drag a block to another day</span></div>
  <div class="wk-scroll"><div class="wk" style="--wk-h:${H}px">
    <div class="wk-axis" aria-hidden="true"><div class="wk-head-sp"></div><div class="wk-axis-in" style="height:${H}px">${hrs.join("")}</div></div>
    ${days
      .map((d, i) => {
        const bl = plannerBlocks(d),
          planned = bl
            .filter((b) => !b.buffer)
            .reduce((a, b) => a + (+b.dur || 0), 0),
          over = planned > cap,
          marks = plMarks(d),
          rest = typeof isRestDay === "function" && isRestDay(d);
        return `<div class="wk-col${d === dayKey() ? " is-today" : ""}${rest ? " is-rest" : ""}" data-d="${d}">
        <button type="button" class="wk-head" data-action="week-goto" data-v="${d}" aria-label="${fmtD(d)}: ${pvaDur(planned)} planned of ${pvaDur(cap)}">
          <span class="wk-dn">${DN[i]} <b class="mono">${d.slice(8)}</b></span>
          <span class="wk-cap${over ? " over" : ""}"><i style="width:${Math.min(100, Math.round((planned / cap) * 100))}%"></i></span>
          <span class="wk-capt mono${over ? " over" : ""}">${(Math.round((planned / 60) * 10) / 10).toString()}/${Math.round(cap / 60)} h</span>
        </button>
        <div class="wk-marks">${marks.map((c) => `<span class="wk-mark" title="${esc(c.title)}">${esc(c.title)}</span>`).join("")}${rest ? `<span class="wk-mark rest">Rest day</span>` : ""}</div>
        <div class="wk-body" style="height:${H}px">${bl
          .filter((b) => b.start + b.dur > lo && b.start < hi)
          .map((b) => {
            const [bg, bd] = dColor(b.domain),
              top = ((Math.max(b.start, lo) - lo) / 60) * PL_WK_PX,
              h = Math.max(
                16,
                ((Math.min(b.start + b.dur, hi) - Math.max(b.start, lo)) / 60) *
                  PL_WK_PX -
                  2,
              );
            return `<button type="button" class="wk-b${b.done ? " done" : ""}${b.buffer ? " brk" : ""}${h < 30 ? " tiny" : ""}" data-wb="${b.id}" style="top:${top}px;height:${h}px;background:${bg};border-left-color:${bd}" title="${esc(b.title)} · ${pvaRange(b.start, b.start + b.dur)}">
              <span class="wk-bt">${plIcon(b)}${esc(b.title)}</span>${h >= 30 ? `<span class="wk-bm mono">${minFmt(b.start)}</span>` : ""}</button>`;
          })
          .join("")}</div></div>`;
      })
      .join("")}
  </div></div></div>`;
};

/* ---------- month view ---------- */
function plannerMonthHTML(anchor) {
  const a = parseD(anchor),
    first = new Date(a.getFullYear(), a.getMonth(), 1),
    ws = parseD(weekStartOf(dayKey(first)));
  const cap = plCapacity(),
    month = a.getMonth();
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(ws, i),
      k = dayKey(d);
    if (i >= 35 && d.getMonth() !== month) break;
    const bl = plannerBlocks(k).filter((b) => !b.buffer),
      planned = bl.reduce((x, b) => x + (+b.dur || 0), 0);
    const marks = plMarks(k),
      rest = typeof isRestDay === "function" && isRestDay(k);
    const fill = Math.min(100, Math.round((planned / cap) * 100));
    cells.push(`<button type="button" class="mo-d${d.getMonth() !== month ? " out" : ""}${k === dayKey() ? " is-today" : ""}${rest ? " is-rest" : ""}${planned > cap ? " over" : ""}" data-action="week-goto" data-v="${k}" style="--fill:${fill}%" aria-label="${fmtD(k)}${planned ? `, ${pvaDur(planned)} planned` : ""}${marks.length ? ", " + marks.map((c) => c.title).join(", ") : ""}${rest ? ", rest day" : ""}">
      <span class="mo-n mono">${d.getDate()}</span>
      ${marks
        .slice(0, 2)
        .map((c) => `<span class="mo-mark">${esc(c.title)}</span>`)
        .join(
          "",
        )}${marks.length > 2 ? `<span class="mo-more">+${marks.length - 2}</span>` : ""}
      ${rest ? `<span class="mo-rest">Rest</span>` : planned ? `<span class="mo-h mono">${pvaDur(planned)}</span>` : ""}</button>`);
  }
  return `<div class="card pl-month"><div class="plan-col-head"><h3 class="font-display">${a.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h3><span class="sub">shading shows how much of each day is planned</span></div>
    <div class="mo-dn" aria-hidden="true">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<span>${x}</span>`).join("")}</div>
    <div class="mo">${cells.join("")}</div></div>`;
}

/* ---------- the page ---------- */
viewPlanner = function () {
  const t = dayKey(),
    date = planDate();
  if (!["day", "week", "month", "agenda"].includes(plannerMode))
    plannerMode = "day";
  /* once a day is over, the inspector opens on what still needs a decision */
  if (PL_TAB_FOR !== date) {
    PL_TAB_FOR = date;
    PL_TAB = plDayOver(date) && plNeedsDecision(date).length ? "review" : "day";
  }
  const nowMin = fxNowMin();
  const modeSeg = `<div class="seg" role="group" aria-label="Planner view">${["day", "week", "month", "agenda"].map((m) => `<button data-action="pl-mode" data-v="${m}" class="${plannerMode === m ? "sel" : ""}" aria-pressed="${plannerMode === m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join("")}</div>`;
  const unit = { day: "day", week: "week", month: "month", agenda: "day" }[
    plannerMode
  ];
  const label =
    plannerMode === "month"
      ? parseD(date).toLocaleDateString(undefined, {
          month: "short",
          year: "numeric",
        })
      : plannerMode === "week"
        ? `Week of ${fmtD(weekStartOf(date))}`
        : date === t
          ? "Today"
          : fmtD(date);
  let main = "";
  if (plannerMode === "week") main = plannerWeekHTML(date);
  else if (plannerMode === "month") main = plannerMonthHTML(date);
  else if (plannerMode === "agenda") main = plannerAgendaHTML(date);
  else {
    let hours = "";
    for (let h = 0; h < 24; h++)
      hours += `<div class="tl-hour${h < 8 || h >= 18 ? " off" : ""}" style="height:${HOUR_H}px"><span>${h % 12 || 12} ${h >= 12 ? "PM" : "AM"}</span></div>`;
    const zoomSeg = `<div class="seg" role="group" aria-label="Timeline zoom">${Object.keys(
      ZOOMS,
    )
      .map(
        (z) =>
          `<button data-action="pl-zoom" data-v="${z}" class="${plannerZoom === z ? "sel" : ""}" aria-pressed="${plannerZoom === z}" title="Timeline zoom: ${z}">${z[0].toUpperCase() + z.slice(1)}</button>`,
      )
      .join("")}</div>`;
    const p = pdPrefs();
    main = `<div class="card pl-tl-card">
      <div class="plan-col-head tl-card-head"><h3 class="font-display">${UI_I.clock} ${date === t ? "Today" : esc(fmtD(date))}</h3>
        <span class="tl-card-tools">${zoomSeg}${date === t ? `<button class="btn btn-sm" data-action="tl-now" title="Jump to now">${UI_I.focus} Now</button>` : ""}</span></div>
      <div class="tl-heads" aria-hidden="true"><span class="p">Plan</span><span class="a">Actual</span></div>
      <div class="timeline" id="tl" role="list" aria-label="24 hour timeline, plan on the left, what actually happened on the right. Drag on empty time to add a block.">${hours}
        <div class="tl-workhours" style="top:${(p.workStart / 60) * HOUR_H}px;height:${((p.workEnd - p.workStart) / 60) * HOUR_H}px" aria-hidden="true"></div>
        ${date === t ? `<div class="tl-now" style="top:${(nowMin / 60) * HOUR_H}px" aria-hidden="true"><span class="tl-now-t mono">${minFmt(nowMin)}</span></div>` : ""}
        <div id="tlBlocks">${tlInnerHTML(date)}</div>
      </div>
      <p class="sub tl-hint">Drag on empty time to add a block · drag a block to move it, its bottom edge to resize, Alt-drag to copy.</p>
    </div>`;
  }
  setHTML(
    "#view",
    `<div class="pl-page pl-m-${plannerMode}">
  ${viewHead(`Planner`, ``)}
  <div class="pl-toolbar" role="toolbar" aria-label="Planner">
    <div class="pl-zone pl-zone-date">
      <button class="btn btn-sm" data-action="tl-prev" aria-label="Previous ${unit}">←</button>
      <button class="btn btn-sm pl-date-b" data-action="tl-today" title="Back to today">${esc(label)}</button>
      <button class="btn btn-sm" data-action="tl-next" aria-label="Next ${unit}">→</button>
      <input class="input pl-pick" type="date" id="plPick" value="${date}" aria-label="Go to a date"/>
    </div>
    <div class="pl-zone pl-zone-mode">${modeSeg}</div>
    <div class="pl-zone pl-zone-act">
      <span class="menu-wrap"><button class="btn btn-sm" id="plPlanBtn" data-menu aria-haspopup="menu" aria-expanded="false" aria-controls="plPlanMenu">Plan ▾</button>
        <div class="menu" id="plPlanMenu" role="menu" hidden>
          <button class="menu-item" role="menuitem" data-action="pd-open-plan">Plan my day</button>
          ${date === t ? `<button class="menu-item" role="menuitem" data-action="rp-open">Replan rest of today</button>` : ""}
          <button class="menu-item" role="menuitem" data-action="plan-from-tasks">Plan from tasks</button>
          <button class="menu-item" role="menuitem" data-action="move-unfinished">Move unfinished to tomorrow</button>
        </div></span>
      <button class="btn btn-primary btn-sm" data-action="add-block">${UI_I.plus} Add block</button>
    </div>
  </div>
  ${
    plannerMode === "day"
      ? `<div class="pl-grid"><div class="pl-main">${main}</div><aside class="pl-side" id="plSide" aria-label="Inspector"><div id="execCol">${execColHTML()}</div></aside></div>`
      : `<div class="pl-main">${main}</div>`
  }
  </div>`,
  );
  if (plannerMode === "day") {
    const tl = document.getElementById("tl");
    if (tl) {
      /* open scrolled to now (or the first block on another day) */
      const first = plannerBlocks(date)[0];
      const focusMin =
        date === t ? nowMin - 90 : first ? first.start - 60 : 8 * 60;
      requestAnimationFrame(() => {
        tl.scrollTop = Math.max(0, (Math.max(0, focusMin) / 60) * HOUR_H);
      });
    }
  }
};
VIEWS.planner = () => viewPlanner();

/* refresh the inspector with the timeline */
Regions.plannerBlocks = function () {
  const d = planDate();
  setHTML("#tlBlocks", tlInnerHTML(d));
  setHTML("#execCol", execColHTML());
  plSheetSync();
};
{
  const base = Regions.exec;
  Regions.exec = function () {
    base.apply(this, arguments);
    plSheetSync();
  };
  /* leaving the Planner closes the sheet */
  const r = render;
  render = function () {
    const out = r.apply(this, arguments);
    plSheetSync();
    return out;
  };
}

function plSelect(id) {
  PL_SEL = id || null;
  if (PL_SEL) PL_TAB = "day";
  for (const el of document.querySelectorAll(".tl-block")) {
    const on = el.dataset.bl === PL_SEL;
    el.classList.toggle("is-sel", on);
    const tt = el.querySelector(".tt");
    if (tt) tt.setAttribute("aria-pressed", String(on));
  }
  setHTML("#execCol", execColHTML());
  plSheetSync();
  const el = PL_SEL && document.querySelector(`.tl-block[data-bl="${PL_SEL}"]`);
  if (el && !plSheetOn()) el.focus({ preventScroll: true });
}
function plNewBlock(date, start, dur, title, extra) {
  const b = Object.assign(
    {
      id: uid(),
      date,
      title:
        String(title || "")
          .trim()
          .slice(0, 300) || "Block",
      start: plClamp(0, 24 * 60 - PL_SNAP, start),
      dur: plClamp(PL_SNAP, 24 * 60, dur),
      done: false,
      domain: "General",
      taskId: null,
      projectId: null,
      intention: "",
      buffer: false,
      status: "planned",
      actualStart: null,
      actualEnd: null,
      varianceReason: "",
      outcome: "",
      sessionIds: [],
    },
    extra || {},
  );
  if (b.start + b.dur > 24 * 60) b.dur = 24 * 60 - b.start;
  commit("add-block", () => S.timelineBlocks.push(b));
  return b;
}
/* the next free 15-minute slot after now (or 9:00 on another day) that fits */
function plFreeSlot(date, dur) {
  const p = pdPrefs();
  let s =
    date === dayKey()
      ? Math.max(p.workStart, Math.ceil((fxNowMin() + 5) / PL_SNAP) * PL_SNAP)
      : p.workStart;
  const bl = plannerBlocks(date);
  for (let guard = 0; guard < 96; guard++) {
    const clash = bl.find((b) => b.start < s + dur && s < b.start + b.dur);
    if (!clash) return Math.min(s, 24 * 60 - dur);
    s = Math.ceil((clash.start + clash.dur) / PL_SNAP) * PL_SNAP;
  }
  return s;
}
const plTaskDur = (x) => {
  const m = /(\d+(?:\.\d+)?)\s*(h|m)?/i.exec(String(x.estimated || ""));
  if (!m) return 60;
  const v = +m[1] * (String(m[2] || "m").toLowerCase() === "h" ? 60 : 1);
  return plClamp(PL_SNAP, 240, plSnap(v || 60));
};
function plRefresh() {
  Regions.plannerBlocks();
  if (typeof Regions.dashToday === "function" && route === "today")
    Regions.dashToday();
}

Object.assign(Actions, {
  "pl-sel": (el, ds) =>
    plSelect(PL_SEL === ds.id && !isMobileTl() ? null : ds.id),
  "pl-desel": () => plSelect(null),
  "pl-tab": (el, ds) => {
    PL_TAB = ds.v === "review" ? "review" : "day";
    PL_SEL = null;
    setHTML("#execCol", execColHTML());
  },
  "pl-mode": (el, ds) => {
    plannerMode = ds.v;
    PL_SEL = null;
    viewPlanner();
  },
  "pl-icon": (el, ds) => {
    const b = byId(S.timelineBlocks, ds.id);
    if (!b) return;
    commit("block-icon", () => (b.icon = ds.v));
    plRefresh();
  },
  "pl-dup": (el, ds) => {
    const b = byId(S.timelineBlocks, ds.id);
    if (!b) return;
    const s = plFreeSlot(b.date, b.dur);
    const n = plNewBlock(b.date, s, b.dur, b.title, {
      domain: b.domain,
      taskId: b.taskId,
      projectId: b.projectId,
      intention: b.intention,
      buffer: !!b.buffer,
      icon: b.icon,
    });
    PL_SEL = n.id;
    plRefresh();
    toast(`Copied to ${minFmt(s)}`);
  },
  "pl-tmr": (el, ds) => {
    const b = byId(S.timelineBlocks, ds.id);
    if (!b) return;
    const from = { date: b.date, start: b.start, status: b.status };
    commit("block-tomorrow", () => {
      b.date = dayKey(addDays(parseD(b.date), 1));
      b.status = "planned";
    });
    Undo.push("move to tomorrow", () => {
      Object.assign(b, from);
      plRefresh();
    });
    if (PL_SEL === b.id) PL_SEL = null;
    plRefresh();
    toastUndo(`Moved to ${fmtD(b.date)}`);
  },
  "pl-del": (el, ds) => {
    if (PL_SEL === ds.id) PL_SEL = null;
    Actions["bl-del"](el, ds);
    plSelect(null);
  },
  "pl-sched": (el, ds) => {
    const x = byId(S.tasks, ds.id);
    if (!x) return;
    const date = planDate(),
      dur = plTaskDur(x),
      s = plFreeSlot(date, dur);
    const b = plNewBlock(date, s, dur, x.title, {
      taskId: x.id,
      projectId: x.projectId || null,
    });
    PL_SEL = b.id;
    plRefresh();
    toast(`Planned at ${minFmt(s)}`);
  },
  "tl-prev": () => plStep(-1),
  "tl-next": () => plStep(1),
  "tl-today": () => {
    setPlanDate(null);
    PL_SEL = null;
    render();
  },
  "week-goto": (el, ds) => {
    setPlanDate(ds.v);
    plannerMode = "day";
    PL_SEL = null;
    viewPlanner();
  },
});
function plStep(n) {
  const d = parseD(planDate());
  let next;
  if (plannerMode === "week") next = addDays(d, 7 * n);
  else if (plannerMode === "month")
    next = new Date(d.getFullYear(), d.getMonth() + n, 1);
  else next = addDays(d, n);
  setPlanDate(dayKey(next));
  PL_SEL = null;
  render();
}
document.addEventListener("change", (e) => {
  if (
    e.target &&
    e.target.id === "plPick" &&
    /^\d{4}-\d\d-\d\d$/.test(e.target.value)
  ) {
    setPlanDate(e.target.value);
    PL_SEL = null;
    render();
  }
});
document.addEventListener("dblclick", (e) => {
  if (route !== "planner") return;
  const blk = e.target.closest && e.target.closest(".tl-block");
  if (blk && !e.target.closest(".tl-done"))
    Actions["bl-edit"](blk, { id: blk.dataset.bl });
});

/* ---------- pointer: create, move, copy, resize on the day timeline ---------- */
function plTlMin(tl, clientY) {
  const r = tl.getBoundingClientRect();
  return ((clientY - r.top - tl.clientTop + tl.scrollTop) / HOUR_H) * 60;
}
function plGhost(tl, start, dur, cls) {
  const g = document.createElement("div");
  g.className = "tl-ghost " + (cls || "");
  const mob = isMobileTl();
  g.style.left = tlGeom().pl;
  g.style.right = tlGeom().pr;
  tl.querySelector("#tlBlocks").appendChild(g);
  const set = (s, d) => {
    g.style.top = (s / 60) * HOUR_H + "px";
    g.style.height = Math.max(14, (d / 60) * HOUR_H - 2) + "px";
    g.textContent = pvaRange(s, s + d);
  };
  set(start, dur);
  return { el: g, set };
}
function plInlineTitle(tl, start, dur) {
  const g = plGhost(tl, start, dur, "is-new");
  g.el.textContent = "";
  const f = document.createElement("form");
  f.className = "tl-new";
  f.innerHTML = `<input class="input" maxlength="300" autocomplete="off" aria-label="New block from ${minFmt(start)} to ${minFmt(start + dur)}" placeholder="What? ${esc(pvaRange(start, start + dur))} · Enter adds, Esc cancels"/>`;
  g.el.appendChild(f);
  const input = f.querySelector("input");
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const title = String(input.value || "").trim();
    g.el.remove();
    if (!save || !title) return;
    const b = plNewBlock(planDate(), start, dur, title);
    PL_SEL = b.id;
    plRefresh();
    toast(`Added · ${pvaRange(start, start + dur)}`);
  };
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    finish(true);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    }
  });
  const born = Date.now();
  input.addEventListener("blur", () => {
    /* a touch that just made the block can blur it at once (the tap after the touch): keep it open */
    if (Date.now() - born < 600 && !done) {
      setTimeout(() => input.isConnected && input.focus(), 0);
      return;
    }
    setTimeout(() => finish(true), 120);
  });
  input.focus();
}
document.addEventListener("pointerdown", (e) => {
  if (route !== "planner" || plannerMode !== "day" || e.button > 0) return;
  const tl = e.target.closest && e.target.closest("#tl");
  if (!tl || e.target.closest(".tl-new")) return;
  const rs = e.target.closest(".tl-resize");
  const blk = e.target.closest(".tl-block");
  if (blk && e.target.closest("button") && !e.target.closest(".tt"))
    return; /* the done toggle */
  if (e.target.closest(".tl-actual")) return;
  const date = planDate();
  if (rs) return plResize(e, tl, byId(S.timelineBlocks, rs.dataset.rs));
  if (blk)
    return plMove(e, tl, blk, byId(S.timelineBlocks, blk.dataset.bl), e.altKey);
  /* empty time in the plan column: drag to create. A touch first holds still for a moment (a quick drag scrolls) */
  const r = tl.getBoundingClientRect(),
    x = e.clientX - r.left,
    gutter = isMobileTl() ? 48 : 64;
  if (x < gutter || x > r.width * (isMobileTl() ? 0.64 : 0.56)) return;
  if (e.pointerType === "touch") return plTouchHold(e, tl);
  e.preventDefault();
  plDraw(e, tl, false);
});
/* hold ~0.4 s on empty time, then drag down to size it; lifting at once makes 30 minutes */
let PL_TOUCH = null;
document.addEventListener(
  "touchmove",
  (e) => {
    if (PL_TOUCH && PL_TOUCH.on)
      e.preventDefault(); /* drawing, not scrolling */
  },
  { passive: false },
);
function plTouchHold(e, tl) {
  const x0 = e.clientX,
    y0 = e.clientY;
  const st = { on: false, timer: 0 };
  PL_TOUCH = st;
  const cancel = () => {
    clearTimeout(st.timer);
    document.removeEventListener("pointermove", early);
    document.removeEventListener("pointerup", cancel);
    document.removeEventListener("pointercancel", cancel);
    if (PL_TOUCH === st && !st.on) PL_TOUCH = null;
  };
  const early = (ev) => {
    if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8)
      cancel(); /* it is a scroll */
  };
  st.timer = setTimeout(() => {
    document.removeEventListener("pointermove", early);
    document.removeEventListener("pointerup", cancel);
    document.removeEventListener("pointercancel", cancel);
    st.on = true;
    try {
      if (navigator.vibrate) navigator.vibrate(12);
    } catch (err) {
      hwarn("planner.vibrate", err);
    }
    plDraw({ clientY: y0, clientX: x0 }, tl, true, () => {
      st.on = false;
      if (PL_TOUCH === st) PL_TOUCH = null;
    });
  }, 420);
  document.addEventListener("pointermove", early);
  document.addEventListener("pointerup", cancel);
  document.addEventListener("pointercancel", cancel);
}
function plDraw(e, tl, touch, done) {
  const m0 = plClamp(
    0,
    24 * 60 - PL_SNAP,
    Math.floor(plTlMin(tl, e.clientY) / PL_SNAP) * PL_SNAP,
  );
  let s = m0,
    d = PL_SNAP * 2,
    moved = false;
  const g = plGhost(tl, s, d, "is-draw");
  const move = (ev) => {
    const m = plTlMin(tl, ev.clientY);
    if (Math.abs(m - m0) > 4) moved = true;
    const a = plClamp(0, 24 * 60, plSnap(m));
    s = Math.min(m0, a);
    d = Math.max(PL_SNAP, Math.abs(a - m0) || PL_SNAP);
    if (a > m0) d = Math.max(PL_SNAP, a - m0);
    g.set(s, d);
  };
  const up = () => {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", up);
    g.el.remove();
    if (done) done();
    if (!moved) {
      /* a plain click on empty time: back to the day, or a 30-minute block if nothing is selected */
      if (PL_SEL && !touch) {
        plSelect(null);
        return;
      }
      d = PL_SNAP * 2;
    }
    plInlineTitle(tl, s, d);
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up);
}
function plMove(e, tl, blkEl, b, copy) {
  if (!b) return;
  e.preventDefault();
  const viaBtn = !!(e.target.closest && e.target.closest("[data-action]"));
  const y0 = e.clientY,
    s0 = b.start;
  const maxS = 24 * 60 - b.dur;
  let moved = false,
    s = s0,
    ghost = null;
  blkEl.style.transition = "none";
  const move = (ev) => {
    const dy = ev.clientY - y0;
    if (!moved && Math.abs(dy) < 4) return;
    if (!moved) {
      moved = true;
      if (copy) ghost = plGhost(tl, s0, b.dur, "is-copy");
      else blkEl.classList.add("lifting");
    }
    s = plClamp(0, maxS, plSnap(s0 + (dy / HOUR_H) * 60));
    if (ghost) ghost.set(s, b.dur);
    else {
      blkEl.style.transform = `translateY(${((s - s0) / 60) * HOUR_H}px) scale(1.02)`;
      if (typeof plBubble === "function")
        plBubble(blkEl, pvaRange(s, s + b.dur));
    }
  };
  const up = () => {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", up);
    blkEl.style.transition = "";
    blkEl.style.transform = "";
    blkEl.classList.remove("lifting");
    if (typeof plBubble === "function") plBubble(blkEl, null);
    if (ghost) ghost.el.remove();
    if (!moved) {
      if (!viaBtn)
        plSelect(
          PL_SEL === b.id && !isMobileTl() ? null : b.id,
        ); /* the title's click selects by itself */
      return;
    }
    window.__tlDrop =
      Date.now(); /* no slide animation after a drop (js/motion.js) */
    window.__tlSettle = { id: b.id, t: Date.now() };
    if (copy) {
      const n = plNewBlock(b.date, s, b.dur, b.title, {
        domain: b.domain,
        taskId: b.taskId,
        projectId: b.projectId,
        intention: b.intention,
        buffer: !!b.buffer,
        icon: b.icon,
      });
      PL_SEL = n.id;
      plRefresh();
      toast(`Copied to ${minFmt(s)}`);
      return;
    }
    if (s !== s0) {
      commit("block-move", () => (b.start = s));
      Undo.push("move block", () => {
        b.start = s0;
        plRefresh();
      });
      PL_SEL = b.id;
      plRefresh();
      toastUndo(`Moved to ${minFmt(s)}`);
    }
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up);
}
function plResize(e, tl, b) {
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  const y0 = e.clientY,
    d0 = b.dur;
  const el = document.querySelector(`.tl-block[data-bl="${b.id}"]`);
  let d = d0;
  const move = (ev) => {
    d = plClamp(
      PL_SNAP,
      24 * 60 - b.start,
      plSnap(d0 + ((ev.clientY - y0) / HOUR_H) * 60),
    );
    if (el) {
      el.style.height = Math.max(30, (d / 60) * HOUR_H - 6) + "px";
      const tm = el.querySelector(".tm");
      if (tm)
        tm.firstChild.textContent = `${pvaRange(b.start, b.start + d)} · ${d}m`;
      el.classList.add("is-resizing");
      if (typeof plBubble === "function") plBubble(el, pvaDur(d));
    }
  };
  const up = () => {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    if (el) {
      el.classList.remove("is-resizing");
      if (typeof plBubble === "function") plBubble(el, null);
    }
    if (d !== d0) {
      window.__tlDrop = Date.now();
      window.__tlSettle = { id: b.id, t: Date.now() };
      commit("block-resize", () => (b.dur = d));
      Undo.push("resize block", () => {
        b.dur = d0;
        plRefresh();
      });
      PL_SEL = b.id;
      plRefresh();
      toastUndo(`Now ${pvaDur(d)}`);
    }
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
}

/* ---------- tasks dragged onto the timeline ---------- */
document.addEventListener("dragstart", (e) => {
  const li = e.target.closest && e.target.closest(".pl-task");
  if (!li || !e.dataTransfer) return;
  e.dataTransfer.setData("text/habitus-task", li.dataset.task);
  e.dataTransfer.effectAllowed = "copy";
  li.classList.add("dragging");
});
document.addEventListener("dragend", (e) => {
  const li = e.target.closest && e.target.closest(".pl-task");
  if (li) li.classList.remove("dragging");
  const g = document.querySelector(".tl-ghost.is-drop");
  if (g) g.remove();
});
document.addEventListener("dragover", (e) => {
  const tl = e.target.closest && e.target.closest("#tl");
  if (
    !tl ||
    !e.dataTransfer ||
    ![...e.dataTransfer.types].includes("text/habitus-task")
  )
    return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
  const s = plClamp(
    0,
    24 * 60 - 60,
    Math.floor(plTlMin(tl, e.clientY) / PL_SNAP) * PL_SNAP,
  );
  let g = tl.querySelector(".tl-ghost.is-drop");
  if (!g) {
    g = plGhost(tl, s, 60, "is-drop").el;
  }
  g.style.top = (s / 60) * HOUR_H + "px";
  g.style.height = HOUR_H - 2 + "px";
  g.textContent = pvaRange(s, s + 60);
});
document.addEventListener("drop", (e) => {
  const tl = e.target.closest && e.target.closest("#tl");
  if (!tl || !e.dataTransfer) return;
  const id = e.dataTransfer.getData("text/habitus-task");
  if (!id) return;
  e.preventDefault();
  const g = tl.querySelector(".tl-ghost.is-drop");
  if (g) g.remove();
  const x = byId(S.tasks, id);
  if (!x) return;
  const dur = plTaskDur(x),
    s = plClamp(
      0,
      24 * 60 - dur,
      Math.floor(plTlMin(tl, e.clientY) / PL_SNAP) * PL_SNAP,
    );
  const b = plNewBlock(planDate(), s, dur, x.title, {
    taskId: x.id,
    projectId: x.projectId || null,
  });
  PL_SEL = b.id;
  plRefresh();
  toast(`Planned at ${minFmt(s)}`);
});

/* ---------- week: drag a block to another day or time ---------- */
document.addEventListener("pointerdown", (e) => {
  if (route !== "planner" || plannerMode !== "week" || e.button > 0) return;
  const wb = e.target.closest && e.target.closest(".wk-b");
  if (!wb) return;
  const b = byId(S.timelineBlocks, wb.dataset.wb);
  if (!b) return;
  if (e.pointerType !== "touch") e.preventDefault();
  const x0 = e.clientX,
    y0 = e.clientY;
  let moved = false,
    target = null;
  const days = [...document.querySelectorAll(".wk-col")].map(
    (c) => c.dataset.d,
  );
  const [lo] = plWkRange(days);
  const rect0 = wb.getBoundingClientRect();
  const offY = y0 - rect0.top;
  const move = (ev) => {
    if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
    if (!moved) {
      if (ev.pointerType === "touch") return;
      moved = true;
      wb.classList.add("lifting");
    }
    wb.style.transform = `translate(${ev.clientX - x0}px,${ev.clientY - y0}px)`;
    const col = document
      .elementsFromPoint(ev.clientX, ev.clientY)
      .find((el) => el.classList && el.classList.contains("wk-col"));
    for (const c of document.querySelectorAll(".wk-col.drop"))
      if (c !== col) c.classList.remove("drop");
    if (col) {
      col.classList.add("drop");
      const body = col.querySelector(".wk-body").getBoundingClientRect();
      const s = plClamp(
        0,
        24 * 60 - b.dur,
        plSnap(lo + ((ev.clientY - offY - body.top) / PL_WK_PX) * 60),
      );
      target = { date: col.dataset.d, start: s };
    } else target = null;
  };
  const up = () => {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", up);
    for (const c of document.querySelectorAll(".wk-col.drop"))
      c.classList.remove("drop");
    wb.classList.remove("lifting");
    wb.style.transform = "";
    if (!moved) {
      setPlanDate(b.date);
      plannerMode = "day";
      PL_SEL = b.id;
      viewPlanner();
      return;
    }
    if (!target || (target.date === b.date && target.start === b.start)) return;
    const from = { date: b.date, start: b.start };
    commit("block-move", () => Object.assign(b, target));
    Undo.push("move block", () => {
      Object.assign(b, from);
      viewPlanner();
    });
    viewPlanner();
    toastUndo(`Moved to ${fmtD(target.date)}, ${minFmt(target.start)}`);
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up);
});

/* ---------- keys on a selected block ---------- */
document.addEventListener("keydown", (e) => {
  if (route !== "planner" || plannerMode !== "day" || !PL_SEL) return;
  const t = e.target;
  if (
    t &&
    (t.tagName === "INPUT" ||
      t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT" ||
      t.isContentEditable)
  )
    return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (
    ($("#modalRoot") && $("#modalRoot").firstChild) ||
    (typeof Menu !== "undefined" && Menu.el) ||
    $("#cmdk.open")
  )
    return;
  const b = byId(S.timelineBlocks, PL_SEL);
  if (!b) return;
  const k = e.key;
  if (k === "ArrowUp" || k === "ArrowDown") {
    e.preventDefault();
    if (b.logged) return;
    const step = (e.shiftKey ? 60 : PL_SNAP) * (k === "ArrowUp" ? -1 : 1);
    const s = plClamp(0, 24 * 60 - b.dur, b.start + step);
    if (s === b.start) return;
    commit("block-nudge", () => (b.start = s));
    window.__tlDrop = Date.now();
    plRefresh();
    const el = document.querySelector(`.tl-block[data-bl="${b.id}"]`);
    if (el) el.focus({ preventScroll: false });
  } else if (k === "Enter") {
    /* a planned block is something to look at and change; focus is a choice in its panel */
    if (t && t.closest && t.closest("button,a,summary")) return;
    e.preventDefault();
    Actions["bl-edit"](null, { id: b.id });
  } else if (k === "Delete" || k === "Backspace") {
    e.preventDefault();
    Actions["pl-del"](null, { id: b.id });
  } else if (k === "Escape") {
    e.preventDefault();
    plSelect(null);
  } else if (k.toLowerCase() === "e") {
    e.preventDefault();
    Actions["bl-edit"](null, { id: b.id });
  }
});

/* starting focus on a block uses the Focus screen with the block's title and type */
Actions["f-start-block"] = (el, ds) => {
  const b = byId(S.timelineBlocks, ds.id);
  if (!b) return;
  const n = fxNowMin(),
    run = b.date === dayKey() && b.start <= n && n < b.start + b.dur;
  const mins = run ? Math.max(10, b.start + b.dur - n) : b.dur;
  const task = b.taskId ? byId(S.tasks, b.taskId) : null;
  FX_NEXT = {
    intention: b.intention || "",
    steps:
      task && Array.isArray(task.steps)
        ? task.steps.map((s) => ({ t: s.t, done: !!s.done }))
        : [],
    bookId: null,
  };
  go("focus");
  setTimeout(
    () =>
      startFocusSession(fxTypeFor(b.title, b.domain), b.title, mins, {
        blockId: b.id,
        taskId: b.taskId || null,
        projectId: b.projectId || null,
      }),
    160,
  );
};
