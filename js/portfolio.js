"use strict";
/* ================================================================
   Research portfolio (v5.17). Your research as evidence: each project's
   story (five plain fields), figures with their source run, and outputs.
   From the same fields: a CV section (text or LaTeX), a statement
   paragraph, and a one-page summary to print as PDF for a professor.
   Plus the figure standard as a Matplotlib style and a Manim colour file.
================================================================ */
const PF_KIND_LABEL = {
  paper: "Paper",
  preprint: "Preprint",
  poster: "Poster",
  talk: "Talk",
  code: "Code",
  dataset: "Dataset",
};
const PF_FIG_LABEL = {
  band: "Band structure",
  convergence: "Convergence",
  lab: "Visual Lab still",
  manim: "Manim still",
  plot: "Plot",
  other: "Other",
};
const PF_STORY = [
  [
    "question",
    "The question",
    "What were you trying to find out?",
    "e.g. How does strain change the band gap of monolayer MoS₂?",
  ],
  [
    "did",
    "What you did",
    "Method, tools and scale.",
    "e.g. PBE and HSE06 calculations in CASTEP on 12 strained cells",
  ],
  [
    "found",
    "What you found, with one number",
    "One clear result.",
    "e.g. The gap closes at 9% biaxial strain; it falls 70 meV per 1%",
  ],
  [
    "next",
    "What you would do next",
    "The next question.",
    "e.g. Add spin-orbit coupling and test the valley splitting",
  ],
];

function pfG() {
  if (
    !S.portfolio ||
    typeof S.portfolio !== "object" ||
    !Array.isArray(S.portfolio.figures)
  )
    S.portfolio = normPortfolio(S.portfolio);
  if (!S.figImages || typeof S.figImages !== "object") S.figImages = {};
  return S.portfolio;
}
const pfStory = (p) =>
  p && p.story && typeof p.story === "object" ? p.story : {};
const pfFilled = (p) => {
  const s = pfStory(p);
  return (
    PF_STORY.filter(([k]) => String(s[k] || "").trim()).length +
    (String(p.quantum || "").trim() ? 1 : 0)
  );
};
function pfMonth(v) {
  if (!v) return "";
  const m = /^(\d{4})-(\d\d)/.exec(v);
  if (!m) return v;
  return new Date(+m[1], +m[2] - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}
const pfDates = (p) =>
  p.start
    ? `${pfMonth(p.start)} – ${p.end ? pfMonth(p.end) : "present"}`
    : p.end
      ? pfMonth(p.end)
      : "";
const pfSentence = (s) => {
  s = String(s || "").trim();
  if (!s) return "";
  s = s[0].toUpperCase() + s.slice(1);
  return /[.!?]$/.test(s) ? s : s + ".";
};
const pfLower = (s) => {
  s = String(s || "")
    .trim()
    .replace(/[.]$/, "");
  return s && /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
};
function pfProjects() {
  return (S.projects || [])
    .slice()
    .sort((a, b) =>
      String(b.start || b.createdAt || "").localeCompare(
        String(a.start || a.createdAt || ""),
      ),
    );
}
function pfLabs(p) {
  const profs = (
    S.grad && Array.isArray(S.grad.profs) ? S.grad.profs : []
  ).filter((x) => (pfStory(p).labs || []).includes(x.id));
  return profs.map(
    (x) =>
      `${x.name}${x.lab ? ` (${x.lab}` : ""}${x.lab && x.school ? `, ${x.school})` : x.lab ? ")" : x.school ? ` (${x.school})` : ""}`,
  );
}

/* ---------- the three exports ---------- */
function pfCvText(projects) {
  const g = pfG();
  const lines = ["Research experience", ""];
  for (const p of projects) {
    const s = pfStory(p);
    lines.push(`${p.title}${pfDates(p) ? "  ·  " + pfDates(p) : ""}`);
    const who = [p.role, p.supervisor ? `supervised by ${p.supervisor}` : ""]
      .filter(Boolean)
      .join(", ");
    if (who) lines.push(who);
    if (s.question) lines.push(`• Question: ${pfSentence(s.question)}`);
    if (s.did) lines.push(`• Method: ${pfSentence(s.did)}`);
    if (s.found) lines.push(`• Result: ${pfSentence(s.found)}`);
    lines.push("");
  }
  const outs = g.outputs
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (outs.length) {
    lines.push("Talks, posters and publications", "");
    for (const o of outs)
      lines.push(
        `• ${o.title}. ${PF_KIND_LABEL[o.kind]}${o.date ? ", " + pfMonth(o.date) : ""}.${o.contribution ? " " + pfSentence(o.contribution) : ""}${o.link ? " " + o.link : ""}`,
      );
  }
  const ol = typeof stOutreachText === "function" ? stOutreachText() : "";
  if (ol) lines.push("", ol.trim());
  return lines.join("\n").trim() + "\n";
}
const pfTex = (s) =>
  String(s || "")
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([#$%&_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
function pfCvLatex(projects) {
  const g = pfG();
  const out = [
    "% Research experience, exported from Habitus OS",
    "\\section*{Research Experience}",
  ];
  for (const p of projects) {
    const s = pfStory(p);
    out.push(
      `\\noindent\\textbf{${pfTex(p.title)}} \\hfill ${pfTex(pfDates(p)).replace("–", "--")}\\\\`,
    );
    const who = [p.role, p.supervisor ? `supervised by ${p.supervisor}` : ""]
      .filter(Boolean)
      .join(", ");
    if (who) out.push(`\\textit{${pfTex(who)}}`);
    const items = [
      s.question && `Question: ${pfSentence(s.question)}`,
      s.did && `Method: ${pfSentence(s.did)}`,
      s.found && `Result: ${pfSentence(s.found)}`,
    ].filter(Boolean);
    if (items.length)
      out.push(
        "\\begin{itemize}\\setlength\\itemsep{0pt}",
        ...items.map((i) => `  \\item ${pfTex(i)}`),
        "\\end{itemize}",
      );
    out.push("");
  }
  const outs = g.outputs
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (outs.length) {
    out.push(
      "\\section*{Talks, Posters and Publications}",
      "\\begin{itemize}\\setlength\\itemsep{0pt}",
    );
    for (const o of outs)
      out.push(
        `  \\item ${pfTex(o.title)}. ${PF_KIND_LABEL[o.kind]}${o.date ? ", " + pfTex(pfMonth(o.date)) : ""}.${o.contribution ? " " + pfTex(pfSentence(o.contribution)) : ""}${o.link ? ` \\url{${o.link}}` : ""}`,
      );
    out.push("\\end{itemize}");
  }
  const ol = typeof stOutreachLatex === "function" ? stOutreachLatex() : "";
  if (ol) out.push(ol.trim());
  return out.join("\n") + "\n";
}
/* a statement-of-purpose paragraph: question, method, result, next step, the bridge to quantum, the labs */
function pfParagraph(p) {
  const s = pfStory(p),
    parts = [];
  if (s.question)
    parts.push(
      `In ${p.title}${p.supervisor ? ` with ${p.supervisor}` : ""}, my question was: ${pfSentence(s.question)}`,
    );
  if (s.did)
    parts.push(
      /^(i|we) /i.test(String(s.did).trim())
        ? pfSentence(s.did)
        : `My method: ${pfLower(s.did)}.`,
    );
  if (s.found)
    parts.push(
      pfSentence(
        `I found that ${pfLower(s.found).replace(/^i found that /, "")}`,
      ),
    );
  if (s.next)
    parts.push(
      pfSentence(
        `The next step I want to take is to ${pfLower(s.next).replace(/^to /, "")}`,
      ),
    );
  if (p.quantum) parts.push(pfSentence(p.quantum));
  const labs = pfLabs(p);
  if (labs.length)
    parts.push(
      `This is why the work of ${labs.length > 1 ? labs.slice(0, -1).join(", ") + " and " + labs[labs.length - 1] : labs[0]} draws me.`,
    );
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/* ---------- the figure standard ---------- */
const PF_MPLSTYLE = `# Habitus figure standard (Matplotlib). Use with: plt.style.use("habitus.mplstyle")
# One sans-serif face at 9-10 pt, grey data with one accent on the result,
# units on every axis label, no titles inside the plot (the caption says it).
# Highlight the result with color="#58C4DD" (the accent, Manim BLUE).
font.family: sans-serif
font.sans-serif: Inter, Helvetica, Arial, DejaVu Sans
font.size: 9.5
axes.labelsize: 9.5
axes.titlesize: 9.5
xtick.labelsize: 9
ytick.labelsize: 9
legend.fontsize: 9
legend.frameon: False
axes.prop_cycle: cycler('color', ['8C8C8C', 'B5B5B5', '5E5E5E', '58C4DD'])
axes.edgecolor: 5E5E5E
axes.labelcolor: 222222
axes.linewidth: 0.8
axes.spines.top: False
axes.spines.right: False
axes.grid: False
xtick.color: 5E5E5E
ytick.color: 5E5E5E
xtick.direction: out
ytick.direction: out
lines.linewidth: 1.5
lines.markersize: 4
figure.figsize: 3.4, 2.6
figure.dpi: 150
savefig.dpi: 300
savefig.bbox: tight
savefig.format: svg
svg.fonttype: none
`;
const PF_MANIM = `# Habitus colours for Manim CE: the same palette as the Visual Lab and habitus.mplstyle.
# Use with: from habitus_colors import *
from manim import config, ManimColor

config.background_color = "#000000"

ACCENT = ManimColor("#58C4DD")   # the result (Manim BLUE)
DATA = ManimColor("#8C8C8C")     # everything else
DATA_LIGHT = ManimColor("#B5B5B5")
GOOD = ManimColor("#83C167")     # GREEN
WARN = ManimColor("#F0AC5F")     # GOLD
BAD = ManimColor("#FC6255")      # RED
EXTRA = ManimColor("#9A72AC")    # PURPLE
`;
function pfDownload(name, text, type) {
  const url = URL.createObjectURL(
    new Blob([text], { type: type || "text/plain" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
async function pfCopy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch (e) {
    void e;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {
      void err;
    }
    ta.remove();
    if (ok) toast(`${what} copied`);
    else pfShowText(what, text);
  }
}
function pfShowText(title, text) {
  openModal(
    title,
    "Select all and copy.",
    `<textarea class="input mono" rows="14" readonly>${esc(text)}</textarea>`,
    null,
    null,
    UI_I.file,
    "Close",
  );
}

/* ---------- the page ---------- */
function pfMeHTML() {
  const me = pfG().me;
  const set = me.name || me.school;
  return `<div class="card pf-me"><div><b>${set ? esc(me.name || "Your name") : "Who you are"}</b>
    <span class="sub">${set ? esc([me.field, me.school, me.email].filter(Boolean).join(" · ")) : "Your name and school head every export."}</span></div>
    <button class="btn btn-sm" data-action="pf-me">${set ? "Edit" : "Add your details"}</button></div>`;
}
function pfProjectRow(p) {
  const n = pfFilled(p),
    figs = pfG().figures.filter((f) => f.projectId === p.id).length;
  return `<div class="pf-row">
    <div class="pf-date mono">${esc(pfDates(p)) || '<span class="faint">no dates</span>'}</div>
    <div class="pf-main"><b>${esc(p.title)}</b>
      <span class="sub">${esc([p.role, p.supervisor ? "with " + p.supervisor : ""].filter(Boolean).join(", ") || (p.desc || "").slice(0, 120))}</span>
      ${pfStory(p).found ? `<p class="pf-found">${esc(pfSentence(pfStory(p).found))}</p>` : ""}
      <span class="pf-meta"><span class="pf-score${n >= 5 ? " is-full" : ""}">Story ${n} of 5</span>${figs ? `<span class="sub">${figs} figure${figs > 1 ? "s" : ""}</span>` : ""}</span></div>
    <div class="pf-acts">
      <button class="btn btn-sm btn-primary" data-action="pf-story" data-id="${p.id}">${n ? "Edit the story" : "Write the story"}</button>
      <button class="btn btn-sm" data-action="pf-para" data-id="${p.id}"${pfStory(p).question ? "" : " disabled"}>Statement paragraph</button>
      <button class="btn btn-sm" data-action="pf-print" data-id="${p.id}"${pfStory(p).question ? "" : " disabled"}>One-page PDF</button></div></div>`;
}
function pfFiguresHTML() {
  const g = pfG(),
    figs = g.figures
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return `<section class="card"><div class="plan-col-head"><h3>Figures</h3><span class="head-actions"><button class="btn btn-sm" data-action="pf-fig-add">${UI_I.plus} Add a figure</button></span></div>
    ${
      figs.length
        ? `<div class="pf-gallery">${figs
            .map((f) => {
              const img = S.figImages[f.id];
              return `<button type="button" class="pf-thumb" data-action="pf-fig-open" data-id="${f.id}" aria-label="Open figure: ${esc(f.title || "untitled")}">
            ${img ? `<img src="${img}" alt="">` : `<span class="pf-noimg">${UI_I.chart}<small>Image on another device</small></span>`}
            <span class="pf-cap"><b>${esc(f.title || "Untitled")}</b><small>${esc(PF_FIG_LABEL[f.kind])}${f.date ? " · " + esc(fmtD(f.date)) : ""}</small></span></button>`;
            })
            .join("")}</div>`
        : emptyHTML(
            UI_I.chart,
            "Add band structures, convergence plots and Visual Lab stills, each with its caption and the run that made it.",
          )
    }
    <div class="pf-standard"><div><b>Figure standard</b><span class="sub">One sans-serif face at 9–10 pt, grey data with one accent on the result, units on every axis, no titles inside, SVG and 300 dpi PNG.</span></div>
      <span class="head-actions"><button class="btn btn-sm" data-action="pf-mpl">Matplotlib style</button><button class="btn btn-sm" data-action="pf-manim">Manim colours</button></span></div></section>`;
}
function pfOutputsHTML() {
  const outs = pfG()
    .outputs.slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return `<section class="card"><div class="plan-col-head"><h3>Outputs</h3><button class="btn btn-sm" data-action="pf-out-add">${UI_I.plus} Add an output</button></div>
    ${
      outs.length
        ? outs
            .map(
              (
                o,
              ) => `<div class="pf-row"><div class="pf-date mono">${esc(pfMonth(o.date)) || '<span class="faint">no date</span>'}</div>
      <div class="pf-main"><b>${esc(o.title)}</b><span class="sub">${esc(PF_KIND_LABEL[o.kind])}${o.contribution ? " · " + esc(o.contribution) : ""}</span>
      ${o.link ? `<a class="pf-link" href="${esc(o.link)}" target="_blank" rel="noopener noreferrer">${esc(o.link.replace(/^https?:\/\//, "").slice(0, 60))}</a>` : ""}</div>
      <div class="pf-acts"><button class="icon-btn" data-action="pf-out-edit" data-id="${o.id}" aria-label="Edit ${esc(o.title)}">${UI_I.pen}</button>
      <button class="icon-btn" data-action="pf-out-del" data-id="${o.id}" aria-label="Delete ${esc(o.title)}">${UI_I.trash}</button></div></div>`,
            )
            .join("")
        : emptyHTML(
            UI_I.file,
            "Posters, talks, preprints, papers, code and datasets, each with a link and your part in one line.",
          )
    }</section>`;
}
function viewPortfolio() {
  pfG();
  const ps = pfProjects();
  setHTML(
    "#view",
    `${viewHead("Research portfolio", "Your research as evidence, ready for a CV, a statement or a professor.", `<button class="btn" data-action="pf-cv-tex">Download LaTeX</button><button class="btn btn-primary" data-action="pf-cv"${ps.length ? "" : " disabled"}>${UI_I.file} Copy CV section</button>`)}
  ${pfMeHTML()}
  <section class="card"><div class="plan-col-head"><h3>Projects</h3><span class="sub">newest first, like a CV</span></div>
    ${ps.length ? ps.map(pfProjectRow).join("") : emptyHTML(UI_I.atom, "Add a research project, then write its story in five short fields.", `<button class="btn btn-primary btn-sm" data-action="add-project">${UI_I.plus} New research project</button>`)}
  </section>
  ${pfFiguresHTML()}
  ${pfOutputsHTML()}`,
  );
}

/* ---------- dialogs ---------- */
function pfMeModal() {
  const me = pfG().me;
  openModal(
    "Who you are",
    "This heads your CV section and the one-page summary.",
    `<div class="field-row"><div>${field("Name", "name", me.name, "e.g. Meskat Rahman")}</div><div>${field("Email", "email", me.email, "", "email")}</div></div>
    <div class="field-row"><div>${field("University", "school", me.school, "")}</div><div>${field("Field", "field", me.field, "e.g. Physics (BSc, final year)")}</div></div>` +
      field("Website or GitHub", "web", me.web, "https://"),
    (v) => {
      commit("pf-me", () => {
        S.portfolio.me = normPortfolio({ me: v }).me;
      });
      render();
      toast("Details saved");
    },
    "Save details",
    UI_I.user,
  );
}
function pfStoryModal(p) {
  const s = pfStory(p),
    profs = S.grad && Array.isArray(S.grad.profs) ? S.grad.profs : [];
  const labs = new Set(s.labs || []);
  openModal(
    `The story: ${p.title}`,
    "Plain words, one or two sentences each. The CV entry, statement paragraph and one-page summary all come from these.",
    `<div class="field-row"><div>${field("Your role", "role", p.role, "e.g. Undergraduate researcher")}</div><div>${field("Supervisor", "supervisor", p.supervisor, "e.g. Dr. N. Islam")}</div></div>
    <div class="field-row"><div>${field("Started", "start", p.start, "", "month")}</div><div>${field("Ended (empty if ongoing)", "end", p.end, "", "month")}</div></div>
    ${PF_STORY.map(([k, l, h, ph]) => `<label class="f">${esc(l)} <span class="faint pf-hint">${esc(h)}</span><textarea class="input" name="${k}" rows="2" style="margin-top:.32rem" placeholder="${esc(ph)}" data-pf-live>${esc(s[k] || "")}</textarea></label>`).join("")}
    <label class="f">Link to quantum computing <span class="faint pf-hint">How this connects to quantum materials, simulation or hardware.</span><textarea class="input" name="quantum" rows="2" style="margin-top:.32rem" placeholder="e.g. Strain-tuned 2D materials are candidate hosts for spin qubits." data-pf-live>${esc(p.quantum || "")}</textarea></label>
    <fieldset class="pf-labs"><legend class="f">Which labs work on the next step <span class="faint pf-hint">From Professors in Applications.</span></legend>
      ${profs.length ? profs.map((x) => `<label class="checkline"><input type="checkbox" name="lab_${x.id}"${labs.has(x.id) ? " checked" : ""}> ${esc(x.name)}${x.school ? ` <span class="faint">${esc(x.school)}</span>` : ""}</label>`).join("") : `<p class="sub">Add professors in Applications to link them here.</p>`}</fieldset>
    <div class="pf-preview"><span class="sub">CV entry preview</span><pre id="pfPreview">${esc(pfCvText([p]).replace(/^Research experience\n\n/, ""))}</pre></div>`,
    (v) => {
      commit("pf-story", () => {
        p.role = String(v.role || "")
          .trim()
          .slice(0, 160);
        p.supervisor = String(v.supervisor || "")
          .trim()
          .slice(0, 160);
        p.start = /^\d{4}-\d\d$/.test(v.start || "") ? v.start : "";
        p.end = /^\d{4}-\d\d$/.test(v.end || "") ? v.end : "";
        p.quantum = String(v.quantum || "")
          .trim()
          .slice(0, 1200);
        const st = {};
        for (const [k] of PF_STORY)
          st[k] = String(v[k] || "")
            .trim()
            .slice(0, 1200);
        st.labs = profs.filter((x) => v["lab_" + x.id]).map((x) => x.id);
        p.story = st;
        p.updatedAt = Date.now();
      });
      render();
      toast("Story saved");
    },
    "Save the story",
    UI_I.pen,
  );
}
function pfParaModal(p) {
  const text = pfParagraph(p);
  openModal(
    "Statement paragraph",
    `From the story of ${p.title}. Edit it here before you copy or add it.`,
    `<textarea class="input" id="pfPara" rows="9">${esc(text)}</textarea><p class="hint" id="pfParaN">${gaWordsSafe(text)} words</p>
    <div class="head-actions"><button type="button" class="btn btn-sm" data-action="pf-para-copy">Copy</button><button type="button" class="btn btn-sm" data-action="pf-para-add">Add to my statement draft</button></div>`,
    null,
    null,
    UI_I.quote,
    "Close",
  );
}
const gaWordsSafe = (t) =>
  String(t || "").trim() ? String(t).trim().split(/\s+/).length : 0;
function pfFigModal(f) {
  const isNew = !f;
  f = f || {
    title: "",
    caption: "",
    kind: "band",
    projectId: (pfProjects()[0] || {}).id || "",
    runId: "",
    code: "",
    date: dayKey(),
  };
  let pending = null;
  const runs = (S.calcRuns || [])
    .slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  openModal(
    isNew ? "Add a figure" : "Edit figure",
    "Every figure links back to the run or code that made it.",
    `${field("Title", "title", f.title, "e.g. MoS₂ bands at 4% strain")}
    <label class="f">Caption<textarea class="input" name="caption" rows="3" style="margin-top:.32rem" placeholder="What it shows, with units. The plot itself has no title.">${esc(f.caption)}</textarea></label>
    <div class="field-row"><div><label class="f" for="pfKind">Kind</label><select class="input" id="pfKind" name="kind" style="margin-top:.32rem">${Object.entries(
      PF_FIG_LABEL,
    )
      .map(
        ([k, l]) =>
          `<option value="${k}"${f.kind === k ? " selected" : ""}>${l}</option>`,
      )
      .join("")}</select></div>
    <div>${field("Date", "date", f.date, "", "date")}</div></div>
    <div class="field-row"><div><label class="f" for="pfProj">Project</label><select class="input" id="pfProj" name="projectId" style="margin-top:.32rem"><option value="">None</option>${pfProjects()
      .map(
        (p) =>
          `<option value="${p.id}"${f.projectId === p.id ? " selected" : ""}>${esc(p.title)}</option>`,
      )
      .join("")}</select></div>
    <div><label class="f" for="pfRun">Source run</label><select class="input" id="pfRun" name="runId" style="margin-top:.32rem"><option value="">None</option>${runs.map((r) => `<option value="${r.id}"${f.runId === r.id ? " selected" : ""}>${esc([r.structure || r.code, r.kgrid, r.cutoff ? r.cutoff + " eV" : "", r.date].filter(Boolean).join(" · "))}</option>`).join("")}</select></div></div>
    ${field("Code link (notebook or repository)", "code", f.code, "https://")}
    <label class="f" for="pfImg">Image (PNG or JPEG)</label><input class="input" type="file" id="pfImg" accept="image/png,image/jpeg,image/webp" style="margin-top:.32rem">
    <p class="hint">Images stay on this device; the caption and links sync.</p>
    <img id="pfImgPrev" class="pf-prev" alt="" ${S.figImages[f.id] ? `src="${S.figImages[f.id]}"` : "hidden"}>`,
    (v) => {
      const id = f.id || uid();
      const obj = normPortfolio({ figures: [Object.assign({}, v, { id })] })
        .figures[0];
      if (!obj.title && !pending && !S.figImages[id]) {
        toast("Add a title or an image");
        return;
      }
      commit(isNew ? "pf-fig-add" : "pf-fig-edit", () => {
        const g = pfG();
        if (isNew) g.figures.push(obj);
        else Object.assign(g.figures.find((x) => x.id === id) || {}, obj);
        if (pending) S.figImages[id] = pending;
      });
      render();
      toast(isNew ? "Figure added" : "Figure saved");
    },
    isNew ? "Add figure" : "Save figure",
    UI_I.chart,
  );
  const inp = document.getElementById("pfImg");
  if (inp)
    inp.addEventListener("change", () => {
      const file = inp.files && inp.files[0];
      if (!file) return;
      pfImageData(file)
        .then((d) => {
          pending = d;
          const pv = document.getElementById("pfImgPrev");
          if (pv) {
            pv.src = d;
            pv.hidden = false;
          }
        })
        .catch(() => toast("Couldn't read that image"));
    });
}
/* read an image file, scaled to at most 1600 px wide (or max), as a data URL */
function pfImageData(file, max) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const k = Math.min(1, (max || 1600) / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(
          file.type === "image/jpeg"
            ? c.toDataURL("image/jpeg", 0.9)
            : c.toDataURL("image/png"),
        );
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function pfFigOpen(f) {
  const img = S.figImages[f.id],
    p = f.projectId ? byId(S.projects, f.projectId) : null,
    r = f.runId ? byId(S.calcRuns || [], f.runId) : null;
  openModal(
    f.title || "Figure",
    [PF_FIG_LABEL[f.kind], f.date ? fmtD(f.date) : "", p ? p.title : ""]
      .filter(Boolean)
      .join(" · "),
    `${img ? `<img class="pf-big" src="${img}" alt="${esc(f.caption || f.title)}">` : `<p class="sub">The image for this figure is on another device.</p>`}
    <p class="pf-caption">${esc(f.caption || "No caption yet.")}</p>
    <div class="head-actions">${r ? `<button type="button" class="btn btn-sm" data-action="record-open" data-kind="calcRuns" data-id="${r.id}">Source run: ${esc(r.structure || r.code || "run")}</button>` : ""}
      ${f.code ? `<a class="btn btn-sm" href="${esc(f.code)}" target="_blank" rel="noopener noreferrer">Code</a>` : ""}
      ${img ? `<a class="btn btn-sm" href="${img}" download="${esc((f.title || "figure").replace(/[^\w-]+/g, "-"))}.png">Download image</a>` : ""}
      <button type="button" class="btn btn-sm" data-action="pf-fig-edit" data-id="${f.id}">Edit</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="pf-fig-del" data-id="${f.id}">Delete</button></div>`,
    null,
    null,
    UI_I.chart,
    "Close",
  );
}
function pfOutModal(o) {
  const isNew = !o;
  o = o || {
    kind: "poster",
    title: "",
    link: "",
    date: dayKey(),
    contribution: "",
    projectId: "",
  };
  openModal(
    isNew ? "Add an output" : "Edit output",
    "A poster, talk, preprint, paper, code or dataset.",
    `<div class="field-row"><div><label class="f" for="pfOKind">Kind</label><select class="input" id="pfOKind" name="kind" style="margin-top:.32rem">${Object.entries(
      PF_KIND_LABEL,
    )
      .map(
        ([k, l]) =>
          `<option value="${k}"${o.kind === k ? " selected" : ""}>${l}</option>`,
      )
      .join("")}</select></div>
    <div>${field("Date", "date", o.date, "", "date")}</div></div>
    ${field("Title", "title", o.title, "e.g. Strain engineering of MoS₂ (department poster day)")}
    ${field("Link", "link", o.link, "https://")}
    ${field("Your contribution, in one line", "contribution", o.contribution, "e.g. Ran all DFT calculations and made the figures")}
    <label class="f" for="pfOProj">Project</label><select class="input" id="pfOProj" name="projectId" style="margin-top:.32rem"><option value="">None</option>${pfProjects()
      .map(
        (p) =>
          `<option value="${p.id}"${o.projectId === p.id ? " selected" : ""}>${esc(p.title)}</option>`,
      )
      .join("")}</select>`,
    (v) => {
      if (!String(v.title || "").trim()) {
        toast("An output needs a title");
        return;
      }
      const obj = normPortfolio({
        outputs: [Object.assign({}, v, { id: o.id || uid() })],
      }).outputs[0];
      commit(isNew ? "pf-out-add" : "pf-out-edit", () => {
        const g = pfG();
        if (isNew) g.outputs.push(obj);
        else Object.assign(g.outputs.find((x) => x.id === o.id) || {}, obj);
      });
      render();
      toast(isNew ? "Output added" : "Output saved");
    },
    isNew ? "Add output" : "Save output",
    UI_I.file,
  );
}

/* ---------- one-page summary, printed to PDF ---------- */
function pfSummaryHTML(p) {
  const me = pfG().me,
    s = pfStory(p);
  const fig = pfG().figures.find(
    (f) => f.projectId === p.id && S.figImages[f.id],
  );
  const outs = pfG().outputs.filter((o) => o.projectId === p.id);
  const labs = pfLabs(p);
  const row = (h, t) =>
    t ? `<h3>${esc(h)}</h3><p>${esc(pfSentence(t))}</p>` : "";
  return `<article class="pf-sheet">
    <header><div><h1>${esc(me.name || "Research summary")}</h1><p>${esc([me.field, me.school].filter(Boolean).join(", "))}</p></div>
      <p class="pf-contact">${esc([me.email, me.web].filter(Boolean).join("  ·  "))}</p></header>
    <h2>${esc(p.title)}</h2>
    <p class="pf-who">${esc([p.role, p.supervisor ? "supervised by " + p.supervisor : "", pfDates(p)].filter(Boolean).join("  ·  "))}</p>
    <div class="pf-cols"><div>
      ${row("Question", s.question)}${row("What I did", s.did)}${row("What I found", s.found)}${row("Next", s.next)}${row("Link to quantum computing", p.quantum)}
      ${labs.length ? `<h3>Labs working on the next step</h3><p>${esc(labs.join("; "))}</p>` : ""}
      ${outs.length ? `<h3>Outputs</h3><ul>${outs.map((o) => `<li>${esc(o.title)}. ${esc(PF_KIND_LABEL[o.kind])}${o.date ? ", " + esc(pfMonth(o.date)) : ""}.${o.link ? " " + esc(o.link) : ""}</li>`).join("")}</ul>` : ""}
    </div>
    ${fig ? `<figure><img src="${S.figImages[fig.id]}" alt=""><figcaption><b>${esc(fig.title)}.</b> ${esc(fig.caption)}</figcaption></figure>` : ""}</div>
  </article>`;
}
function pfPrint(p) {
  let root = document.getElementById("printRoot");
  if (!root) {
    root = document.createElement("div");
    root.id = "printRoot";
    document.body.appendChild(root);
  }
  root.innerHTML = pfSummaryHTML(p);
  document.body.classList.add("printing-summary");
  const done = () => {
    document.body.classList.remove("printing-summary");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  toast("Choose Save as PDF in the print window");
  setTimeout(() => {
    window.print();
    setTimeout(done, 1000);
  }, 120);
}

/* ---------- actions ---------- */
Object.assign(Actions, {
  "pf-me": () => pfMeModal(),
  "pf-story": (el, ds) => {
    const p = byId(S.projects, ds.id);
    if (p) pfStoryModal(p);
  },
  "pf-para": (el, ds) => {
    const p = byId(S.projects, ds.id);
    if (p) pfParaModal(p);
  },
  "pf-para-copy": () => {
    const t = document.getElementById("pfPara");
    if (t) pfCopy(t.value, "Paragraph");
  },
  "pf-para-add": () => {
    const t = document.getElementById("pfPara");
    if (!t || !t.value.trim()) return;
    commit("pf-para-add", () => {
      if (!S.grad || typeof S.grad !== "object") S.grad = normGrad({});
      S.grad.sop.base =
        (S.grad.sop.base ? S.grad.sop.base.trim() + "\n\n" : "") +
        t.value.trim();
    });
    Modal.close();
    toast("Added to your statement draft in Applications");
  },
  "pf-print": (el, ds) => {
    const p = byId(S.projects, ds.id);
    if (p) pfPrint(p);
  },
  "pf-cv": () => pfCopy(pfCvText(pfProjects()), "CV section"),
  "pf-cv-tex": () =>
    pfDownload(
      "research-experience.tex",
      pfCvLatex(pfProjects()),
      "application/x-tex",
    ),
  "pf-mpl": () => pfDownload("habitus.mplstyle", PF_MPLSTYLE),
  "pf-manim": () => pfDownload("habitus_colors.py", PF_MANIM, "text/x-python"),
  "pf-fig-add": () => pfFigModal(),
  "pf-fig-open": (el, ds) => {
    const f = pfG().figures.find((x) => x.id === ds.id);
    if (f) pfFigOpen(f);
  },
  "pf-fig-edit": (el, ds) => {
    const f = pfG().figures.find((x) => x.id === ds.id);
    if (!f) return;
    Modal.close();
    setTimeout(() => pfFigModal(f), 200);
  },
  "pf-fig-del": async (el, ds) => {
    Modal.close();
    if (
      !(await confirmDanger({
        title: "Delete this figure?",
        body: "Its image on this device is deleted too.",
        verb: "Delete figure",
      }))
    )
      return;
    commit("pf-fig-del", () => {
      const g = pfG();
      g.figures = g.figures.filter((x) => x.id !== ds.id);
      delete S.figImages[ds.id];
    });
    render();
    toast("Figure deleted");
  },
  "pf-out-add": () => pfOutModal(),
  "pf-out-edit": (el, ds) => {
    const o = pfG().outputs.find((x) => x.id === ds.id);
    if (o) pfOutModal(o);
  },
  "pf-out-del": async (el, ds) => {
    if (
      !(await confirmDanger({
        title: "Delete this output?",
        body: "It leaves your CV section too.",
        verb: "Delete output",
      }))
    )
      return;
    commit("pf-out-del", () => {
      const g = pfG();
      g.outputs = g.outputs.filter((x) => x.id !== ds.id);
    });
    render();
    toast("Output deleted");
  },
});
/* Visual Lab: keep the current view as a portfolio figure */
function pfAddLabStill(title, dataUrl) {
  const id = uid();
  commit("pf-fig-lab", () => {
    pfG().figures.push({
      id,
      title,
      caption: "",
      kind: "lab",
      projectId: "",
      runId: "",
      code: "",
      date: dayKey(),
    });
    S.figImages[id] = dataUrl;
  });
  return id;
}
document.addEventListener("input", (e) => {
  if (!e.target || !e.target.hasAttribute || !e.target.closest("#mForm"))
    return;
  if (e.target.id === "pfPara") {
    const n = document.getElementById("pfParaN");
    if (n) n.textContent = gaWordsSafe(e.target.value) + " words";
    return;
  }
  const pre = document.getElementById("pfPreview");
  if (!pre) return;
  const f = document.getElementById("mForm"),
    v = {};
  new FormData(f).forEach((val, k) => (v[k] = val));
  const tmp = {
    title: (f.closest(".modal").querySelector("h2") || {}).textContent.replace(
      /^The story: /,
      "",
    ),
    role: v.role,
    supervisor: v.supervisor,
    start: v.start,
    end: v.end,
    story: { question: v.question, did: v.did, found: v.found },
  };
  pre.textContent = pfCvText([tmp]).replace(/^Research experience\n\n/, "");
});
VIEWS.portfolio = () => viewPortfolio();
Cmdk.cmds.push(
  {
    t: "Research portfolio",
    s: "Go to",
    i: UI_I.atom,
    run: () => go("portfolio"),
  },
  {
    t: "Copy CV section",
    s: "Action",
    i: UI_I.file,
    run: () => pfCopy(pfCvText(pfProjects()), "CV section"),
  },
  { t: "Add a figure", s: "Create", i: UI_I.chart, run: () => pfFigModal() },
  { t: "Add an output", s: "Create", i: UI_I.file, run: () => pfOutModal() },
);
