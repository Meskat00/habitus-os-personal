"use strict";
/* ================================================================
   Physics GRE trainer (v5.14). Every practice question becomes data:
   area, time, right or wrong, and why. Four modes (drill, mixed set,
   full mock, review), a dashboard, and links to Today, Plan my day,
   Spaced review, countdowns and the problem log.
   The question bank (js/gre-bank.js) and KaTeX load only when needed.
================================================================ */

/* ETS content areas and weights (GRE Physics Test practice book) */
const GRE_AREAS = [
  { id: "cm", name: "Classical mechanics", w: 20 },
  { id: "em", name: "Electromagnetism", w: 18 },
  { id: "ow", name: "Optics and waves", w: 8 },
  { id: "th", name: "Thermodynamics and stat mech", w: 10 },
  { id: "qm", name: "Quantum mechanics", w: 13 },
  { id: "at", name: "Atomic physics", w: 10 },
  { id: "sr", name: "Special relativity", w: 6 },
  { id: "lab", name: "Laboratory methods", w: 6 },
  { id: "sp", name: "Specialized topics", w: 9 },
];
const GRE_WHY = [
  ["concept", "Concept"],
  ["algebra", "Algebra"],
  ["misread", "Misread"],
  ["time", "Out of time"],
  ["guess", "Guessed"],
];
const GRE_MODE = {
  drill: { label: "Drill", n: 10 },
  mixed: { label: "Mixed set", n: 25 },
  mock: { label: "Full mock", n: 70, min: 120 },
  review: { label: "Review", n: 20 },
};
/* 2026-27 test windows (ETS schedule) */
const GRE_WINDOWS = [
  { start: "2026-09-14", end: "2026-09-27" },
  { start: "2026-10-19", end: "2026-11-01" },
  { start: "2027-04-19", end: "2027-05-02" },
];
const GRE_LETTERS = ["A", "B", "C", "D", "E"];
const GRE_ICON = NAV_ICONS.gre;

/* The set in progress is also written to localStorage at once, so a reload or a
   closed tab straight after an answer loses nothing (the main save waits 600 ms). */
const GRE_STASH = "habitus-gre-session";
function greStash() {
  try {
    localStorage.setItem(GRE_STASH, JSON.stringify({ at: Date.now(), s: S.greSession || null }));
  } catch (e) {
    hwarn("gre.stash", e);
  }
}
/* called by boot: a stash newer than the last full save wins */
function greRestoreStash() {
  try {
    const x = JSON.parse(localStorage.getItem(GRE_STASH) || "null");
    if (x && x.at && (!Health.lastSave || x.at > Health.lastSave)) S.greSession = normGreSession(x.s);
  } catch (e) {
    hwarn("gre.restore", e);
  }
}
function greCommit(label, fn) {
  commit(label, fn);
  greStash();
}
function greG() {
  if (!S.gre || typeof S.gre !== "object" || !Array.isArray(S.gre.answers)) S.gre = normGre(S.gre);
  return S.gre;
}
const greArea = (id) => GRE_AREAS.find((a) => a.id === id) || { id, name: id, w: 0 };

/* ---------- the bank ---------- */
let GRE_BANK = null,
  greLoading = null;
function greParse(src, areas) {
  const ok = areas || GRE_AREA_IDS;
  const out = [];
  for (const block of String(src || "").split(/\n## /)) {
    const lines = block.replace(/^## /, "").trim().split("\n");
    if (lines.length < 8 || !lines[0].includes("|")) continue;
    const [area, id] = lines[0].split("|").map((x) => x.trim());
    const stem = [],
      choices = [],
      why = [];
    let answer = -1;
    for (const l of lines.slice(1)) {
      const m = l.match(/^\(([A-E])\) (.*)$/);
      if (m) choices.push(m[2]);
      else if (l.startsWith("> ")) answer = GRE_LETTERS.indexOf(l.slice(2).trim());
      else if (l.startsWith("? ")) why.push(l.slice(2));
      else if (!choices.length && l.trim()) stem.push(l);
    }
    if (choices.length === 5 && answer >= 0 && ok.includes(area))
      out.push({ id, area, stem: stem.join(" "), choices, answer, explain: why.join(" "), bank: true });
  }
  return out;
}
function greLoadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
}
function greLoad() {
  if (GRE_BANK) return Promise.resolve();
  if (greLoading) return greLoading;
  const v = typeof BUILD === "string" ? BUILD : "1";
  if (!document.getElementById("katexCss")) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.id = "katexCss";
    l.href = "./vendor/katex/0.16.47/katex.min.css";
    document.head.appendChild(l);
  }
  const katexP = window.katex ? Promise.resolve() : greLoadScript("./vendor/katex/0.16.47/katex.min.js").catch((e) => hwarn("gre.katex", e));
  greLoading = Promise.all([self.GRE_BANK_SRC ? Promise.resolve() : greLoadScript("./js/gre-bank.js?v=" + v), katexP])
    .then(() => {
      GRE_BANK = greParse(self.GRE_BANK_SRC);
    })
    .catch((e) => {
      greLoading = null;
      hwarn("gre.load", e);
      throw e;
    });
  return greLoading;
}
function greAll() {
  return (GRE_BANK || []).concat(greG().custom.map((q) => Object.assign({ bank: false }, q)));
}
const greQ = (id) => greAll().find((q) => q.id === id) || null;
/* text with $...$ maths; everything outside the maths is escaped */
function greMath(s) {
  return String(s == null ? "" : s)
    .split(/(\$[^$]+\$)/g)
    .map((p) => {
      if (p.length > 2 && p[0] === "$" && p[p.length - 1] === "$") {
        const tex = p.slice(1, -1);
        if (window.katex)
          try {
            return window.katex.renderToString(tex, { throwOnError: false, output: "html" });
          } catch (e) {
            hwarn("gre.tex", e);
          }
        return `<span class="gre-tex">${esc(tex)}</span>`;
      }
      return esc(p);
    })
    .join("");
}

/* ---------- statistics ---------- */
/* answers plus attempts at logged problems tagged with a GRE area, oldest first */
function greHistory() {
  const g = greG();
  const fromProblems = [];
  for (const p of S.problems || [])
    if (p.greArea && GRE_AREA_IDS.includes(p.greArea))
      for (const a of p.attempts || []) fromProblems.push({ q: "p-" + p.id, area: p.greArea, ok: (a.quality || 0) >= 3, sec: 0, at: a.date || "", why: "" });
  return g.answers.concat(fromProblems).sort((a, b) => String(a.at).localeCompare(String(b.at)));
}
function greStats() {
  const hist = greHistory(),
    g = greG();
  const areas = GRE_AREAS.map((a) => {
    const last = hist.filter((h) => h.area === a.id).slice(-50);
    const ok = last.filter((h) => h.ok).length;
    return { id: a.id, name: a.name, w: a.w, n: last.length, ok, acc: last.length ? ok / last.length : null };
  });
  const tried = areas.filter((a) => a.n >= 3).sort((x, y) => x.acc - y.acc || y.w - x.w);
  const weak = tried.slice(0, 3).map((a) => a.id);
  const timed = g.answers.filter((a) => a.sec > 0).slice(-50);
  const pace = timed.length ? Math.round(timed.reduce((s, a) => s + a.sec, 0) / timed.length) : null;
  const wrong = g.answers.filter((a) => !a.ok && a.why).slice(-200);
  const why = {};
  for (const [k] of GRE_WHY) why[k] = wrong.filter((a) => a.why === k).length;
  const due = Object.values(g.cards).filter((c) => c.due <= dayKey()).length;
  return { areas, weak, pace, why, whyN: wrong.length, due, total: hist.length };
}
/* the area a drill should work on: the weakest tried area, else the heaviest untried one */
function greDrillArea() {
  const st = greStats();
  if (st.weak.length) return st.weak[0];
  const untried = st.areas.filter((a) => a.n < 3).sort((x, y) => y.w - x.w);
  return (untried[0] || st.areas[0]).id;
}
function greNextWindow(today) {
  today = today || dayKey();
  return GRE_WINDOWS.find((w) => w.end >= today) || null;
}
/* the date the countdown aims at: your booked date, else the next window's first day */
function greTarget() {
  const g = greG(),
    t = dayKey();
  if (g.testDate && g.testDate >= t) return { date: g.testDate, booked: true };
  const w = greNextWindow(t);
  return w ? { date: w.start, booked: false, window: w } : null;
}
function greDaysTo(date) {
  return Math.round((parseD(date) - parseD(dayKey())) / 864e5);
}

/* ---------- choosing questions ---------- */
function greShuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function greSeen() {
  const m = {};
  greG().answers.forEach((a, i) => {
    m[a.q] = { i, ok: a.ok };
  });
  return m;
}
/* unseen first, then last answered wrong, then longest ago */
function grePick(area, n, exclude) {
  const seen = greSeen(),
    ex = exclude || new Set();
  const pool = greShuffle(greAll().filter((q) => (!area || q.area === area) && !ex.has(q.id)));
  const rank = (q) => (seen[q.id] ? (seen[q.id].ok ? 2 : 1) : 0);
  return pool
    .sort((a, b) => rank(a) - rank(b) || (seen[a.id] ? seen[a.id].i : -1) - (seen[b.id] ? seen[b.id].i : -1))
    .slice(0, n)
    .map((q) => q.id);
}
/* how many questions per area for a set of n, by the ETS weights (largest remainder) */
function greAlloc(n) {
  const raw = GRE_AREAS.map((a) => ({ id: a.id, x: (a.w * n) / 100 }));
  const out = {};
  let used = 0;
  for (const r of raw) {
    out[r.id] = Math.floor(r.x);
    used += out[r.id];
  }
  raw.sort((a, b) => b.x - Math.floor(b.x) - (a.x - Math.floor(a.x)));
  for (let i = 0; used < n; i++, used++) out[raw[i % raw.length].id]++;
  return out;
}
function greMixedQids(n) {
  const alloc = greAlloc(n),
    picked = new Set();
  for (const a of GRE_AREAS) for (const id of grePick(a.id, alloc[a.id], picked)) picked.add(id);
  if (picked.size < n) for (const id of grePick(null, n - picked.size, picked)) picked.add(id);
  return greShuffle([...picked]);
}

/* ---------- sets ---------- */
let greUI = { view: "home", qStart: 0 };
function greNewSession(mode, area) {
  const g = greG(),
    t = dayKey();
  let qids = [];
  if (mode === "drill") qids = grePick(area, GRE_MODE.drill.n);
  else if (mode === "review")
    qids = Object.keys(g.cards)
      .filter((k) => g.cards[k].due <= t && greQ(k))
      .sort((a, b) => g.cards[a].due.localeCompare(g.cards[b].due))
      .slice(0, GRE_MODE.review.n);
  else qids = greMixedQids(GRE_MODE[mode].n);
  if (!qids.length) return null;
  const order = {};
  for (const q of qids) order[q] = greShuffle([0, 1, 2, 3, 4]);
  const now = Date.now();
  return {
    id: uid(),
    mode,
    area: mode === "drill" ? area : "",
    qids,
    order,
    picks: {},
    i: 0,
    startedAt: now,
    endsAt: mode === "mock" ? now + GRE_MODE.mock.min * 60000 : 0,
    revealed: false,
  };
}
async function greStart(mode, area) {
  try {
    await greLoad();
  } catch (e) {
    toast("Couldn't load the questions. Check your connection and try again.");
    return;
  }
  if (S.greSession && !(await confirmDanger({ title: "Start a new set?", body: "The set in progress will be ended and its answers saved.", verb: "Start a new set" }))) return;
  if (S.greSession) greFinish(true);
  if (mode === "drill") area = area || greDrillArea();
  const s = greNewSession(mode, area);
  if (!s) {
    toast(mode === "review" ? "No mistakes are due. Nice." : "No questions for that area yet. Add one.");
    return;
  }
  greCommit("gre-start", () => {
    S.greSession = s;
  });
  greUI = { view: "session", qStart: Date.now() };
  if (route !== "gre") go("gre");
  else viewGre();
}
function greCur() {
  const s = S.greSession;
  return s ? s.qids[s.i] : null;
}
/* the correct choice's position on screen */
function greCorrectPos(s, qid) {
  const q = greQ(qid);
  return q ? s.order[qid].indexOf(q.answer) : -1;
}
function greSecNow() {
  return Math.max(0, Math.round((Date.now() - (greUI.qStart || Date.now())) / 1000));
}
/* pos = position on screen (0-4) */
function grePickPos(pos) {
  const s = S.greSession;
  if (!s || s.revealed) return;
  const qid = greCur(),
    c = s.order[qid][pos];
  const prev = s.picks[qid] || { c: -1, sec: 0, flag: false };
  greCommit("gre-pick", () => {
    s.picks[qid] = Object.assign({}, prev, { c });
  });
  greRender();
}
function greConfirm() {
  const s = S.greSession;
  if (!s) return;
  const qid = greCur(),
    p = s.picks[qid];
  const learn = s.mode === "drill" || s.mode === "review";
  if (learn) {
    if (s.revealed) return greNext();
    if (!p || p.c < 0) {
      toast("Choose an answer first");
      return;
    }
    const q = greQ(qid),
      ok = p.c === q.answer,
      sec = p.sec + greSecNow();
    greCommit("gre-answer", () => {
      s.picks[qid] = Object.assign({}, p, { sec, done: true });
      s.revealed = true;
      greRecord(s, qid, ok, p.c, sec);
    });
    greRender();
    return;
  }
  /* test modes: keep the pick, move on */
  const last = s.i >= s.qids.length - 1;
  greCommit("gre-move", () => {
    if (p) p.sec += greSecNow();
    if (!last) s.i++;
  });
  greUI.qStart = Date.now();
  greRender(last);
}
function greNext() {
  const s = S.greSession;
  if (!s) return;
  if (s.i >= s.qids.length - 1) {
    greFinish();
    return;
  }
  greCommit("gre-next", () => {
    s.i++;
    s.revealed = false;
  });
  greUI.qStart = Date.now();
  greRender();
}
function greGoto(i) {
  const s = S.greSession;
  if (!s || s.mode === "drill" || s.mode === "review") return;
  const qid = greCur();
  greCommit("gre-goto", () => {
    if (s.picks[qid]) s.picks[qid].sec += greSecNow();
    s.i = clamp(0, s.qids.length - 1, i);
  });
  greUI.qStart = Date.now();
  greRender();
}
function greFlag() {
  const s = S.greSession;
  if (!s) return;
  const qid = greCur(),
    p = s.picks[qid] || { c: -1, sec: 0, flag: false };
  greCommit("gre-flag", () => {
    s.picks[qid] = Object.assign({}, p, { flag: !p.flag });
  });
  greRender();
}
/* one answer into the history; wrong answers get a review card, right ones move theirs on */
function greRecord(s, qid, ok, c, sec) {
  const g = greG(),
    q = greQ(qid),
    t = dayKey();
  if (!q) return;
  g.answers.push({ sid: s.id, q: qid, area: q.area, ok, c, sec, at: t, mode: s.mode, why: "" });
  if (g.answers.length > 1000) g.answers.splice(0, g.answers.length - 1000);
  const card = g.cards[qid];
  if (!ok) g.cards[qid] = { due: dayKey(addDays(new Date(), 1)), ok: [] };
  else if (card) {
    const days = card.ok.includes(t) ? card.ok : card.ok.concat(t);
    if (days.length >= 2) delete g.cards[qid];
    else g.cards[qid] = { due: dayKey(addDays(new Date(), 3)), ok: days };
  }
}
function greFinish(quiet) {
  const s = S.greSession;
  if (!s) return;
  const learn = s.mode === "drill" || s.mode === "review";
  const qid = greCur();
  if (!learn && s.picks[qid]) s.picks[qid].sec += greSecNow();
  greCommit("gre-finish", () => {
    const g = greG();
    if (!learn)
      for (const id of s.qids) {
        const p = s.picks[id] || { c: -1, sec: 0 },
          q = greQ(id);
        if (q) greRecord(s, id, p.c === q.answer, p.c, p.sec);
      }
    const mine = g.answers.filter((a) => a.sid === s.id);
    if (s.mode === "mock") {
      const total = s.qids.length,
        correct = mine.filter((a) => a.ok).length;
      g.mocks.push({ id: s.id, date: dayKey(), correct, total, pct: Math.round((correct / total) * 100), min: Math.round((Date.now() - s.startedAt) / 60000), source: "habitus", name: "Full mock" });
      if (g.mocks.length > 100) g.mocks.splice(0, g.mocks.length - 100);
    }
    g.lastSid = s.id;
    S.greSession = null;
  });
  greUI = { view: quiet ? "home" : "result", qStart: 0, sid: s.id, mode: s.mode, area: s.area };
  if (!quiet) {
    if (route === "gre") viewGre();
    else go("gre");
  }
}
function greSetWhy(sid, qid, why) {
  greCommit("gre-why", () => {
    const a = greG()
      .answers.slice()
      .reverse()
      .find((x) => x.sid === sid && x.q === qid);
    if (a) a.why = a.why === why ? "" : why;
  });
}

/* ---------- pages ---------- */
function greFlapHTML(n) {
  return `<span class="gre-flap" aria-hidden="true">${String(Math.max(0, n))
    .split("")
    .map((d) => `<b>${d}</b>`)
    .join("")}</span>`;
}
function greCountHTML() {
  const tg = greTarget();
  if (!tg) return `<div class="gre-count"><p class="sub">No test window is scheduled. Add your test date.</p><button class="btn btn-sm" data-action="gre-settings">Set test date</button></div>`;
  const n = greDaysTo(tg.date);
  return `<div class="gre-count">
    <div class="gre-count-n">${greFlapHTML(n)}<span class="sr-only">${n}</span><span class="gre-count-u">${n === 1 ? "day" : "days"}</span></div>
    <p class="gre-count-t">${tg.booked ? `to your test on ${fmtDT(tg.date)}` : `to the next test window, ${fmtD(tg.window.start)} to ${fmtD(tg.window.end)}`}</p>
    <button class="btn btn-ghost btn-xs" data-action="gre-settings">${tg.booked ? "Change test date or target" : "Add your test date"}</button></div>`;
}
function greModesHTML(st) {
  const area = greDrillArea();
  return `<div class="gre-modes">
    <div class="gre-mode is-main"><div><b>Drill</b><span class="sub">10 questions, one area, about 15 min</span></div>
      <div class="gre-drill-go"><select class="input" id="greDrillArea" aria-label="Drill area">${GRE_AREAS.map((a) => `<option value="${a.id}"${a.id === area ? " selected" : ""}>${esc(a.name)}${st.weak.includes(a.id) ? " (weak)" : ""}</option>`).join("")}</select>
      <button class="btn btn-primary" data-action="gre-start" data-v="drill">${UI_I.play} Start drill</button></div></div>
    <button class="gre-mode" data-action="gre-start" data-v="mixed"><b>Mixed set</b><span class="sub">25 questions, all areas, test pace</span></button>
    <button class="gre-mode" data-action="gre-start" data-v="mock"><b>Full mock</b><span class="sub">70 questions, 2 hours, no pauses</span></button>
    <button class="gre-mode" data-action="gre-start" data-v="review"${st.due ? "" : " disabled"}><b>Review mistakes</b><span class="sub">${st.due ? `${st.due} due today` : "Nothing due"}</span></button>
  </div>`;
}
function greAreasHTML(st) {
  const rows = st.areas
    .map((a) => {
      const pct = a.acc == null ? null : Math.round(a.acc * 100);
      const weak = st.weak.includes(a.id);
      return `<div class="gre-arow${weak ? " is-weak" : ""}"><span class="gre-aname">${esc(a.name)} <small class="faint">${a.w}%</small></span>
      <span class="gre-abar" aria-hidden="true"><i style="width:${pct || 0}%"></i></span>
      <span class="gre-aval mono">${pct == null ? `<span class="faint">${a.n ? a.n + " tried" : "not tried"}</span>` : pct + "%"}</span>
      <span class="gre-atag">${weak ? `<span class="pill high">weak</span>` : a.n ? `<small class="faint">${a.n} q</small>` : ""}</span></div>`;
    })
    .join("");
  return `<div class="card"><div class="plan-col-head"><h3>Accuracy by area</h3><span class="sub">last 50 answers in each</span></div>
    <div class="gre-areas" role="table" aria-label="Accuracy by area">${rows}</div>
    <p class="hint">Weights are the share of the test from the ETS practice book. Weak areas need 3 or more answers.</p></div>`;
}
/* practice-test percent over time, with the target as a reference line */
function greScoresHTML() {
  const g = greG(),
    ms = g.mocks.slice(-20);
  const head = `<div class="plan-col-head"><h3>Practice test scores</h3><button class="btn btn-ghost btn-xs" data-action="gre-log-test">Log a practice test</button></div>`;
  if (!ms.length) return `<div class="card">${head}${emptyHTML(UI_I.chart, "Take a full mock or log an official practice test to see your line.")}</div>`;
  const W = 520,
    H = 190,
    L = 34,
    R = 12,
    T = 12,
    B = 26;
  const x = (i) => L + (ms.length === 1 ? (W - L - R) / 2 : (i / (ms.length - 1)) * (W - L - R));
  const y = (p) => T + (1 - p / 100) * (H - T - B);
  const pts = ms.map((m, i) => [x(i), y(m.pct)]);
  const grid = [0, 25, 50, 75, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gre-grid"/><text x="${L - 6}" y="${y(v) + 4}" class="gre-axis" text-anchor="end">${v}</text>`).join("");
  const line = pts.length > 1 ? `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" class="gre-line" pathLength="1" data-draw="gre-scores"/>` : "";
  const dots = ms
    .map((m, i) => `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="5" class="gre-dot${m.source === "official" ? " is-official" : ""}"><title>${esc(fmtD(m.date))}: ${m.pct}% (${m.correct} of ${m.total})${m.name ? " · " + esc(m.name) : ""}</title></circle>`)
    .join("");
  const ty = y(g.target);
  const last = ms[ms.length - 1];
  return `<div class="card">${head}
    <svg class="gre-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Practice test scores: latest ${last.pct}% on ${esc(fmtD(last.date))}; target ${g.target}%">
      ${grid}<line x1="${L}" x2="${W - R}" y1="${ty}" y2="${ty}" class="gre-target"/><text x="${W - R}" y="${ty - 5}" class="gre-axis gre-target-t" text-anchor="end">target ${g.target}%</text>
      ${line}${dots}
      <text x="${L}" y="${H - 6}" class="gre-axis">${esc(fmtD(ms[0].date))}</text><text x="${W - R}" y="${H - 6}" class="gre-axis" text-anchor="end">${esc(fmtD(last.date))}</text></svg>
    <p class="hint">Percent correct. Filled dots are Habitus mocks; hollow dots are official practice tests you logged.</p></div>`;
}
function greWhyHTML(st) {
  const pace = st.pace,
    g = greG();
  const n = st.whyN,
    careless = st.why.algebra + st.why.misread;
  const segs = [
    ["concept", "Concept", st.why.concept],
    ["careless", "Careless (algebra, misread)", careless],
    ["time", "Out of time", st.why.time],
    ["guess", "Guessed", st.why.guess],
  ].filter((x) => x[2]);
  const bar = n
    ? `<div class="gre-why-bar" role="img" aria-label="${segs.map((s) => `${s[1]} ${s[2]}`).join(", ")}">${segs.map((s) => `<i class="w-${s[0]}" style="flex:${s[2]}"></i>`).join("")}</div>
      <div class="gre-why-key">${segs.map((s) => `<span><i class="w-${s[0]}" aria-hidden="true"></i>${s[1]} <b class="mono">${s[2]}</b></span>`).join("")}</div>`
    : `<p class="sub">After a wrong answer, tap why it went wrong. The causes add up here.</p>`;
  return `<div class="card"><div class="plan-col-head"><h3>Pace and mistakes</h3></div>
    <div class="kv"><span class="k">Seconds per question (last 50)</span><span class="mono">${pace == null ? "—" : pace + " s"} <small class="faint">target ${g.pace} s</small></span></div>
    ${pace != null ? `<div class="bar" role="progressbar" aria-label="Pace against target" aria-valuenow="${pace}" aria-valuemin="0" aria-valuemax="${g.pace * 2}"><i style="width:${Math.min(100, (pace / (g.pace * 2)) * 100)}%"${pace > g.pace ? ' class="is-late"' : ""}></i></div>` : ""}
    <h4 class="sec-h" style="margin-top:1rem">Why answers went wrong <span class="lx-count">${n}</span></h4>${bar}</div>`;
}
function greBankHTML() {
  const g = greG(),
    all = greAll();
  const per = GRE_AREAS.map((a) => `<span class="gre-chip">${esc(a.name)} <b class="mono">${all.filter((q) => q.area === a.id).length}</b></span>`).join("");
  const mine = g.custom.length
    ? g.custom
        .map(
          (q) => `<div class="row-item"><div class="t"><b>${esc(q.stem.slice(0, 120))}${q.stem.length > 120 ? "…" : ""}</b><small>${esc(greArea(q.area).name)}${q.source ? " · " + esc(q.source) : ""}</small></div>
      <button class="icon-btn" data-action="gre-q-edit" data-id="${q.id}" aria-label="Edit question">${UI_I.pen}</button><button class="icon-btn" data-action="gre-q-del" data-id="${q.id}" aria-label="Delete question">${UI_I.trash}</button></div>`,
        )
        .join("")
    : `<p class="sub">Add questions from your own books. Write maths between dollar signs, like $E = mc^2$.</p>`;
  return `<div class="card"><div class="plan-col-head"><h3>Question bank</h3><button class="btn btn-sm" data-action="gre-q-add">${UI_I.plus} Add a question</button></div>
    <div class="gre-chips">${per}</div>
    <p class="hint">${GRE_BANK ? GRE_BANK.length : "…"} starter questions written for Habitus, plus your own. Logged problems with a GRE area count too.</p>
    <h4 class="sec-h">Your questions <span class="lx-count">${g.custom.length}</span></h4>${mine}</div>`;
}
function greResumeHTML() {
  const s = S.greSession;
  if (!s) return "";
  const done = Object.values(s.picks).filter((p) => p.c >= 0).length;
  const left = s.endsAt ? Math.max(0, Math.round((s.endsAt - Date.now()) / 60000)) : null;
  return `<div class="card gre-resume"><div><b>${GRE_MODE[s.mode].label} in progress</b><span class="sub">${done} of ${s.qids.length} answered${left != null ? ` · ${left} min left` : ""}</span></div>
    <button class="btn btn-primary" data-action="gre-resume">${UI_I.play} Resume</button></div>`;
}
function greHomeHTML() {
  const st = greStats();
  return `${viewHead("GRE trainer", `Physics GRE: 70 questions in 2 hours, nine areas.`, `<button class="btn btn-primary" data-action="gre-start" data-v="drill">${UI_I.play} Start a 10-question drill</button>`)}
  ${greResumeHTML()}
  <div class="card gre-hero">${greCountHTML()}${greModesHTML(st)}</div>
  ${st.total ? "" : `<div class="card gre-first">${emptyHTML(GRE_ICON, "Your first drill shows which area to work on.", `<button class="btn btn-primary btn-sm" data-action="gre-start" data-v="drill">Start a 10-question drill</button>`)}</div>`}
  <div class="grid g2 gre-grid2">${greAreasHTML(st)}${greScoresHTML()}</div>
  <div class="grid g2 gre-grid2">${greWhyHTML(st)}${greBankHTML()}</div>`;
}
function greTimerText() {
  const s = S.greSession;
  if (!s) return { t: "", late: false };
  const g = greG();
  if (s.mode === "mock") {
    const left = Math.max(0, Math.round((s.endsAt - Date.now()) / 1000));
    const unanswered = s.qids.filter((q) => !(s.picks[q] && s.picks[q].c >= 0)).length;
    const h = Math.floor(left / 3600),
      m = Math.floor((left % 3600) / 60),
      sec = left % 60;
    return { t: `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")} left`, late: left < unanswered * g.pace, out: left <= 0 };
  }
  const p = s.picks[greCur()];
  const el = (s.revealed ? 0 : greSecNow()) + (p && !s.revealed ? p.sec : 0);
  const shown = s.revealed && p ? p.sec : el;
  return { t: `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, "0")}`, late: shown > g.pace };
}
function greSessionHTML(atEnd) {
  const s = S.greSession,
    qid = greCur(),
    q = greQ(qid);
  if (!q) return `<div class="card">${emptyHTML(GRE_ICON, "This question is no longer in the bank.")}<button class="btn" data-action="gre-skip">Skip it</button></div>`;
  const learn = s.mode === "drill" || s.mode === "review";
  const p = s.picks[qid] || { c: -1, sec: 0, flag: false };
  const ord = s.order[qid],
    right = q.answer;
  const title = s.mode === "drill" ? `Drill · ${greArea(s.area).name}` : GRE_MODE[s.mode].label;
  const done = Object.values(s.picks).filter((x) => x.c >= 0).length;
  const choices = ord
    .map((ci, pos) => {
      const sel = p.c === ci;
      const cls = s.revealed ? (ci === right ? " is-right" : sel ? " is-wrong" : "") : "";
      return `<button type="button" role="radio" aria-checked="${sel}" class="gre-choice${sel ? " sel" : ""}${cls}" data-action="gre-pick" data-i="${pos}"${s.revealed ? " disabled" : ""}>
      <span class="gre-letter" aria-hidden="true">${GRE_LETTERS[pos]}</span><span class="gre-ctext">${greMath(q.choices[ci])}</span>
      ${s.revealed && ci === right ? `<span class="gre-mark">${UI_I.check}<span class="sr-only">correct</span></span>` : s.revealed && sel ? `<span class="gre-mark">${UI_I.x}<span class="sr-only">your answer</span></span>` : ""}</button>`;
    })
    .join("");
  let after = "";
  if (s.revealed) {
    const ok = p.c === right;
    const rec = greG()
      .answers.slice()
      .reverse()
      .find((a) => a.sid === s.id && a.q === qid);
    after = `<div class="gre-explain${ok ? " is-ok" : " is-bad"}" role="status">
      <b>${ok ? "Correct." : `Not quite. The answer is ${GRE_LETTERS[ord.indexOf(right)]}.`}</b>
      <p>${greMath(q.explain)}</p>
      ${ok ? "" : `<div class="gre-why"><span class="sub">Why did it go wrong?</span><div class="chips" role="group" aria-label="Why it went wrong">${GRE_WHY.map(([k, l]) => `<button type="button" class="chip${rec && rec.why === k ? " sel" : ""}" aria-pressed="${!!rec && rec.why === k}" data-action="gre-why" data-sid="${s.id}" data-q="${qid}" data-v="${k}">${l}</button>`).join("")}</div></div>`}</div>`;
  }
  const tm = greTimerText();
  const foot = learn
    ? `<button class="btn btn-ghost btn-sm" data-action="gre-flag" aria-pressed="${!!p.flag}">${p.flag ? "Flagged" : "Flag"} <kbd class="kbd">F</kbd></button>
       <button class="btn btn-primary" data-action="gre-confirm">${s.revealed ? (s.i >= s.qids.length - 1 ? "See results" : "Next question") : "Check answer"} <kbd class="kbd">Enter</kbd></button>`
    : `<button class="btn btn-ghost btn-sm" data-action="gre-goto" data-v="${s.i - 1}"${s.i === 0 ? " disabled" : ""}>Previous</button>
       <button class="btn btn-ghost btn-sm" data-action="gre-flag" aria-pressed="${!!p.flag}">${p.flag ? "Flagged" : "Flag"} <kbd class="kbd">F</kbd></button>
       ${s.i < s.qids.length - 1 ? `<button class="btn btn-primary" data-action="gre-confirm">Next <kbd class="kbd">Enter</kbd></button>` : `<button class="btn btn-primary" data-action="gre-end">Finish and score</button>`}`;
  const palette = learn
    ? ""
    : `<nav class="gre-pal" aria-label="Questions">${s.qids
        .map((id, i) => {
          const x = s.picks[id];
          return `<button type="button" class="gre-pal-b${i === s.i ? " on" : ""}${x && x.c >= 0 ? " ans" : ""}${x && x.flag ? " flag" : ""}" data-action="gre-goto" data-v="${i}" aria-label="Question ${i + 1}${x && x.c >= 0 ? ", answered" : ""}${x && x.flag ? ", flagged" : ""}"${i === s.i ? ' aria-current="true"' : ""}>${i + 1}</button>`;
        })
        .join("")}</nav>
      <p class="hint">${done} of ${s.qids.length} answered. Unanswered questions count as wrong.${atEnd ? ` <button class="btn btn-sm" data-action="gre-end">Finish and score</button>` : ""}</p>`;
  return `<div class="gre-session" data-mode="${s.mode}">
    <div class="gre-top">
      <button class="btn btn-ghost btn-sm" data-action="gre-leave">${learn ? "End set" : "Save and leave"}</button>
      <span class="gre-top-t">${esc(title)}</span>
      <span class="mono gre-top-n">${s.i + 1} / ${s.qids.length}</span>
      <span class="gre-timer mono${tm.late ? " late" : ""}" id="greTimer" aria-label="Time">${tm.t}</span>
    </div>
    <div class="gre-prog" aria-hidden="true"><i style="width:${Math.round(((learn ? s.i + (s.revealed ? 1 : 0) : done) / s.qids.length) * 100)}%"></i></div>
    <article class="gre-q" aria-labelledby="greStem">
      <p class="gre-stem" id="greStem">${greMath(q.stem)}</p>
      <div class="gre-choices" role="radiogroup" aria-labelledby="greStem">${choices}</div>
      ${after}
      <div class="gre-foot">${foot}</div>
      <p class="gre-keys hint">Keys: 1 to 5 choose, Enter ${learn ? "checks" : "goes on"}, F flags${learn ? "" : ", arrows move"}.</p>
    </article>
    ${palette}
  </div>`;
}
function greResultHTML() {
  const g = greG(),
    sid = greUI.sid || g.lastSid;
  const mine = g.answers.filter((a) => a.sid === sid);
  if (!mine.length) {
    greUI.view = "home";
    return greHomeHTML();
  }
  const ok = mine.filter((a) => a.ok).length,
    pct = Math.round((ok / mine.length) * 100);
  const mode = mine[0].mode;
  const secs = mine.filter((a) => a.sec > 0);
  const pace = secs.length ? Math.round(secs.reduce((s, a) => s + a.sec, 0) / secs.length) : null;
  const byArea = GRE_AREAS.map((a) => {
    const xs = mine.filter((m) => m.area === a.id);
    return xs.length ? `<span class="gre-chip">${esc(a.name)} <b class="mono">${xs.filter((m) => m.ok).length}/${xs.length}</b></span>` : "";
  }).join("");
  const wrong = mine.filter((a) => !a.ok);
  const list = wrong
    .map((a) => {
      const q = greQ(a.q);
      if (!q) return "";
      return `<div class="gre-wrong"><p class="gre-wstem">${greMath(q.stem)}</p>
      <p class="sub">Your answer: ${a.c >= 0 ? greMath(q.choices[a.c]) : "none"} · Correct: ${greMath(q.choices[q.answer])}</p>
      <details><summary>Explanation</summary><p>${greMath(q.explain)}</p></details>
      <div class="chips" role="group" aria-label="Why it went wrong">${GRE_WHY.map(([k, l]) => `<button type="button" class="chip${a.why === k ? " sel" : ""}" aria-pressed="${a.why === k}" data-action="gre-why" data-sid="${sid}" data-q="${a.q}" data-v="${k}">${l}</button>`).join("")}</div></div>`;
    })
    .join("");
  return `${viewHead("GRE trainer", `${GRE_MODE[mode].label} finished`, `<button class="btn" data-action="gre-home">Back to the trainer</button>`)}
  <div class="card gre-result">
    <div class="gre-score"><b class="font-display mono">${pct}%</b><span>${ok} of ${mine.length} correct${pace != null ? ` · ${pace} s per question` : ""}</span></div>
    <div class="gre-chips">${byArea}</div>
    <div class="head-actions">${wrong.length ? `<span class="sub">${wrong.length} wrong answer${wrong.length > 1 ? "s" : ""} will come back in Review mistakes.</span>` : `<span class="sub">No mistakes in this set.</span>`}
      <button class="btn btn-primary" data-action="gre-start" data-v="drill">${UI_I.play} Another drill</button></div>
  </div>
  ${wrong.length ? `<div class="card"><div class="plan-col-head"><h3>Wrong answers</h3><span class="sub">tap why each one went wrong</span></div>${list}</div>` : ""}`;
}
function viewGre() {
  const s = S.greSession;
  if (greUI.view === "session" && !s) greUI.view = "home";
  if (!GRE_BANK) {
    setHTML("#view", `${viewHead("GRE trainer", "Loading the questions…")}<div class="card"><p class="sub">One moment.</p></div>`);
    greLoad()
      .then(() => {
        if (route === "gre") viewGre();
      })
      .catch(() => {
        if (route === "gre") setHTML("#view", `${viewHead("GRE trainer", "Couldn't load the questions.")}<div class="card"><p class="sub">Check your connection, then open this page again.</p></div>`);
      });
    return;
  }
  if (greUI.view === "session" && s) {
    if (s.endsAt && Date.now() >= s.endsAt) {
      greFinish();
      return;
    }
    if (!greUI.qStart) greUI.qStart = Date.now();
    setHTML("#view", greSessionHTML());
    return;
  }
  setHTML("#view", greUI.view === "result" ? greResultHTML() : greHomeHTML());
}
function greRender(atEnd) {
  if (route !== "gre") return;
  if (S.greSession && greUI.view === "session") {
    const y = window.scrollY;
    setHTML("#view", greSessionHTML(atEnd));
    try {
      window.scrollTo(0, y);
    } catch (e) {
      void e;
    }
    const sel = document.querySelector(".gre-explain");
    if (sel && document.documentElement.dataset.motionEffective !== "reduced") sel.classList.add("in");
  } else viewGre();
}
function greTick() {
  if (route !== "gre" || greUI.view !== "session" || !S.greSession) return;
  const el = document.getElementById("greTimer");
  if (!el) return;
  const tm = greTimerText();
  if (tm.out) {
    toast("Time is up. Your mock has been scored.");
    greFinish();
    return;
  }
  el.textContent = tm.t;
  el.classList.toggle("late", !!tm.late);
}

/* ---------- dialogs ---------- */
function greSettingsModal() {
  const g = greG(),
    w = greNextWindow();
  openModal(
    "Physics GRE",
    w ? `Next test window: ${fmtD(w.start)} to ${fmtD(w.end)}.` : "Add the date you booked.",
    `<div class="field-row"><div>${field("Test date", "testDate", g.testDate, "", "date")}</div><div>${field("Target score (% correct)", "target", g.target, "70", "number")}</div></div>` +
      field("Target pace (seconds per question)", "pace", g.pace, "103", "number") +
      `<p class="hint">The real test is about 70 questions in 2 hours, about 103 seconds each.</p>`,
    (v) => {
      greCommit("gre-settings", () => {
        g.testDate = /^\d{4}-\d\d-\d\d$/.test(v.testDate || "") ? v.testDate : "";
        g.target = clamp(30, 100, Math.round(+v.target || 70));
        g.pace = clamp(30, 300, Math.round(+v.pace || 103));
      });
      render();
      toast("GRE settings saved");
    },
    "Save",
    UI_I.target,
  );
}
function greLogTestModal() {
  openModal(
    "Log a practice test",
    "For an official ETS practice book or another full test you took on paper.",
    field("Test name", "name", "", "e.g. GR1777") + `<div class="field-row"><div>${field("Correct", "correct", "", "48", "number")}</div><div>${field("Questions", "total", "70", "70", "number")}</div></div>` + field("Date", "date", dayKey(), "", "date"),
    (v) => {
      const total = clamp(1, 200, Math.round(+v.total || 0)),
        correct = clamp(0, total, Math.round(+v.correct || 0));
      if (!v.total || v.correct === "") {
        toast("Add how many you got right and out of how many");
        return;
      }
      greCommit("gre-log-test", () => {
        greG().mocks.push({ id: uid(), date: /^\d{4}-\d\d-\d\d$/.test(v.date || "") ? v.date : dayKey(), correct, total, pct: Math.round((correct / total) * 100), min: 0, source: "official", name: String(v.name || "").slice(0, 80) });
        greG().mocks.sort((a, b) => a.date.localeCompare(b.date));
      });
      render();
      toast("Practice test logged");
    },
    "Log test",
    UI_I.chart,
  );
}
function greQuestionModal(q) {
  const isNew = !q;
  q = q || { area: greDrillArea(), stem: "", choices: ["", "", "", "", ""], answer: 0, explain: "", source: "" };
  openModal(
    isNew ? "Add a question" : "Edit question",
    "Write maths between dollar signs, like $\\frac{1}{2}mv^2$.",
    `<div class="field-row"><div><label class="f" for="gqArea">Area</label><select class="input" id="gqArea" name="area" style="margin-top:.32rem">${GRE_AREAS.map((a) => `<option value="${a.id}"${q.area === a.id ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select></div>
    <div>${field("Source", "source", q.source, "e.g. Conquering the Physics GRE, ch. 2")}</div></div>
    <label class="f" for="gqStem">Question</label><textarea class="input" id="gqStem" name="stem" rows="3" style="margin-top:.32rem" required>${esc(q.stem)}</textarea>
    ${GRE_LETTERS.map((L, i) => field(`Choice ${L}`, "c" + i, q.choices[i], "")).join("")}
    <label class="f" for="gqAns">Correct choice</label><select class="input" id="gqAns" name="answer" style="margin-top:.32rem">${GRE_LETTERS.map((L, i) => `<option value="${i}"${q.answer === i ? " selected" : ""}>${L}</option>`).join("")}</select>
    <label class="f" for="gqWhy">Explanation</label><textarea class="input" id="gqWhy" name="explain" rows="2" style="margin-top:.32rem">${esc(q.explain)}</textarea>`,
    (v) => {
      const choices = [0, 1, 2, 3, 4].map((i) => String(v["c" + i] || "").trim());
      const stem = String(v.stem || "").trim();
      if (!stem || choices.some((c) => !c)) {
        toast("A question needs its text and all five choices");
        return;
      }
      const obj = { area: GRE_AREA_IDS.includes(v.area) ? v.area : "cm", stem, choices, answer: clamp(0, 4, +v.answer || 0), explain: String(v.explain || "").trim(), source: String(v.source || "").trim() };
      greCommit(isNew ? "gre-q-add" : "gre-q-edit", () => {
        const g = greG();
        if (isNew) g.custom.push(Object.assign({ id: "c-" + uid() }, obj));
        else Object.assign(g.custom.find((x) => x.id === q.id) || {}, obj);
      });
      render();
      toast(isNew ? "Question added" : "Question saved");
    },
    isNew ? "Add question" : "Save question",
    UI_I.plus,
  );
}

/* ---------- elsewhere in the app ---------- */
/* Today rail */
function greTodayHTML() {
  const tg = greTarget(),
    st = greStats(),
    s = S.greSession;
  if (!tg && !st.total && !s) return "";
  const n = tg ? greDaysTo(tg.date) : null;
  const weak = st.weak.length ? st.areas.find((a) => a.id === st.weak[0]) : null;
  return `<div class="card quiet gre-today"><div class="plan-col-head"><h3>Physics GRE</h3><button class="btn btn-ghost btn-xs" data-route="gre">Open</button></div>
    ${n != null ? `<p class="gre-today-n"><b class="mono">${n}</b> ${n === 1 ? "day" : "days"} ${tg.booked ? "to your test" : "to the next window"}</p>` : ""}
    <p class="sub">${weak ? `Weakest: ${esc(weak.name)}, ${Math.round(weak.acc * 100)}%` : "Your first drill shows which area to work on."}${st.due ? ` · ${st.due} mistake${st.due > 1 ? "s" : ""} due` : ""}</p>
    ${s ? `<button class="btn btn-sm" data-action="gre-resume">${UI_I.play} Resume ${GRE_MODE[s.mode].label.toLowerCase()}</button>` : `<button class="btn btn-sm" data-action="gre-start" data-v="drill">${UI_I.play} Start a 10-question drill</button>`}</div>`;
}
/* hero chip when the booked test is a week away or closer */
function greHeroChipHTML() {
  const g = greG();
  if (!g.testDate) return "";
  const n = greDaysTo(g.testDate);
  if (n < 0 || n > 7) return "";
  return `<button type="button" class="ga-hero-chip" data-route="gre"><span aria-hidden="true">${GRE_ICON}</span>Physics GRE ${n === 0 ? "today" : `in ${n} day${n === 1 ? "" : "s"}`}</button>`;
}
function greCountdowns() {
  const g = greG();
  if (!g.testDate || greDaysTo(g.testDate) < 0) return [];
  return [{ id: "gre-test", title: "Physics GRE", date: g.testDate, app: true, route: "gre" }];
}
/* Plan my day: one drill block on the weakest area, until the test */
function greSuggestItem(date) {
  const tg = greTarget();
  if (!tg || date > tg.date) return null;
  const area = greArea(greDrillArea());
  const title = `GRE drill: ${area.name}`;
  const already = S.timelineBlocks.some((b) => b.date === date && String(b.title || "").startsWith("GRE drill"));
  if (already) return null;
  return { id: "gre-drill", title, why: "weakest GRE area", mins: 15, adjusted: false, cal: null, energy: "high", checked: false, already: false };
}
/* Spaced review page */
function greReviewCardHTML() {
  const st = greStats();
  if (!st.due && !Object.keys(greG().cards).length) return "";
  return `<div class="card gre-rev"><div class="plan-col-head"><h3>GRE mistakes</h3><span class="sub">${Object.keys(greG().cards).length} in review</span></div>
    <p class="sub">${st.due ? `${st.due} due today. Each one stays until you get it right on two different days.` : "Nothing due today."}</p>
    ${st.due ? `<button class="btn btn-sm" data-action="gre-start" data-v="review">${UI_I.play} Review GRE mistakes</button>` : ""}</div>`;
}
/* GRE area options for the problem log */
function greAreaSelectHTML(cur) {
  return `<label class="f" for="mPGre">GRE area <span class="faint" style="text-transform:none;letter-spacing:0;font-weight:400">(counts toward GRE statistics)</span></label>
  <select class="input" id="mPGre" name="greArea" style="margin-top:.32rem"><option value="">Not a GRE question</option>${GRE_AREAS.map((a) => `<option value="${a.id}"${cur === a.id ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select>`;
}

/* ---------- actions, keys, commands ---------- */
const GRE_ACTIONS = {
  "gre-start": (el, ds) => {
    const sel = document.getElementById("greDrillArea");
    greStart(ds.v, ds.v === "drill" && sel && el && el.closest(".gre-modes") ? sel.value : null);
  },
  "gre-resume": () => {
    greUI = { view: "session", qStart: Date.now() };
    if (route !== "gre") go("gre");
    else viewGre();
  },
  "gre-pick": (el, ds) => grePickPos(+ds.i),
  "gre-confirm": () => greConfirm(),
  "gre-flag": () => greFlag(),
  "gre-goto": (el, ds) => greGoto(+ds.v),
  "gre-end": async () => {
    const s = S.greSession;
    if (!s) return;
    const left = s.qids.filter((q) => !(s.picks[q] && s.picks[q].c >= 0)).length;
    if (left && !(await confirmDanger({ title: "Finish and score?", body: `${left} question${left > 1 ? "s are" : " is"} unanswered and will count as wrong.`, verb: "Finish and score" }))) return;
    greFinish();
  },
  "gre-leave": () => {
    const s = S.greSession;
    if (!s) return;
    if (s.mode === "drill" || s.mode === "review") {
      greFinish();
      return;
    }
    greUI = { view: "home", qStart: 0 };
    viewGre();
    toast(s.mode === "mock" ? "Saved. The clock keeps running, like the real test." : "Saved. Resume it from the trainer.");
  },
  "gre-skip": () => greNext(),
  "gre-why": (el, ds) => {
    greSetWhy(ds.sid, ds.q, ds.v);
    if (el && el.parentElement)
      for (const b of el.parentElement.querySelectorAll(".chip")) {
        const on = b === el && !b.classList.contains("sel");
        b.classList.toggle("sel", on);
        b.setAttribute("aria-pressed", String(on));
      }
  },
  "gre-home": () => {
    greUI = { view: "home", qStart: 0 };
    viewGre();
  },
  "gre-settings": () => greSettingsModal(),
  "gre-log-test": () => greLogTestModal(),
  "gre-q-add": () => greQuestionModal(),
  "gre-q-edit": (el, ds) => {
    const q = greG().custom.find((x) => x.id === ds.id);
    if (q) greQuestionModal(q);
  },
  "gre-q-del": async (el, ds) => {
    if (!(await confirmDanger({ title: "Delete this question?", body: "Its past answers stay in your statistics.", verb: "Delete question" }))) return;
    greCommit("gre-q-del", () => {
      const g = greG();
      g.custom = g.custom.filter((x) => x.id !== ds.id);
      delete g.cards[ds.id];
    });
    render();
    toast("Question deleted");
  },
};
Object.assign(Actions, GRE_ACTIONS);
VIEWS.gre = () => viewGre();
Cmdk.cmds.push(
  { t: "GRE trainer", s: "Go to", i: UI_I.target, run: () => go("gre") },
  { t: "Start a GRE drill", s: "Action", i: UI_I.play, run: () => greStart("drill") },
  { t: "Start a GRE mixed set", s: "Action", i: UI_I.play, run: () => greStart("mixed") },
  { t: "Start a GRE full mock", s: "Action", i: UI_I.play, run: () => greStart("mock") },
  { t: "Review GRE mistakes", s: "Action", i: UI_I.repeat, run: () => greStart("review") },
  { t: "Log a GRE practice test", s: "Create", i: UI_I.chart, run: () => greLogTestModal() },
  { t: "Add a GRE question", s: "Create", i: UI_I.plus, run: () => greQuestionModal() },
);
document.addEventListener("keydown", (e) => {
  if (route !== "gre" || greUI.view !== "session" || !S.greSession) return;
  const t = e.target;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ($("#modalRoot") && $("#modalRoot").firstChild) return;
  const s = S.greSession;
  if (/^[1-5]$/.test(e.key)) {
    e.preventDefault();
    grePickPos(+e.key - 1);
  } else if (e.key === "Enter") {
    if (t && t.tagName === "BUTTON" && t.dataset.action && !["gre-pick", "gre-why"].includes(t.dataset.action)) return; /* let the focused button act */
    e.preventDefault();
    if (s.mode !== "drill" && s.mode !== "review" && s.i >= s.qids.length - 1) Actions["gre-end"]();
    else greConfirm();
  } else if (e.key === "f" || e.key === "F") {
    e.preventDefault();
    greFlag();
  } else if (e.key === "ArrowRight" && s.mode !== "drill" && s.mode !== "review") {
    e.preventDefault();
    greGoto(s.i + 1);
  } else if (e.key === "ArrowLeft" && s.mode !== "drill" && s.mode !== "review") {
    e.preventDefault();
    greGoto(s.i - 1);
  }
});
setInterval(greTick, 1000);
