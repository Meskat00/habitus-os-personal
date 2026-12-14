"use strict";
/* ================================================================
   LAYER 18B — P2: Lab (convergence matrix, run log, literature,
   manuscript pipeline) + P4: Content Studio
================================================================ */
const MS_STAGES=["idea","outline","draft","revision","submitted","published"];
const ST_STAGES=["idea","research","outline","script","storyboard","visuals","voice","edit","thumbnail","metadata","scheduled","published","retrospective"];
const ST_GROUPS=[
  {name:"Pre-production",stages:["idea","research","outline"]},
  {name:"Production",stages:["script","storyboard","visuals","voice"]},
  {name:"Post-production",stages:["edit","thumbnail","metadata"]},
  {name:"Release",stages:["scheduled","published","retrospective"]}
];
function mapStudioStage(s){const m={idea:"idea",script:"script",produce:"visuals",edit:"edit",publish:"published"};return ST_STAGES.includes(s)?s:(m[s]||"idea");}
let convProject=null,runFilter="all",paperFilter="all";
/* ---------- convergence matrix ---------- */
function convMatrixHTML(){
  const pid=convProject||(S.projects[0]||{}).id||null;
  const runs=S.calcRuns.filter(r=>!pid||r.projectId===pid);
  const cuts=[...new Set(runs.map(r=>+r.cutoff).filter(v=>v>0))].sort((a,b)=>a-b);
  const kgs=[...new Set(runs.map(r=>r.kgrid).filter(Boolean))].sort();
  if(!cuts.length||!kgs.length)return emptyHTML(UI_I.flask,"No convergence data yet — log runs with cutoff + k-grid.");
  const cell=(c,k)=>runs.filter(r=>+r.cutoff===c&&r.kgrid===k).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")))[0];
  return `<div class="table-wrap"><table class="matrix" aria-label="Convergence matrix"><thead><tr><th>cutoff ↓ · k-grid →</th>${kgs.map(k=>`<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>
  ${cuts.map(c=>`<tr><th>${c} eV</th>${kgs.map(k=>{const r=cell(c,k);
    return `<td class="${r?(r.status==="converged"?"ok":r.status==="failed"?"bad":"run"):""}">${r
      ?`<b class="mono">${r.energy??"—"}</b><small>${esc(r.status)}${r.energy!=null?" eV":""}</small>`
      :`<span style="color:var(--faint)">·</span>`}</td>`;}).join("")}</tr>`).join("")}
  </tbody></table></div><p class="hint">Green = converged · latest run shown per cell · energy in eV.</p>`;
}
function runListHTML(){
  let list=[...S.calcRuns].reverse();
  if(runFilter!=="all")list=list.filter(r=>r.status===runFilter);
  if(!list.length)return emptyHTML(UI_I.flask,"No calculation runs logged.");
  return `<div class="table-wrap"><table class="dtable"><thead><tr><th>Structure</th><th>Method</th><th>Cutoff</th><th>k-grid</th><th>Status</th><th>Energy</th><th></th></tr></thead><tbody>
  ${list.map(r=>`<tr><td><b>${esc(r.structure||"—")}</b><br/><small style="color:var(--faint)">${esc(r.code||"")}${r.version?" "+esc(r.version):""}</small></td>
    <td>${esc(r.method||"—")}</td><td class="mono">${r.cutoff||"—"}</td><td class="mono">${esc(r.kgrid||"—")}</td>
    <td><span class="pill ${r.status==="converged"?"low":r.status==="failed"?"high":r.status==="running"?"info":"neutral"}">${esc(r.status)}</span></td>
    <td class="mono">${r.energy??"—"}</td>
    <td style="white-space:nowrap">${rowMenuHTML(r.structure||"calculation run",[[UI_I.pen+" Edit",`data-action="edit-calcrun" data-id="${r.id}"`],[UI_I.trash+" Delete",`data-action="del-calcrun" data-id="${r.id}"`,true]])}</td></tr>`).join("")}
  </tbody></table></div>`;
}
function paperListHTML(){
  let list=[...S.papers].reverse();
  if(paperFilter!=="all")list=list.filter(p=>p.status===paperFilter);
  if(!list.length)return emptyHTML(UI_I.file,"No papers yet. Build your literature matrix.");
  return list.map(p=>`<div class="row-item"><div class="habit-dot" aria-hidden="true">${UI_I.file}</div>
    <div class="t"><b>${p.url?`<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>`:esc(p.title)}</b>
    <small>${esc(p.authors||"")} ${p.year?`(${p.year})`:""}${p.journal?` · ${esc(p.journal)}`:""}${p.volume?` ${esc(p.volume)}`:""}${p.pages?`:${esc(p.pages)}`:""}${p.venue?` · ${esc(p.venue)}`:""} · <span class="pill ${p.status==="read"?"low":"neutral"}">${p.status}</span>${p.rating?` · ${"★".repeat(p.rating)}`:""}${p.relevance?` · relevance ${p.relevance}/5`:""}</small>
    ${p.material?`<small>${UI_I.atom} ${esc(p.material)}${p.method?` · ${esc(p.method)}`:""}</small>`:""}
    ${p.numericalResult?`<small>${UI_I.chart} ${esc(p.numericalResult)}</small>`:""}
    ${p.keyFindings?`<small style="white-space:normal">${UI_I.key} ${esc(p.keyFindings)}</small>`:""}</div>
    <button class="icon-btn" data-action="edit-paper" data-id="${p.id}" aria-label="Edit paper">${UI_I.pen}</button>
    <button class="icon-btn danger" data-action="del-paper" data-id="${p.id}" title="Delete paper" aria-label="Delete paper">${UI_I.trash}</button></div>`).join("");
}
function msPipeHTML(){
  return `<div class="pipe">${MS_STAGES.map(st=>`<div class="pipe-col"><div class="pipe-head">${st}<span class="mono">${S.manuscripts.filter(m=>m.stage===st).length}</span></div>
    ${S.manuscripts.filter(m=>m.stage===st).map(m=>{const pr=m.projectId?byId(S.projects,m.projectId):null;
      return `<div class="pipe-card"><b>${esc(m.title)}</b>${pr?`<small>${UI_I.atom} ${esc(pr.title)}</small>`:""}${m.target?`<small>${UI_I.target} ${esc(m.target)}</small>`:""}
      <div class="pipe-nav"><button class="icon-btn" data-action="ms-move" data-id="${m.id}" data-d="-1" aria-label="Move back" ${st===MS_STAGES[0]?"disabled":""}>◀</button><button class="icon-btn" data-action="edit-manuscript" data-id="${m.id}" aria-label="Edit manuscript">${UI_I.pen}</button><button class="icon-btn" data-action="ms-move" data-id="${m.id}" data-d="1" aria-label="Move forward" ${st===MS_STAGES[MS_STAGES.length-1]?"disabled":""}>${UI_I.play}</button><button class="icon-btn danger" data-action="del-manuscript" data-id="${m.id}" title="Delete manuscript" aria-label="Delete manuscript">${UI_I.trash}</button></div></div>`;}).join("")}
    </div>`).join("")}</div>`;
}

/* ---------- calc run modal ---------- */
function calcRunModal(r){
  const isNew=!r;r=r||{projectId:(S.projects[0]||{}).id||"",code:"CASTEP",version:"",structure:"",method:"",cutoff:"",kgrid:"",convCrit:"",status:"queued",energy:"",outputPath:"",result:"",notes:"",date:dayKey(),wallTime:"",errorMessage:"",machine:"",xc:"",pseudo:"",spin:"",soc:false};
  const pOpts=S.projects.map(p=>`<option value="${p.id}"${r.projectId===p.id?" selected":""}>${esc(p.title)}</option>`).join("");
  openModal(isNew?"Log calculation run":"Edit run","Every run is data — even the failed ones.",
    `<div class="field-row"><div><label class="f" for="mCProj">Project</label><select class="input" id="mCProj" name="projectId" style="margin-top:.32rem">${pOpts}</select></div>
    <div>${field("Structure","structure",r.structure,"e.g. MoS₂ monolayer 2H")}</div></div>`+
    `<div class="field-row"><div>${field("Code","code",r.code,"CASTEP")}</div><div>${field("Version","version",r.version,"24.1")}</div></div>`+
    field("Method","method",r.method,"e.g. PBE + D3, plane-wave")+
    `<div class="field-row"><div>${field("Cutoff (eV)","cutoff",r.cutoff,"600","number")}</div><div>${field("k-grid","kgrid",r.kgrid,"12×12×1")}</div></div>`+
    `<div class="field-row"><div>${field("XC functional","xc",r.xc||r.method,"PBE")}</div><div>${field("Pseudopotential","pseudo",r.pseudo,"e.g. NCP 24.1")}</div></div>`+
    `<div class="field-row"><div>${field("Spin treatment","spin",r.spin,"non-spin / collinear")}</div><div><label class="checkline" style="margin-top:1.4rem"><input type="checkbox" name="soc" ${r.soc?"checked":""}/> Spin-orbit coupling</label></div></div>`+
    `<div class="field-row"><div>${field("Convergence criterion","convCrit",r.convCrit,"ΔE < 1 meV/atom")}</div>
    <div><label class="f" for="mCStatus">Status</label><select class="input" id="mCStatus" name="status" style="margin-top:.32rem">${["queued","running","converged","failed"].map(s=>`<option${r.status===s?" selected":""}>${s}</option>`).join("")}</select></div></div>`+
    `<div class="field-row"><div>${field("Total energy (eV)","energy",r.energy,"","number")}</div><div>${field("Wall time","wallTime",r.wallTime,"e.g. 2h 14m")}</div></div>`+
    `<div class="field-row"><div>${field("Machine / environment","machine",r.machine,"e.g. cluster node A")}</div><div>${field("Output path","outputPath",r.outputPath,"/path/to/run")}</div></div>`+
    field("Result","result",r.result,"e.g. converged at 550 eV")+
    `<label class="f" for="mCErr">Error message</label><textarea class="input" id="mCErr" name="errorMessage" rows="2" style="margin-top:.32rem" placeholder="If failed — what went wrong?">${esc(r.errorMessage||"")}</textarea>`+
    `<label class="f" for="mCNotes">Notes</label><textarea class="input" id="mCNotes" name="notes" rows="2" style="margin-top:.32rem">${esc(r.notes||"")}</textarea>`,
    v=>{const obj={projectId:v.projectId||null,code:String(v.code||"").trim(),version:String(v.version||"").trim(),
      structure:String(v.structure||"").trim(),method:String(v.method||"").trim(),xc:String(v.xc||"").trim(),pseudo:String(v.pseudo||"").trim(),
      spin:String(v.spin||"").trim(),soc:!!v.soc,
      cutoff:v.cutoff===""?null:+v.cutoff,kgrid:String(v.kgrid||"").trim(),convCrit:String(v.convCrit||"").trim(),
      status:v.status,energy:v.energy===""?null:+v.energy,outputPath:String(v.outputPath||"").trim(),
      wallTime:String(v.wallTime||"").trim(),machine:String(v.machine||"").trim(),errorMessage:String(v.errorMessage||"").trim(),
      result:String(v.result||"").trim(),notes:String(v.notes||"").trim(),date:r.date||dayKey()};
      commit(isNew?"add-calcrun":"edit-calcrun",()=>{
        if(isNew)S.calcRuns.push(Object.assign({id:uid()},obj));else Object.assign(r,obj);});
      Regions.runs();Regions.labMatrix();toast(isNew?"Run logged":"Run updated");},
    isNew?"Log run":"Save",UI_I.flask);
}
/* ---------- paper modal ---------- */
function paperModal(p){
  const isNew=!p;p=p||{title:"",authors:"",year:"",venue:"",url:"",status:"to-read",rating:0,relevance:3,keyFindings:"",projectId:"",notes:"",doi:"",citationKey:"",journal:"",volume:"",pages:"",material:"",method:"",numericalResult:"",limitation:"",quote:"",readDate:""};
  const prOpts=`<option value="">—</option>`+S.projects.map(pr=>`<option value="${pr.id}"${p.projectId===pr.id?" selected":""}>${esc(pr.title)}</option>`).join("");
  const qCatOpts=Object.entries(Q_PAPER_CAT_LABELS).map(([v,l])=>`<option value="${v}"${p.quantumCategory===v?" selected":""}>${l}</option>`).join("");
  const qTopicOpts=S.quantumTopics.map(t=>`<option value="${t.id}"${(p.linkedTopicIds||[]).includes(t.id)?" selected":""}>${esc(t.title)}</option>`).join("");
  const qProjOpts=S.quantumProjects.map(qp=>`<option value="${qp.id}"${(p.linkedQuantumProjectIds||[]).includes(qp.id)?" selected":""}>${esc(qp.title)}</option>`).join("");
  openModal(isNew?"Add paper":"Edit paper","Build the literature matrix.",
    field("Title","title",p.title,"")+
    `<div class="field-row"><div>${field("Authors","authors",p.authors,"")}</div><div>${field("Year","year",p.year,"","number")}</div></div>`+
    `<div class="field-row"><div>${field("DOI","doi",p.doi,"10.1103/…")}</div><div>${field("Citation key","citationKey",p.citationKey,"smith2026mos2")}</div></div>`+
    `<div class="field-row"><div>${field("Journal","journal",p.journal,"Phys. Rev. B")}</div><div class="field-row" style="margin:0"><div>${field("Volume","volume",p.volume,"")}</div><div>${field("Pages","pages",p.pages,"")}</div></div></div>`+
    `<div class="field-row"><div>${field("Venue","venue",p.venue,"")}</div><div>${field("URL","url",p.url,"https://…")}</div></div>`+
    `<div class="field-row"><div>${field("Material / system","material",p.material,"e.g. MoS₂ monolayer")}</div><div>${field("Method","method",p.method,"e.g. DFT-PBE")}</div></div>`+
    `<div class="field-row"><div>${field("Numerical result","numericalResult",p.numericalResult,"e.g. gap 1.8 eV")}</div><div>${field("Read date","readDate",p.readDate,"","date")}</div></div>`+
    `<label class="f" for="mPaLim">Limitation</label><textarea class="input" id="mPaLim" name="limitation" rows="2" style="margin-top:.32rem">${esc(p.limitation||"")}</textarea>`+
    `<label class="f" for="mPaQuote">Quote (with page)</label><textarea class="input" id="mPaQuote" name="quote" rows="2" style="margin-top:.32rem" placeholder="“…“ (p. 4)">${esc(p.quote||"")}</textarea>`+
    `<div class="field-row"><div><label class="f" for="mPaStatus">Status</label><select class="input" id="mPaStatus" name="status" style="margin-top:.32rem">${["to-read","reading","read"].map(s=>`<option${p.status===s?" selected":""}>${s}</option>`).join("")}</select></div>
    <div><label class="f" for="mPaProj">Project</label><select class="input" id="mPaProj" name="projectId" style="margin-top:.32rem">${prOpts}</select></div></div>`+
    `<div class="field-row"><div><label class="f" for="mPaRate">Rating</label><select class="input" id="mPaRate" name="rating" style="margin-top:.32rem">${[0,1,2,3,4,5].map(i=>`<option value="${i}"${+p.rating===i?" selected":""}>${i===0?"—":UI_I.star.repeat(i)}</option>`).join("")}</select></div>
    <div><label class="f" for="mPaRel">Relevance (1–5)</label><select class="input" id="mPaRel" name="relevance" style="margin-top:.32rem">${[1,2,3,4,5].map(i=>`<option${+p.relevance===i?" selected":""}>${i}</option>`).join("")}</select></div></div>`+
    `<label class="f" for="mPaKey">Key findings</label><textarea class="input" id="mPaKey" name="keyFindings" rows="2" style="margin-top:.32rem">${esc(p.keyFindings||"")}</textarea>`+
    `<details style="margin-top:.7rem"><summary class="sub" style="cursor:pointer">${UI_I.atom} Quantum computing fields</summary>
     <div class="field-row" style="margin-top:.5rem"><div><label class="f" for="mPaQCat">Quantum category</label><select class="input" id="mPaQCat" name="quantumCategory" style="margin-top:.32rem"><option value="">— not quantum —</option>${qCatOpts}</select></div>
     <div><label class="f" for="mPaQStage">Reading stage</label><select class="input" id="mPaQStage" name="readingStage" style="margin-top:.32rem">${Q_PAPER_STAGES.map(s=>`<option${(p.readingStage||"inbox")===s?" selected":""}>${s}</option>`).join("")}</select></div></div>`+
     field("Research question","researchQuestion",p.researchQuestion||"","What problem is addressed?")+
     field("Main result","mainResult",p.mainResult||"","")+
     field("Claimed advantage","claimedAdvantage",p.claimedAdvantage||"","Demonstrated or only proposed?")+
     `<label class="f" for="mPaQTop">Linked quantum topics</label><select class="input" id="mPaQTop" name="linkedTopicIds" multiple size="3" style="margin-top:.32rem;min-height:64px">${qTopicOpts}</select>`+
     `<div style="margin-top:.4rem"><label class="f" for="mPaQProj">Linked quantum projects</label><select class="input" id="mPaQProj" name="linkedQuantumProjectIds" multiple size="2" style="margin-top:.32rem;min-height:52px">${qProjOpts}</select></div></details>`+
    `<label class="f" for="mPaNotes">Notes</label><textarea class="input" id="mPaNotes" name="notes" rows="2" style="margin-top:.32rem">${esc(p.notes||"")}</textarea>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled",authors:String(v.authors||"").trim(),year:v.year===""?null:+v.year,
      venue:String(v.venue||"").trim(),url:String(v.url||"").trim(),status:v.status,rating:+v.rating||0,relevance:+v.relevance||3,
      keyFindings:String(v.keyFindings||"").trim(),projectId:v.projectId||null,notes:String(v.notes||"").trim(),
      doi:String(v.doi||"").trim(),citationKey:String(v.citationKey||"").trim(),journal:String(v.journal||"").trim(),
      volume:String(v.volume||"").trim(),pages:String(v.pages||"").trim(),material:String(v.material||"").trim(),
      method:String(v.method||"").trim(),numericalResult:String(v.numericalResult||"").trim(),
      limitation:String(v.limitation||"").trim(),quote:String(v.quote||"").trim(),readDate:v.readDate||"",
      quantumCategory:v.quantumCategory||"",readingStage:v.readingStage||"inbox",
      researchQuestion:String(v.researchQuestion||"").trim(),mainResult:String(v.mainResult||"").trim(),
      claimedAdvantage:String(v.claimedAdvantage||"").trim(),
      linkedTopicIds:Array.from(document.querySelectorAll('#mPaQTop option:checked')).map(o=>o.value),
      linkedQuantumProjectIds:Array.from(document.querySelectorAll('#mPaQProj option:checked')).map(o=>o.value)};
      commit(isNew?"add-paper":"edit-paper",()=>{
        if(isNew)S.papers.push(Object.assign({id:uid()},obj));else Object.assign(p,obj);});
      Regions.papers();toast(isNew?"Paper added":"Paper updated");},
    isNew?"Add paper":"Save",UI_I.file);
}
/* ---------- manuscript modal ---------- */
function manuscriptModal(m){
  const isNew=!m;m=m||{title:"",projectId:"",stage:"idea",target:"",notes:""};
  const prOpts=`<option value="">—</option>`+S.projects.map(pr=>`<option value="${pr.id}"${m.projectId===pr.id?" selected":""}>${esc(pr.title)}</option>`).join("");
  openModal(isNew?"New manuscript":"Edit manuscript","From idea to published.",
    field("Title","title",m.title,"e.g. Convergence study of monolayer MoS₂")+
    `<div class="field-row"><div><label class="f" for="mMsProj">Project</label><select class="input" id="mMsProj" name="projectId" style="margin-top:.32rem">${prOpts}</select></div>
    <div><label class="f" for="mMsStage">Stage</label><select class="input" id="mMsStage" name="stage" style="margin-top:.32rem">${MS_STAGES.map(s=>`<option${m.stage===s?" selected":""}>${s}</option>`).join("")}</select></div></div>`+
    field("Target journal / venue","target",m.target,"Phys. Rev. B")+
    `<label class="f" for="mMsNotes">Notes</label><textarea class="input" id="mMsNotes" name="notes" rows="3" style="margin-top:.32rem">${esc(m.notes||"")}</textarea>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled",projectId:v.projectId||null,stage:v.stage,
      target:String(v.target||"").trim(),notes:String(v.notes||"").trim(),updated:dayKey()};
      commit(isNew?"add-manuscript":"edit-manuscript",()=>{
        if(isNew)S.manuscripts.push(Object.assign({id:uid()},obj));else Object.assign(m,obj);});
      Regions.manuscripts();toast(isNew?"Manuscript added":"Manuscript updated");},
    isNew?"Add manuscript":"Save",UI_I.notebook);
}
/* ---------- Content Studio (P4) ---------- */
const ST_KINDS=[["video","Video",UI_I.film],["short","Short",UI_I.camera],["post","Post",UI_I.file],["thread","Thread",UI_I.quote],["talk","Talk",UI_I.mic],["figure","Figure",UI_I.camera],["other","Other",UI_I.sparkle]];
const ST_RENDER=["not started","rendering","done","failed"];
const stKind=k=>ST_KINDS.find(x=>x[0]===k)||ST_KINDS[ST_KINDS.length-1];
const stCap=s=>{s=String(s||"");return s?s[0].toUpperCase()+s.slice(1):"";};
/** "Fri, Dec 18 · in 4 days" */
function stWhen(iso){
  if(!/^\d{4}-\d\d-\d\d$/.test(iso||""))return "";
  const d=Math.round((parseD(iso)-parseD(dayKey()))/864e5);
  const rel=d===0?"today":d===1?"tomorrow":d===-1?"yesterday":d>0?`in ${d} days`:`${-d} days ago`;
  return `${parseD(iso).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"})} · ${rel}`;
}
function studioStatsHTML(){
  const items=S.studioItems,t=dayKey(),since=dayKey(addDays(new Date(),-30));
  const live=items.filter(m=>!["idea","scheduled","published","retrospective"].includes(m.stage));
  const next=items.filter(m=>m.publishDate>=t&&!["published","retrospective"].includes(m.stage)).sort((a,b)=>a.publishDate.localeCompare(b.publishDate))[0];
  const pub=items.filter(m=>(m.stage==="published"||m.stage==="retrospective")&&(!m.publishDate||m.publishDate>=since)).length;
  const tile=(k,v,s,c)=>`<div class="pva-stat${c?" "+c:""}"><span class="k">${k}</span><b class="mono">${v}</b><span class="s">${s}</span></div>`;
  return `<div class="pva-stats lx-stats">
    ${tile("Ideas",items.filter(m=>m.stage==="idea").length,"Waiting to start")}
    ${tile("In production",live.length,live.length?`${live.filter(m=>m.renderStatus==="rendering").length} rendering`:"Nothing in progress")}
    ${tile("Next to publish",next?esc(stWhen(next.publishDate).split(" · ")[0]):"—",next?esc(next.title):"No date set")}
    ${tile("Published, 30 days",pub,`${items.filter(m=>m.stage==="published"||m.stage==="retrospective").length} in total`)}
  </div>`;
}
function studioCardHTML(m){
  const [k,kl,ki]=stKind(m.kind),g=m.goalId?byId(S.goals,m.goalId):null,i=ST_STAGES.indexOf(m.stage);
  const rs=String(m.renderStatus||"").toLowerCase(),rsC={done:"good",rendering:"accent",failed:"bad"}[rs]||"muted";
  const late=m.publishDate&&m.publishDate<dayKey()&&!["published","retrospective"].includes(m.stage);
  const th=typeof stThumb==="function"?stThumb(m):"",par=m.parentId?byId(S.studioItems,m.parentId):null;
  const kids=S.studioItems.filter(x=>x.parentId===m.id).length,nx=typeof stNextStep==="function"?stNextStep(m):"";
  return `<article class="st-card k-${esc(k)}" data-id="${m.id}">
    ${th?`<img class="st-thumb" src="${th}" alt="">`:""}
    <div class="st-top"><span class="st-kind">${ki}${kl}</span>
      <span class="lx-acts">${`<button type="button" class="icon-btn danger" data-action="del-studio" data-id="${m.id}" title="Delete" aria-label="Delete ${esc(m.title)}">${UI_I.trash}</button>`}</span></div>
    <button type="button" class="st-title" data-route="studio/${m.id}">${esc(m.title)}</button>
    ${par?`<span class="st-from">from ${esc(par.title)}</span>`:""}
    ${nx?`<p class="st-next">${esc(nx)}</p>`:m.hook||m.notes?`<p class="st-note">${esc(m.hook||m.notes)}</p>`:""}
    ${m.renderStatus||m.publishDate||g||kids?`<div class="st-meta">${m.renderStatus?`<span class="pva-chip ${rsC} lx-badge">${UI_I.film} ${esc(stCap(m.renderStatus))}</span>`:""}${m.publishDate?`<span class="pva-chip ${late?"bad":"muted"} lx-badge">${UI_I.calendar} ${esc(stWhen(m.publishDate))}</span>`:""}${g?`<span class="pva-chip muted lx-badge">${UI_I.target} ${esc(g.title)}</span>`:""}${kids?`<span class="pva-chip muted lx-badge">${UI_I.swap} ${kids}</span>`:""}</div>`:""}
    <div class="st-nav">${i>0?`<button type="button" class="st-move" data-action="st-move" data-id="${m.id}" data-d="-1" aria-label="Move back to ${esc(stCap(ST_STAGES[i-1]))}">← ${esc(stCap(ST_STAGES[i-1]))}</button>`:"<span></span>"}
      ${i<ST_STAGES.length-1?`<button type="button" class="st-move fwd" data-action="st-move" data-id="${m.id}" data-d="1" aria-label="Move on to ${esc(stCap(ST_STAGES[i+1]))}">${esc(stCap(ST_STAGES[i+1]))} →</button>`:""}</div>
  </article>`;
}
function studioPipeHTML(){
  if(!S.studioItems.length)return `<div class="card">${emptyHTML(UI_I.clapper,"No pieces yet. Start with an idea; it moves across as you make it.")}</div>`;
  /* a stage with nothing in it collapses to a thin column with an Add button */
  return `<div class="st-board">${ST_GROUPS.map(gr=>{
    const n=S.studioItems.filter(m=>gr.stages.includes(m.stage)).length;
    const cols=gr.stages.map(st=>S.studioItems.some(m=>m.stage===st)?"minmax(var(--colw),360px)":"var(--thin)").join(" ");
    return `<section class="st-group" aria-label="${esc(gr.name)}"><header class="st-group-head"><h3>${esc(gr.name)}</h3><span class="lx-count">${n}</span></header>
    <div class="st-cols" style="--n:${gr.stages.length};--cols:${cols}">${gr.stages.map(st=>{const list=S.studioItems.filter(m=>m.stage===st);
      if(!list.length)return `<div class="st-col is-empty"><button type="button" class="st-thin" data-action="st-add" data-stage="${st}" aria-label="Add a piece to ${esc(stCap(st))}" title="Add to ${esc(stCap(st))}">${UI_I.plus}<span>${esc(stCap(st))}</span></button></div>`;
      return `<div class="st-col"><div class="st-col-head"><span>${esc(stCap(st))}</span><span class="lx-count">${list.length}</span>
        <button type="button" class="icon-btn st-col-add" data-action="st-add" data-stage="${st}" title="Add to ${esc(stCap(st))}" aria-label="Add a piece to ${esc(stCap(st))}">${UI_I.plus}</button></div>
        <div class="st-cards">${list.map(studioCardHTML).join("")}</div></div>`;}).join("")}</div></section>`;}).join("")}</div>`;
}
function viewStudio(){
  if(routeParam&&typeof viewStudioPiece==="function"){viewStudioPiece(routeParam);return;}
  const v=typeof stView==="string"?stView:"pipeline";
  setHTML("#view",`
  ${viewHead(`Content <span class="grad">Studio</span>`,`Every piece from idea to published, one stage at a time.`,
    `<button class="btn btn-sm" data-action="st-outreach" title="Copy your published pieces as a CV list">${UI_I.mic} Outreach list</button><button class="btn btn-primary" data-action="add-studio">${UI_I.plus} New piece</button>`)}
  ${studioStatsHTML()}
  ${typeof studioViewsHTML==="function"?studioViewsHTML():""}
  <div id="studioPipe">${v==="scenes"?stScenesHTML():v==="insights"?stInsightsHTML():studioPipeHTML()}</div>`);
}
function studioModal(s,stage){
  const isNew=!s;s=s||{title:"",kind:"video",stage:stage&&ST_STAGES.includes(stage)?stage:"idea",goalId:"",audience:"",objective:"",hook:"",manimClass:"",renderStatus:"",publishDate:"",notes:"",lessons:""};
  const gOpts=`<option value="">None</option>`+S.goals.map(g=>`<option value="${g.id}"${s.goalId===g.id?" selected":""}>${esc(g.title)}</option>`).join("");
  const rs=String(s.renderStatus||"").toLowerCase();
  const chips=(name,list,cur)=>`<input type="hidden" name="${name}" value="${esc(cur)}"><div class="bf-row" role="radiogroup">${list.map(([v,l,ic])=>`<button type="button" role="radio" class="chip sm${cur===v?" sel":""}" aria-checked="${cur===v}" data-action="st-pick" data-name="${name}" data-v="${esc(v)}">${ic||""}${esc(l)}</button>`).join("")}</div>`;
  const after=["published","retrospective"].includes(s.stage)||!!s.lessons;
  openModal(isNew?"New content piece":"Edit piece","From idea to published.",
    `<div class="bf st-form">`+
    field("Title","title",s.title,"e.g. Why solids have bands, Manim #3")+
    `<span class="bf-label">Format</span>${chips("kind",ST_KINDS,ST_KINDS.some(k=>k[0]===s.kind)?s.kind:"other")}`+
    `<label class="f" style="margin-top:.9rem">Stage<select class="input" name="stage" style="margin-top:.32rem">${ST_GROUPS.map(gr=>`<optgroup label="${esc(gr.name)}">${gr.stages.map(k=>`<option value="${k}"${s.stage===k?" selected":""}>${esc(stCap(k))}</option>`).join("")}</optgroup>`).join("")}</select></label>`+
    `<h4 class="st-sec">Plan</h4><div class="field-row"><div>${field("Audience","audience",s.audience||"","e.g. physics undergrads")}</div><div>${field("They will learn","objective",s.objective||"","e.g. why bands form")}</div></div>`+
    `<label class="f">Hook <span class="bf-opt">the first 15 seconds</span><textarea class="input" name="hook" rows="2" style="margin-top:.32rem" placeholder="e.g. Why is copper shiny but diamond clear?">${esc(s.hook||"")}</textarea></label>`+
    `<h4 class="st-sec">Production</h4><div class="field-row"><div>${field("Manim scene","manimClass",s.manimClass||"","e.g. BandFormation")}</div><div><span class="bf-label" style="margin-top:0">Render</span>${chips("renderStatus",[["","None"],...ST_RENDER.map(v=>[v,stCap(v)])],ST_RENDER.includes(rs)?rs:(rs?s.renderStatus:""))}</div></div>`+
    `<h4 class="st-sec">Publishing</h4><div class="field-row"><div>${field("Publish date","publishDate",s.publishDate||"","","date")}</div><div><label class="f">Goal it serves<select class="input" name="goalId" style="margin-top:.32rem">${gOpts}</select></label></div></div>`+
    `<label class="f">Notes <span class="bf-opt">outline, links</span><textarea class="input" name="notes" rows="3" style="margin-top:.32rem">${esc(s.notes||"")}</textarea></label>`+
    `<details class="bf-more"${after?" open":""}><summary>After publishing <span class="bf-opt">what you learned</span></summary><textarea class="input" name="lessons" rows="2" style="margin-top:.5rem" placeholder="e.g. Thumbnails with an equation got more clicks">${esc(s.lessons||"")}</textarea></details>`+
    (isNew?"":`<button type="button" class="btn btn-ghost btn-xs bf-del" data-action="st-del" data-id="${esc(s.id)}">${UI_I.trash} Delete piece</button>`)+
    `</div>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled",kind:v.kind||"video",stage:ST_STAGES.includes(v.stage)?v.stage:"idea",goalId:v.goalId||null,
      audience:String(v.audience||"").trim(),objective:String(v.objective||"").trim(),hook:String(v.hook||"").trim(),
      manimClass:String(v.manimClass||"").trim(),renderStatus:String(v.renderStatus||"").trim(),publishDate:v.publishDate||"",
      notes:String(v.notes||"").trim(),lessons:String(v.lessons||"").trim(),updated:dayKey()};
      commit(isNew?"add-studio":"edit-studio",()=>{
        if(isNew)S.studioItems.push(normStudioPiece(Object.assign({id:uid()},obj)));else Object.assign(s,obj);});
      Regions.studio();toast(isNew?"Piece added":"Piece updated");},
    isNew?"Add piece":"Save",UI_I.clapper);
}
