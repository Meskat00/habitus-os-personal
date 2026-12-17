"use strict";
/* ================================================================
   v5.20 Focus. Start in two presses, three buttons while it runs,
   ten seconds to close.
   - Start sheet (F or the Focus button, from any page): what, an
     optional intention line, a length, then Enter. The session type
     follows from what you pick.
   - The running screen: your flip clock inside a thin progress ring
     (accent, cyan in the last 5 minutes), the task, the intention, up
     to three next steps, and Pause (Space), Done (D), Distraction (X).
     Everything else sits in one ⋯ menu. Q parks a thought in the Inbox.
   - Stay in flow: overtime counts up in muted digits; +10 min is one
     press.
   - Close-out: the total, quality in one tap, one reflection line,
     pages for reading; Enter saves and it lands on its plan block.
   - Flow guard: Habitus holds its own reminders until the session ends.
   - Weekly deep-work goal on the Focus page.
================================================================ */
const FX_ICO = {
  pause:
    '<svg class="ui-ico" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  back: '<svg class="ui-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  done: '<svg class="ui-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
};
const FX_LENS = [25, 50, 90];
const FX_LATE = 5 * 60; /* the ring turns cyan for the last five minutes */

/* ---------- what you can focus on ---------- */
const fxNowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
/* the session type follows from what you picked */
function fxTypeFor(text, domain) {
  const d = String(domain || "").toLowerCase();
  const byDomain = {
    study: "Study",
    research: "Research",
    reading: "Reading",
    coding: "Coding",
    content: "Content",
  };
  if (byDomain[d]) return byDomain[d];
  const t = String(text || "").toLowerCase();
  if (
    /\b(gre|drill|exam|lecture|problem set|homework|revise|revision|flashcards?|study)\b/.test(
      t,
    )
  )
    return "Study";
  if (/\b(read|reading|chapter|paper|book|article)\b/.test(t)) return "Reading";
  if (/\b(code|coding|script|debug|python|program)\b/.test(t)) return "Coding";
  if (/\b(manim|video|edit|script for|thumbnail|content|post)\b/.test(t))
    return "Content";
  if (
    /\b(castep|dft|simulation|research|experiment|calculation|qubit)\b/.test(t)
  )
    return "Research";
  return "Deep Work";
}
function fxOptions() {
  const t = dayKey(),
    n = fxNowMin(),
    out = [];
  for (const b of todayBlocksSorted(t)) {
    if (b.buffer || b.done || b.logged || b.start + b.dur <= n) continue;
    const run = b.start <= n;
    out.push({
      key: "b:" + b.id,
      group: "Today's plan",
      label: `${minFmt(b.start)} · ${b.title}${run ? " (now)" : ""}`,
      title: b.title,
      type: fxTypeFor(b.title, b.domain),
      link: {
        blockId: b.id,
        taskId: b.taskId || null,
        projectId: b.projectId || null,
      },
      rest: run ? b.start + b.dur - n : 0,
      dur: b.dur,
    });
  }
  const one = oneThing(t);
  const tasks = S.tasks
    .filter((x) => !x.done)
    .sort((a, b) => {
      const w = (x) =>
        one && one.taskId === x.id
          ? 0
          : x.due && x.due <= t
            ? 1
            : x.due
              ? 2
              : 3;
      return (
        w(a) - w(b) || String(a.due || "9").localeCompare(String(b.due || "9"))
      );
    })
    .slice(0, 40);
  for (const x of tasks)
    out.push({
      key: "t:" + x.id,
      group: "Tasks",
      label: x.title,
      title: x.title,
      type: fxTypeFor(x.title),
      link: {
        taskId: x.id,
        projectId: x.projectId || null,
        goalId: x.goalId || null,
      },
    });
  for (const b of (S.books || [])
    .filter((b) => b.status === "reading")
    .slice(0, 12))
    out.push({
      key: "k:" + b.id,
      group: "Reading",
      label: b.title,
      title: b.title,
      type: "Reading",
      link: {},
      bookId: b.id,
    });
  return out;
}
/* filled in from the Now card: the running block, the next one soon, today's one thing, then what is due */
function fxDefaultKey(opts) {
  const n = fxNowMin();
  const run = opts.find((o) => o.rest);
  if (run) return run.key;
  const next = opts.find(
    (o) =>
      o.key.startsWith("b:") &&
      byId(S.timelineBlocks, o.key.slice(2)).start - n <= 60,
  );
  if (next) return next.key;
  const one = oneThing(dayKey());
  if (
    one &&
    !one.done &&
    one.taskId &&
    opts.some((o) => o.key === "t:" + one.taskId)
  )
    return "t:" + one.taskId;
  const due = opts.find(
    (o) =>
      o.key.startsWith("t:") && byId(S.tasks, o.key.slice(2)).due === dayKey(),
  );
  return due ? due.key : opts.length ? opts[0].key : "other";
}
/* the intention repeats the last one for the same task or block, as Session does */
function fxLastIntention(o) {
  if (!o) return "";
  const lk = o.link || {};
  for (let i = S.focusSessions.length - 1; i >= 0; i--) {
    const s = S.focusSessions[i];
    if (!s.intention) continue;
    if (
      (lk.taskId && s.taskId === lk.taskId) ||
      (lk.blockId && s.blockId === lk.blockId) ||
      (!lk.taskId && !lk.blockId && s.subject === o.title)
    )
      return s.intention;
  }
  return "";
}
const fxLenPref = () => {
  const v = S.focusLen;
  return v === "block" || FX_LENS.includes(+v) ? v : 50;
};

/* ---------- the start form (a sheet anywhere, inline on the Focus page) ---------- */
let FX_OPTS = [];
function fxLenChips(o, pick) {
  const rest = o && o.rest >= 10 ? o.rest : 0;
  let cur = pick;
  if (cur === "block" && !rest) cur = 50;
  const chips = FX_LENS.map((m) => [String(m), `${m} min`]);
  if (rest) chips.push(["block", `Rest of block · ${rest} min`]);
  return chips
    .map(
      ([v, l]) =>
        `<button type="button" class="fx-len${String(cur) === v ? " on" : ""}" role="radio" aria-checked="${String(cur) === v}" data-action="fx-len" data-v="${v}">${esc(l)}</button>`,
    )
    .join("");
}
function fxFormHTML(inline) {
  FX_OPTS = fxOptions();
  const def = fxDefaultKey(FX_OPTS),
    o = FX_OPTS.find((x) => x.key === def) || null;
  const groups = [...new Set(FX_OPTS.map((x) => x.group))];
  const len = fxLenPref();
  const lenNow = len === "block" && !(o && o.rest >= 10) ? 50 : len;
  return `<div class="fx-form${inline ? " is-inline" : ""}" id="fxForm">
    <label class="f" for="fxWhat">What</label>
    <select class="input" id="fxWhat" name="what" aria-describedby="fxType">
      ${groups
        .map(
          (g) =>
            `<optgroup label="${esc(g)}">${FX_OPTS.filter((x) => x.group === g)
              .map(
                (x) =>
                  `<option value="${esc(x.key)}"${x.key === def ? " selected" : ""}>${esc(x.label)}</option>`,
              )
              .join("")}</optgroup>`,
        )
        .join("")}
      <option value="other"${def === "other" ? " selected" : ""}>Something else…</option>
    </select>
    <input class="input fx-other" id="fxOther" name="other" maxlength="120" placeholder="What are you working on?" autocomplete="off"${def === "other" ? "" : " hidden"}/>
    <p class="sub fx-type" id="fxType">${esc(o ? o.type : "Deep Work")} session</p>
    <label class="f" for="fxIntent">Intention <span class="sub">optional</span></label>
    <input class="input" id="fxIntent" name="intent" maxlength="200" placeholder="When this ends, what will be true?" autocomplete="off" value="${esc(fxLastIntention(o))}"/>
    <span class="f" id="fxLenLab">Length</span>
    <div class="fx-lens" role="radiogroup" aria-labelledby="fxLenLab" id="fxLens">${fxLenChips(o, len)}</div>
    <input type="hidden" name="len" id="fxLen" value="${esc(String(lenNow))}"/>
    ${inline ? `<button type="submit" class="btn btn-primary fx-go">${UI_I.play} Start focus <kbd>Enter</kbd></button>` : ""}
  </div>`;
}
function fxSync() {
  const sel = $("#fxWhat");
  if (!sel) return;
  const o = FX_OPTS.find((x) => x.key === sel.value) || null;
  const other = $("#fxOther");
  if (other) other.hidden = sel.value !== "other";
  const ty = $("#fxType");
  if (ty)
    ty.textContent = `${o ? o.type : fxTypeFor(other ? other.value : "")} session`;
  const lens = $("#fxLens"),
    lenIn = $("#fxLen");
  if (lens && lenIn) {
    lens.innerHTML = fxLenChips(
      o,
      lenIn.value === "block" || FX_LENS.includes(+lenIn.value)
        ? lenIn.value
        : 50,
    );
    const on = lens.querySelector(".fx-len.on");
    lenIn.value = on ? on.dataset.v : "50";
  }
  const it = $("#fxIntent");
  if (it && !it.dataset.typed) it.value = fxLastIntention(o);
}
function fxStartFrom(v) {
  const key = String(v.what || "other");
  const o = FX_OPTS.find((x) => x.key === key) || null;
  const title = o ? o.title : String(v.other || "").trim() || "Focus";
  const type = o ? o.type : fxTypeFor(title);
  const len =
    v.len === "block" && o && o.rest >= 10
      ? "block"
      : FX_LENS.includes(+v.len)
        ? +v.len
        : 50;
  const mins = len === "block" ? o.rest : len;
  if (S.focusLen !== len) commit("focus-len", () => (S.focusLen = len));
  const task =
    o && o.link && o.link.taskId ? byId(S.tasks, o.link.taskId) : null;
  FX_NEXT = {
    intention: String(v.intent || "")
      .trim()
      .slice(0, 200),
    steps:
      task && Array.isArray(task.steps)
        ? task.steps
            .filter((s) => s && s.t)
            .map((s) => ({ t: String(s.t).slice(0, 160), done: !!s.done }))
        : [],
    bookId: o && o.bookId ? o.bookId : null,
  };
  const link = o ? Object.assign({}, o.link) : {};
  const run = () => startFocusSession(type, title, mins, link);
  if (route !== "focus") {
    go("focus");
    setTimeout(run, 160);
  } else run();
}
/* the sheet: Focus, then Enter */
function openFocusSheet() {
  if (FOCUS) {
    go("focus");
    return;
  }
  if (route === "focus" && $("#fxForm.is-inline")) {
    const it = $("#fxIntent");
    if (it) it.focus();
    return;
  }
  openModal(
    "Start focus",
    "",
    fxFormHTML(false),
    (v) => fxStartFrom(v),
    "Start focus",
    UI_I.focus,
  );
  const it = $("#fxIntent");
  if (it) it.focus();
}

/* ---------- the running screen ---------- */
let FX_NEXT = null;
function fxSteps() {
  const f = FOCUS;
  if (!f) return "";
  const steps = f.steps || [];
  const shown = steps
    .map((s, i) => [s, i])
    .filter(([s]) => !s.done)
    .slice(0, 3);
  const doneN = steps.filter((s) => s.done).length;
  return `<div class="fx-steps-in">
    ${shown.length || doneN ? `<ol class="fx-steps">${shown.map(([s, i]) => `<li><button type="button" class="fx-step" data-action="fx-step" data-i="${i}" aria-label="Mark done: ${esc(s.t)}"><span class="fx-box" aria-hidden="true"></span>${esc(s.t)}</button></li>`).join("")}</ol>` : ""}
    ${doneN ? `<p class="sub fx-steps-done">${UI_I.check} ${doneN} step${doneN === 1 ? "" : "s"} done</p>` : ""}
    ${shown.length < 3 ? `<form class="fx-step-add" id="fxStepAdd"><input class="input" id="fxStepIn" maxlength="160" placeholder="${steps.length ? "Add a next step" : "Next steps (optional): what comes first?"}" autocomplete="off" aria-label="Add a next step"/></form>` : ""}
  </div>`;
}
function fxRingRect() {
  return `<svg class="fx-ring" aria-hidden="true" preserveAspectRatio="none"><rect class="fx-ring-bg" x="1.5" y="1.5" rx="22" ry="22" pathLength="100"/><rect class="fx-ring-fg" id="fxRing" x="1.5" y="1.5" rx="22" ry="22" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>`;
}
function fxMoreMenu() {
  const f = FOCUS;
  const items = [
    [`${UI_I.plus} Add 10 minutes`, 'data-action="fx-add10"'],
    ...(f && !f.overtime
      ? [[`Take 5 minutes off`, 'data-action="fc-adj" data-v="-5"']]
      : []),
    [`${UI_I.book} What I'm reading…`, 'data-action="fx-read"'],
    [`${UI_I.maximize} Full screen (F)`, 'data-action="fx-full"'],
    [
      `${UI_I.drop} ${S.focusDrip !== false ? "Hide" : "Show"} the water clock`,
      'data-action="fx-water"',
    ],
    ...(S.focusDrip !== false
      ? [
          [
            `${UI_I.drop} Drip sound: ${S.focusDripAudio !== false ? "on" : "off"}`,
            'data-action="fx-drip-sound"',
          ],
        ]
      : []),
    [
      `${UI_I.clock} Sounds and clock modes`,
      'data-action="fc-open" data-v="countdown"',
    ],
    [`${UI_I.inbox} Park a thought (Q)`, 'data-action="fx-park"'],
  ];
  return rowMenuHTML("this session", items);
}
function fxState() {
  const f = FOCUS;
  return !f ? "" : f.overtime ? "overtime" : f.paused ? "paused" : "running";
}
focusActiveHTML = function () {
  const f = FOCUS;
  if (!f) return;
  const lk = f.link || {},
    task = lk.taskId ? byId(S.tasks, lk.taskId) : null,
    block = lk.blockId ? byId(S.timelineBlocks, lk.blockId) : null;
  const still = document.documentElement.dataset.motionEffective === "reduced";
  const title =
    (task && task.title) || (block && block.title) || f.subject || "Focus";
  const book = f.bookId ? byId(S.books, f.bookId) : null;
  setHTML(
    "#view",
    `<div class="fx${S.focusDrip !== false ? " has-water" : ""}" id="fx" data-state="${fxState()}">
    <div class="fx-top">
      <button type="button" class="btn btn-ghost btn-sm fx-back" data-action="fx-back">${FX_ICO.back} Back</button>
      <span class="fx-kind sub">${esc(f.type)}${block ? ` · ${esc(minFmt(block.start))} block` : ""}${book ? ` · ${esc(book.title)}` : ""}</span>
      ${fxMoreMenu()}
    </div>
    <div class="fx-stage">
      <div class="fx-hero">
      <div class="fx-frame">
        ${fxRingRect()}
        <iframe class="fc-clock-frame fx-clock" tabindex="-1" allow="autoplay" title="Your flip clock, counting down this session" src="./clock.html?embed=1&mode=focus&bare=1${still ? "&still=1" : ""}"></iframe>
        <span class="fx-state" id="fcFocusState" aria-live="polite">${fxState() === "running" ? "" : fxState()}</span>
      </div>
      ${S.focusDrip !== false ? `<div class="fx-water"><canvas id="fxDrip" aria-hidden="true"></canvas><span class="fx-water-l mono" id="fxWaterL"></span></div>` : ""}
      </div>
      <p class="fx-ot mono" id="fxOt" hidden></p>
      <h2 class="font-display fx-task">${esc(title)}</h2>
      ${f.intention ? `<p class="fx-intent">${UI_I.target} ${esc(f.intention)}</p>` : `<button type="button" class="btn btn-ghost btn-xs fx-intent-add" data-action="fx-intent">${UI_I.target} Add an intention</button>`}
      <div id="fxSteps">${fxSteps()}</div>
    </div>
    <div class="fx-bar" role="group" aria-label="Session controls">
      <button type="button" class="btn fx-b" data-action="f-pause" aria-keyshortcuts="Space">${f.paused ? UI_I.play + " Resume" : FX_ICO.pause + " Pause"} <kbd>Space</kbd></button>
      <button type="button" class="btn btn-primary fx-b" data-action="fx-done" aria-keyshortcuts="D">${FX_ICO.done} Done <kbd>D</kbd></button>
      <button type="button" class="btn fx-b fx-dist" data-action="fx-dist" aria-keyshortcuts="X">${UI_I.zap} <span class="fx-dist-l">Distraction</span> <b class="mono" id="fDistN2">${f.distractions || 0}</b> <kbd>X</kbd></button>
    </div>
    <button type="button" class="btn btn-primary fx-ten" data-action="fx-add10" id="fxTen" hidden>${UI_I.plus} 10 more minutes</button>
    <form class="fx-park" id="fxPark" hidden><input class="input" id="fxParkIn" maxlength="200" autocomplete="off" placeholder="Park a thought in the Inbox, then Enter" aria-label="Park a thought in the Inbox"/></form>
  </div>`,
  );
  fxTick();
  fxWaterMount();
  fxWake(true);
};
/* the ring, the overtime line, the cyan last minutes and the tab title */
function fxTick() {
  const f = FOCUS,
    root = document.getElementById("fx");
  if (!f || !root) return;
  const left = fcFocusLeft(Date.now()) || 0;
  const p = f.overtime
    ? 1
    : Math.min(1, Math.max(0, 1 - left / Math.max(1, f.total)));
  const ring = document.getElementById("fxRing");
  if (ring) ring.setAttribute("stroke-dashoffset", (100 * (1 - p)).toFixed(2));
  const st = fxState();
  if (root.dataset.state !== st) root.dataset.state = st;
  root.classList.toggle(
    "is-late",
    !f.overtime && left <= FX_LATE && f.total > FX_LATE,
  );
  const ot = document.getElementById("fxOt"),
    ten = document.getElementById("fxTen");
  if (ot) {
    ot.hidden = !f.overtime;
    if (f.overtime)
      ot.textContent =
        "Overtime +" + fmtClock((Date.now() - f.overtimeStart) / 1000);
  }
  if (ten) ten.hidden = !f.overtime;
  const lab = document.getElementById("fcFocusState");
  if (lab) lab.textContent = st === "running" ? "" : st;
  const wl = document.getElementById("fxWaterL");
  if (wl) {
    const d = fxDripState();
    wl.textContent = f.overtime
      ? `Full, and running over · ${Math.floor(d.overSec)} more drops`
      : `${d.landed.toLocaleString()} of ${Math.round(f.total).toLocaleString()} drops`;
  }
}
let FX_SYNC_KEY = "";
/* the clock in the frame shows what Habitus counts: never a second timer of its own */
function fxSyncClock(force) {
  const f = FOCUS,
    fr = document.querySelector(".fx-clock");
  if (!f || !fr) return;
  const key = [
    f.paused,
    f.overtime,
    Math.round(f.endsAt / 1000),
    Math.round(f.pausedTotal / 1000),
  ].join(":");
  if (!force && key === FX_SYNC_KEY) return;
  FX_SYNC_KEY = key;
  if (f.overtime) {
    fcClockCmd(
      "set-stopwatch",
      { elapsedMs: Date.now() - f.overtimeStart, running: !f.paused },
      fr,
    );
    fcClockCmd("bare-muted", { on: true }, fr);
  } else {
    fcClockCmd("bare-muted", { on: false }, fr);
    fcClockCmd(
      "sync-focus",
      {
        remMs: Math.round((fcFocusLeft(Date.now()) || 0) * 1000),
        running: !f.paused,
      },
      fr,
    );
  }
}
window.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type !== "habitus-clock" || d.event !== "ready") return;
  const fr = document.querySelector(".fx-clock");
  if (fr && fr.contentWindow === e.source)
    setTimeout(() => {
      fxSyncClock(true);
      fcClockCmd("audio-unlock", {}, fr);
      fxQuietTick();
    }, 0);
});
/* while drops fall with their sound, each drop is the second's tick: the clock's own tick rests */
function fxQuietTick() {
  const fr = document.querySelector("#fx .fx-clock");
  if (!fr) return;
  const on =
    S.focusDrip !== false &&
    S.focusDripAudio !== false &&
    document.documentElement.dataset.motionEffective !== "reduced";
  fcClockCmd("quiet-tick", { on }, fr);
}
/* browsers start sound only after a click or key press, and the clock on the Focus page
   is never clicked itself: each press on the page lets its tick and ambient sound play */
["pointerdown", "keydown"].forEach((n) =>
  document.addEventListener(
    n,
    () => {
      const fr = document.querySelector(".fx-clock");
      if (fr) fcClockCmd("audio-unlock", {}, fr);
      if (typeof dripUnlock === "function") dripUnlock(false);
    },
    { capture: true, passive: true },
  ),
);
setInterval(() => {
  if (FOCUS && document.getElementById("fx")) {
    fxTick();
    fxSyncClock(false);
  }
}, 500);

/* ---------- actions ---------- */
function fxFloat(el, text) {
  if (!el || document.documentElement.dataset.motionEffective === "reduced")
    return;
  const s = document.createElement("span");
  s.className = "fx-plus";
  s.textContent = text;
  s.setAttribute("aria-hidden", "true");
  el.appendChild(s);
  s.addEventListener("animationend", () => s.remove());
  setTimeout(() => s.remove(), 1200);
}
function fxPark(placeholder) {
  const p = $("#fxPark"),
    i = $("#fxParkIn");
  if (!p || !i) return;
  p.hidden = false;
  if (placeholder) i.placeholder = placeholder;
  i.focus();
}
function fxAddTen() {
  const f = FOCUS;
  if (!f) return;
  if (f.overtime) {
    const now = Date.now(),
      otSec = Math.max(0, (now - f.overtimeStart) / 1000);
    f.overtime = false;
    f.overtimeStart = 0;
    f.total += otSec + 600;
    f.left = 600;
    f.endsAt = now + 600000 - (f.pausedTotal || 0);
    f._ann5 = false;
    f._ann1 = false;
    (f.adjustments = f.adjustments || []).push({
      at: now,
      deltaSeconds: Math.round(otSec + 600),
      reason: "stay in flow",
    });
    persistFocusSoon();
    TE.kick();
  } else fcAdjustFocus(10);
  fxTick();
  fxSyncClock(true);
  toast("10 more minutes");
}
Object.assign(Actions, {
  "quick-focus": () => openFocusSheet(),
  "fx-len": (el, ds) => {
    const lens = el.closest(".fx-lens");
    if (lens)
      for (const b of lens.querySelectorAll(".fx-len")) {
        const on = b === el;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      }
    const l = $("#fxLen");
    if (l) l.value = ds.v;
  },
  "fx-back": () =>
    go(FX_PREV && !FX_PREV.startsWith("focus") ? FX_PREV : "today"),
  "fx-done": () => endFocusSession(false),
  "fx-dist": (el) => {
    if (!FOCUS) return;
    FOCUS.distractions = (FOCUS.distractions || 0) + 1;
    persistFocusSoon();
    const n = $("#fDistN2");
    if (n) n.textContent = FOCUS.distractions;
    fxFloat(
      el && el.closest ? el.closest(".fx-dist") || el : $(".fx-dist"),
      "+1",
    );
    fxPark("What pulled you away? Park it in the Inbox (optional)");
  },
  "fx-park": () => fxPark(),
  "fx-add10": () => fxAddTen(),
  "fx-step": (el, ds) => {
    const f = FOCUS,
      s = f && f.steps && f.steps[+ds.i];
    if (!s) return;
    s.done = true;
    persistFocusSoon();
    const box = $("#fxSteps");
    if (box) box.innerHTML = fxSteps();
  },
  "fx-intent": () => {
    const f = FOCUS;
    if (!f) return;
    openModal(
      "Intention",
      "One line: when this ends, what will be true?",
      `<input class="input" name="intent" maxlength="200" value="${esc(f.intention || "")}" autocomplete="off" aria-label="Intention"/>`,
      (v) => {
        if (!FOCUS) return;
        FOCUS.intention = String(v.intent || "")
          .trim()
          .slice(0, 200);
        persistFocusSoon();
        viewFocus();
      },
      "Save",
      UI_I.target,
    );
  },
  "fx-read": () => {
    const f = FOCUS;
    if (!f) return;
    const books = (S.books || []).filter((b) => b.status !== "done");
    if (!books.length) {
      toast("Add a book on the Reading page first");
      return;
    }
    openModal(
      "What I'm reading",
      "Pages are asked when the session ends.",
      `<select class="input" name="book" aria-label="Book"><option value="">Not reading</option>${books.map((b) => `<option value="${b.id}"${f.bookId === b.id ? " selected" : ""}>${esc(b.title)}</option>`).join("")}</select>`,
      (v) => {
        if (!FOCUS) return;
        FOCUS.bookId = v.book || null;
        persistFocusSoon();
        viewFocus();
      },
      "Save",
      UI_I.book,
    );
  },
  "fx-full": () => {
    const el = $("#fx");
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el && el.requestFullscreen)
        el.requestFullscreen().catch(() =>
          toast("Full screen is not available here"),
        );
    } catch (e) {
      hwarn("focus.full", e);
    }
  },
  "fx-q": (el) => {
    const b = el.closest(".fx-qs");
    if (b)
      for (const x of b.querySelectorAll("[data-q]")) {
        const on = x === el;
        x.classList.toggle("sel", on);
        x.setAttribute("aria-checked", String(on));
      }
    const q = $("#qVal");
    if (q) q.value = el.dataset.q;
    const r = $("#fxReflect");
    if (r) r.focus();
  },
  "fx-goal": () => {
    openModal(
      "Weekly deep-work goal",
      "Hours of focus a week. 0 turns it off.",
      `<input class="input" type="number" name="goal" min="0" max="80" step="0.5" value="${+S.deepWorkGoal || Math.round(((+S.deepWorkTarget || 90) * 5) / 30) / 2}" aria-label="Hours a week"/>`,
      (v) => {
        const h = Math.max(0, Math.min(80, Math.round((+v.goal || 0) * 2) / 2));
        commit("deep-goal", () => (S.deepWorkGoal = h));
        if (route === "focus") viewFocus();
        toast(h ? `Goal: ${h} h a week` : "Weekly goal off");
      },
      "Save",
      UI_I.target,
    );
  },
});
document.addEventListener("change", (e) => {
  if (e.target && e.target.id === "fxWhat") fxSync();
});
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "fxIntent") e.target.dataset.typed = "1";
  if (e.target && e.target.id === "fxOther") {
    const ty = $("#fxType");
    if (ty) ty.textContent = `${fxTypeFor(e.target.value)} session`;
  }
});
document.addEventListener("submit", (e) => {
  const t = e.target;
  if (!t) return;
  if (t.id === "fxInline") {
    e.preventDefault();
    fxStartFrom(Object.fromEntries(new FormData(t)));
  } else if (t.id === "fxPark") {
    e.preventDefault();
    const i = $("#fxParkIn"),
      txt = i ? String(i.value || "").trim() : "";
    if (txt) {
      commit("park", () =>
        S.tasks.unshift({
          id: uid(),
          title: txt.slice(0, 200),
          priority: "med",
          due: "",
          top: false,
          done: false,
          doneDate: "",
          createdAt: dayKey(),
        }),
      );
      toast("Parked in the Inbox");
    }
    if (i) {
      i.value = "";
      i.blur(); /* back to the session keys: Space, D, X */
    }
    t.hidden = true;
  } else if (t.id === "fxStepAdd") {
    e.preventDefault();
    const i = $("#fxStepIn"),
      txt = i ? String(i.value || "").trim() : "";
    if (!txt || !FOCUS) return;
    (FOCUS.steps = FOCUS.steps || []).push({
      t: txt.slice(0, 160),
      done: false,
    });
    persistFocusSoon();
    const box = $("#fxSteps");
    if (box) box.innerHTML = fxSteps();
    const n = $("#fxStepIn");
    if (n) n.focus();
  }
});

/* ---------- keys: F anywhere; Space, D, X, Q and Esc while a session runs ---------- */
document.addEventListener("keydown", (e) => {
  const t = e.target;
  const typing =
    t &&
    (t.tagName === "INPUT" ||
      t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT" ||
      t.isContentEditable);
  if (typing) {
    if (e.key === "Escape" && t.id === "fxParkIn") {
      e.preventDefault();
      const p = $("#fxPark");
      if (p) p.hidden = true;
      t.blur();
    }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.getElementById("fcOverlay") || document.getElementById("fcFull"))
    return;
  if (
    ($("#modalRoot") && $("#modalRoot").firstChild) ||
    $("#obBack") ||
    $("#cmdk.open") ||
    !window.__habitusStarted
  )
    return;
  if (document.querySelector(".gre-session")) return;
  const k = e.key.toLowerCase();
  if (FOCUS && route === "focus" && document.getElementById("fx")) {
    const act = {
      " ": "f-pause",
      d: "fx-done",
      x: "fx-dist",
      q: "fx-park",
      f: "fx-full",
    }[e.key === " " ? " " : k];
    if (act) {
      e.preventDefault();
      e.stopImmediatePropagation();
      Actions[act](act === "fx-dist" ? $(".fx-dist") : null, {});
      return;
    }
    if (
      e.key === "Escape" &&
      !document.fullscreenElement &&
      Date.now() - FX_FS_LEFT >
        400 /* the same Esc that left full screen does not also go back */ &&
      !(typeof Menu !== "undefined" && Menu.el)
    ) {
      e.preventDefault();
      Actions["fx-back"]();
      return;
    }
  }
  if (
    route === "focus" &&
    !FOCUS &&
    (FX_BREAK_OFFER || FC_BREAK.active) &&
    (k === "b" || (k === "escape" && FC_BREAK.active))
  ) {
    e.preventDefault();
    e.stopImmediatePropagation();
    Actions[FC_BREAK.active ? "fx-break-end" : "fx-break"]();
    return;
  }
  if (k === "f" && !e.shiftKey) {
    e.preventDefault();
    e.stopImmediatePropagation();
    openFocusSheet();
  }
});

/* ---------- the close-out: ten seconds ---------- */
{
  const base = buildSessionRecord;
  buildSessionRecord = function (f) {
    const r = base.apply(this, arguments);
    r.intention = String((f && f.intention) || "").slice(0, 200);
    return r;
  };
}
function fxFlipTotal(mins) {
  const s = String(mins);
  return `<div class="fx-total" aria-label="${mins} minutes"><span class="fx-digits" aria-hidden="true">${[...s].map((c, i) => `<b style="--i:${i}">${c}</b>`).join("")}</span><span class="fx-unit">min</span></div>`;
}
endFocusSession = function (finished) {
  const f = FOCUS;
  if (!f) return;
  clearInterval(f.timer);
  FOCUS = null;
  try {
    if (window.Cloud && Cloud.enabled) Cloud.releaseTimer();
  } catch (e) {
    hwarn("focus.end", e);
  }
  try {
    document.documentElement.classList.remove("focusing");
  } catch (e) {
    hwarn("focus.end", e);
  }
  if (fcFocusInst) {
    FC.remove(fcFocusInst);
    fcFocusInst = null;
  }
  if (DB.available)
    DB.putMeta("focus", null).catch((e) => hwarn("focus.end", e));
  document.title = "Habitus OS — Research Command Center";
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (finished && !f.overtime) {
    FC_Audio.focusDone(S.clock.volume);
    notifyUser(
      "Focus session complete",
      `${f.subject || "Session"} is complete.`,
      "habitus-focus-complete",
    );
    a11yAnnounce("Focus session complete.");
  }
  TE.persistSoon();
  const status = finished
    ? f.overtime
      ? "completed-with-overtime"
      : "completed"
    : f.overtime
      ? "completed-with-overtime"
      : "ended-early";
  const rec = buildSessionRecord(f, { status, finished });
  const mins = rec.minutes,
    lk = f.link || {};
  /* the blocks of the day the session started, so a late night still lands on its evening's plan */
  const sDay = +f.startedAt > 0 ? dayKey(new Date(+f.startedAt)) : dayKey();
  const dayBlocks = S.timelineBlocks
    .filter((bl) => bl.date === sDay && !bl.logged)
    .sort((a, b) => a.start - b.start);
  const nowM = sDay === dayKey() ? fxNowMin() : fxNowMin() + 1440;
  const sug =
    lk.blockId ||
    (
      dayBlocks.find(
        (bl) =>
          !bl.buffer && nowM >= bl.start - 30 && nowM <= bl.start + bl.dur + 30,
      ) || {}
    ).id ||
    "";
  const openTasks = S.tasks.filter((t) => !t.done);
  const reading = f.type === "Reading" || !!f.bookId;
  const book = f.bookId ? byId(S.books, f.bookId) : null;
  /* back to the Focus page behind the card */
  if (route === "focus") viewFocus();
  let saved = false;
  Modal.open({
    icon: UI_I.focus,
    title: "Session complete",
    sub: `${f.subject || f.type}${f.distractions ? ` · ${f.distractions} distraction${f.distractions === 1 ? "" : "s"}` : ""}`,
    body: `<div class="fx-close">
      ${fxFlipTotal(mins)}
      ${f.intention ? `<p class="sub fx-close-int">${UI_I.target} ${esc(f.intention)}</p>` : ""}
      <span class="f" id="qLabel">How was it?</span>
      <div class="fx-qs" role="radiogroup" aria-labelledby="qLabel">${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="fx-q${i === 4 ? " sel" : ""}" data-action="fx-q" data-q="${i}" role="radio" aria-checked="${i === 4}" aria-label="${i} of 5">${i}</button>`).join("")}</div>
      <input type="hidden" name="quality" id="qVal" value="4"/>
      <label class="f" for="fxReflect">One line on how it went</label>
      <input class="input" id="fxReflect" name="outcome" maxlength="300" autocomplete="off" placeholder="What came out of it, or what got in the way?"/>
      ${reading ? `<label class="f" for="fxPages">Pages read${book ? ` in ${esc(book.title)}` : ""}</label><input class="input" type="number" id="fxPages" name="pages" min="0" max="2000" value="${Math.max(0, Math.round(+f.pages || 0))}"/>` : ""}
      <label class="f" for="mSBlock">On your plan</label>
      <select class="input" id="mSBlock" name="blockId"><option value="">Not on the plan</option>${dayBlocks.map((bl) => `<option value="${bl.id}"${sug === bl.id ? " selected" : ""}>${minFmt(bl.start)} · ${esc(bl.title)}</option>`).join("")}</select>
      <details class="fx-more-d"><summary>More details</summary>
        <label class="f" for="mSTask">Task</label><select class="input" id="mSTask" name="taskId"><option value="">—</option>${openTasks.map((t) => `<option value="${t.id}"${lk.taskId === t.id ? " selected" : ""}>${esc(t.title)}</option>`).join("")}</select>
        <div class="field-row">
          <div><label class="f" for="mDiff">Difficulty (1–5)</label><select class="input" id="mDiff" name="difficulty">${[1, 2, 3, 4, 5].map((i) => `<option${i === 3 ? " selected" : ""}>${i}</option>`).join("")}</select></div>
          <div><label class="f" for="mEnergy">Energy (1–5)</label><select class="input" id="mEnergy" name="energy">${[1, 2, 3, 4, 5].map((i) => `<option${i === 3 ? " selected" : ""}>${i}</option>`).join("")}</select></div>
        </div>
        <label class="f" for="mNote">Note</label><textarea class="input" id="mNote" name="note" rows="2" placeholder="Key insight, blocker, next step…"></textarea>
      </details>
    </div>`,
    submitLabel: "Save session",
    onSubmit: (v) => {
      saved = true;
      fxSave(f, rec, v);
    },
    /* closed without saving: one more chance, with the defaults */
    onClose: () => {
      if (!saved)
        Toast.action("Session not saved", "Save it", () =>
          fxSave(f, rec, { quality: 4, blockId: sug, taskId: lk.taskId || "" }),
        );
    },
  });
  const r = $("#fxReflect");
  if (r) r.focus();
};
function fxSave(f, rec, v) {
  const lk = f.link || {};
  const taskId = v.taskId || null,
    task = byId(S.tasks, taskId) || null;
  const pages = Math.max(0, Math.min(2000, Math.round(+v.pages || 0)));
  const sess = {
    ...rec,
    taskId,
    projectId: task && task.projectId ? task.projectId : lk.projectId || null,
    blockId: v.blockId || null,
    _noSync: !!(window.Cloud && Cloud.supersededTimer),
    quality: Math.max(1, Math.min(5, +v.quality || 4)),
    outcome: String(v.outcome || "").trim(),
    difficulty: +v.difficulty || 3,
    energy: +v.energy || 3,
    note: String(v.note || "").trim(),
    bookId: f.bookId || rec.bookId || null,
    pages: v.pages !== undefined ? pages : rec.pages,
  };
  commit("end-session", () => {
    S.focusSessions.push(sess);
    if (sess.bookId && sess.pages) rdAddBookPages(sess.bookId, sess.pages);
    if (sess.blockId) {
      const b = byId(S.timelineBlocks, sess.blockId);
      if (b) {
        b.sessionIds = b.sessionIds || [];
        if (!b.sessionIds.includes(sess.id)) b.sessionIds.push(sess.id);
        if (b.actualStart == null && sess.startedAt && sess.endedAt) {
          const d = new Date(sess.startedAt);
          b.actualStart = d.getHours() * 60 + d.getMinutes();
          b.actualEnd =
            b.actualStart +
            Math.max(1, Math.round((sess.endedAt - sess.startedAt) / 60000));
          if (!b.done) {
            b.done = true;
            b.status = "done";
            b.execState = "completed";
          }
        }
      }
    }
    /* next steps go back to the task, for next time */
    const t = lk.taskId ? byId(S.tasks, lk.taskId) : null;
    if (t && Array.isArray(f.steps) && f.steps.length)
      t.steps = f.steps
        .slice(0, 20)
        .map((s) => ({ t: String(s.t).slice(0, 160), done: !!s.done }));
  });
  /* a break is offered on the Focus page, never started by itself */
  if (S.clock.breakAfter && !FC_BREAK.active) {
    const n = S.focusSessions.filter(
      (s) => s.date === dayKey() && isFocusSession(s),
    ).length;
    FX_BREAK_OFFER = {
      long: n > 0 && n % S.clock.sessionsBeforeLong === 0,
      sid: sess.id,
    };
  }
  Regions.sessions();
  Regions.exec();
  Regions.dashToday();
  Regions.dashStats();
  Regions.dashScore();
  updateMiniScore();
  if (route === "planner") Regions.plannerBlocks();
  if (route === "focus") viewFocus();
  toast(`Saved · ${sess.minutes} min${sess.blockId ? " on your plan" : ""}`);
}

/* ---------- the Focus page: the start form, today, and the weekly goal ---------- */
function fxWeekMin() {
  const ws =
    typeof weekStartOf === "function"
      ? weekStartOf(dayKey())
      : dayKey(addDays(new Date(), -6));
  return S.focusSessions
    .filter((s) => s.date >= ws && s.date <= dayKey() && isFocusSession(s))
    .reduce((a, s) => a + (+s.minutes || 0), 0);
}
const fxHours = (m) => {
  const h = Math.round((m / 60) * 10) / 10;
  return (Number.isInteger(h) ? String(h) : h.toFixed(1)) + " h";
};
function fxGoalHTML() {
  const g = +S.deepWorkGoal || 0,
    wk = fxWeekMin();
  if (!g)
    return `<button type="button" class="btn btn-ghost btn-xs" data-action="fx-goal">${UI_I.target} Set a weekly goal</button>`;
  const pct = Math.min(100, Math.round((wk / 60 / g) * 100));
  return `<span class="fx-goal"><span>${fxHours(wk).replace(" h", "")} of ${g} h this week</span><i class="fx-goal-bar" role="progressbar" aria-label="Weekly deep-work goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></i><button type="button" class="btn btn-ghost btn-xs" data-action="fx-goal">Change</button></span>`;
}
viewFocus = function () {
  if (typeof rdAutoImport === "function") rdAutoImport();
  if (FOCUS) {
    if (FX_NEXT) {
      Object.assign(FOCUS, FX_NEXT);
      FX_NEXT = null;
      persistFocusSoon();
    }
    focusActiveHTML();
    return;
  }
  if (FC_BREAK.active) {
    fxBreakHTML();
    return;
  }
  fxWake(false);
  const t = dayKey(),
    today = S.focusSessions.filter((s) => s.date === t),
    min = today.reduce((a, s) => a + (+s.minutes || 0), 0);
  setHTML(
    "#view",
    `<div class="stack fx-page">
  ${viewHead("Focus", `<span class="fx-line">Today ${min ? pvaDur(min) : "0 min"} · ${today.length} session${today.length === 1 ? "" : "s"}</span> ${fxGoalHTML()}`)}
  ${fxBreakOfferHTML()}
  <form class="card fx-start" id="fxInline" autocomplete="off">
    <h2 class="font-display fx-q-h">What deserves your full attention?</h2>
    ${fxFormHTML(true)}
  </form>
  <div class="card">
    <div class="plan-col-head"><h3 class="font-display">Today's sessions</h3><span class="sub">${min} min total</span></div>
    <div id="sessList">${today.map(sessRowHTML).join("") || emptyHTML(UI_I.focus, "No sessions yet today.")}</div></div>
  <details class="card fold"><summary><span><b>Timer statistics</b><span class="sub">Last 30 days, from the clock and your focus sessions</span></span></summary>${fcAnalyticsHTML()}</details>
  </div>`,
  );
};
VIEWS.focus = () => viewFocus();
/* Back returns to the page you came from */
let FX_PREV = "",
  FX_CUR = "";
{
  const base = render;
  render = function () {
    const cur = route + (routeParam ? "/" + routeParam : "");
    if (cur !== FX_CUR) {
      FX_PREV = FX_CUR;
      FX_CUR = cur;
    }
    return base.apply(this, arguments);
  };
}

/* ---------- flow guard: Habitus holds its own reminders until the session ends ---------- */
const FX_HELD = [];
if (typeof Reminders === "object" && Reminders) {
  const base = Reminders.tick;
  Reminders.tick = function () {
    if (FOCUS && !FOCUS.paused) {
      const lead = reminderLead();
      if (!lead) return;
      const now = new Date();
      for (const b of dueReminders(S.timelineBlocks, now, lead, this.seen)) {
        this.seen[dayKey(now) + ":" + b.id] = 1;
        FX_HELD.push(b.title || "Planner block");
      }
      return;
    }
    if (FX_HELD.length) {
      const list = FX_HELD.splice(0);
      toast(
        `While you focused: ${list.slice(0, 3).join(", ")}${list.length > 3 ? ` and ${list.length - 3} more` : ""} came up on your plan`,
      );
    }
    return base.apply(this, arguments);
  };
}

/* ---------- Plan my day aims for the weekly deep-work goal ---------- */
/* what today needs so the week ends on goal: what is left, shared over the days left (rest days skipped) */
function fxGoalPace(date) {
  const g = +S.deepWorkGoal || 0;
  if (!g) return null;
  const ws = weekStartOf(date),
    done = S.focusSessions
      .filter((s) => s.date >= ws && s.date < date && isFocusSession(s))
      .reduce((a, s) => a + (+s.minutes || 0), 0);
  const left = g * 60 - done;
  if (left <= 0) return { goal: g, done, left: 0, pace: 0 };
  let days = 0;
  for (let i = 0; i < 7; i++) {
    const d = dayKey(addDays(parseD(ws), i));
    if (d >= date && !(typeof isRestDay === "function" && isRestDay(d))) days++;
  }
  const pace = Math.min(
    240,
    Math.max(30, Math.ceil(left / Math.max(1, days) / 15) * 15),
  );
  return { goal: g, done, left, pace };
}
function fxGoalItem(date) {
  const p = fxGoalPace(date);
  if (!p || !p.pace) return null;
  const planned = S.timelineBlocks
    .filter(
      (b) => b.date === date && !b.buffer && !b.logged && (+b.dur || 0) >= 45,
    )
    .reduce((a, b) => a + (+b.dur || 0), 0);
  const need = Math.ceil((p.pace - planned) / 15) * 15;
  if (need < 30) return null;
  return {
    id: "deep-goal",
    title: "Deep work for the weekly goal",
    why: `weekly goal: ${fxHours(p.done).replace(" h", "")} of ${p.goal} h done`,
    mins: need,
    adjusted: false,
    cal: null,
    energy: "high",
    checked: true,
    already: false,
  };
}
{
  const base = pdOpen;
  pdOpen = function (date) {
    date = date || dayKey();
    const fresh = !pdState || pdState.date !== date;
    base.call(this, date);
    if (fresh && pdState && pdState.date === date) {
      const g = fxGoalItem(date);
      if (g && !pdState.items.some((i) => i.id === g.id)) {
        pdState.items.push(g);
        pdRender();
      }
    }
  };
}

/* ================================================================
   v5.25 Focus, calmer and fuller.
   - The water clock beside your flip clock (js/drip.js).
   - Pause and resume without reloading the screen.
   - A break is offered after a session, never started by itself, and it
     runs here on the Focus page; when it ends nothing new starts.
   - Full screen: the clock and the water grow to fill the screen, and the
     controls fade until you move the mouse. F toggles it.
   - The screen stays awake while a session runs.
================================================================ */
let FX_BREAK_OFFER = null,
  FX_DRIP = null;
/* where the session stands, for the water clock: drops land on the second boundaries of the countdown */
function fxDripState() {
  const f = FOCUS;
  const still = document.documentElement.dataset.motionEffective === "reduced";
  if (!f)
    return {
      status: "idle",
      total: 1,
      landed: 0,
      tickAt: 0,
      overSec: 0,
      still,
      sound: false,
    };
  const now = Date.now(),
    total = Math.max(1, Math.round(f.total));
  if (f.overtime) {
    const ot = Math.max(0, (now - f.overtimeStart) / 1000);
    return {
      status: f.paused ? "paused" : "overtime",
      total,
      landed: total,
      overSec: ot,
      tickAt: f.paused ? 0 : now + (1 - (ot % 1)) * 1000,
      still,
      sound: S.focusDripAudio !== false,
    };
  }
  const left = Math.max(0, fcFocusLeft(now) || 0);
  const landed = Math.min(total, Math.max(0, Math.floor(total - left + 1e-6)));
  const frac = left % 1;
  return {
    status: f.paused ? "paused" : "running",
    total,
    landed,
    overSec: 0,
    tickAt: f.paused ? 0 : now + (frac > 1e-3 ? frac : 1) * 1000,
    still,
    sound: S.focusDripAudio !== false,
  };
}
function fxWaterMount() {
  if (FX_DRIP) FX_DRIP.stop();
  FX_DRIP = null;
  const c = document.getElementById("fxDrip");
  if (c && typeof dripMount === "function")
    FX_DRIP = dripMount(c, () =>
      FOCUS && document.getElementById("fxDrip") === c ? fxDripState() : null,
    );
}
/* keep the screen awake while a session runs */
let FX_WAKE = null;
async function fxWake(on) {
  try {
    if (
      on &&
      FOCUS &&
      !FX_WAKE &&
      navigator.wakeLock &&
      document.visibilityState === "visible"
    ) {
      FX_WAKE = await navigator.wakeLock.request("screen");
      FX_WAKE.addEventListener("release", () => (FX_WAKE = null));
    } else if (!on && FX_WAKE) {
      const w = FX_WAKE;
      FX_WAKE = null;
      await w.release();
    }
  } catch (e) {
    FX_WAKE = null;
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && FOCUS && route === "focus")
    fxWake(true);
});
/* Pause and Resume change the screen in place: the clock and the water keep running */
Actions["f-pause"] = () => {
  const f = FOCUS;
  if (!f) return;
  if (f.paused) {
    (f.pauses = f.pauses || []).push({
      s: f.pauseMark || f.pauseStart,
      e: Date.now(),
    });
    f.pauseMark = null;
    f.pausedTotal += Date.now() - f.pauseStart;
    f.paused = false;
    f.status = "running";
    a11yAnnounce("Session resumed.");
  } else {
    f.paused = true;
    f.pauseStart = Date.now();
    f.left = Math.max(0, (f.endsAt + f.pausedTotal - f.pauseStart) / 1000);
    f.status = "paused";
    a11yAnnounce("Session paused.");
  }
  TE.kick();
  persistFocusSoon();
  try {
    if (window.Cloud && Cloud.enabled && FOCUS)
      Cloud.claimTimer({
        kind: "focus",
        label: FOCUS.subject,
        paused: FOCUS.paused,
      });
  } catch (e) {
    hwarn("focus.pause", e);
  }
  const b = document.querySelector('.fx-bar [data-action="f-pause"]');
  if (b)
    b.innerHTML = `${f.paused ? UI_I.play + " Resume" : FX_ICO.pause + " Pause"} <kbd>Space</kbd>`;
  if (document.getElementById("fx")) {
    fxTick();
    fxSyncClock(true);
  } else if (route === "focus") viewFocus();
};
/* the break: offered after a session, started only by you */
function fxBreakMins(long) {
  return long ? S.clock.longBreakMin : S.clock.breakMin;
}
function fxBreakOfferHTML() {
  const o = FX_BREAK_OFFER;
  if (!o || FC_BREAK.active) return "";
  const m = fxBreakMins(o.long);
  return `<div class="card fx-offer" role="region" aria-label="Break">
    <span class="fx-offer-ico" aria-hidden="true">${UI_I.coffee}</span>
    <div class="fx-offer-t"><b>Session saved. ${o.long ? "You've earned a long break" : "Time for a short break"}.</b><span class="sub">${m} minutes away from the screen. Nothing starts until you choose.</span></div>
    <div class="fx-offer-a"><button type="button" class="btn btn-ghost btn-sm" data-action="fx-break-no">Not now</button><button type="button" class="btn btn-sm" data-action="fx-break">${UI_I.coffee} Start a ${m}-minute break <kbd>B</kbd></button></div>
  </div>`;
}
const FX_BREAK_TIPS = [
  "Stand up and stretch your back and shoulders.",
  "Look at something 6 metres away for 20 seconds.",
  "Drink a glass of water.",
  "Walk to the window and breathe slowly: in for 4, out for 6.",
  "Let your eyes close for a minute.",
];
function fxBreakHTML() {
  fxWake(false);
  const left = Math.max(0, (FC_BREAK.endsAt - Date.now()) / 1000);
  const tip =
    FX_BREAK_TIPS[Math.floor(Date.now() / 60000) % FX_BREAK_TIPS.length];
  const still = document.documentElement.dataset.motionEffective === "reduced";
  setHTML(
    "#view",
    `<div class="fx is-break" id="fxBreak" data-state="break">
    <div class="fx-top"><button type="button" class="btn btn-ghost btn-sm fx-back" data-action="fx-back">${FX_ICO.back} Back</button><span class="fx-kind sub">${esc(FC_BREAK.label || "Break")}</span></div>
    <div class="fx-stage">
      <div class="fx-hero"><div class="fx-frame">
        ${fxRingRect()}
        <iframe class="fc-clock-frame fx-clock" tabindex="-1" allow="autoplay" title="Your flip clock, counting down the break" src="./clock.html?embed=1&mode=focus&bare=1${still ? "&still=1" : ""}"></iframe>
      </div></div>
      <h2 class="font-display fx-task">Rest. The next session waits for you.</h2>
      <p class="fx-intent">${UI_I.coffee} ${esc(tip)}</p>
    </div>
    <div class="fx-bar"><button type="button" class="btn fx-b" data-action="fx-break-end">End the break <kbd>Esc</kbd></button></div>
  </div>`,
  );
  fxBreakSync(true, left);
}
let FX_BREAK_KEY = "";
function fxBreakSync(force) {
  const fr = document.querySelector("#fxBreak .fx-clock");
  if (!fr || !FC_BREAK.active) return;
  const key = String(Math.round(FC_BREAK.endsAt / 1000));
  if (!force && key === FX_BREAK_KEY) return;
  FX_BREAK_KEY = key;
  fcClockCmd(
    "sync-focus",
    { remMs: Math.max(0, FC_BREAK.endsAt - Date.now()), running: true },
    fr,
  );
  const p =
    1 -
    Math.max(0, FC_BREAK.endsAt - Date.now()) /
      1000 /
      Math.max(1, FC_BREAK.total);
  const ring = document.getElementById("fxRing");
  if (ring)
    ring.setAttribute(
      "stroke-dashoffset",
      (100 * (1 - Math.min(1, p))).toFixed(2),
    );
}
window.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type !== "habitus-clock" || d.event !== "ready") return;
  const fr = document.querySelector("#fxBreak .fx-clock");
  if (fr && fr.contentWindow === e.source)
    setTimeout(() => fxBreakSync(true), 0);
});
function fxStartBreak(long) {
  /* the same record the clock keeps, without opening the clock panel or starting anything after it */
  const mins = fxBreakMins(long);
  FC_BREAK.active = true;
  FC_BREAK.total = mins * 60;
  FC_BREAK.endsAt = Date.now() + mins * 60000;
  FC_BREAK.startedAt = Date.now();
  FC_BREAK.label = long ? "Long break" : "Break";
  const rec = meta51({
    id: uid(),
    linkedFocusSessionId: (FX_BREAK_OFFER && FX_BREAK_OFFER.sid) || null,
    type: long ? "long" : "short",
    plannedSeconds: mins * 60,
    actualSeconds: 0,
    startedAt: Date.now(),
    endedAt: null,
    status: "running",
  });
  FC_BREAK.recId = rec.id;
  commit("break-start", () => S.breaks.push(rec));
  FC_Audio.breakStart(S.clock.volume);
  a11yAnnounce(`${FC_BREAK.label} started. ${mins} minutes.`);
  TE.kick();
  TE.persistSoon();
}
Object.assign(Actions, {
  "fx-break": () => {
    const o = FX_BREAK_OFFER || { long: false };
    fxStartBreak(o.long);
    FX_BREAK_OFFER = null;
    if (route !== "focus") go("focus");
    else viewFocus();
  },
  "fx-break-no": () => {
    FX_BREAK_OFFER = null;
    viewFocus();
  },
  "fx-break-end": () => {
    if (FC_BREAK.active) Actions["fc-break-skip"]();
    FX_BREAK_OFFER = null;
    if (route === "focus") viewFocus();
  },
  "fx-water": () => {
    commit("focus-water", () => (S.focusDrip = S.focusDrip === false));
    if (route === "focus") viewFocus();
    fxQuietTick();
  },
  "fx-drip-sound": () => {
    commit(
      "focus-drip-sound",
      () => (S.focusDripAudio = S.focusDripAudio === false),
    );
    toast(S.focusDripAudio !== false ? "Drip sound on" : "Drip sound off");
    fxQuietTick();
    if (S.focusDripAudio !== false && typeof dripUnlock === "function")
      dripUnlock(true);
  },
});
/* the Focus page follows the break: its clock stays in step, and when it ends the page comes back */
setInterval(() => {
  if (route !== "focus") return;
  if (document.getElementById("fxBreak")) {
    if (!FC_BREAK.active) viewFocus();
    else fxBreakSync(false);
  }
}, 500);
/* full screen: the controls fade until the mouse moves */
let FX_IDLE_T = 0,
  FX_FS_LEFT = 0;
function fxWakeControls() {
  const fx = document.querySelector(".fx");
  if (!fx) return;
  fx.classList.remove("idle");
  clearTimeout(FX_IDLE_T);
  if (document.fullscreenElement === fx)
    FX_IDLE_T = setTimeout(() => {
      const a = document.activeElement;
      if (
        document.fullscreenElement === fx &&
        !(a && a.tagName === "INPUT" && fx.contains(a))
      )
        fx.classList.add("idle");
    }, 2600);
}
document.addEventListener("mousemove", fxWakeControls, { passive: true });
document.addEventListener("keydown", fxWakeControls, true);
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) FX_FS_LEFT = Date.now();
  fxWakeControls();
  if (!document.fullscreenElement) {
    const fx = document.querySelector(".fx");
    if (fx) fx.classList.remove("idle");
  }
});
/* when a session ends, the water stops and the screen may sleep */
{
  const base = endFocusSession;
  endFocusSession = function () {
    if (FX_DRIP) FX_DRIP.stop();
    FX_DRIP = null;
    fxWake(false);
    return base.apply(this, arguments);
  };
}
/* starting a new session clears an old break offer */
{
  const base = startFocusSession;
  startFocusSession = function () {
    FX_BREAK_OFFER = null;
    return base.apply(this, arguments);
  };
}
