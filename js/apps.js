"use strict";
/* ================================================================
   Applications (v5.12.0): the PhD application season in one place.
   Programs, professors, letters, statement and deadlines, with the
   next three things due always on top. Stored in the synced
   preference S.grad (normalised in durability.js: normGrad).
   Deadlines also feed Today, Planner, the countdowns (and My Clock),
   and reminders 14, 7, 3, 1 and 0 days before.
================================================================ */
const GA_STATUS=[["researching","Researching"],["preparing","Preparing"],["submitted","Submitted"],["interview","Interview"],
  ["admitted","Admitted"],["waitlisted","Waitlisted"],["declined","Declined"],["accepted","Accepted"]];
const GA_COLS=[["researching","Researching",["researching"]],["preparing","Preparing",["preparing"]],
  ["submitted","Submitted",["submitted","interview"]],["decision","Decision",["admitted","waitlisted","declined","accepted"]]];
const GA_TEST=[["","Not checked"],["required","Required"],["optional","Optional"],["none","Not used"]];
const GA_DOCS=[["cv","CV"],["sop","Statement"],["why","Why this program"],["transcripts","Transcripts"],["scores","Test scores"],["fee","Fee"]];
const GA_REPLY=[["none","No reply yet"],["positive","Positive"],["neutral","Neutral"],["no","Not taking students"]];
const GA_LETTER=[["","Not asked"],["ask","To ask"],["requested","Requested"],["submitted","Submitted"]];
const GA_TABS=[["board","Board"],["table","Table"],["profs","Professors"],["letters","Letters"],["statement","Statement"],["dates","Deadlines"]];
const GA_CHECKS=[["question","The research question is in the first paragraph"],["result","One result is stated with a number"],
  ["profs","Each school's paragraph names its professors"],["short","No paragraph runs over six sentences"]];
let gaTab="board";
const GA_EMPTY={programs:[],profs:[],recs:[],sop:{base:"",versions:[],checks:{}}};
const gaG=()=>S.grad&&typeof S.grad==="object"&&Array.isArray(S.grad.programs)?S.grad:GA_EMPTY;
function gaEnsure(){if(!S.grad||typeof S.grad!=="object"||!Array.isArray(S.grad.programs))S.grad=JSON.parse(JSON.stringify(GA_EMPTY));return S.grad;}
const gaDays=d=>Math.round((parseD(d)-parseD(dayKey()))/864e5);
const gaShift=(d,n)=>dayKey(addDays(parseD(d),n));
const gaOpen=p=>p.status==="researching"||p.status==="preparing";
const gaLabel=(list,v)=>(list.find(x=>x[0]===v)||list[0])[1];
const gaUrl=u=>typeof u==="string"&&/^https?:\/\//i.test(u)?u:"";
const gaWords=t=>(String(t||"").trim().match(/\S+/g)||[]).length;
function gaDaysLabel(n){return n<0?`${-n} day${n===-1?"":"s"} late`:n===0?"Today":n===1?"Tomorrow":`${n} days`;}
function gaLetters(p){const rs=gaG().recs.filter(r=>r.programs&&r.programs[p.id]);return{asked:rs.length,done:rs.filter(r=>r.programs[p.id]==="submitted").length};}
function gaDocsDone(p){const d=p.docs||{};return GA_DOCS.filter(([k])=>d[k]).length;}
function gaByDeadline(a,b){return (a.deadline||"9999").localeCompare(b.deadline||"9999");}

/* ---------- what is due next ---------- */
function gaDue(){
  const g=gaG(),t=dayKey(),out=[];
  const later=(d)=>d<t?t:d;
  for(const p of g.programs){
    if(!gaOpen(p)||!p.deadline)continue;
    const n=gaDays(p.deadline);
    out.push({date:p.deadline,text:`${p.school}: submit ${p.name||"the application"}`,kind:"deadline",pid:p.id});
    const missing=GA_DOCS.filter(([k])=>!(p.docs||{})[k]).map(x=>x[1].toLowerCase());
    if(missing.length&&n<=21&&n>=0)out.push({date:later(gaShift(p.deadline,-5)),
      text:`${p.school}: finish ${missing.slice(0,2).join(" and ")}${missing.length>2?` (+${missing.length-2} more)`:""}`,kind:"docs",pid:p.id});
    if(p.checked&&gaDays(p.checked)<-60)out.push({date:t,text:`${p.school}: re-check the requirements page`,kind:"check",pid:p.id});
  }
  for(const r of g.recs){
    for(const p of g.programs){
      if(!gaOpen(p)||!p.deadline||gaDays(p.deadline)<0)continue;
      const st=r.programs&&r.programs[p.id];
      if(st==="ask"&&gaDays(p.deadline)<=35)out.push({date:later(gaShift(p.deadline,-21)),text:`Ask ${r.name} for the ${p.school} letter`,kind:"letter",pid:p.id});
      else if(st==="requested"&&gaDays(p.deadline)<=14)out.push({date:later(gaShift(p.deadline,-3)),text:`Remind ${r.name} about the ${p.school} letter`,kind:"letter",pid:p.id});
    }
  }
  for(const pr of g.profs){
    if(pr.emailed&&pr.reply==="none"&&gaDays(pr.emailed)<=-10)out.push({date:t,text:`Follow up with ${pr.name}${pr.school?` (${pr.school})`:""}`,kind:"prof"});
  }
  const rank={deadline:0,docs:1,letter:2,prof:3,check:4};
  return out.sort((a,b)=>a.date.localeCompare(b.date)||rank[a.kind]-rank[b.kind]);
}
function gaDueRow(x){
  const n=gaDays(x.date),cls=n<0?"bad":n<=3?"warn":"muted";
  return `<li class="ga-due-row"><span class="pva-chip ${cls}">${esc(gaDaysLabel(n))}</span><span class="ga-due-t">${esc(x.text)}</span>
    ${x.pid?`<button class="btn btn-ghost btn-xs" data-action="ga-edit" data-id="${esc(x.pid)}">Open</button>`:""}</li>`;
}
function gaDueHTML(n){
  const due=gaDue().slice(0,n);
  if(!due.length)return `<div class="card ga-due"><p class="sub">Nothing is due. Every application is in.</p></div>`;
  return `<section class="card ga-due" aria-label="Next due"><div class="plan-col-head"><h3>Next due</h3><span class="sub">${gaDue().length} open item${gaDue().length===1?"":"s"}</span></div>
    <ul class="ga-due-list">${due.map(gaDueRow).join("")}</ul></section>`;
}

/* ---------- the page ---------- */
function viewApps(){
  const g=gaG(),sub=g.programs.filter(p=>!gaOpen(p)).length;
  const next=g.programs.filter(p=>gaOpen(p)&&p.deadline&&gaDays(p.deadline)>=0).sort(gaByDeadline)[0];
  const subline=g.programs.length
    ?`${g.programs.length} program${g.programs.length===1?"":"s"} · ${sub} submitted${next?` · next deadline ${gaDaysLabel(gaDays(next.deadline)).toLowerCase()} (${esc(next.school)})`:""}`
    :"Every program, deadline, letter and professor in one place.";
  setHTML("#view",`${viewHead("Applications",subline,`<button class="btn btn-primary" data-action="ga-add">${UI_I.plus} Add a program</button>`)}
    ${g.programs.length?gaDueHTML(3):""}
    <div class="seg ga-tabs" role="tablist" aria-label="Application views">${GA_TABS.map(([id,l])=>
      `<button type="button" role="tab" aria-selected="${gaTab===id}" class="${gaTab===id?"sel":""}" data-action="ga-tab" data-v="${id}">${l}</button>`).join("")}</div>
    <div id="gaBody">${gaBodyHTML()}</div>`);
}
function gaBodyHTML(){
  const g=gaG();
  if(gaTab==="profs")return gaProfsHTML();
  if(gaTab==="letters")return gaLettersHTML();
  if(gaTab==="statement")return gaStatementHTML();
  if(!g.programs.length)return `<div class="card">${emptyHTML(UI_I.grad,"Track every program, deadline and letter in one place. Each program you add creates its countdown and reminders.",
    `<button class="btn btn-primary btn-sm" data-action="ga-add">${UI_I.plus} Add a program</button>`)}</div>`;
  if(gaTab==="table")return gaTableHTML();
  if(gaTab==="dates")return gaDatesHTML();
  return gaBoardHTML();
}
function gaCardHTML(p){
  const n=p.deadline?gaDays(p.deadline):null,L=gaLetters(p),docs=gaDocsDone(p),open=gaOpen(p);
  const i=GA_STATUS.findIndex(s=>s[0]===p.status);
  return `<article class="ga-card ${open&&n!=null&&n<=7?"soon":""}" data-id="${esc(p.id)}">
    <div class="ga-card-top"><div><b>${esc(p.school)}</b><div class="sub">${esc(p.name||"")}</div></div>
      ${n!=null&&open?`<div class="ga-days ${n<0?"late":n<=7?"near":""}" aria-label="${esc(gaDaysLabel(n))} to the deadline"><span class="mono">${n<0?"!":n}</span><small>${n<0?"late":n===1?"day":"days"}</small></div>`
        :`<span class="pva-chip ${p.status==="admitted"||p.status==="accepted"?"good":p.status==="declined"?"bad":"muted"}">${esc(gaLabel(GA_STATUS,p.status))}</span>`}</div>
    <div class="ga-meta">${p.deadline?`<span>${esc(fmtD(p.deadline))}</span>`:""}<span>Physics GRE: ${esc(gaLabel(GA_TEST,p.pgre||"").toLowerCase())}</span></div>
    <div class="ga-checks" aria-label="${docs} of ${GA_DOCS.length} documents ready, ${L.done} of ${L.asked} letters in">
      <span class="${docs===GA_DOCS.length?"ok":""}">${docs}/${GA_DOCS.length} documents</span><span class="${L.asked&&L.done===L.asked?"ok":""}">${L.done}/${L.asked} letters</span></div>
    <div class="ga-card-act">
      <button class="icon-btn" data-action="ga-move" data-id="${esc(p.id)}" data-v="-1" ${i<=0?"disabled":""} aria-label="Move ${esc(p.school)} back a stage" title="Back a stage">←</button>
      <button class="btn btn-ghost btn-xs" data-action="ga-edit" data-id="${esc(p.id)}">Edit</button>
      <button class="icon-btn" data-action="ga-move" data-id="${esc(p.id)}" data-v="1" ${i>=GA_STATUS.length-1?"disabled":""} aria-label="Move ${esc(p.school)} forward a stage" title="Forward a stage">→</button></div>
  </article>`;
}
function gaBoardHTML(){
  const g=gaG();
  return `<div class="ga-board">${GA_COLS.map(([id,label,sts])=>{
    const list=g.programs.filter(p=>sts.includes(p.status)).sort(gaByDeadline);
    return `<section class="ga-col" aria-label="${label}"><div class="ga-col-head"><span>${label}</span>${list.length?`<span class="lx-count">${list.length}</span>`:""}</div>
      ${list.map(gaCardHTML).join("")||`<p class="ga-col-empty">${id==="researching"?"Programs you are still looking into.":id==="preparing"?"Move a program here when you start its documents.":id==="submitted"?"Submitted applications wait here.":"Admits, waitlists and decisions."}</p>`}</section>`;}).join("")}</div>`;
}
function gaTableHTML(){
  const rows=gaG().programs.slice().sort(gaByDeadline);
  return `<div class="card table-wrap"><table class="tbl stack-t ga-table"><thead><tr><th>School</th><th>Program</th><th>Deadline</th><th>Physics GRE</th><th>Status</th><th>Documents</th><th>Letters</th><th>Checked</th><th></th></tr></thead><tbody>
    ${rows.map(p=>{const n=p.deadline?gaDays(p.deadline):null,L=gaLetters(p),old=p.checked&&gaDays(p.checked)<-60;
      return `<tr><td data-l="School"><b>${esc(p.school)}</b></td><td data-l="Program">${esc(p.name||"")}</td>
        <td data-l="Deadline" class="mono">${p.deadline?`${esc(fmtD(p.deadline))}${gaOpen(p)&&n!=null?` <span class="pva-chip ${n<0?"bad":n<=7?"warn":"muted"}">${esc(gaDaysLabel(n))}</span>`:""}`:"—"}</td>
        <td data-l="Physics GRE">${esc(gaLabel(GA_TEST,p.pgre||""))}</td><td data-l="Status">${esc(gaLabel(GA_STATUS,p.status))}</td>
        <td data-l="Documents">${gaDocsDone(p)}/${GA_DOCS.length}</td><td data-l="Letters">${L.done}/${L.asked}</td>
        <td data-l="Checked">${p.checked?`<span class="${old?"ga-old":""}">${esc(fmtD(p.checked))}</span>`:"—"}</td>
        <td data-l=""><button class="btn btn-ghost btn-xs" data-action="ga-edit" data-id="${esc(p.id)}">Edit</button></td></tr>`;}).join("")}
  </tbody></table></div>`;
}
function gaDatesHTML(){
  const g=gaG(),t=dayKey(),end=gaShift(t,120),items=[];
  for(const p of g.programs){
    if(p.deadline&&gaOpen(p))items.push({date:p.deadline,title:`${p.school}: deadline`,kind:"Deadline",pid:p.id});
    if(p.decision)items.push({date:p.decision,title:`${p.school}: decision expected`,kind:"Decision",pid:p.id});
  }
  for(const c of (Array.isArray(S.countdowns)?S.countdowns:[]))items.push({date:c.date,title:c.title,kind:"Countdown"});
  const list=items.filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.date)&&x.date>=gaShift(t,-7)&&x.date<=end).sort((a,b)=>a.date.localeCompare(b.date));
  if(!list.length)return `<div class="card"><p class="sub">No deadlines or decisions in the next 120 days.</p></div>`;
  let month="";
  return `<div class="card ga-dates"><ol class="ga-dates-list">${list.map(x=>{
    const m=parseD(x.date).toLocaleDateString(undefined,{month:"long",year:"numeric"}),n=gaDays(x.date);
    const head=m!==month?`<li class="ga-month">${esc(m)}</li>`:"";month=m;
    return `${head}<li class="ga-date-row ${n<0?"past":""}"><span class="mono ga-date-d">${esc(fmtD(x.date))}</span><span class="ga-date-t">${esc(x.title)}</span>
      <span class="pva-chip ${x.kind==="Deadline"?(n<=7&&n>=0?"warn":"muted"):x.kind==="Decision"?"accent":"muted"}">${x.kind}</span><span class="sub mono">${esc(gaDaysLabel(n))}</span></li>`;}).join("")}</ol></div>`;
}
function gaProfsHTML(){
  const g=gaG(),bySchool={};
  for(const pr of g.profs)(bySchool[pr.school||"Other"]=bySchool[pr.school||"Other"]||[]).push(pr);
  const schools=Object.keys(bySchool).sort();
  const head=`<div class="ga-sec-head"><p class="sub">Professors whose work fits yours, with the papers you read and where each conversation stands.</p>
    <button class="btn btn-sm" data-action="ga-prof-add">${UI_I.plus} Add a professor</button></div>`;
  if(!schools.length)return head+`<div class="card">${emptyHTML(UI_I.user,"A good fit with a professor matters more than a school's name. Add the people whose papers you want to build on.",
    `<button class="btn btn-primary btn-sm" data-action="ga-prof-add">${UI_I.plus} Add a professor</button>`)}</div>`;
  return head+schools.map(s=>`<section class="ga-school"><h4 class="sec-h">${esc(s)} <span class="lx-count">${bySchool[s].length}</span></h4>
    ${bySchool[s].sort((a,b)=>(b.match||0)-(a.match||0)).map(pr=>`<div class="row-item ga-prof">
      <div class="t"><b>${esc(pr.name)}</b><small>${pr.lab?esc(pr.lab)+" · ":""}<span class="ga-match" aria-label="Match ${pr.match||0} of 5">${"●".repeat(pr.match||0)}${"○".repeat(5-(pr.match||0))}</span>${pr.emailed?` · emailed ${esc(fmtD(pr.emailed))}`:""}${pr.next?` · next: ${esc(pr.next)}`:""}${typeof qpProfPapers==="function"&&qpProfPapers(pr.id)?` · <span class="ga-pn">${qpProfPapers(pr.id)} paper note${qpProfPapers(pr.id)===1?"":"s"}</span>`:""}</small>
        ${pr.papers?`<small class="ga-papers">${esc(pr.papers)}</small>`:""}</div>
      <span class="pva-chip ${pr.reply==="positive"?"good":pr.reply==="no"?"bad":pr.reply==="neutral"?"warn":"muted"}">${esc(gaLabel(GA_REPLY,pr.reply||"none"))}</span>
      <button class="btn btn-ghost btn-xs" data-action="ga-prof-edit" data-id="${esc(pr.id)}">Edit</button></div>`).join("")}</section>`).join("");
}
function gaLettersHTML(){
  const g=gaG(),progs=g.programs.slice().sort(gaByDeadline);
  const head=`<div class="ga-sec-head"><p class="sub">Who writes for which school. Click a cell to move it along: to ask, requested, submitted.</p>
    <button class="btn btn-sm" data-action="ga-rec-add">${UI_I.plus} Add a recommender</button></div>`;
  if(!g.recs.length)return head+`<div class="card">${emptyHTML(UI_I.user,"Most programs ask for three letters. Add the people who know your research best.",
    `<button class="btn btn-primary btn-sm" data-action="ga-rec-add">${UI_I.plus} Add a recommender</button>`)}</div>`;
  if(!progs.length)return head+`<div class="card"><p class="sub">Add a program first; each one becomes a column here.</p></div>`;
  return head+`<div class="card table-wrap"><table class="tbl ga-letters"><thead><tr><th>Recommender</th>${progs.map(p=>`<th title="${esc(p.name||"")}">${esc(p.school)}<small>${p.deadline?esc(fmtD(p.deadline)):""}</small></th>`).join("")}</tr></thead><tbody>
    ${g.recs.map(r=>`<tr><td><button class="ga-rec-name" data-action="ga-rec-edit" data-id="${esc(r.id)}"><b>${esc(r.name)}</b>${r.role?`<small>${esc(r.role)}</small>`:""}</button></td>
      ${progs.map(p=>{const st=(r.programs||{})[p.id]||"";return `<td><button class="ga-cell st-${st||"none"}" data-action="ga-letter" data-id="${esc(r.id)}" data-p="${esc(p.id)}"
        aria-label="${esc(r.name)} for ${esc(p.school)}: ${esc(gaLabel(GA_LETTER,st))}">${st==="submitted"?UI_I.check+" ":""}${esc(gaLabel(GA_LETTER,st))}</button></td>`;}).join("")}</tr>`).join("")}
  </tbody></table></div>`;
}
function gaStatementHTML(){
  const g=gaG(),sop=g.sop||GA_EMPTY.sop,progs=g.programs.filter(p=>gaOpen(p)).sort(gaByDeadline);
  const wc=gaWords(sop.base);
  return `<div class="ga-sop">
    <div class="card"><div class="plan-col-head"><h3>Base statement</h3><span class="sub" id="gaSopCount" aria-live="polite">${wc} words</span></div>
      <textarea class="input ga-sop-text" id="gaSop" rows="16" placeholder="Start with the research question that drives you, then what you did, what you found, and what you want to do next.">${esc(sop.base||"")}</textarea>
      <div class="head-actions" style="margin-top:.7rem"><button class="btn btn-primary btn-sm" data-action="ga-sop-save">Save statement</button>
        <button class="btn btn-ghost btn-sm" data-action="ga-sop-version">Save as a version</button></div></div>
    <aside class="ga-sop-side">
      <div class="card"><h3>Before you send it</h3><div class="ga-checklist">${GA_CHECKS.map(([k,l])=>`<label class="ga-cb"><input type="checkbox" data-action="ga-check" data-k="${k}" ${(sop.checks||{})[k]?"checked":""}> ${esc(l)}</label>`).join("")}</div></div>
      <div class="card"><h3>Versions</h3>${(sop.versions||[]).length?`<ol class="ga-versions">${sop.versions.slice().reverse().map((v,i)=>{const idx=sop.versions.length-1-i;
        return `<li><span>${esc(new Date(v.at).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))} · ${gaWords(v.text)} words</span><button class="btn btn-ghost btn-xs" data-action="ga-sop-restore" data-i="${idx}">Restore</button></li>`;}).join("")}</ol>`
        :`<p class="sub">Save a version before a big rewrite, so you can always go back.</p>`}</div>
    </aside></div>
    <h3 class="sec-h">Why this program, school by school</h3>
    ${progs.length?progs.map(p=>{const w=gaWords(p.why);const over=p.limit&&w>p.limit;
      return `<div class="card ga-why"><div class="plan-col-head"><h3>${esc(p.school)} <span class="sub">${esc(p.name||"")}</span></h3>
        <span class="sub ga-why-count ${over?"ga-over":""}" data-for="${esc(p.id)}">${w}${p.limit?` / ${p.limit}`:""} words</span></div>
        <textarea class="input" rows="5" data-why="${esc(p.id)}" data-limit="${p.limit||0}" placeholder="Name the professors you want to work with and why their work fits yours.">${esc(p.why||"")}</textarea>
        <div style="margin-top:.6rem"><button class="btn btn-sm" data-action="ga-why-save" data-id="${esc(p.id)}">Save paragraph</button></div></div>`;}).join("")
      :`<p class="sub">Add a program to write its paragraph here.</p>`}`;
}

/* ---------- forms ---------- */
function gaSel(label,name,opts,cur){
  return `<label class="f">${esc(label)}<select class="input" style="margin-top:.32rem" name="${name}">${opts.map(([v,l])=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(l)}</option>`).join("")}</select></label>`;
}
function gaProgramModal(p,draft){
  const v=Object.assign({},p||{},draft||{}),isNew=!p;
  openModal(isNew?"Add a program":`Edit ${p.school}`,isNew?"Only school, program and deadline are needed now; fill the rest as you learn it.":"Changes save to this program and its countdown.",
    `<div class="ga-form">
      <div class="f-row">${field("School","school",v.school,"e.g. UC Berkeley")}${field("Program","name",v.name||"Physics PhD","")}</div>
      <div class="f-row">${field("Deadline","deadline",v.deadline,"","date")}${gaSel("Status","status",GA_STATUS,v.status||"researching")}</div>
      <div class="f-row">${gaSel("Physics GRE","pgre",GA_TEST,v.pgre||"")}${gaSel("General GRE","gre",GA_TEST,v.gre||"")}</div>
      <div class="f-row">${field("English test and minimum","english",v.english,"e.g. TOEFL 90")}${field("Application fee","fee",v.fee,"e.g. $135")}</div>
      ${field("Application portal","portal",v.portal,"https://","url")}
      ${field("Requirements page","page",v.page,"https://","url")}
      <div class="f-row">${field("Requirements checked on","checked",v.checked||dayKey(),"","date")}${field("Decision expected","decision",v.decision,"","date")}</div>
      ${field("Statement word limit","limit",v.limit||"","e.g. 1000","number")}
      <fieldset class="ga-docs"><legend class="f">Ready to upload</legend>${GA_DOCS.map(([k,l])=>`<label class="ga-cb"><input type="checkbox" name="doc_${k}" ${(v.docs||{})[k]?"checked":""}> ${esc(l)}</label>`).join("")}
        <label class="ga-cb"><input type="checkbox" name="waiver" ${v.waiver?"checked":""}> Fee waiver granted</label></fieldset>
      ${isNew?`<label class="ga-cb ga-mk"><input type="checkbox" name="mktasks" checked> Add four tasks for this program: ask for letters, write its paragraph, upload documents, submit</label>`:""}
      <label class="f">Notes<textarea class="input" style="margin-top:.32rem" name="notes" rows="3">${esc(v.notes||"")}</textarea></label>
      ${!isNew?`<div class="ga-danger"><button type="button" class="btn btn-ghost btn-sm danger" data-action="ga-del" data-id="${esc(p.id)}">${UI_I.trash} Delete this program</button></div>`:""}
    </div>`,
    vals=>gaSaveProgram(p,vals),isNew?"Add program":"Save",UI_I.grad);
}
function gaSaveProgram(p,vals){
  const school=String(vals.school||"").trim().slice(0,120),deadline=/^\d{4}-\d\d-\d\d$/.test(vals.deadline)?vals.deadline:"";
  const docs={};for(const [k] of GA_DOCS)docs[k]=!!vals["doc_"+k];
  const rec={school,name:String(vals.name||"").trim().slice(0,160)||"PhD",deadline,
    status:GA_STATUS.some(s=>s[0]===vals.status)?vals.status:"researching",
    pgre:GA_TEST.some(s=>s[0]===vals.pgre)?vals.pgre:"",gre:GA_TEST.some(s=>s[0]===vals.gre)?vals.gre:"",
    english:String(vals.english||"").slice(0,80),fee:String(vals.fee||"").slice(0,40),waiver:!!vals.waiver,
    portal:gaUrl(String(vals.portal||"").trim()),page:gaUrl(String(vals.page||"").trim()),
    checked:/^\d{4}-\d\d-\d\d$/.test(vals.checked)?vals.checked:"",decision:/^\d{4}-\d\d-\d\d$/.test(vals.decision)?vals.decision:"",
    limit:Math.max(0,Math.min(5000,Math.round(+vals.limit)||0)),docs,notes:String(vals.notes||"").slice(0,4000)};
  if(!school||!deadline){toast(!school?"Add the school's name":"Add the deadline date");gaProgramModal(p,Object.assign({},rec,{docs}));return;}
  let added=null;
  commit(p?"ga-edit":"ga-add",()=>{
    const g=gaEnsure();
    if(p){const x=byId(g.programs,p.id);if(x)Object.assign(x,rec);return;}
    added=Object.assign({id:uid(),why:""},rec);g.programs.push(added);
    if(vals.mktasks)for(const t of gaTemplateTasks(added))S.tasks.unshift(t);
  });
  gaRefresh();
  if(added)toastUndo(vals.mktasks?`${school} added with 4 tasks`:`${school} added`);else toast("Program saved");
}
/* the "PhD application season" template: four dated tasks per program */
function gaTemplateTasks(p){
  const t=dayKey(),d=n=>{const x=gaShift(p.deadline,n);return x<t?t:x;};
  const mk=(title,due,priority)=>({id:uid(),title,priority,due,top:false,done:false,doneDate:"",createdAt:t});
  return [mk(`${p.school}: submit the application`,d(-1),"high"),mk(`${p.school}: pay the fee and upload documents`,d(-3),"med"),
    mk(`${p.school}: write the why-this-program paragraph`,d(-10),"med"),mk(`${p.school}: confirm letters are requested`,d(-21),"med")];
}
function gaProfModal(pr){
  const v=pr||{},progs=gaG().programs,schools=[...new Set(progs.map(p=>p.school))];
  openModal(pr?`Edit ${pr.name}`:"Add a professor","Keep the two papers that made you want to work with them.",
    `<div class="ga-form">
      <div class="f-row">${field("Name","name",v.name,"e.g. Prof. A. Rahman")}${field("School","school",v.school||schools[0]||"","")}</div>
      <div class="f-row">${field("Lab or group","lab",v.lab,"")}${gaSel("Research match","match",[["5","5, ideal"],["4","4, strong"],["3","3, good"],["2","2, partial"],["1","1, weak"]],String(v.match||4))}</div>
      <label class="f">Two key papers<textarea class="input" style="margin-top:.32rem" name="papers" rows="2" placeholder="arXiv IDs or titles">${esc(v.papers||"")}</textarea></label>
      <div class="f-row">${field("Emailed on","emailed",v.emailed,"","date")}${gaSel("Reply","reply",GA_REPLY,v.reply||"none")}</div>
      ${field("Next step","next",v.next,"e.g. Ask about group meetings")}
      <label class="f">Notes<textarea class="input" style="margin-top:.32rem" name="notes" rows="2">${esc(v.notes||"")}</textarea></label>
      ${pr?`<div class="ga-danger"><button type="button" class="btn btn-ghost btn-sm danger" data-action="ga-prof-del" data-id="${esc(pr.id)}">${UI_I.trash} Delete</button></div>`:""}
    </div>`,
    vals=>{
      const name=String(vals.name||"").trim().slice(0,120);if(!name){toast("Add the professor's name");gaProfModal(pr);return;}
      const rec={name,school:String(vals.school||"").trim().slice(0,120),lab:String(vals.lab||"").slice(0,160),match:Math.max(1,Math.min(5,+vals.match||3)),
        papers:String(vals.papers||"").slice(0,1000),emailed:/^\d{4}-\d\d-\d\d$/.test(vals.emailed)?vals.emailed:"",
        reply:GA_REPLY.some(r=>r[0]===vals.reply)?vals.reply:"none",next:String(vals.next||"").slice(0,300),notes:String(vals.notes||"").slice(0,2000)};
      commit("ga-prof",()=>{const g=gaEnsure();if(pr){const x=byId(g.profs,pr.id);if(x)Object.assign(x,rec);}else g.profs.push(Object.assign({id:uid()},rec));});
      gaRefresh();toast(pr?"Professor saved":`${name} added`);
    },pr?"Save":"Add professor",UI_I.user);
}
function gaRecModal(r){
  const v=r||{};
  openModal(r?`Edit ${r.name}`:"Add a recommender","Then set which schools they write for on the Letters grid.",
    `<div class="ga-form">
      <div class="f-row">${field("Name","name",v.name,"e.g. Dr. S. Karim")}${field("Role","role",v.role,"e.g. Thesis supervisor")}</div>
      <div class="f-row">${field("First asked on","requested",v.requested,"","date")}<label class="ga-cb" style="align-self:end"><input type="checkbox" name="thanked" ${v.thanked?"checked":""}> Thank-you sent</label></div>
      ${r?`<div class="ga-danger"><button type="button" class="btn btn-ghost btn-sm danger" data-action="ga-rec-del" data-id="${esc(r.id)}">${UI_I.trash} Delete</button></div>`:""}
    </div>`,
    vals=>{
      const name=String(vals.name||"").trim().slice(0,120);if(!name){toast("Add the recommender's name");gaRecModal(r);return;}
      const rec={name,role:String(vals.role||"").slice(0,120),requested:/^\d{4}-\d\d-\d\d$/.test(vals.requested)?vals.requested:"",thanked:!!vals.thanked};
      commit("ga-rec",()=>{const g=gaEnsure();if(r){const x=byId(g.recs,r.id);if(x)Object.assign(x,rec);}else g.recs.push(Object.assign({id:uid(),programs:{}},rec));});
      gaRefresh();toast(r?"Recommender saved":`${name} added`);
    },r?"Save":"Add recommender",UI_I.user);
}

/* ---------- elsewhere in Habitus ---------- */
function gaRefresh(){
  if(route==="apps")viewApps();
  else if(route==="today"&&typeof render==="function")render();
  if(typeof rdSendClock==="function")rdSendClock();
}
function gaCountdowns(){
  return gaG().programs.filter(p=>gaOpen(p)&&p.deadline&&gaDays(p.deadline)>=0)
    .map(p=>({id:"ga-"+p.id,title:`${p.school} deadline`,date:p.deadline,app:true}));
}
/* Today's hero card: a chip when a deadline is 7 days away or closer ("UC Berkeley in 1 day"). */
function gaHeroChipHTML(){
  const p=gaG().programs.filter(p=>gaOpen(p)&&p.deadline&&gaDays(p.deadline)>=0&&gaDays(p.deadline)<=7).sort(gaByDeadline)[0];
  if(!p)return "";
  const n=gaDays(p.deadline);
  return `<button type="button" class="ga-hero-chip" data-route="apps"><span aria-hidden="true">${NAV_ICONS.apps}</span>${esc(p.school)} ${n===0?"due today":`in ${n} day${n===1?"":"s"}`}</button>`;
}
function gaTodayHTML(){
  const g=gaG();if(!g.programs.length)return "";
  const due=gaDue().slice(0,3);
  return `<div class="card quiet ga-today"><div class="plan-col-head"><h3>Applications</h3><button class="btn btn-ghost btn-xs" data-route="apps">Open</button></div>
    ${due.length?`<ul class="ga-due-list">${due.map(gaDueRow).join("")}</ul>`:`<p class="sub">Nothing due. Every application is in.</p>`}</div>`;
}
function gaPlannerHTML(date){
  const g=gaG(),t=dayKey(),items=[];
  for(const p of g.programs){
    if(gaOpen(p)&&p.deadline&&(p.deadline===date||(date===t&&gaDays(p.deadline)>0&&gaDays(p.deadline)<=3)))
      items.push(`<span class="pva-chip ${p.deadline===date?"bad":"warn"}">${esc(p.school)} deadline${p.deadline===date?" today":` ${esc(gaDaysLabel(gaDays(p.deadline)).toLowerCase())}`}</span>`);
    if(p.decision===date)items.push(`<span class="pva-chip accent">${esc(p.school)} decision expected</span>`);
  }
  return items.length?`<div class="ga-plan-note" role="note"><span class="sub">Applications</span>${items.join("")}<button class="btn btn-ghost btn-xs" data-route="apps">Open</button></div>`:"";
}
const GA_SEEN_KEY="habitus-ga-seen";
function gaRemindTick(){
  if(typeof S==="undefined"||!S)return;
  /* flow guard: held until the focus session ends (the next tick runs within 30 minutes) */
  if(typeof FOCUS!=="undefined"&&FOCUS&&!FOCUS.paused)return;
  const g=gaG();if(!g.programs.length)return;
  let seen={};try{seen=JSON.parse(localStorage.getItem(GA_SEEN_KEY)||"{}")||{};}catch(e){hwarn("apps.seen",e);}
  const t=dayKey();let changed=false;
  for(const p of g.programs){
    if(!gaOpen(p)||!p.deadline)continue;
    const n=gaDays(p.deadline);if(![14,7,3,1,0].includes(n))continue;
    const k=t+":"+p.id;if(seen[k])continue;seen[k]=1;changed=true;
    const msg=n===0?`${p.school}: the deadline is today`:`${p.school}: deadline in ${n} day${n>1?"s":""}`;
    toast(msg);
    try{if(document.hidden&&"Notification" in window&&Notification.permission==="granted")new Notification("Habitus OS",{body:msg,tag:"habitus-ga-"+p.id});}
    catch(e){hwarn("apps.notify",e);}
  }
  if(changed){const cut=gaShift(t,-30);for(const k of Object.keys(seen))if(k.slice(0,10)<cut)delete seen[k];
    try{localStorage.setItem(GA_SEEN_KEY,JSON.stringify(seen));}catch(e){hwarn("apps.seenSave",e);}}
}

/* ---------- actions ---------- */
const GA_ACTIONS={
  "ga-tab":(el,ds)=>{gaTab=ds.v;const b=$("#gaBody");if(b){setHTML("#gaBody",gaBodyHTML());$$(".ga-tabs button").forEach(x=>{const on=x.dataset.v===gaTab;x.classList.toggle("sel",on);x.setAttribute("aria-selected",on);});}else viewApps();},
  "ga-add":()=>gaProgramModal(),
  "ga-edit":(el,ds)=>{const p=byId(gaG().programs,ds.id);if(p)gaProgramModal(p);},
  "ga-del":(el,ds)=>{const p=byId(gaG().programs,ds.id);if(!p)return;Modal.close();
    commit("ga-del",()=>{const g=gaEnsure();g.programs=g.programs.filter(x=>x.id!==p.id);for(const r of g.recs)if(r.programs)delete r.programs[p.id];});
    gaRefresh();toastUndo(`${p.school} deleted`);},
  "ga-move":(el,ds)=>{const p=byId(gaG().programs,ds.id);if(!p)return;
    const i=GA_STATUS.findIndex(s=>s[0]===p.status),j=Math.max(0,Math.min(GA_STATUS.length-1,i+(+ds.v||0)));if(i===j)return;
    commit("ga-move",()=>{p.status=GA_STATUS[j][0];});gaRefresh();
    toast(GA_STATUS[j][0]==="submitted"?`${p.school} submitted`:`${p.school}: ${GA_STATUS[j][1].toLowerCase()}`);},
  "ga-prof-add":()=>gaProfModal(),
  "ga-prof-edit":(el,ds)=>{const x=byId(gaG().profs,ds.id);if(x)gaProfModal(x);},
  "ga-prof-del":(el,ds)=>{const x=byId(gaG().profs,ds.id);if(!x)return;Modal.close();
    commit("ga-prof-del",()=>{const g=gaEnsure();g.profs=g.profs.filter(y=>y.id!==x.id);});gaRefresh();toastUndo(`${x.name} deleted`);},
  "ga-rec-add":()=>gaRecModal(),
  "ga-rec-edit":(el,ds)=>{const x=byId(gaG().recs,ds.id);if(x)gaRecModal(x);},
  "ga-rec-del":(el,ds)=>{const x=byId(gaG().recs,ds.id);if(!x)return;Modal.close();
    commit("ga-rec-del",()=>{const g=gaEnsure();g.recs=g.recs.filter(y=>y.id!==x.id);});gaRefresh();toastUndo(`${x.name} deleted`);},
  "ga-letter":(el,ds)=>{const r=byId(gaG().recs,ds.id);if(!r)return;
    const order=GA_LETTER.map(x=>x[0]),cur=(r.programs||{})[ds.p]||"",nx=order[(order.indexOf(cur)+1)%order.length];
    commit("ga-letter",()=>{r.programs=r.programs||{};if(nx)r.programs[ds.p]=nx;else delete r.programs[ds.p];});
    if(route==="apps")viewApps();},
  "ga-sop-save":()=>{const ta=$("#gaSop");if(!ta)return;commit("ga-sop",()=>{const g=gaEnsure();g.sop=g.sop||{base:"",versions:[],checks:{}};g.sop.base=ta.value.slice(0,20000);});toast("Statement saved");},
  "ga-sop-version":()=>{const ta=$("#gaSop");if(!ta||!ta.value.trim()){toast("Write something first");return;}
    commit("ga-sop-version",()=>{const g=gaEnsure();g.sop=g.sop||{base:"",versions:[],checks:{}};g.sop.base=ta.value.slice(0,20000);
      g.sop.versions=(g.sop.versions||[]).concat([{at:Date.now(),text:ta.value.slice(0,12000)}]).slice(-10);});
    if(route==="apps")viewApps();toast("Version saved");},
  "ga-sop-restore":(el,ds)=>{const g=gaG(),v=(g.sop&&g.sop.versions||[])[+ds.i];if(!v)return;
    commit("ga-sop-restore",()=>{gaEnsure().sop.base=v.text;});if(route==="apps")viewApps();toastUndo("Version restored");},
  "ga-why-save":(el,ds)=>{const ta=document.querySelector(`textarea[data-why="${CSS.escape(ds.id)}"]`),p=byId(gaG().programs,ds.id);if(!ta||!p)return;
    commit("ga-why",()=>{p.why=ta.value.slice(0,6000);if(p.why.trim()){p.docs=p.docs||{};p.docs.why=true;}});toast(`${p.school} paragraph saved`);},
  "ga-check":(el,ds)=>{commit("ga-check",()=>{const g=gaEnsure();g.sop=g.sop||{base:"",versions:[],checks:{}};g.sop.checks=g.sop.checks||{};g.sop.checks[ds.k]=!!el.checked;});}
};
Object.assign(Actions,GA_ACTIONS);
VIEWS.apps=()=>viewApps();
Cmdk.cmds.push({t:"Applications",s:"Go to",i:UI_I.grad,run:()=>go("apps")},{t:"Add a program",s:"Action",i:UI_I.plus,run:()=>gaProgramModal()});
/* live word counts while you write */
document.addEventListener("input",e=>{
  const ta=e.target;if(!ta||ta.tagName!=="TEXTAREA")return;
  if(ta.id==="gaSop"){const c=$("#gaSopCount");if(c)c.textContent=gaWords(ta.value)+" words";return;}
  if(ta.dataset&&ta.dataset.why){const c=document.querySelector(`.ga-why-count[data-for="${CSS.escape(ta.dataset.why)}"]`);if(!c)return;
    const w=gaWords(ta.value),lim=+ta.dataset.limit||0;c.textContent=w+(lim?` / ${lim}`:"")+" words";c.classList.toggle("ga-over",!!lim&&w>lim);}
});
setTimeout(gaRemindTick,6000);setInterval(gaRemindTick,30*60*1000);
