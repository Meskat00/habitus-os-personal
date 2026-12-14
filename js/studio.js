"use strict";
/* ================================================================
   Content Studio, inside each card: one page per piece with four
   tabs (Brief, Script, Storyboard, Publish), the Manim scene
   library, repurposing into child pieces, what holds attention,
   and the "Teaching and outreach" list for the CV.
================================================================ */
const ST_WPM = 150;
const ST_TABS = [
  ["brief", "Brief"],
  ["script", "Script"],
  ["board", "Storyboard"],
  ["publish", "Publish"],
];
const ST_VIEWS = [
  ["pipeline", "Pipeline"],
  ["scenes", "Scene library"],
  ["insights", "What holds attention"],
];
const ST_CHECKS = [
  ["hook", "The hook states a question within 10 seconds"],
  ["one", "One idea per video"],
  ["visual", "A visual for every claim"],
  ["eq", "Equations shown are checked"],
  ["sources", "Sources are listed in the description"],
];
const ST_SRC = [
  ["manim", "Manim scene"],
  ["vlab", "Visual Lab clip"],
  ["footage", "Footage or still"],
];
const ST_VL = [
  ["bloch", "Bloch sphere"],
  ["circuit", "Circuit"],
  ["wavefunction", "Wavefunction"],
  ["bands", "Band structure"],
  ["waves", "Waves and optics"],
];
/* what one long piece can give: up to three Shorts, a post and a figure for the website */
const ST_CHILD = { short: 3, post: 1, figure: 1 };
let stTab = "brief",
  stView = "pipeline";

/* ---------- script: scenes and timing ---------- */
/* "## Name" starts a scene; words in [brackets] are cues and are not spoken */
function stScenes(script) {
  const out = [];
  let cur = null;
  for (const l of String(script || "").split("\n")) {
    const m = l.match(/^\s*##\s*(.*)$/);
    if (m) {
      cur = { title: m[1].trim() || `Scene ${out.length + 1}`, lines: [] };
      out.push(cur);
      continue;
    }
    if (!cur) {
      if (!l.trim()) continue;
      cur = { title: "Opening", lines: [] };
      out.push(cur);
    }
    cur.lines.push(l);
  }
  let t = 0;
  const seen = {};
  return out.map((s) => {
    const text = s.lines.join("\n").trim();
    const spoken = text.replace(/\[[^\]]*\]/g, " ");
    const words = (spoken.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length;
    const secs = Math.round((words * 60) / ST_WPM);
    let key = s.title.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 100);
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] > 1) key += " #" + seen[key];
    const say = (spoken.replace(/\s+/g, " ").trim().match(/^.*?[.?!](\s|$)/) || [spoken.replace(/\s+/g, " ").trim()])[0].trim();
    const r = { title: s.title, key, text, words, secs, start: t, say: say.length > 160 ? say.slice(0, 157) + "…" : say };
    t += secs;
    return r;
  });
}
const stTotal = (sc) => sc.reduce((a, s) => a + s.secs, 0);
function stFmt(secs) {
  secs = Math.max(0, Math.round(secs || 0));
  const h = Math.floor(secs / 3600),
    m = Math.floor((secs % 3600) / 60),
    s = secs % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0");
}
/* "1:05" or "65" to seconds; "" or nonsense to null */
function stParseDur(v) {
  v = String(v == null ? "" : v).trim();
  if (!v) return null;
  if (/^\d+$/.test(v)) return +v;
  const m = v.match(/^(\d+):([0-5]?\d)$/);
  return m ? +m[1] * 60 + +m[2] : null;
}
/* YouTube chapters: start times from the script's scenes, the first at 0:00 */
function stChapters(s) {
  const sc = stScenes(s.script);
  return sc.length < 2 ? "" : sc.map((x) => `${stFmt(x.start)} ${x.title}`).join("\n");
}

/* ---------- pieces ---------- */
function stP(s) {
  if (s && (!Array.isArray(s.frames) || !s.checks || !s.m7)) normStudioPiece(s);
  return s;
}
const stFrameFor = (s, key) => s.frames.find((f) => f.key === key) || null;
const stLinkedFrame = (f) => !!(f && f.src && f.ref);
function stBoardCount(s) {
  const sc = stScenes(s.script);
  return { n: sc.length, linked: sc.filter((x) => stLinkedFrame(stFrameFor(s, x.key))).length };
}
const stChecks = (s) => ST_CHECKS.filter(([k]) => s.checks && s.checks[k]).length;
const stThumb = (s) => (S.figImages && S.figImages["th-" + s.id]) || "";
const stChildren = (s) => S.studioItems.filter((x) => x.parentId === s.id);
function stNextStep(s) {
  stP(s);
  const sc = stScenes(s.script),
    b = stBoardCount(s),
    t = dayKey();
  switch (s.stage) {
    case "idea":
    case "research":
    case "outline":
      return !s.objective ? "Write the one idea" : !s.hook ? "Write the hook" : "Outline the scenes";
    case "script":
      return sc.length ? `Script runs ${stFmt(stTotal(sc))}` : "Write the script";
    case "storyboard":
    case "visuals":
      return b.n ? `${b.linked} of ${b.n} frames linked` : "Storyboard the scenes";
    case "voice":
    case "edit":
      return "Record and edit";
    case "thumbnail":
      return stThumb(s) ? "Thumbnail ready" : "Make the thumbnail";
    case "metadata":
      return s.desc ? "Chapters and links" : "Write the description";
    case "scheduled":
      return stChecks(s) < ST_CHECKS.length ? `Quality check ${stChecks(s)} of ${ST_CHECKS.length}` : "Ready to publish";
    case "published":
      if (s.publishDate && dayKey(addDays(parseD(s.publishDate), 7)) <= t && s.m7.views == null) return "Add the 7-day numbers";
      if (s.publishDate && dayKey(addDays(parseD(s.publishDate), 28)) <= t && s.m28.views == null) return "Add the 28-day numbers";
      return "Published";
    default:
      return s.lessons ? "Done" : "Write what you learned";
  }
}

/* ---------- attention: which hooks and lengths hold viewers ---------- */
function stRetention(s) {
  stP(s);
  const len = stTotal(stScenes(s.script));
  const m = s.m7.avd != null ? s.m7 : s.m28.avd != null ? s.m28 : null;
  if (!len || !m) return null;
  return Math.min(100, Math.round((100 * m.avd) / len));
}
function stInsights() {
  const rows = S.studioItems
    .map((s) => ({ s, len: stTotal(stScenes(stP(s).script)), ret: stRetention(s) }))
    .filter((r) => r.ret != null);
  const avg = (list) => (list.length ? Math.round(list.reduce((a, r) => a + r.ret, 0) / list.length) : null);
  const lens = [
    ["Under 3 minutes", (r) => r.len < 180],
    ["3 to 8 minutes", (r) => r.len >= 180 && r.len <= 480],
    ["Over 8 minutes", (r) => r.len > 480],
  ].map(([l, f]) => {
    const g = rows.filter(f);
    return { label: l, n: g.length, avg: avg(g) };
  });
  const hooks = [
    ["Hook asks a question", (r) => /\?/.test(r.s.hook || "")],
    ["Hook makes a statement", (r) => !/\?/.test(r.s.hook || "")],
  ].map(([l, f]) => {
    const g = rows.filter(f);
    return { label: l, n: g.length, avg: avg(g) };
  });
  return { rows: rows.sort((a, b) => b.ret - a.ret), lens, hooks };
}

/* ---------- teaching and outreach (for the CV and statement) ---------- */
function stOutreachItems() {
  return S.studioItems
    .filter((s) => ["published", "retrospective"].includes(s.stage) && !s.parentId)
    .map((s) => {
      stP(s);
      const v = s.m28.views != null ? s.m28.views : s.m7.views;
      return { title: s.title, kind: stKind(s.kind)[1], date: s.publishDate || "", link: (s.links[0] && s.links[0].url) || "", views: v };
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
const stMonth = (d) => (typeof pfMonth === "function" ? pfMonth(d) : d);
const stViews = (n) => `${Number(n).toLocaleString("en-US")} view${n === 1 ? "" : "s"}`;
function stOutreachText() {
  const it = stOutreachItems();
  if (!it.length) return "";
  return (
    ["Teaching and outreach", ""]
      .concat(it.map((o) => `• ${o.title}. ${o.kind}${o.date ? ", " + stMonth(o.date) : ""}.${o.views != null ? " " + stViews(o.views) + "." : ""}${o.link ? " " + o.link : ""}`))
      .join("\n") + "\n"
  );
}
function stOutreachLatex() {
  const it = stOutreachItems();
  if (!it.length) return "";
  const tex = typeof pfTex === "function" ? pfTex : (x) => x;
  return (
    [
      "\\section*{Teaching and Outreach}",
      "\\begin{itemize}\\setlength\\itemsep{0pt}",
      ...it.map(
        (o) =>
          `  \\item ${tex(o.title)}. ${tex(o.kind)}${o.date ? ", " + tex(stMonth(o.date)) : ""}.${o.views != null ? " " + tex(stViews(o.views)) + "." : ""}${o.link ? ` \\url{${o.link}}` : ""}`,
      ),
      "\\end{itemize}",
    ].join("\n") + "\n"
  );
}

/* ---------- the piece page ---------- */
const stOpt = (list, cur, none) =>
  (none != null ? `<option value="">${esc(none)}</option>` : "") + list.map(([v, l]) => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(l)}</option>`).join("");
function viewStudioPiece(id) {
  const s = byId(S.studioItems, id);
  if (!s) {
    setHTML(
      "#view",
      `${viewHead("Content <span class='grad'>Studio</span>", "")}
      <div class="card">${emptyHTML(UI_I.clapper, "This piece isn't here any more. It may have been deleted.", `<button class="btn btn-primary btn-sm" data-route="studio">Back to the pipeline</button>`)}</div>`,
    );
    return;
  }
  stP(s);
  const i = ST_STAGES.indexOf(s.stage),
    nx = ST_STAGES[i + 1],
    par = s.parentId ? byId(S.studioItems, s.parentId) : null;
  const sub = [stKind(s.kind)[1], stCap(s.stage), s.publishDate ? stWhen(s.publishDate).split(" · ")[0] : ""].filter(Boolean).join(" · ");
  setHTML(
    "#view",
    `<div id="stPiece" data-id="${esc(s.id)}">
    <nav class="st-crumb"><button type="button" class="btn btn-ghost btn-xs" data-route="studio">← Content Studio</button>${par ? `<span>from</span><button type="button" class="btn btn-ghost btn-xs" data-route="studio/${par.id}">${esc(par.title)}</button>` : ""}</nav>
    ${viewHead(
      esc(s.title),
      sub,
      `<button class="btn btn-sm" data-action="edit-studio" data-id="${s.id}">${UI_I.pen} Details</button>${
        nx ? `<button class="btn btn-primary btn-sm" data-action="st-move" data-id="${s.id}" data-d="1">Move to ${esc(stCap(nx))} →</button>` : ""
      }`,
    )}
    <div class="seg st-tabs" role="tablist" aria-label="Piece">${ST_TABS.map(
      ([v, l]) => `<button type="button" role="tab" aria-selected="${stTab === v}" class="${stTab === v ? "sel" : ""}" data-action="st-tab" data-v="${v}">${l}${stTabBadge(s, v)}</button>`,
    ).join("")}</div>
    <div id="stBody">${stBodyHTML(s)}</div></div>`,
  );
}
function stTabBadge(s, v) {
  if (v === "script") {
    const t = stTotal(stScenes(s.script));
    return t ? ` <span class="st-tb mono">${stFmt(t)}</span>` : "";
  }
  if (v === "board") {
    const b = stBoardCount(s);
    return b.n ? ` <span class="st-tb mono">${b.linked}/${b.n}</span>` : "";
  }
  if (v === "publish") return ` <span class="st-tb mono">${stChecks(s)}/${ST_CHECKS.length}</span>`;
  return "";
}
function stBodyHTML(s) {
  return stTab === "script" ? stScriptHTML(s) : stTab === "board" ? stBoardHTML(s) : stTab === "publish" ? stPublishHTML(s) : stBriefHTML(s);
}
function stRerender(keepScroll) {
  const s = byId(S.studioItems, routeParam);
  const b = $("#stBody");
  if (!s || !b) return;
  const y = window.scrollY;
  b.innerHTML = stBodyHTML(s);
  $$(".st-tabs [data-action=st-tab]").forEach((el) => {
    const v = el.dataset.v;
    el.innerHTML = ST_TABS.find((t) => t[0] === v)[1] + stTabBadge(s, v);
  });
  if (keepScroll) window.scrollTo(0, y);
}
const stTA = (name, label, val, ph, rows, hint) =>
  `<label class="f st-f"><span class="st-fl">${label}${hint ? ` <span class="bf-opt">${hint}</span>` : ""}</span><textarea class="input" data-stf="${name}" rows="${rows || 2}" placeholder="${esc(ph || "")}">${esc(val || "")}</textarea></label>`;
const stIn = (name, label, val, ph, hint) =>
  `<label class="f st-f"><span class="st-fl">${label}${hint ? ` <span class="bf-opt">${hint}</span>` : ""}</span><input class="input" data-stf="${name}" value="${esc(val || "")}" placeholder="${esc(ph || "")}"></label>`;
function stHookHint(h) {
  return /\?/.test(h || "") ? `<span class="st-ok">${UI_I.check} Asks a question</span>` : h ? `<span class="st-warn">No question yet. A question in the first 10 seconds holds viewers.</span>` : "";
}
function stBriefHTML(s) {
  const kids = stChildren(s),
    long = !s.parentId && ["video", "talk"].includes(s.kind);
  const cnt = (k) => kids.filter((x) => x.kind === k).length;
  return `<div class="st-brief">
    <section class="card st-card-pad">
      ${stTA("objective", "The one idea", s.objective, "e.g. A qubit's amplitudes interfere; a coin's odds never do", 2)}
      <div class="field-row"><div>${stIn("audience", "Audience", s.audience, "e.g. second-year physics students")}</div>
        <div>${stIn("takeaway", "Takeaway", s.takeaway, "what they remember tomorrow")}</div></div>
      ${stTA("hook", "Hook", s.hook, "e.g. If a qubit is just 0 or 1 with some odds, why can't your laptop simulate one?", 2, "the first 10 seconds")}
      <p class="st-hint" id="stHookHint">${stHookHint(s.hook)}</p>
      <div class="field-row"><div><label class="f st-f"><span class="st-fl">Quantum stage</span><select class="input" data-stf="qStage">${stOpt(
        QP_STAGES.map((q, k) => [q.id, `${k + 1}. ${q.name}`]),
        s.qStage,
        "None",
      )}</select></label></div>
        <div><label class="f st-f"><span class="st-fl">GRE area</span><select class="input" data-stf="greArea">${stOpt(
          GRE_AREAS.map((a) => [a.id, a.name]),
          s.greArea,
          "None",
        )}</select></label></div></div>
    </section>
    ${
      long
        ? `<section class="card st-card-pad st-kids"><div class="plan-col-head"><h3>${UI_I.swap} Repurpose</h3><span class="sub">up to three Shorts, a post and a figure for your website</span></div>
      ${kids.length ? `<div class="st-kid-list">${kids.map((k) => `<button type="button" class="row-item st-kid" data-route="studio/${k.id}"><span class="st-kind">${stKind(k.kind)[2]}${stKind(k.kind)[1]}</span><b>${esc(k.title)}</b><span class="pva-chip muted">${esc(stCap(k.stage))}</span></button>`).join("")}</div>` : ""}
      <div class="qp-acts">${Object.entries(ST_CHILD)
        .map(
          ([k, max]) =>
            `<button class="btn btn-sm" data-action="st-child" data-k="${k}"${cnt(k) >= max ? " disabled" : ""}>${UI_I.plus} ${stKind(k)[1]}${max > 1 ? ` <span class="mono">${cnt(k)}/${max}</span>` : ""}</button>`,
        )
        .join("")}</div></section>`
        : ""
    }
  </div>`;
}
function stTimingHTML(s) {
  const sc = stScenes(s.script),
    tot = stTotal(sc),
    max = Math.max(1, ...sc.map((x) => x.secs));
  return `<div class="st-total"><b class="mono" id="stTotal">${stFmt(tot)}</b><span>spoken, at ${ST_WPM} words a minute</span></div>
    ${
      sc.length
        ? `<ol class="st-scenes">${sc
            .map(
              (x, k) => `<li><span class="st-sn">${k + 1}</span><span class="st-st">${esc(x.title)}</span><span class="mono">${stFmt(x.secs)}</span>
        <i class="st-bar" style="--w:${Math.round((100 * x.secs) / max)}%"></i></li>`,
            )
            .join("")}</ol>
      <p class="sub">${sc.reduce((a, x) => a + x.words, 0)} words in ${sc.length} scene${sc.length === 1 ? "" : "s"}</p>`
        : `<p class="sub">Start each scene with ## and its name.</p>`
    }`;
}
function stScriptHTML(s) {
  return `<div class="st-script">
    <label class="st-editor"><span class="sr-only">Script</span><textarea class="input" id="stScript" data-stf="script" spellcheck="true" placeholder="## Hook
If a qubit is just 0 or 1 with some odds, why can't your laptop simulate one?

## The idea
[Bloch sphere turns slowly]
A qubit carries amplitudes, and amplitudes can cancel…">${esc(s.script)}</textarea></label>
    <aside class="card st-timing" aria-live="polite"><div id="stTiming">${stTimingHTML(s)}</div>
      <p class="st-help">Start a scene with <code>## Name</code>. Words in [brackets] are cues for the edit and are not timed.</p></aside>
  </div>`;
}
function stFrameHTML(s, x, k) {
  const f = stFrameFor(s, x.key) || { visual: "", src: "", ref: "", id: "" },
    img = f.id && S.figImages ? S.figImages["sb-" + f.id] : "";
  const sc = f.src === "manim" ? (S.manimScenes || []).find((m) => m.id === f.ref) : null;
  let ref = "";
  if (f.src === "manim")
    ref = `<select class="input" data-stframe="ref" data-key="${esc(x.key)}" aria-label="Manim scene for ${esc(x.title)}">${stOpt(
      (S.manimScenes || []).map((m) => [m.id, m.cls]),
      f.ref,
      "Pick a scene",
    )}<option value="__new">New scene…</option></select>`;
  else if (f.src === "vlab")
    ref = `<select class="input" data-stframe="ref" data-key="${esc(x.key)}" aria-label="Visual Lab instrument for ${esc(x.title)}">${stOpt(ST_VL, f.ref, "Pick an instrument")}</select>`;
  else if (f.src === "footage")
    ref = `<input class="input" data-stframe="ref" data-key="${esc(x.key)}" value="${esc(f.ref)}" placeholder="file name or link" aria-label="Footage for ${esc(x.title)}">`;
  const link =
    f.src === "manim" && sc
      ? `<button type="button" class="btn btn-ghost btn-xs" data-action="st-scene-edit" data-id="${sc.id}">${UI_I.code} ${esc(sc.cls)}</button>`
      : f.src === "vlab" && f.ref
        ? `<button type="button" class="btn btn-ghost btn-xs" data-route="visual/${esc(f.ref)}">${UI_I.atom} Open in Visual Lab</button>`
        : f.src === "footage" && /^https?:\/\//i.test(f.ref)
          ? `<a class="btn btn-ghost btn-xs" href="${esc(f.ref)}" target="_blank" rel="noopener">${UI_I.link} Open footage</a>`
          : f.src === "footage" && f.ref
            ? `<span class="sub">${UI_I.film} ${esc(f.ref)}</span>`
            : `<span class="st-warn">Needs a source</span>`;
  return `<article class="sb-frame${stLinkedFrame(f) ? " linked" : ""}">
    <div class="sb-still">${img ? `<img src="${img}" alt="Still for ${esc(x.title)}">` : `<span class="sb-ph">${f.src === "vlab" ? UI_I.atom : f.src === "manim" ? UI_I.code : UI_I.camera}</span>`}
      <label class="sb-up btn btn-xs">${img ? "Replace" : "Add a still"}<input type="file" accept="image/png,image/jpeg,image/webp" data-stup="still" data-key="${esc(x.key)}" class="sr-only"></label>
      ${img ? `<button type="button" class="btn btn-xs sb-rm" data-action="st-still-del" data-key="${esc(x.key)}" aria-label="Remove the still">${UI_I.x}</button>` : ""}</div>
    <header class="sb-h"><span class="sb-n mono">${k + 1}</span><b>${esc(x.title)}</b><span class="mono sb-t">${stFmt(x.start)}</span></header>
    ${x.say ? `<p class="sb-say">${esc(x.say)}</p>` : `<p class="sb-say sub">No narration yet</p>`}
    <label class="f st-f"><span class="st-fl">Visual</span><input class="input" data-stframe="visual" data-key="${esc(x.key)}" value="${esc(f.visual)}" placeholder="what the viewer sees"></label>
    <div class="sb-src"><select class="input" data-stframe="src" data-key="${esc(x.key)}" aria-label="Source for ${esc(x.title)}">${stOpt(ST_SRC, f.src, "Source")}</select>${ref}</div>
    <footer class="sb-f">${link}</footer>
  </article>`;
}
function stBoardHTML(s) {
  const sc = stScenes(s.script);
  if (!sc.length)
    return `<div class="card">${emptyHTML(UI_I.film, "Write the script first. Each ## scene becomes a frame here.", `<button class="btn btn-primary btn-sm" data-action="st-tab" data-v="script">Open the script</button>`)}</div>`;
  const b = stBoardCount(s);
  return `<p class="st-board-sum">${b.linked === b.n ? `<span class="st-ok">${UI_I.check} Every frame links to the scene or clip that makes it</span>` : `${b.linked} of ${b.n} frames link to their source`}</p>
  <div class="sb-grid">${sc.map((x, k) => stFrameHTML(s, x, k)).join("")}</div>`;
}
function stMetricRow(s, k, label) {
  const m = s[k];
  const len = stTotal(stScenes(s.script)),
    ret = m.avd != null && len ? Math.min(100, Math.round((100 * m.avd) / len)) : null;
  return `<div class="st-mrow"><span class="st-ml">${label}</span>
    <label class="f"><span class="st-fl">Views</span><input class="input mono" inputmode="numeric" data-stm="${k}.views" value="${m.views != null ? m.views : ""}"></label>
    <label class="f"><span class="st-fl">Average view</span><input class="input mono" data-stm="${k}.avd" value="${m.avd != null ? stFmt(m.avd) : ""}" placeholder="m:ss"></label>
    <label class="f"><span class="st-fl">Comments</span><input class="input mono" inputmode="numeric" data-stm="${k}.comments" value="${m.comments != null ? m.comments : ""}"></label>
    <span class="st-ret">${ret != null ? `<b class="mono">${ret}%</b> watched` : len ? "" : `<span class="sub">needs a script for %</span>`}</span></div>`;
}
function stPublishHTML(s) {
  const th = stThumb(s),
    ch = stChapters(s),
    n = stChecks(s);
  const pub = ["published", "retrospective"].includes(s.stage);
  return `<div class="st-pub">
  <section class="card st-card-pad"><div class="plan-col-head"><h3>${UI_I.shield} Quality check</h3><span class="mono">${n} of ${ST_CHECKS.length}</span></div>
    <ul class="st-checks">${ST_CHECKS.map(
      ([k, l]) => `<li><button type="button" class="qp-read${s.checks[k] ? " on" : ""}" role="checkbox" aria-checked="${s.checks[k]}" data-action="st-check" data-k="${k}">
      <span class="qp-box" aria-hidden="true">${s.checks[k] ? UI_I.check : ""}</span><span>${l}${k === "hook" ? ` ${stHookHint(s.hook)}` : ""}</span></button></li>`,
    ).join("")}</ul></section>
  <section class="card st-card-pad"><div class="plan-col-head"><h3>Title options</h3><span class="sub">write three, use the best</span></div>
    ${[0, 1, 2]
      .map(
        (i) => `<div class="st-topt"><input class="input" data-stt="${i}" value="${esc(s.titleOpts[i])}" placeholder="Title option ${i + 1}" aria-label="Title option ${i + 1}">
      ${s.titleOpts[i] && s.titleOpts[i] === s.title ? `<span class="st-ok">${UI_I.check} In use</span>` : `<button type="button" class="btn btn-ghost btn-xs" data-action="st-title-use" data-i="${i}">Use</button>`}</div>`,
      )
      .join("")}</section>
  <section class="card st-card-pad"><div class="plan-col-head"><h3>Thumbnail</h3></div>
    <div class="st-thumbbox">${th ? `<img src="${th}" alt="Thumbnail for ${esc(s.title)}">` : `<span class="sub">16:9, 1280 × 720 is the usual size</span>`}</div>
    <div class="qp-acts"><label class="btn btn-sm">${UI_I.camera} ${th ? "Replace" : "Upload"}<input type="file" accept="image/png,image/jpeg,image/webp" data-stup="thumb" class="sr-only"></label>
      ${th ? `<button class="btn btn-ghost btn-sm" data-action="st-thumb-del">Remove</button>` : ""}</div></section>
  <section class="card st-card-pad"><div class="plan-col-head"><h3>${UI_I.link} Links</h3><button class="btn btn-ghost btn-xs" data-action="st-link-add">${UI_I.plus} Add</button></div>
    ${
      s.links.length
        ? s.links
            .map(
              (l, i) => `<div class="st-link"><input class="input" data-stl="${i}" data-lf="label" value="${esc(l.label)}" placeholder="YouTube" aria-label="Platform">
      <input class="input" data-stl="${i}" data-lf="url" value="${esc(l.url)}" placeholder="https://" aria-label="Link"><button class="icon-btn" data-action="st-link-del" data-i="${i}" aria-label="Remove link">${UI_I.x}</button></div>`,
            )
            .join("")
        : `<p class="sub">Where it lives: YouTube, your website, a post.</p>`
    }
    <label class="f st-f"><span class="st-fl">Publish date</span><input class="input" type="date" data-stf="publishDate" value="${esc(s.publishDate)}"></label>
    ${pub ? "" : `<button class="btn btn-primary btn-sm" data-action="st-publish">${UI_I.check} Mark as published</button>`}</section>
  <section class="card st-card-pad st-wide"><div class="plan-col-head"><h3>Description</h3><span class="sub">list your sources here</span></div>
    <textarea class="input" data-stf="desc" rows="6" placeholder="One paragraph on the idea, then the sources.">${esc(s.desc)}</textarea>
    <div class="plan-col-head st-chh"><h4>Chapters</h4>${ch ? `<div><button class="btn btn-ghost btn-xs" data-action="st-ch-copy">Copy</button><button class="btn btn-ghost btn-xs" data-action="st-ch-add">Add to description</button></div>` : ""}</div>
    ${ch ? `<pre class="st-chapters mono">${esc(ch)}</pre>` : `<p class="sub">Chapters appear once the script has two or more scenes.</p>`}</section>
  <section class="card st-card-pad st-wide"><div class="plan-col-head"><h3>${UI_I.chart} After publishing</h3><span class="sub">views, average view duration and comments</span></div>
    ${stMetricRow(s, "m7", "7 days")}${stMetricRow(s, "m28", "28 days")}
    ${stTA("lessons", "What you learned", s.lessons, "e.g. Thumbnails with an equation got more clicks", 2)}</section>
  </div>`;
}

/* ---------- Studio home: pipeline, scene library, insights ---------- */
function studioViewsHTML() {
  return `<div class="seg st-views" role="tablist" aria-label="Studio views">${ST_VIEWS.map(
    ([v, l]) => `<button type="button" role="tab" aria-selected="${stView === v}" class="${stView === v ? "sel" : ""}" data-action="st-view" data-v="${v}">${l}</button>`,
  ).join("")}</div>`;
}
function stScenesHTML() {
  const list = (S.manimScenes || []).slice().sort((a, b) => a.cls.localeCompare(b.cls));
  const uses = (id) => S.studioItems.filter((s) => (s.frames || []).some((f) => f.src === "manim" && f.ref === id));
  const head = `<div class="ga-sec-head"><p class="sub">Your own animation toolkit. Every scene keeps its class, code and tags, and the pieces that use it.</p>
    <div class="qp-acts"><button class="btn btn-sm" data-action="pf-manim">${UI_I.download} Palette for Manim</button><button class="btn btn-primary btn-sm" data-action="st-scene-add">${UI_I.plus} New scene</button></div></div>`;
  if (!list.length) return head + `<div class="card">${emptyHTML(UI_I.code, "Save a Manim scene once and reuse it in every video. Link it from a storyboard frame.")}</div>`;
  return (
    head +
    `<div class="st-lib">${list
      .map((m) => {
        const u = uses(m.id);
        return `<article class="card st-scene"><header><b class="mono">${esc(m.cls)}</b>
        <span class="lx-acts"><button class="icon-btn" data-action="st-scene-copy" data-id="${m.id}" aria-label="Copy ${esc(m.cls)} code">${UI_I.clipboard}</button>
        <button class="icon-btn" data-action="st-scene-edit" data-id="${m.id}" aria-label="Edit ${esc(m.cls)}">${UI_I.pen}</button></span></header>
        ${m.tags.length ? `<div class="qp-tags">${m.tags.map((t) => `<span class="pva-chip muted">${esc(t)}</span>`).join("")}</div>` : ""}
        ${m.note ? `<p class="sub">${esc(m.note)}</p>` : ""}
        ${m.code ? `<pre class="st-code mono">${esc(m.code.split("\n").slice(0, 8).join("\n"))}${m.code.split("\n").length > 8 ? "\n…" : ""}</pre>` : ""}
        <footer class="sb-f">${m.preview ? `<a class="btn btn-ghost btn-xs" href="${esc(m.preview)}" target="_blank" rel="noopener">${UI_I.play} Preview clip</a>` : ""}
          <span class="sub">${u.length ? `Used in ${u.map((s) => `<button type="button" class="st-inl" data-route="studio/${s.id}">${esc(s.title)}</button>`).join(", ")}` : "Not used yet"}</span></footer></article>`;
      })
      .join("")}</div>`
  );
}
function stInsightsHTML() {
  const I = stInsights();
  if (!I.rows.length)
    return `<div class="card">${emptyHTML(UI_I.chart, "After a piece is published, add its average view duration at 7 days. The Studio then compares hooks and lengths across your pieces.")}</div>`;
  const bars = (title, list) => `<section class="card st-card-pad"><h3 class="st-ih">${title}</h3>${list
    .map(
      (g) => `<div class="st-irow"><span>${g.label}</span><span class="st-imeter" aria-hidden="true"><i style="--w:${g.avg || 0}%"></i></span>
    <span class="mono">${g.avg != null ? g.avg + "%" : "—"}</span><span class="sub">${g.n} piece${g.n === 1 ? "" : "s"}</span></div>`,
    )
    .join("")}</section>`;
  return `<p class="sub st-ilead">Share of each piece watched on average, from your 7-day numbers (28-day where 7-day is missing).</p>
  <div class="st-igrid">${bars("By length", I.lens)}${bars("By hook", I.hooks)}</div>
  <section class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Piece</th><th>Length</th><th>Hook</th><th>Watched</th><th>Views, 7 days</th><th>Views, 28 days</th></tr></thead><tbody>
  ${I.rows
    .map(
      (r) => `<tr><td><button type="button" class="st-inl" data-route="studio/${r.s.id}">${esc(r.s.title)}</button></td><td class="mono">${stFmt(r.len)}</td>
    <td><small>${esc((r.s.hook || "").slice(0, 70))}</small></td><td class="mono">${r.ret}%</td><td class="mono">${r.s.m7.views != null ? r.s.m7.views : "—"}</td><td class="mono">${r.s.m28.views != null ? r.s.m28.views : "—"}</td></tr>`,
    )
    .join("")}</tbody></table></div></section>`;
}
function stSceneModal(m, linkKey) {
  const isNew = !m;
  m = m || { cls: "", code: "", tags: [], preview: "", note: "" };
  const u = isNew ? [] : S.studioItems.filter((s) => (s.frames || []).some((f) => f.src === "manim" && f.ref === m.id));
  openModal(
    isNew ? "New Manim scene" : m.cls,
    "Class name, code, tags. Use the shared palette for colours.",
    `<div class="field-row"><div>${field("Class name", "cls", m.cls, "e.g. BlochRotation")}</div><div>${field("Tags", "tags", m.tags.join(", "), "e.g. bloch, rotation")}</div></div>
    <label class="f">Code<textarea class="input mono st-codein" name="code" rows="10" spellcheck="false" placeholder="from manim import *&#10;from habitus_colors import *&#10;&#10;class BlochRotation(ThreeDScene):&#10;    def construct(self):">${esc(m.code)}</textarea></label>
    ${field("Preview clip link", "preview", m.preview, "a 3-second clip, https://")}
    ${field("Note", "note", m.note, "what it shows, how long it runs")}
    ${u.length ? `<p class="sub">Used in ${u.map((s) => esc(s.title)).join(", ")}.</p>` : ""}
    ${isNew ? "" : `<button type="button" class="btn btn-ghost btn-xs bf-del" data-action="st-scene-del" data-id="${esc(m.id)}">${UI_I.trash} Delete scene</button>`}`,
    (v) => {
      const cls = String(v.cls || "").trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(cls)) {
        toast("A class name is letters, digits and _ only, e.g. BlochRotation");
        return;
      }
      const prev = String(v.preview || "").trim();
      if (prev && !/^https?:\/\//i.test(prev)) {
        toast("The preview link starts with https://");
        return;
      }
      const obj = normManim([{ id: m.id || uid(), cls, code: v.code || "", tags: String(v.tags || "").split(","), preview: prev, note: v.note || "", updated: dayKey() }])[0];
      commit(isNew ? "st-scene-add" : "st-scene-edit", () => {
        if (!Array.isArray(S.manimScenes)) S.manimScenes = [];
        if (isNew) S.manimScenes.push(obj);
        else Object.assign(m, obj);
        if (linkKey) {
          const s = byId(S.studioItems, routeParam);
          if (s) stFrameSet(s, linkKey, { src: "manim", ref: obj.id });
        }
      });
      if (route === "studio" && routeParam) stRerender(true);
      else Regions.studio();
      toast(isNew ? "Scene saved to the library" : "Scene saved");
    },
    isNew ? "Save the scene" : "Save",
    UI_I.code,
  );
}
function stOutreach() {
  const t = stOutreachText();
  if (!t) {
    toast("Nothing published yet. Published pieces make the list.");
    return;
  }
  pfCopy(t, "Outreach list");
  const tex = stOutreachLatex();
  openModal(
    "Teaching and outreach",
    "Copied. Paste it into your CV or statement.",
    `<pre class="st-out mono">${esc(t)}</pre>
    <div class="qp-acts"><button class="btn btn-sm" data-action="st-out-copy" data-f="text">${UI_I.clipboard} Copy again</button>
      <button class="btn btn-sm" data-action="st-out-copy" data-f="latex">${UI_I.code} Copy as LaTeX</button></div>
    <details class="bf-more"><summary>LaTeX</summary><pre class="st-out mono">${esc(tex)}</pre></details>`,
    null,
    "",
    UI_I.mic,
    "Done",
  );
}

/* ---------- saving edits on the piece page ---------- */
function stFrameSet(s, key, patch) {
  let f = stFrameFor(s, key);
  if (!f) {
    f = { id: uid(), key, visual: "", src: "", ref: "" };
    s.frames.push(f);
  }
  Object.assign(f, patch);
  if (patch.src !== undefined && patch.ref === undefined) f.ref = "";
  return f;
}
let stSaveT = null,
  stPend = null;
function stQueue(fn) {
  const s = byId(S.studioItems, routeParam);
  if (!s) return;
  stPend = stPend || [];
  stPend.push(fn);
  clearTimeout(stSaveT);
  stSaveT = setTimeout(stFlush, 450);
}
function stFlush() {
  clearTimeout(stSaveT);
  const list = stPend;
  stPend = null;
  const s = byId(S.studioItems, routeParam);
  if (!list || !s) return;
  commit("st-piece-edit", () => {
    list.forEach((fn) => fn(s));
    s.updated = dayKey();
  });
}
function stOnEdit(e) {
  const t = e.target;
  if (!t || !t.closest || !t.closest("#stPiece")) return;
  const d = t.dataset,
    v = t.value;
  if (d.stf) {
    const f = d.stf;
    if (t.tagName === "SELECT" || f === "publishDate") {
      if (e.type !== "change") return;
      commit("st-piece-edit", () => {
        const s = byId(S.studioItems, routeParam);
        if (s) {
          s[f] = v;
          normStudioPiece(s);
          s.updated = dayKey();
        }
      });
      return;
    }
    stQueue((s) => {
      s[f] = String(v).slice(0, f === "script" ? 60000 : 5000);
    });
    if (f === "script") {
      const s = byId(S.studioItems, routeParam);
      if (s) {
        const tmp = Object.assign({}, s, { script: v });
        const box = $("#stTiming");
        if (box) box.innerHTML = stTimingHTML(tmp);
        const tab = $('.st-tabs [data-v="script"]');
        if (tab) tab.innerHTML = "Script" + stTabBadge(tmp, "script");
      }
    }
    if (f === "hook") {
      const h = $("#stHookHint");
      if (h) h.innerHTML = stHookHint(v);
    }
    return;
  }
  if (d.stt != null) {
    stQueue((s) => {
      s.titleOpts[+d.stt] = String(v).slice(0, 200);
    });
    return;
  }
  if (d.stframe) {
    const key = d.key,
      f = d.stframe;
    if (t.tagName === "SELECT") {
      if (e.type !== "change") return;
      if (f === "ref" && v === "__new") {
        const cur = byId(S.studioItems, routeParam);
        t.value = (cur && stFrameFor(cur, key) && stFrameFor(cur, key).ref) || "";
        stSceneModal(null, key);
        return;
      }
      stFlush();
      commit("st-frame", () => {
        const s = byId(S.studioItems, routeParam);
        if (s) stFrameSet(s, key, f === "src" ? { src: v } : { ref: v });
      });
      stRerender(true);
      return;
    }
    stQueue((s) => {
      stFrameSet(s, key, { [f]: String(v).slice(0, f === "visual" ? 500 : 300) });
    });
    if (e.type === "change" && f === "ref") {
      stFlush();
      stRerender(true);
    }
    return;
  }
  if (d.stl != null) {
    const i = +d.stl;
    stQueue((s) => {
      if (!s.links[i]) return;
      s.links[i][d.lf] = String(v).slice(0, d.lf === "url" ? 500 : 60);
    });
    return;
  }
  if (d.stm && e.type === "change") {
    const [k, f] = d.stm.split(".");
    const n = f === "avd" ? stParseDur(v) : v.trim() === "" ? null : Math.max(0, Math.round(+v.replace(/[, ]/g, "")));
    if (v.trim() && (n == null || !isFinite(n))) {
      toast(f === "avd" ? "Write the time as m:ss, e.g. 2:45" : "Numbers only");
      return;
    }
    stFlush();
    commit("st-metric", () => {
      const s = byId(S.studioItems, routeParam);
      if (s) s[k][f] = n;
    });
    stRerender(true);
  }
}
document.addEventListener("input", stOnEdit);
document.addEventListener("change", stOnEdit);
/* links with no https are dropped by the normaliser, so check them as you leave the field */
document.addEventListener(
  "blur",
  (e) => {
    const t = e.target;
    if (!t || !t.dataset || t.dataset.stl == null || t.dataset.lf !== "url") return;
    if (t.value.trim() && !/^https?:\/\//i.test(t.value.trim())) toast("Links start with https://");
  },
  true,
);
/* images: the thumbnail and storyboard stills stay on this device, like portfolio figures */
document.addEventListener("change", (e) => {
  const t = e.target;
  if (!t || !t.dataset || !t.dataset.stup || !t.files || !t.files[0]) return;
  const s = byId(S.studioItems, routeParam);
  if (!s) return;
  const kind = t.dataset.stup,
    key = t.dataset.key;
  pfImageData(t.files[0], kind === "thumb" ? 1280 : 640)
    .then((url) => {
      commit("st-image", () => {
        if (!S.figImages || typeof S.figImages !== "object") S.figImages = {};
        if (kind === "thumb") S.figImages["th-" + s.id] = url;
        else S.figImages["sb-" + stFrameSet(s, key, {}).id] = url;
      });
      stRerender(true);
    })
    .catch(() => toast("Couldn't read that image"));
});

/* ---------- pipeline glide: a moved card slides to its new column ---------- */
function stSnap() {
  const m = {};
  $$(".st-card[data-id]").forEach((el) => (m[el.dataset.id] = el.getBoundingClientRect()));
  return m;
}
function stGlide(before) {
  if (document.documentElement.dataset.motionEffective === "reduced") return;
  $$(".st-card[data-id]").forEach((el) => {
    const a = before[el.dataset.id];
    if (!a || !el.animate) return;
    const b = el.getBoundingClientRect(),
      dx = a.left - b.left,
      dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
  });
}
{
  const move = Actions["st-move"],
    del = Actions["del-studio"];
  Actions["st-move"] = (el, ds) => {
    const before = stSnap();
    move(el, ds);
    stGlide(before);
  };
  Actions["del-studio"] = (el, ds) => {
    del(el, ds);
    if (route === "studio" && routeParam === ds.id) go("studio");
  };
}

Object.assign(Actions, {
  "st-tab": (el, ds) => {
    stFlush();
    stTab = ds.v;
    segSelect(el);
    $$(".st-tabs [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b === el)));
    stRerender();
  },
  "st-view": (el, ds) => {
    stView = ds.v;
    viewStudio();
  },
  "st-check": (el, ds) => {
    stFlush();
    commit("st-check", () => {
      const s = byId(S.studioItems, routeParam);
      if (s) s.checks[ds.k] = !s.checks[ds.k];
    });
    stRerender(true);
  },
  "st-title-use": (el, ds) => {
    stFlush();
    const s = byId(S.studioItems, routeParam);
    const t = s && s.titleOpts[+ds.i];
    if (!t || !t.trim()) {
      toast("Write that title option first");
      return;
    }
    commit("st-title", () => {
      s.title = t.trim();
    });
    viewStudioPiece(s.id);
  },
  "st-link-add": () => {
    stFlush();
    const s = byId(S.studioItems, routeParam);
    if (!s || s.links.length >= 8) return;
    /* an empty link would not survive the normaliser, so it lives in the page until it has a URL */
    s.links.push({ label: "", url: "" });
    stRerender(true);
  },
  "st-link-del": (el, ds) => {
    stFlush();
    commit("st-link-del", () => {
      const s = byId(S.studioItems, routeParam);
      if (s) s.links.splice(+ds.i, 1);
    });
    stRerender(true);
  },
  "st-publish": () => {
    stFlush();
    const s = byId(S.studioItems, routeParam);
    if (!s) return;
    const n = stChecks(s);
    commit("st-publish", () => {
      s.stage = "published";
      if (!s.publishDate) s.publishDate = dayKey();
      s.updated = dayKey();
    });
    viewStudioPiece(s.id);
    toast(n < ST_CHECKS.length ? `Published. The quality check had ${n} of ${ST_CHECKS.length}.` : "Published");
  },
  "st-thumb-del": () => {
    const s = byId(S.studioItems, routeParam);
    if (!s) return;
    commit("st-thumb-del", () => {
      delete S.figImages["th-" + s.id];
    });
    stRerender(true);
  },
  "st-still-del": (el, ds) => {
    const s = byId(S.studioItems, routeParam),
      f = s && stFrameFor(s, ds.key);
    if (!f) return;
    commit("st-still-del", () => {
      delete S.figImages["sb-" + f.id];
    });
    stRerender(true);
  },
  "st-ch-copy": () => {
    const s = byId(S.studioItems, routeParam);
    if (s) pfCopy(stChapters(s), "Chapters");
  },
  "st-ch-add": () => {
    stFlush();
    const s = byId(S.studioItems, routeParam);
    if (!s) return;
    const ch = stChapters(s);
    if (!ch || s.desc.includes(ch)) {
      toast("The chapters are already in the description");
      return;
    }
    commit("st-ch-add", () => {
      s.desc = (s.desc.trim() ? s.desc.trim() + "\n\n" : "") + "Chapters\n" + ch;
    });
    stRerender(true);
  },
  "st-child": (el, ds) => {
    stFlush();
    const s = byId(S.studioItems, routeParam);
    if (!s || !ST_CHILD[ds.k]) return;
    if (stChildren(s).filter((x) => x.kind === ds.k).length >= ST_CHILD[ds.k]) return;
    const lab = { short: "Short", post: "Post", figure: "Website figure" }[ds.k];
    commit("st-child", () => {
      S.studioItems.push(
        normStudioPiece({
          id: uid(),
          title: `${lab}: ${s.title}`,
          kind: ds.k,
          stage: "idea",
          goalId: s.goalId || null,
          notes: "",
          updated: dayKey(),
          audience: s.audience,
          objective: s.objective,
          hook: "",
          manimClass: "",
          renderStatus: "",
          publishDate: "",
          lessons: "",
          qStage: s.qStage,
          greArea: s.greArea,
          parentId: s.id,
        }),
      );
    });
    stRerender(true);
    toast(`${lab} added to the pipeline`);
  },
  "st-scene-add": () => stSceneModal(null),
  "st-scene-edit": (el, ds) => {
    const m = (S.manimScenes || []).find((x) => x.id === ds.id);
    if (m) stSceneModal(m);
  },
  "st-scene-copy": (el, ds) => {
    const m = (S.manimScenes || []).find((x) => x.id === ds.id);
    if (m) pfCopy(m.code || `class ${m.cls}(Scene):\n    pass\n`, m.cls);
  },
  "st-scene-del": (el, ds) => {
    const m = (S.manimScenes || []).find((x) => x.id === ds.id);
    if (!m) return;
    Modal.close();
    const snap = JSON.parse(JSON.stringify(m));
    commit("st-scene-del", () => {
      S.manimScenes = S.manimScenes.filter((x) => x.id !== m.id);
      for (const s of S.studioItems) for (const f of s.frames || []) if (f.src === "manim" && f.ref === m.id) f.ref = "";
    });
    if (route === "studio" && routeParam) stRerender(true);
    else Regions.studio();
    Undo.push(`Deleted ${snap.cls}`, (st) => {
      st.manimScenes.push(snap);
    });
    toastUndo(`${snap.cls} deleted`);
  },
  "st-outreach": () => stOutreach(),
  "st-out-copy": (el, ds) => pfCopy(ds.f === "latex" ? stOutreachLatex() : stOutreachText(), ds.f === "latex" ? "LaTeX" : "Outreach list"),
});
Cmdk.cmds.push(
  {
    t: "Manim scene library",
    s: "Go to",
    i: UI_I.code,
    run: () => {
      stView = "scenes";
      go("studio");
    },
  },
  { t: "Copy the teaching and outreach list", s: "Action", i: UI_I.mic, run: () => stOutreach() },
);
