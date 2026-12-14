"use strict";
/* ================================================================
   Quantum path: one spine of six stages. Each stage ends with
   something to show: readings done, a checkpoint passed (8 of 10),
   a build linked (GitHub or a project) and an explainer sent to
   Content Studio. The Quantum page folds into four tabs: Path,
   Practice, Build and Papers.
================================================================ */
const QP_STAGES = [
  {
    id: "s1",
    name: "Foundations",
    goal: "Write and manipulate quantum states fluently: vectors, operators and the postulates.",
    learn: "Linear algebra, Dirac notation, the postulates of quantum mechanics",
    read: ["Nielsen & Chuang, chapter 2: linear algebra and the postulates", "A refresher on eigenvectors, unitary and Hermitian matrices"],
    build: "A statevector simulator in NumPy",
    explain: "Why a qubit is not a probabilistic bit",
    old: [0, 1],
    cat: "quantum-information",
  },
  {
    id: "s2",
    name: "Qubits and circuits",
    goal: "Build and reason about circuits: gates, measurement, entanglement and teleportation.",
    learn: "Gates, measurement, entanglement, teleportation",
    read: ["Nielsen & Chuang, chapter 1", "Nielsen & Chuang, chapter 4: quantum circuits", "Qiskit textbook: circuits and protocols"],
    build: "Bell and GHZ circuits on a simulator",
    explain: "Teleportation in 3 minutes",
    old: [2, 3, 4],
    cat: "quantum-information",
  },
  {
    id: "s3",
    name: "Algorithms",
    goal: "Implement the core algorithms and say where each speed-up comes from.",
    learn: "Deutsch–Jozsa, Grover, the QFT, phase estimation, Shor",
    read: ["Nielsen & Chuang, chapter 5: the quantum Fourier transform", "Nielsen & Chuang, chapter 6: search algorithms"],
    build: "Grover search and phase estimation notebooks",
    explain: "What the QFT actually does",
    old: [5],
    cat: "algorithms",
  },
  {
    id: "s4",
    name: "Noise and error correction",
    goal: "Model noise and protect quantum information with codes.",
    learn: "Channels, decoherence, stabilisers, the idea of the surface code",
    read: ["Nielsen & Chuang, chapter 8: quantum noise", "Nielsen & Chuang, chapter 10: error correction", "Preskill's lecture notes, chapter 7"],
    build: "A noisy simulation and a 3-qubit code",
    explain: "Why we need logical qubits",
    old: [6, 9],
    cat: "error-correction",
  },
  {
    id: "s5",
    name: "Hardware",
    goal: "Compare how qubits are built and what limits each platform.",
    learn: "Superconducting, trapped-ion and photonic qubits",
    read: ["Nielsen & Chuang, chapter 7: physical realisations", "Two recent review articles on qubit platforms"],
    build: "Compare the noise models of two platforms",
    explain: "One qubit, three ways to build it",
    old: [6],
    cat: "hardware",
  },
  {
    id: "s6",
    name: "Frontier",
    goal: "Run a variational algorithm on a real problem and read current research.",
    learn: "VQE, QAOA, simulation of materials",
    read: ["Recent arXiv papers from your target labs", "A review of VQE for chemistry and materials"],
    build: "A VQE for H₂, linked to your DFT work",
    explain: "From DFT to VQE",
    old: [7, 8, 10],
    cat: "simulation",
  },
];
const QP_PASS = 80;
const QP_BUILD_LABEL = { planned: "Planned", building: "Building", done: "Done" };
const qpStage = (id) => QP_STAGES.find((s) => s.id === id) || null;
function qpG() {
  if (!S.qpath || typeof S.qpath !== "object" || !S.qpath.stages || !S.qpath.stages.s1) S.qpath = normQpath(S.qpath);
  return S.qpath;
}
const qpS = (id) => qpG().stages[id];
/* the explainer is the Studio piece with this stage attached (the first, if there are several) */
function qpExplainer(id) {
  return S.studioItems.filter((x) => x.qStage === id && !x.parentId)[0] || null;
}
function qpStatus(id) {
  const st = qpStage(id),
    s = qpS(id);
  const read = st.read.filter((_, i) => s.read[i]).length;
  const r = {
    read,
    readN: st.read.length,
    readOk: read === st.read.length,
    best: s.cp.best,
    cpOk: s.cp.n > 0 && s.cp.best >= QP_PASS,
    built: !!(s.build.url || s.build.projectId),
    explained: !!qpExplainer(id),
  };
  r.done = r.cpOk && r.built && r.explained;
  r.parts = [r.readOk, r.cpOk, r.built, r.explained].filter(Boolean).length;
  return r;
}
function qpCurrent() {
  return QP_STAGES.find((st) => !qpStatus(st.id).done) || null;
}
/* the one thing to do next on a stage: read, then pass the checkpoint, then link the build, then the explainer */
function qpNext(st) {
  const s = qpS(st.id),
    x = qpStatus(st.id);
  const i = st.read.findIndex((_, k) => !s.read[k]);
  if (i >= 0) return { text: `Read ${st.read[i]}`, btn: "Mark as read", action: "qp-read", i };
  if (!x.cpOk)
    return {
      text: s.cp.n ? `Retake the checkpoint. Your best is ${s.cp.best}%, and ${QP_PASS}% passes.` : "Take the 10-question checkpoint",
      btn: s.cp.n ? "Retake the checkpoint" : "Start the checkpoint",
      action: "qp-check",
    };
  if (!x.built) return { text: `Build ${st.build.charAt(0).toLowerCase() + st.build.slice(1)}, then link it`, btn: "Link the build", action: "qp-build" };
  if (!x.explained) return { text: `Plan the explainer: ${st.explain}`, btn: "Send to Content Studio", action: "qp-explain" };
  return null;
}

/* ---------- the four tabs ---------- */
const QP_TABS = [
  ["path", "Path", [["path", "Stages"], ["topics", "Topics"], ["insights", "Insights"]]],
  ["practice", "Practice", [["practice", "Exercises"], ["reviews", "Review"]]],
  ["build", "Build", [["projects", "Projects"], ["lab", "Qiskit Lab"]]],
  ["papers", "Papers", [["papers", "Notes"], ["resources", "Resources"]]],
];
/* older views still open from search and commands: map each to its new home */
const QP_LEGACY = { overview: "path", roadmap: "topics" };
function qpTabOf(sub) {
  sub = QP_LEGACY[sub] || sub;
  return QP_TABS.find((t) => t[2].some(([v]) => v === sub)) || QP_TABS[0];
}
function qpTabsHTML(sub) {
  sub = QP_LEGACY[sub] || sub;
  const tab = qpTabOf(sub);
  return `<div class="seg q-tabs" role="tablist" aria-label="Quantum computing">${QP_TABS.map(
    ([id, l, subs]) => `<button type="button" role="tab" aria-selected="${tab[0] === id}" class="${tab[0] === id ? "sel" : ""}" data-action="q-tab" data-v="${subs[0][0]}">${l}</button>`,
  ).join("")}</div>
  <div class="q-subtabs" role="group" aria-label="${esc(tab[1])} views">${tab[2]
    .map(([v, l]) => `<button type="button" class="chip sm${sub === v ? " sel" : ""}" aria-pressed="${sub === v}" data-action="q-tab" data-v="${v}">${l}</button>`)
    .join("")}</div>`;
}

/* ---------- Path: the spine ---------- */
let qpOpen = null;
function qpPartsHTML(x) {
  const p = (ok, l) => `<span class="qp-part${ok ? " ok" : ""}">${ok ? UI_I.check : ""}${l}</span>`;
  return `<span class="qp-parts">${p(x.readOk, "Read")}${p(x.cpOk, "Checkpoint")}${p(x.built, "Build")}${p(x.explained, "Explainer")}</span>`;
}
function qpNowHTML() {
  const cur = qpCurrent();
  if (!cur)
    return `<section class="card qp-now qp-now-done"><p class="qp-now-k">All six stages done</p>
      <h3 class="qp-now-t">You have a solved set, a working build and an explainer for every stage.</h3>
      <div class="qp-now-acts"><button class="btn btn-primary" data-route="portfolio">${UI_I.grad} Open the Research portfolio</button></div></section>`;
  const n = QP_STAGES.indexOf(cur) + 1,
    nx = qpNext(cur),
    x = qpStatus(cur.id);
  return `<section class="card qp-now" aria-label="Where you are">
    <p class="qp-now-k">Stage ${n} of 6, ${esc(cur.name)} <span class="qp-now-p">${x.parts} of 4 done</span></p>
    <h3 class="qp-now-t">${esc(nx.text)}</h3>
    <div class="qp-now-acts"><button class="btn btn-primary" data-action="${nx.action}" data-sid="${cur.id}"${nx.i != null ? ` data-i="${nx.i}"` : ""}>${esc(nx.btn)}</button>
      <button class="btn btn-ghost" data-action="q-focus">${UI_I.play} Quantum focus</button></div>
    <div class="qp-meter" aria-hidden="true">${[x.readOk, x.cpOk, x.built, x.explained].map((ok) => `<i class="${ok ? "on" : ""}"></i>`).join("")}</div>
  </section>`;
}
function qpPracticeLine(st) {
  const topics = S.quantumTopics.filter((t) => st.old.includes(t.stage));
  const solid = topics.filter((t) => ["demonstrated", "mastered"].includes(t.status)).length;
  const tids = new Set(topics.map((t) => t.id));
  const ex = S.quantumExercises.filter((e) => tids.has(e.topicId));
  const solved = ex.filter((e) => e.status === "solved" || e.status === "mastered").length;
  const due = typeof qReviewQueue === "function" ? qReviewQueue().filter((t) => tids.has(t.id)).length : 0;
  return { topics: topics.length, solid, ex: ex.length, solved, due };
}
function qpStageBodyHTML(st) {
  const s = qpS(st.id),
    x = qpStatus(st.id),
    pr = qpPracticeLine(st),
    ex = qpExplainer(st.id),
    b = s.build,
    proj = b.projectId ? byId(S.quantumProjects, b.projectId) : null,
    nx = qpNext(st),
    pri = (a) => (nx && nx.action === a ? " btn-primary" : "");
  return `<div class="qp-body">
    <p class="qp-goal">${esc(st.goal)}</p>
    <section class="qp-sec"><header><h4>Read</h4><span class="qp-n">${x.read} of ${x.readN}</span></header>
      <ul class="qp-reads">${st.read
        .map(
          (r, i) => `<li><button type="button" class="qp-read${s.read[i] ? " on" : ""}" role="checkbox" aria-checked="${!!s.read[i]}" data-action="qp-read" data-sid="${st.id}" data-i="${i}">
          <span class="qp-box" aria-hidden="true">${s.read[i] ? UI_I.check : ""}</span><span>${esc(r)}</span></button></li>`,
        )
        .join("")}</ul></section>
    <section class="qp-sec"><header><h4>Practise</h4><span class="qp-n">${pr.solid} of ${pr.topics} topics solid</span></header>
      <p class="sub">${pr.ex ? `${pr.solved} of ${pr.ex} exercises solved` : "No exercises on these topics yet"}${pr.due ? `, ${pr.due} topic${pr.due === 1 ? "" : "s"} due for review` : ""}.</p>
      <div class="qp-acts"><button class="btn btn-sm" data-action="q-tab" data-v="practice">${UI_I.target} Exercises</button>${pr.due ? `<button class="btn btn-sm" data-action="q-tab" data-v="reviews">${UI_I.repeat} Review ${pr.due}</button>` : ""}</div></section>
    <section class="qp-sec"><header><h4>Build</h4>${x.built ? `<span class="pva-chip ${b.status === "done" ? "good" : "accent"}">${QP_BUILD_LABEL[b.status]}</span>` : ""}</header>
      <p class="qp-what">${esc(st.build)}</p>
      ${
        x.built
          ? `<p class="qp-link">${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${UI_I.link} ${esc(b.title || b.url.replace(/^https?:\/\/(www\.)?/, ""))}</a>` : ""}${proj ? `<span class="pill">${UI_I.rocket} ${esc(proj.title)}</span>` : ""}</p>`
          : ""
      }
      <div class="qp-acts"><button class="btn btn-sm${pri("qp-build")}" data-action="qp-build" data-sid="${st.id}">${x.built ? `${UI_I.pen} Edit` : `${UI_I.link} Link the build`}</button>
        ${x.built && b.url ? (b.pfId ? `<span class="pva-chip good">${UI_I.check} In your portfolio</span>` : `<button class="btn btn-sm" data-action="qp-pf" data-sid="${st.id}">${UI_I.grad} Add to portfolio</button>`) : ""}</div></section>
    <section class="qp-sec"><header><h4>Explain</h4>${ex ? `<span class="pva-chip muted">${esc(stCap(ex.stage))}</span>` : ""}</header>
      <p class="qp-what">${esc(st.explain)}</p>
      <div class="qp-acts">${
        ex
          ? `<button class="btn btn-sm" data-route="studio/${ex.id}">${UI_I.clapper} Open ${esc(ex.title)}</button>`
          : `<button class="btn btn-sm${pri("qp-explain")}" data-action="qp-explain" data-sid="${st.id}">${UI_I.clapper} Send to Content Studio</button>`
      }</div></section>
    <section class="qp-sec"><header><h4>Checkpoint</h4><span class="qp-n">${s.cp.n ? `best ${s.cp.best}%` : "not taken"}</span></header>
      <p class="sub">10 questions. ${QP_PASS}% passes.${s.cp.n ? ` Taken ${s.cp.n} time${s.cp.n === 1 ? "" : "s"}, last ${esc(fmtD(s.cp.at))} (${s.cp.last}%).` : ""}</p>
      <div class="qp-acts"><button class="btn btn-sm${pri("qp-check")}" data-action="qp-check" data-sid="${st.id}">${UI_I.check} ${s.cp.n ? "Retake" : "Start"} the checkpoint</button></div></section>
  </div>`;
}
function qpPathHTML() {
  const cur = qpCurrent(),
    open = qpOpen || (cur ? cur.id : null);
  return `${qpNowHTML()}
  <ol class="qp-spine" aria-label="The six stages" style="--qp-fill:${cur ? Math.round((100 * QP_STAGES.indexOf(cur)) / (QP_STAGES.length - 1)) : 100}%">${QP_STAGES.map((st, k) => {
    const x = qpStatus(st.id),
      isCur = cur && cur.id === st.id,
      isOpen = open === st.id;
    const cls = x.done ? "is-done" : isCur ? "is-cur" : "is-later";
    return `<li class="qp-st ${cls}${isOpen ? " open" : ""}"${isCur ? ' aria-current="step"' : ""}>
      <span class="qp-dot" aria-hidden="true">${x.done ? UI_I.check : k + 1}</span>
      <button type="button" class="qp-head" data-action="qp-open" data-sid="${st.id}" aria-expanded="${isOpen}">
        <span class="qp-name">${esc(st.name)}${isCur ? ' <span class="qp-here">You are here</span>' : ""}</span>
        <span class="qp-learn">${esc(st.learn)}</span>${qpPartsHTML(x)}</button>
      ${isOpen ? qpStageBodyHTML(st) : ""}</li>`;
  }).join("")}</ol>`;
}
function qpRerender() {
  if (route === "learn" && routeParam === "quantum") QuantumWorkspace.render();
}

/* ---------- checkpoint ---------- */
let QP_BANK = null,
  qpLoading = null;
function qpLoad() {
  if (QP_BANK) return Promise.resolve();
  if (qpLoading) return qpLoading;
  const v = typeof BUILD === "string" ? BUILD : "1";
  if (!document.getElementById("katexCss")) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.id = "katexCss";
    l.href = "./vendor/katex/0.16.47/katex.min.css";
    document.head.appendChild(l);
  }
  const katexP = window.katex ? Promise.resolve() : greLoadScript("./vendor/katex/0.16.47/katex.min.js").catch((e) => hwarn("qpath.katex", e));
  qpLoading = Promise.all([self.QPATH_BANK_SRC ? Promise.resolve() : greLoadScript("./js/qpath-bank.js?v=" + v), katexP])
    .then(() => {
      QP_BANK = greParse(self.QPATH_BANK_SRC, QP_IDS);
    })
    .catch((e) => {
      qpLoading = null;
      hwarn("qpath.load", e);
      throw e;
    });
  return qpLoading;
}
/* score a set of answers ({q0:"2",...}) against the stage's questions */
function qpScore(qs, v) {
  const res = qs.map((q, i) => ({ q, pick: v["q" + i] === undefined || v["q" + i] === "" ? -1 : +v["q" + i] }));
  const right = res.filter((r) => r.pick === r.q.answer).length;
  return { res, right, pct: Math.round((100 * right) / Math.max(1, qs.length)) };
}
function qpRecord(sid, pct) {
  commit("qp-checkpoint", () => {
    const c = qpS(sid).cp;
    c.n += 1;
    c.last = pct;
    c.best = Math.max(c.n > 1 ? c.best : 0, pct);
    c.at = dayKey();
  });
}
function qpCheckpoint(sid) {
  const st = qpStage(sid);
  if (!st) return;
  qpLoad()
    .then(() => {
      const qs = QP_BANK.filter((q) => q.area === sid);
      openModal(
        `Checkpoint: ${st.name}`,
        `${qs.length} questions. ${Math.ceil((qs.length * QP_PASS) / 100)} right passes.`,
        `<div class="qp-quiz">${qs
          .map(
            (q, i) => `<fieldset class="qp-q"><legend><span class="qp-qn">${i + 1}</span><span>${greMath(q.stem)}</span></legend>
          ${q.choices.map((c, k) => `<label class="qp-c"><input type="radio" name="q${i}" value="${k}"><span class="qp-cl">${GRE_LETTERS[k]}</span><span>${greMath(c)}</span></label>`).join("")}</fieldset>`,
          )
          .join("")}</div>`,
        (v) => {
          const r = qpScore(qs, v);
          qpRecord(sid, r.pct);
          qpRerender();
          /* the closing dialog clears the modal root after its exit animation, so open the result after it */
          setTimeout(() => qpResult(st, r), 200);
        },
        "Check my answers",
        UI_I.check,
      );
    })
    .catch(() => toast("The checkpoint couldn't load. Check your connection and try again."));
}
function qpResult(st, r) {
  const pass = r.pct >= QP_PASS,
    wrong = r.res.filter((x) => x.pick !== x.q.answer);
  openModal(
    pass ? `Passed: ${r.right} of ${r.res.length}` : `${r.right} of ${r.res.length}. Not yet`,
    pass ? `${st.name} checkpoint passed with ${r.pct}%.` : `You need ${QP_PASS}% to pass. Read the explanations, then try again.`,
    `<div class="qp-result ${pass ? "pass" : ""}"><div class="qp-score mono">${r.pct}%</div>
    ${
      wrong.length
        ? `<ol class="qp-wrong">${wrong
            .map(
              (x) => `<li><p class="qp-ws">${greMath(x.q.stem)}</p>
        <p class="qp-wa">${x.pick >= 0 ? `You chose ${GRE_LETTERS[x.pick]}. ` : "Left blank. "}The answer is ${GRE_LETTERS[x.q.answer]}: ${greMath(x.q.choices[x.q.answer])}</p>
        <p class="sub">${greMath(x.q.explain)}</p></li>`,
            )
            .join("")}</ol>`
        : `<p class="sub">Every answer right.</p>`
    }</div>`,
    null,
    "",
    pass ? UI_I.check : UI_I.repeat,
    "Done",
  );
}

/* ---------- build and explainer ---------- */
function qpBuildModal(sid) {
  const st = qpStage(sid),
    b = qpS(sid).build;
  const chips = QP_BUILD_ST.map(
    (v) => `<button type="button" role="radio" class="chip sm${b.status === v ? " sel" : ""}" aria-checked="${b.status === v}" data-action="st-pick" data-name="status" data-v="${v}">${QP_BUILD_LABEL[v]}</button>`,
  ).join("");
  openModal(
    `Build: ${st.name}`,
    st.build,
    `${field("Name", "title", b.title, "e.g. numpy-statevector")}
    ${field("GitHub or notebook link", "url", b.url, "https://github.com/…")}
    <span class="bf-label">Status</span><input type="hidden" name="status" value="${b.status}"><div class="bf-row" role="radiogroup" aria-label="Status">${chips}</div>
    <label class="f" style="margin-top:.9rem">Quantum project <span class="bf-opt">optional</span><select class="input" name="projectId" style="margin-top:.32rem"><option value="">None</option>${S.quantumProjects
      .map((p) => `<option value="${p.id}"${b.projectId === p.id ? " selected" : ""}>${esc(p.title)}</option>`)
      .join("")}</select></label>`,
    (v) => {
      const url = String(v.url || "").trim();
      if (url && !/^https?:\/\//i.test(url)) {
        toast("Links start with https://");
        return;
      }
      commit("qp-build", () => {
        const nb = normQpath({ stages: { [sid]: { build: Object.assign({}, b, { title: String(v.title || "").trim(), url, status: v.status, projectId: v.projectId || "" }) } } }).stages[sid].build;
        Object.assign(qpS(sid).build, nb);
      });
      qpRerender();
      toast(url || v.projectId ? "Build linked" : "Build saved");
    },
    "Save the build",
    UI_I.link,
  );
}
function qpAddToPortfolio(sid) {
  const st = qpStage(sid),
    b = qpS(sid).build;
  if (!b.url || b.pfId) return;
  const o = normPortfolio({
    outputs: [{ id: uid(), kind: "code", title: b.title || st.build, link: b.url, date: dayKey(), contribution: `Built for stage ${QP_STAGES.indexOf(st) + 1} of my quantum computing path: ${st.build}` }],
  }).outputs[0];
  commit("qp-pf", () => {
    pfG().outputs.push(o);
    qpS(sid).build.pfId = o.id;
  });
  qpRerender();
  toast("Added to your Research portfolio as code");
}
function qpSendExplainer(sid) {
  const st = qpStage(sid);
  if (qpExplainer(sid)) return;
  const id = uid();
  commit("qp-explain", () => {
    S.studioItems.push(
      normStudioPiece({
        id,
        title: st.explain,
        kind: "video",
        stage: "idea",
        goalId: null,
        notes: "",
        updated: dayKey(),
        audience: "Physics undergraduates",
        objective: "",
        hook: "",
        manimClass: "",
        renderStatus: "",
        publishDate: "",
        lessons: "",
        qStage: sid,
      }),
    );
  });
  qpRerender();
  toast("Sent to Content Studio as an idea");
}

/* ---------- Build tab: the six builds ---------- */
function qpBuildsHTML() {
  return `<section class="card qp-builds"><div class="plan-col-head"><h3>${UI_I.code} Stage builds</h3><span class="sub">one per stage, each with a link and a status</span></div>
    <div class="qp-build-list">${QP_STAGES.map((st, k) => {
      const b = qpS(st.id).build,
        linked = !!(b.url || b.projectId);
      return `<div class="row-item qp-brow"><span class="qp-bn mono">${k + 1}</span>
        <div class="t"><b>${esc(b.title || st.build)}</b><small>${esc(st.name)}${b.url ? ` · <a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48))}</a>` : ""}</small></div>
        <span class="pva-chip ${linked ? (b.status === "done" ? "good" : "accent") : "muted"}">${linked ? QP_BUILD_LABEL[b.status] : "Not linked"}</span>
        <button class="btn btn-ghost btn-xs" data-action="qp-build" data-sid="${st.id}">${linked ? "Edit" : "Link"}</button></div>`;
    }).join("")}</div></section>`;
}

/* ---------- Papers tab: reading notes from an arXiv ID ---------- */
/* accepts 2301.12345, 2301.12345v2, arXiv:2301.12345, quant-ph/0101001 or an arxiv.org link */
function qpArxivId(s) {
  s = String(s || "").trim();
  const m = s.match(/(?:arxiv\.org\/(?:abs|pdf)\/|arxiv:\s*)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7}(?:v\d+)?)(?:\.pdf)?\/?$/i);
  return m ? m[1] : "";
}
const qpArxivUrl = (id) => "https://arxiv.org/abs/" + id;
function qpProfs() {
  return S.grad && Array.isArray(S.grad.profs) ? S.grad.profs : [];
}
function qpProfPapers(profId) {
  return S.papers.filter((p) => p.profId === profId).length;
}
function qpNoteRow(p) {
  const pr = p.profId ? qpProfs().find((x) => x.id === p.profId) : null,
    st = p.qStage ? qpStage(p.qStage) : null;
  return `<article class="qp-note">
    <header><div class="qp-nt"><b>${esc(p.title)}</b>${p.arxiv ? `<a class="qp-ax mono" href="${esc(qpArxivUrl(p.arxiv))}" target="_blank" rel="noopener">arXiv:${esc(p.arxiv)}</a>` : ""}</div>
      <button class="icon-btn" data-action="qp-note" data-id="${p.id}" aria-label="Edit note on ${esc(p.title)}">${UI_I.pen}</button></header>
    ${p.claim ? `<p class="qp-claim">${esc(p.claim)}</p>` : ""}
    <dl class="qp-dl">${p.method ? `<dt>Method</dt><dd>${esc(p.method)}</dd>` : ""}${p.openQ ? `<dt>Open question</dt><dd>${esc(p.openQ)}</dd>` : ""}</dl>
    <div class="qp-tags">${pr ? `<span class="pva-chip accent qp-prof">${UI_I.grad} ${esc(pr.name)}${pr.school ? `, ${esc(pr.school)}` : ""}</span>` : ""}${st ? `<span class="pva-chip muted">Stage ${QP_STAGES.indexOf(st) + 1}: ${esc(st.name)}</span>` : ""}</div>
  </article>`;
}
function qpNotesHTML() {
  const notes = S.papers.filter((p) => p.arxiv || p.claim || p.openQ || p.profId).sort((a, b) => String(b.readDate || "").localeCompare(String(a.readDate || "")));
  return `<section class="card qp-notes"><div class="plan-col-head"><h3>${UI_I.bookmark} Reading notes</h3><span class="sub">${notes.length} note${notes.length === 1 ? "" : "s"}</span></div>
    <p class="sub">The arXiv ID, the one-line claim, the method, one open question, and which professor it comes from.</p>
    ${notes.length ? `<div class="qp-note-list">${notes.map(qpNoteRow).join("")}</div>` : emptyHTML(UI_I.bookmark, "Paste an arXiv ID to start a note. Papers from professors you track show their name.")}
  </section>`;
}
function qpNoteModal(p) {
  const isNew = !p;
  p = p || { title: "", arxiv: "", claim: "", method: "", openQ: "", profId: "", qStage: qpCurrent() ? qpCurrent().id : "" };
  openModal(
    isNew ? "Note from arXiv" : "Edit note",
    "Under a minute: the ID, one claim, the method, one open question.",
    `<div class="field-row"><div>${field("arXiv ID or link", "arxiv", p.arxiv, "e.g. 2301.12345")}</div><div>${field("Title", "title", p.title, "the paper's title")}</div></div>
    ${field("The claim, in one line", "claim", p.claim, "e.g. A 2-qubit VQE reaches chemical accuracy for H₂")}
    ${field("Method", "method", p.method, "e.g. UCCSD ansatz on a trapped-ion device")}
    ${field("One open question", "openQ", p.openQ, "e.g. Does it hold for larger molecules?")}
    <div class="field-row"><div><label class="f">Professor or lab<select class="input" name="profId" style="margin-top:.32rem"><option value="">None</option>${qpProfs()
      .map((x) => `<option value="${esc(x.id)}"${p.profId === x.id ? " selected" : ""}>${esc(x.name)}${x.school ? `, ${esc(x.school)}` : ""}</option>`)
      .join("")}</select></label></div>
    <div><label class="f">Stage<select class="input" name="qStage" style="margin-top:.32rem"><option value="">None</option>${QP_STAGES.map(
      (s, k) => `<option value="${s.id}"${p.qStage === s.id ? " selected" : ""}>${k + 1}. ${esc(s.name)}</option>`,
    ).join("")}</select></label></div></div>
    ${qpProfs().length ? "" : `<p class="sub">Track professors in Applications to link papers to them.</p>`}`,
    (v) => {
      const raw = String(v.arxiv || "").trim(),
        ax = qpArxivId(raw);
      if (raw && !ax) {
        toast("That doesn't look like an arXiv ID. Try 2301.12345");
        return;
      }
      const title = String(v.title || "").trim() || (ax ? `arXiv:${ax}` : "");
      if (!title) {
        toast("Add an arXiv ID or a title");
        return;
      }
      const st = qpStage(v.qStage);
      const obj = {
        title,
        arxiv: ax,
        url: ax ? qpArxivUrl(ax) : p.url || "",
        claim: String(v.claim || "").trim().slice(0, 500),
        method: String(v.method || "").trim().slice(0, 300),
        openQ: String(v.openQ || "").trim().slice(0, 500),
        profId: v.profId || "",
        qStage: st ? st.id : "",
      };
      commit(isNew ? "qp-note-add" : "qp-note-edit", () => {
        if (isNew)
          S.papers.push(
            Object.assign(
              {
                id: uid(),
                authors: "",
                year: ax && /^\d{4}\./.test(ax) ? 2000 + +ax.slice(0, 2) : undefined,
                venue: "arXiv",
                status: "to-read",
                rating: 0,
                relevance: 3,
                keyFindings: "",
                projectId: "",
                notes: "",
                quantumCategory: st ? st.cat : "quantum-information",
                readingStage: "inbox",
                readDate: dayKey(),
              },
              obj,
            ),
          );
        else Object.assign(p, obj);
      });
      qpRerender();
      toast(isNew ? "Note added" : "Note saved");
    },
    isNew ? "Add the note" : "Save",
    UI_I.bookmark,
  );
}

/* ---------- actions ---------- */
Object.assign(Actions, {
  "qp-open": (el, ds) => {
    const cur = qpCurrent();
    const open = qpOpen || (cur ? cur.id : null);
    qpOpen = open === ds.sid ? "none" : ds.sid;
    qpRerender();
  },
  "qp-read": (el, ds) => {
    const s = qpS(ds.sid),
      i = +ds.i;
    if (!s || !(i >= 0)) return;
    commit("qp-read", () => {
      while (s.read.length <= i) s.read.push(false);
      s.read[i] = !s.read[i];
    });
    qpRerender();
  },
  "qp-check": (el, ds) => qpCheckpoint(ds.sid),
  "qp-build": (el, ds) => qpBuildModal(ds.sid),
  "qp-pf": (el, ds) => qpAddToPortfolio(ds.sid),
  "qp-explain": (el, ds) => qpSendExplainer(ds.sid),
  "qp-note": (el, ds) => {
    const p = ds.id ? byId(S.papers, ds.id) : null;
    qpNoteModal(p);
  },
});
if (typeof Cmdk !== "undefined" && Array.isArray(Cmdk.cmds))
  Cmdk.cmds.push(
    {
      t: "Quantum path",
      s: "Go to",
      i: UI_I.atom,
      run: () => {
        quantumTab = "path";
        go("learn/quantum");
      },
    },
    {
      t: "Add a paper note from arXiv",
      s: "Create",
      i: UI_I.bookmark,
      run: () => {
        quantumTab = "papers";
        go("learn/quantum");
        setTimeout(() => qpNoteModal(null), 150);
      },
    },
  );
