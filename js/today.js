"use strict";
/* ================================================================
   v5.19 Today. One question at a glance: what should I do now?
   - The Now card follows the clock: the block running now (with a
     live line and minutes left), else the next block with Start
     early, else today's one thing.
   - At most one notice, and it never contradicts the Now card.
   - Evenings start with the shutdown: the day already listed, a
     journal drafted for you, tomorrow's one thing, Done for today.
   - Rest days are calm. Monday brings last week in a fold.
   - Tasks can wait for "this evening", as in Things 3.
   - The tab title shows the running block; the app icon shows how
     much is due.
================================================================ */
const TD_EVENING = 17 * 60;
const tdNow = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
/* real work blocks for today (breaks are not something to "do") */
function tdBlocks() {
  return todayBlocksSorted(dayKey()).filter((b) => !b.buffer);
}
function tdRunning() {
  const n = tdNow();
  return (
    tdBlocks().find((b) => !b.done && b.start <= n && n < b.start + b.dur) ||
    null
  );
}
function tdNext() {
  const n = tdNow();
  return tdBlocks().find((b) => !b.done && b.start > n) || null;
}
const tdRest = () => typeof isRestDay === "function" && isRestDay(dayKey());
const tdClosed = (d) =>
  Array.isArray(S.dayClosed) && S.dayClosed.includes(d || dayKey());
/* evening: after 17:00 once nothing is running or still to come, and always after 21:00 */
function tdEvening() {
  const n = tdNow();
  if (n >= 21 * 60) return true;
  return n >= TD_EVENING && !tdRunning() && !tdNext();
}
/* the evening list: tasks marked for this evening wait until then */
const tdEveningTasks = () =>
  S.tasks.filter((x) => x.evening && !x.done && x.due === dayKey());

/* ---------- the Now card ---------- */
const tdOneThingBase = oneThingHTML;
/* the old hero drew two chips (applications and the GRE); now it draws one, the nearest */
gaHeroChipHTML = () => "";
greHeroChipHTML = () => (tdRest() ? "" : tdDeadlineChip());
function tdDeadlineChip() {
  /* only the nearest deadline within 7 days: an application, the GRE, or a countdown */
  const list =
    typeof upcomingCountdowns === "function" ? upcomingCountdowns() : [];
  const c = list.find((x) => cdDaysLeft(x.date) <= 7);
  if (!c) return "";
  const n = cdDaysLeft(c.date);
  const route = c.route || (c.app ? "apps" : "");
  return `<button type="button" class="ga-hero-chip td-chip"${route ? ` data-route="${esc(route)}"` : ""}><span aria-hidden="true">${UI_I.clock}</span>${esc(c.title)} ${n === 0 ? "today" : `in ${n} day${n === 1 ? "" : "s"}`}</button>`;
}
function tdOneLine() {
  const one = oneThing(dayKey());
  if (!one)
    return `<p class="td-one sub"><button type="button" class="btn btn-ghost btn-xs" data-action="one-set" data-d="${dayKey()}">${UI_I.target} Name today's one thing</button></p>`;
  return `<p class="td-one${one.done ? " is-done" : ""}"><span class="td-one-k">${one.done ? UI_I.check : UI_I.target} Today's one thing</span> ${esc(one.title)}</p>`;
}
function tdLeft(b) {
  return Math.max(0, b.start + b.dur - tdNow());
}
function tdPct(b) {
  return Math.max(
    0,
    Math.min(100, Math.round(((tdNow() - b.start) / Math.max(1, b.dur)) * 100)),
  );
}
function tdFocusOn(b) {
  return (
    typeof FOCUS !== "undefined" &&
    FOCUS &&
    FOCUS.link &&
    FOCUS.link.blockId === b.id
  );
}
function tdThen(after) {
  const n = tdBlocks().find((b) => !b.done && b.start >= after);
  return n
    ? `<p class="then">Then: ${esc(n.title)} · ${minFmt(n.start)}</p>`
    : "";
}
function tdRunningCard(b) {
  const left = tdLeft(b),
    focusing = tdFocusOn(b),
    late = !focusing && b.actualStart == null && tdNow() - b.start >= 15;
  return `<div class="card hero-card one-thing now-card is-running" data-now="run:${b.id}">
    <div class="eyebrow"><span class="nc-dot" aria-hidden="true"></span>Now <span class="nc-win mono">${minFmt(b.start)}–${minFmt(b.start + b.dur)}</span></div>
    <h2 class="font-display">${esc(b.title)}</h2>
    <div class="nc-live" role="progressbar" aria-label="How far into this block" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${tdPct(b)}"><i data-nc-bar style="width:${tdPct(b)}%"></i></div>
    <p class="nc-left"><b class="mono" data-nc-left>${left}</b> min left${focusing ? " · you're in focus" : late ? " · not started yet" : ""}</p>
    ${tdThen(b.start + b.dur)}
    ${tdOneLine()}${tdRest() ? "" : tdDeadlineChip()}
    <div class="head-actions">${
      focusing
        ? `<button class="btn btn-primary" data-route="focus">${UI_I.focus} Back to focus</button>`
        : `<button class="btn btn-primary" data-action="td-start" data-id="${b.id}">${UI_I.play} Start focus</button>`
    }
      <button class="btn btn-ghost btn-sm" data-action="bl-done" data-id="${b.id}">Mark done</button>
      <button class="btn btn-ghost btn-sm" data-action="bl-edit" data-id="${b.id}">Details</button></div></div>`;
}
function tdNextCard(b) {
  const inMin = b.start - tdNow();
  const when =
    inMin >= 60 ? `starts at ${minFmt(b.start)}` : `starts in ${inMin} min`;
  return `<div class="card hero-card one-thing now-card is-next" data-now="next:${b.id}">
    <div class="eyebrow">Next · ${when}</div>
    <h2 class="font-display">${esc(b.title)}</h2>
    <p class="then mono">${minFmt(b.start)}–${minFmt(b.start + b.dur)}</p>
    ${tdThen(b.start + b.dur)}
    ${tdOneLine()}${tdRest() ? "" : tdDeadlineChip()}
    <div class="head-actions"><button class="btn btn-primary" data-action="td-start" data-id="${b.id}">${UI_I.play} Start early</button>
      <button class="btn btn-ghost btn-sm" data-action="bl-edit" data-id="${b.id}">Details</button></div></div>`;
}
function tdClosedCard() {
  const tm = oneThing(dayKey(addDays(new Date(), 1)));
  return `<div class="card hero-card one-thing now-card is-closed" data-now="closed">
    <div class="eyebrow">${UI_I.moon} Day closed</div>
    <h2 class="font-display">Rest well.</h2>
    <p class="then">${tm ? `Tomorrow's one thing: ${esc(tm.title)}` : "Tomorrow's one thing isn't named yet."}</p>
    <div class="head-actions"><button class="btn btn-ghost btn-sm" data-action="td-reopen">Reopen today</button>${
      tm
        ? ""
        : `<button class="btn btn-sm" data-action="one-set" data-d="${dayKey(addDays(new Date(), 1))}">Name tomorrow's one thing</button>`
    }</div></div>`;
}
function tdRestCard() {
  return `<div class="card hero-card one-thing now-card is-rest" data-now="rest">
    <div class="eyebrow">${UI_I.coffee} Rest day</div>
    <h2 class="font-display">Nothing is due from you today.</h2>
    <p class="then">Habits if you like, one optional reading, and real rest.</p>
    <div class="head-actions"><button class="btn btn-ghost btn-sm" data-route="reading">Open reading</button></div></div>`;
}
/* the Now card replaces the old hero everywhere it was drawn */
oneThingHTML = function () {
  if (tdClosed()) return tdClosedCard();
  if (tdRest() && !tdRunning()) return tdRestCard();
  const run = tdRunning();
  if (run) return tdRunningCard(run);
  const next = tdNext();
  if (next) return tdNextCard(next);
  return tdOneThingBase();
};
const tdNowKey = () => {
  if (tdClosed()) return "closed";
  if (tdEvening() && !tdRest()) return "evening";
  if (tdRest() && !tdRunning()) return "rest";
  const r = tdRunning();
  if (r) return "run:" + r.id + (tdFocusOn(r) ? ":f" : "");
  const n = tdNext();
  return n ? "next:" + n.id : "one";
};

/* ---------- one notice at most ---------- */
function tdMissed() {
  const t = dayKey();
  if (typeof pvaActuals !== "function") return null;
  const acts = pvaActuals(t);
  return (
    plannerBlocks(t).find(
      (b) =>
        !b.buffer && !b.fixed && !b.done && pvaStatus(b, t, acts) === "missed",
    ) || null
  );
}
function tdOverloadMin() {
  const p = pdPrefs(),
    work = Math.max(1, p.workEnd - p.workStart);
  const sched = todayBlocksSorted(dayKey()).reduce(
    (a, b) => a + (+b.dur || 0),
    0,
  );
  return sched - work;
}
function tdNotice(icon, title, text, action) {
  return `<div class="card td-notice" role="note"><span class="td-ni" aria-hidden="true">${icon}</span><div class="td-nt"><b>${title}</b><span class="sub">${text}</span></div>${action}</div>`;
}
function tdNoticeHTML() {
  if (tdClosed() || tdRest()) return "";
  const t = dayKey(),
    hl = typeof pdHighlight === "function" ? pdHighlight(t) : null;
  if (!(hl && hl.planned) && new Date().getHours() < 14 && !tdBlocks().length)
    return tdNotice(
      UI_I.sunrise,
      "Plan your day",
      "Yesterday, today's work, one thing, then a realistic plan in blocks. About 3 minutes.",
      `<button class="btn btn-sm" data-action="pd-open">Plan my day</button>`,
    );
  const m = tdMissed();
  if (m)
    return tdNotice(
      UI_I.clock,
      `Your ${minFmt(m.start)} block was missed`,
      `${esc(m.title)}. Fit the rest of today around what is fixed?`,
      `<button class="btn btn-sm" data-action="rp-open">Replan rest of today</button>`,
    );
  const over = tdOverloadMin();
  if (over > 30)
    return tdNotice(
      UI_I.clock,
      `Today holds ${pvaDur(over)} more than your working hours`,
      "Move something to tomorrow before it moves itself.",
      `<button class="btn btn-sm" data-route="planner">Open the Planner</button>`,
    );
  return typeof insOverworkHTML === "function" ? insOverworkHTML() : "";
}

/* ---------- the plan strip: progress only on the running block ---------- */
function tdPlanHTML() {
  const blocks = todayBlocksSorted(dayKey());
  if (!blocks.length)
    return emptyHTML(
      UI_I.calendar,
      "Nothing planned today. Open the Planner and give the day a shape.",
    );
  const n = tdNow();
  return `<ol class="td-plan">${blocks
    .map((b) => {
      const run = !b.done && b.start <= n && n < b.start + b.dur,
        past = b.start + b.dur <= n;
      const st = b.done ? "done" : run ? "run" : past ? "past" : "later";
      const label = b.done
        ? "done"
        : run
          ? "now"
          : past
            ? b.actualStart != null
              ? "worked"
              : "missed"
            : "";
      return `<li class="td-row is-${st}${b.buffer ? " is-break" : ""}"><span class="td-t mono">${minFmt(b.start)}</span>
        <span class="td-m" aria-hidden="true">${b.done ? UI_I.check : ""}</span>
        <span class="td-n">${b.buffer ? UI_I.coffee + " " : ""}${esc(b.title)}<small class="mono"> ${pvaDur(b.dur)}</small></span>
        ${label ? `<span class="td-s">${label}</span>` : ""}
        ${run ? `<i class="td-bar" aria-hidden="true"><i data-nc-bar style="width:${tdPct(b)}%"></i></i>` : ""}</li>`;
    })
    .join("")}</ol>`;
}

/* ---------- Due today, with This evening ---------- */
const tdDueToday = () =>
  S.tasks.filter((x) => x.due === dayKey() && !x.evening);
todayTasksHTML = function () {
  return (
    tdDueToday().map(taskRow).join("") ||
    emptyHTML(UI_I.coffee, "No tasks due today.")
  );
};
function tdEveHTML() {
  const ev = tdEveningTasks();
  if (!ev.length) return "";
  return tdEvening()
    ? `<div class="td-eve"><h4>${UI_I.moon} This evening</h4>${ev.map(taskRow).join("")}</div>`
    : `<details class="td-eve"><summary>${UI_I.moon} ${ev.length} waiting for this evening</summary>${ev.map(taskRow).join("")}</details>`;
}
const tdDueCount = () => {
  const n = tdDueToday().length;
  return n ? n + (n === 1 ? " task" : " tasks") : "nothing due";
};
dashTodayHTML = function () {
  const dq = dueReviewCount(),
    eve = tdEvening(),
    evBox = `<div id="tdEve">${tdEveHTML()}</div>`;
  return `<div class="card"><div class="plan-col-head"><h3>Due today</h3><span class="sub" id="tdDueN">${tdDueCount()}</span></div>
      <form id="quickAdd" class="today-add"><input class="input" name="title" placeholder="Add a task…" autocomplete="off" aria-label="Quick add a task" aria-describedby="quickAddHint"/><button class="btn" type="submit">Add</button></form>
      <div class="qa-hint sub" id="quickAddHint" aria-live="polite">Try: “Call lab tomorrow !high” or “Read paper tonight”</div>
      ${dq ? `<button class="btn btn-ghost btn-sm" data-route="learn/review" style="margin-bottom:.7rem">${UI_I.grad} ${dq} review${dq > 1 ? "s" : ""} due</button>` : ""}
      ${eve ? evBox : ""}
      <div id="dashTodayTasks">${todayTasksHTML()}</div>
      ${eve ? "" : evBox}</div>`;
};
/* adding or ticking a task also refreshes the evening list and the count */
{
  const base = Regions.tasks;
  Regions.tasks = function () {
    base.apply(this, arguments);
    const box = document.getElementById("tdEve");
    if (box) {
      const open = !!box.querySelector("details[open]");
      box.innerHTML = tdEveHTML();
      const d = box.querySelector("details");
      if (d && open) d.open = true;
    }
    const n = document.getElementById("tdDueN");
    if (n) n.textContent = tdDueCount();
  };
}

/* ---------- the evening shutdown ---------- */
function tdDayFacts() {
  const t = dayKey();
  const sess = S.focusSessions.filter((s) => s.date === t);
  const min = sess.reduce((a, s) => a + (+s.minutes || 0), 0);
  const bySubj = {};
  for (const s of sess) {
    const b = s.blockId ? byId(S.timelineBlocks, s.blockId) : null,
      k = (b && b.title) || s.subject || s.type || "Focus";
    bySubj[k] = (bySubj[k] || 0) + (+s.minutes || 0);
  }
  const done = S.tasks
    .filter((x) => x.done && x.doneDate === t)
    .map((x) => x.title);
  const blocks = tdBlocks()
    .filter((b) => b.done)
    .map((b) => b.title);
  return { sess, min, bySubj, done, blocks };
}
function tdJournalDraft() {
  const f = tdDayFacts(),
    parts = [];
  if (f.min)
    parts.push(
      `Focused ${pvaDur(f.min)} in ${f.sess.length} session${f.sess.length === 1 ? "" : "s"}: ${Object.entries(
        f.bySubj,
      )
        .map(([k, v]) => `${k} (${pvaDur(v)})`)
        .join(", ")}.`,
    );
  const fin = [...new Set(f.done.concat(f.blocks))];
  if (fin.length) parts.push(`Finished: ${fin.join("; ")}.`);
  const one = oneThing(dayKey());
  if (one)
    parts.push(
      one.done
        ? `Today's one thing is done: ${one.title}.`
        : `Today's one thing is still open: ${one.title}.`,
    );
  return parts.join("\n");
}
function tdOneOpen() {
  const one = oneThing(dayKey());
  if (!one) return "";
  if (one.done)
    return `<span class="sub">${UI_I.check} Today's one thing is done: ${esc(one.title)}</span>`;
  const start = one.taskId
    ? `data-action="f-start-task" data-id="${one.taskId}"`
    : `data-action="one-focus"`;
  return `<span class="sub">Today's one thing is still open: ${esc(one.title)} <button class="btn btn-ghost btn-xs" ${start}>${UI_I.play} Start focus</button> <button class="btn btn-ghost btn-xs" data-action="one-done">Mark done</button></span>`;
}
function tdShutdownHTML() {
  const t = dayKey(),
    f = tdDayFacts(),
    j = S.journalEntries.find((x) => x.date === t),
    tm = oneThing(dayKey(addDays(new Date(), 1)));
  const fin = [...new Set(f.done.concat(f.blocks))];
  return `<div class="card td-shut" id="tdShut"><div class="plan-col-head"><h3>${UI_I.moon} Shutdown</h3><span class="sub">close the day cleanly</span></div>
    <ol class="td-steps">
      <li><b>The day</b><span class="sub">${f.min ? `${pvaDur(f.min)} of focus in ${f.sess.length} session${f.sess.length === 1 ? "" : "s"}` : "No focus logged today"}${fin.length ? ` · ${fin.length} finished` : ""}</span>${tdOneOpen()}</li>
      <li><b>Journal</b>${
        j && (j.accomplished || j.well || j.lessons)
          ? `<span class="sub">${UI_I.check} Written. <button class="btn btn-ghost btn-xs" data-route="journal">Open</button></span>`
          : `<label class="sr-only" for="tdDraft">Journal draft</label><textarea class="input" id="tdDraft" rows="3">${esc(tdJournalDraft())}</textarea>
             <span class="sub">Drafted from your day. Add what it meant, then save.</span><button class="btn btn-sm" data-action="td-journal">Save to journal</button>`
      }</li>
      <li><b>Tomorrow's one thing</b>${
        tm
          ? `<span class="sub">${UI_I.check} ${esc(tm.title)}</span>`
          : `<button class="btn btn-sm" data-action="one-set" data-d="${dayKey(addDays(new Date(), 1))}">Name it</button>`
      }</li></ol>
    <div class="head-actions"><button class="btn btn-primary" data-action="td-close">${UI_I.check} Done for today</button><button class="btn btn-ghost btn-sm" data-route="planner">Plan tomorrow</button></div></div>`;
}

/* ---------- the rail ---------- */
function tdDeadlinesHTML() {
  const list = (
    typeof upcomingCountdowns === "function" ? upcomingCountdowns() : []
  ).slice(0, 3);
  const ga =
    typeof gaDue === "function"
      ? gaDue()
          .filter((x) => x.kind !== "deadline")
          .slice(0, 2)
      : [];
  return `<div class="card quiet td-deadlines" id="tdDeadlines"><div class="plan-col-head"><h3>Deadlines</h3><button class="btn btn-ghost btn-xs" data-route="apps">Applications</button></div>
    ${
      list.length
        ? `<ul class="td-dl">${list
            .map((c) => {
              const n = cdDaysLeft(c.date),
                route = c.route || (c.app ? "apps" : "");
              return `<li><b class="mono${n <= 3 ? " soon" : ""}">${n === 0 ? "Today" : n}</b><span class="td-dl-u">${n === 0 ? "" : n === 1 ? "day" : "days"}</span>
              <span class="td-dl-t">${route ? `<button type="button" class="td-dl-a" data-route="${esc(route)}">${esc(c.title)}</button>` : esc(c.title)}<small>${esc(fmtD(c.date))}</small></span></li>`;
            })
            .join("")}</ul>`
        : `<p class="sub">No deadlines ahead.</p>`
    }
    ${ga.length ? `<ul class="ga-due-list">${ga.map(gaDueRow).join("")}</ul>` : ""}
    <details class="td-cd-add"><summary>Add a countdown</summary><form class="rd-cd-form" id="rdCdForm"><input class="input" id="rdCdTitle" maxlength="60" placeholder="e.g. Conference talk" aria-label="Countdown name"><input class="input" type="date" id="rdCdDate" aria-label="Countdown date"><button class="btn btn-sm" type="submit">Add</button></form></details></div>`;
}
function tdSoFarHTML() {
  const q = typeof fqScore === "function" ? fqScore(dayKey()) : null;
  const f = tdDayFacts();
  return `<div class="card quiet td-sofar"><div class="plan-col-head"><h3>Today so far</h3><button class="btn btn-ghost btn-xs" data-action="ins-go" data-route="insights">Patterns</button></div>
    <div class="kv"><span class="k">Focus</span><span class="mono">${f.min ? pvaDur(f.min) : "0 min"} · ${f.sess.length} session${f.sess.length === 1 ? "" : "s"}</span></div>
    ${+S.deepWorkGoal && typeof fxWeekMin === "function" ? `<div class="kv"><span class="k">This week</span><span class="mono">${fxHours(fxWeekMin()).replace(" h", "")} of ${+S.deepWorkGoal} h</span></div>` : ""}
    <div class="kv"><span class="k">Focus quality</span><span class="mono">${q == null ? "after 30 min" : `${q} · ${esc(fqLabel(q))}`}</span></div>
    <div id="todayRisk">${atRiskHTML()}</div>
    <details class="td-align"><summary>Daily alignment</summary>${alignMiniHTML()}</details></div>`;
}
function tdStudyHTML() {
  const q = typeof quantumTodayHTML === "function" ? quantumTodayHTML() : "",
    g = typeof greTodayHTML === "function" ? greTodayHTML() : "";
  /* the daily drill stays one press away, on a phone too */
  return g || q ? `<div class="td-study">${g}${q}</div>` : "";
}

/* ---------- the page ---------- */
viewToday = function () {
  const t = dayKey(),
    rest = tdRest(),
    eve = tdEvening(),
    closed = tdClosed();
  const qOn = S.showQuote !== false,
    i = physQuoteIdx(),
    Q = PHYS_QUOTES[i];
  const dow = new Date().getDay(),
    hr = new Date().getHours();
  const week =
    (dow === 1 || (dow === 0 && hr >= 17)) && typeof wkCardHTML === "function";
  const lastWeek =
    dow === 1
      ? dayKey(addDays(parseD(wkMonday(t)), -7))
      : week
        ? wkMonday(t)
        : null;
  const wide =
    typeof matchMedia !== "function" ||
    matchMedia("(min-width: 761px)").matches;
  setHTML(
    "#view",
    `<div class="stack today td">
  <div class="today-head">${viewHead(
    esc(greeting()),
    `${fmtDT(t)}${S.identity ? ` · ${esc(S.identity)}` : ""}${
      qOn
        ? `<br><span class="today-quote" id="physQuote" data-qidx="${i}" title="${esc(Q[0] + " — " + Q[1])}"><span class="pq-text">${esc(Q[0])}</span> <span class="pq-by">&mdash; ${esc(Q[1])}</span></span>`
        : ""
    }`,
    `<button class="btn" data-action="add-task">${UI_I.plus} New task</button>`,
  )}</div>
  ${eve && !closed && !rest ? tdShutdownHTML() : oneThingHTML()}
  ${eve ? "" : tdNoticeHTML()}
  <div class="today-grid">
    <div class="today-main">
      ${
        rest
          ? ""
          : `<div class="card td-plan-card"><div class="plan-col-head"><h3>Today's plan</h3><button class="btn btn-ghost btn-xs" data-route="planner">Open planner</button></div>
        <div id="todayPA">${tdPlanHTML()}</div></div>`
      }
      ${week ? `<details class="card td-week"><summary>${UI_I.chart} ${dow === 1 ? "Last week" : "This week"} in review, and this week's top 3</summary>${wkCardHTML(true, lastWeek)}<button class="btn btn-sm" data-route="review">Set this week's top 3</button></details>` : ""}
      ${rest ? "" : `<div id="dashToday" class="td-due">${dashTodayHTML()}</div>`}
      <div id="todayHabits" class="td-habits">${habitsTodayHTML()}</div>
      <div class="card td-sess" id="todaySess">${todaySessHTML()}</div>
    </div>
    <aside class="today-rail" aria-label="Day details">
      ${rest ? "" : tdStudyHTML()}
      <details class="td-more"${wide ? " open" : ""}><summary>More about today</summary><div class="td-more-in">
      ${rest ? "" : tdDeadlinesHTML()}
      ${rest ? "" : `<div class="card quiet"><div class="plan-col-head"><h3>Capacity</h3><span class="sub">working hours</span></div><div id="todayCap">${capacityHTML()}</div></div>`}
      <div class="card quiet"><div class="plan-col-head"><h3>Tomorrow</h3><button class="btn btn-ghost btn-xs" data-route="planner">Plan</button></div><div id="tmPrev">${tomorrowPreviewHTML()}</div></div>
      ${tdSoFarHTML()}
      </div></details>
    </aside>
  </div></div>`,
  );
  tdPresence();
};

/* ---------- live: the Now card, the plan line, the tab title and the badge ---------- */
let TD_KEY = null;
function tdTick() {
  if (typeof S === "undefined" || !S) return;
  tdPresence();
  if (route !== "today") return;
  const key = tdNowKey(),
    h = document.querySelector("#view .one-thing");
  if (TD_KEY && key !== TD_KEY && (key === "evening" || TD_KEY === "evening")) {
    render();
  } else if (h && TD_KEY && key !== TD_KEY) {
    /* a block ended or began: the card cross-fades to what is now */
    const w = document.createElement("div");
    w.innerHTML = oneThingHTML();
    const fresh = w.firstElementChild;
    h.replaceWith(fresh);
    if (
      document.documentElement.dataset.motionEffective !== "reduced" &&
      fresh.animate
    )
      fresh.animate(
        [
          { opacity: 0, transform: "translateY(4px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220, easing: "cubic-bezier(.16,1,.3,1)" },
      );
    const pa = document.getElementById("todayPA");
    if (pa) pa.innerHTML = tdPlanHTML();
  } else {
    const r = tdRunning();
    if (r) {
      $$("[data-nc-bar]").forEach((el) => (el.style.width = tdPct(r) + "%"));
      $$("[data-nc-left]").forEach((el) => (el.textContent = tdLeft(r)));
      const bar = document.querySelector(".nc-live");
      if (bar) bar.setAttribute("aria-valuenow", tdPct(r));
    }
  }
  TD_KEY = key;
}
const TD_TITLE = "Habitus OS — Research Command Center";
function tdPresence() {
  try {
    const focusing = typeof FOCUS !== "undefined" && FOCUS;
    if (!focusing) {
      const r = tdRunning();
      const title =
        r && !tdClosed()
          ? `${tdLeft(r)} min · ${r.title} — Habitus OS`
          : TD_TITLE;
      if (
        document.title !== title &&
        (document.title === TD_TITLE || / — Habitus OS$/.test(document.title))
      )
        document.title = title;
    }
    const due = S.tasks.filter(
      (x) => !x.done && x.due && x.due <= dayKey(),
    ).length;
    if (navigator.setAppBadge)
      (due ? navigator.setAppBadge(due) : navigator.clearAppBadge()).catch(
        () => {},
      );
  } catch (e) {
    hwarn("today.presence", e);
  }
}
setInterval(tdTick, 20000);
{
  const base = render;
  render = function () {
    base.apply(this, arguments);
    if (route === "today") TD_KEY = tdNowKey();
  };
}

/* a countdown added from the Deadlines card shows up there at once (reading.js saves it first) */
document.addEventListener("submit", (e) => {
  if (!e.target || e.target.id !== "rdCdForm") return;
  setTimeout(() => {
    const c = document.getElementById("tdDeadlines");
    if (c) c.outerHTML = tdDeadlinesHTML();
  }, 0);
});

Object.assign(Actions, {
  "td-start": (el, ds) => {
    const b = byId(S.timelineBlocks, ds.id);
    if (!b) return;
    /* a running block starts with the time it has left; the next block starts with its full length */
    const n = tdNow(),
      mins = b.start <= n ? Math.max(10, b.start + b.dur - n) : b.dur;
    go("focus");
    setTimeout(
      () =>
        startFocusSession("Deep Work", b.domain || "General", mins, {
          blockId: b.id,
          projectId: b.projectId || null,
        }),
      160,
    );
  },
  "td-journal": () => {
    const box = $("#tdDraft"),
      text = box ? String(box.value || "").trim() : "";
    if (!text) {
      toast("Write a line first");
      return;
    }
    const t = dayKey();
    commit("td-journal", () => {
      const ex = S.journalEntries.find((j) => j.date === t);
      if (ex)
        ex.accomplished = ex.accomplished
          ? ex.accomplished + "\n" + text
          : text;
      else
        S.journalEntries.push({
          id: uid(),
          date: t,
          accomplished: text,
          well: "",
          lessons: "",
        });
    });
    const s = $("#tdShut");
    if (s) s.outerHTML = tdShutdownHTML();
    toast("Saved to your journal");
  },
  "td-close": () => {
    const t = dayKey();
    commit("td-close", () => {
      if (!Array.isArray(S.dayClosed)) S.dayClosed = [];
      if (!S.dayClosed.includes(t)) S.dayClosed.push(t);
      S.dayClosed = S.dayClosed.slice(-60);
    });
    render();
    const h = document.querySelector("#view .one-thing");
    if (h && document.documentElement.dataset.motionEffective !== "reduced") {
      h.classList.remove("ring");
      void h.offsetWidth;
      h.classList.add("ring");
    }
    toast("Day closed. Rest well.");
  },
  "td-reopen": () => {
    const t = dayKey();
    commit("td-reopen", () => {
      S.dayClosed = (S.dayClosed || []).filter((d) => d !== t);
    });
    render();
  },
});
