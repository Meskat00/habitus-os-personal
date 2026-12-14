"use strict";
/* ================================================================
   LAYER 5 — Domain logic: scores, habits, derived data
================================================================ */
const byId=(arr,id)=>arr.find(x=>x.id===id);
function habitsDoneOn(date){const k=dayKey(date);return S.habits.filter(h=>h.history&&h.history[k]).length;}
function focusMinOn(dk,subject){return S.focusSessions.filter(s=>s.date===dk&&(!subject||s.subject===subject)).reduce((a,s)=>a+(+s.minutes||0),0);}
function journalOn(dk){return S.journalEntries.some(j=>j.date===dk);}
/* Daily Alignment = weighted mean of four sub-scores. A component with no
   applicable data is EXCLUDED (shown as "No data"), never scored 0%. */
function alignmentScore(date){
  const dk=dayKey(date),w=S.scoreWeights;
  const comps=[];
  if(S.tasks.length){
    const dueT=S.tasks.filter(x=>!x.done&&(x.due===dk||!x.due)).length;
    const doneT=S.tasks.filter(x=>x.done&&x.doneDate===dk).length;
    const pool=dueT+doneT;
    if(pool)comps.push({key:"execution",label:"Execution",value:doneT/pool,weight:w.execution??30,
      formula:"tasks done today ÷ (due or done today)"});
  }
  comps.push({key:"focus",label:"Focus",value:Math.min(1,focusMinOn(dk)/Math.max(1,S.deepWorkTarget)),weight:w.focus??30,
    formula:"deep-work minutes ÷ daily target"});
  {
    const pool=[...S.topics,...S.problems].filter(x=>(x.nextReview||"")<=dk||x.lastReviewed===dk);
    if(pool.length){
      const done=pool.filter(x=>x.lastReviewed===dk).length;
      comps.push({key:"learning",label:"Learning",value:done/pool.length,weight:w.learning??20,
        formula:"reviews completed ÷ reviews due at start of day"});
    }
  }
  {
    const wb=[];
    if(S.habits.length)wb.push(habitsDoneOn(date)/S.habits.length);
    wb.push(journalOn(dk)?1:0);
    wb.push(Math.min(1,(S.water[dk]||0)/Math.max(1,S.waterTarget)));
    const vals=wb.filter(v=>v!=null);
    if(vals.length)comps.push({key:"wellbeing",label:"Wellbeing",value:vals.reduce((a,b)=>a+b,0)/vals.length,weight:w.wellbeing??20,
      formula:"mean of habits done, journal entry, water vs target"});
  }
  const parts={};comps.forEach(c=>parts[c.key]=c.value);
  const totW=comps.reduce((a,c)=>a+c.weight,0);
  if(!totW||!S.showScore)return {total:null,parts,comps};
  return {total:100*comps.reduce((a,c)=>a+c.weight*c.value,0)/totW,parts,comps};
}
function dailyScore(date){return alignmentScore(date);}
function alignmentFormulaHTML(){
  return `<p class="sub" style="line-height:1.65">Daily Alignment is the weighted mean of the components below, each scored 0–100. A component with no applicable data is <b>excluded</b> from the denominator — it never drags the total down, and it is shown as <i>No data</i> instead of 0%.</p>
  <div style="margin-top:.6rem">${["execution","focus","learning","wellbeing"].map(k=>{
    const meta={execution:"tasks done today ÷ (due or done today)",focus:"deep-work minutes ÷ daily target",
      learning:"reviews completed ÷ reviews due at start of day",wellbeing:"mean of habits done, journal entry, water vs target"}[k];
    return `<div class="kv"><span class="k" style="text-transform:capitalize">${k}</span><span class="sub">${meta}</span></div>`;}).join("")}</div>
  <p class="hint" style="margin-top:.6rem">Set any weight to 0 in Settings → Targets to remove that component. The alignment is a mirror, not a verdict — weekly trends matter more than any single day.</p>`;
}
function alignmentFormulaModal(){openModal("How alignment is computed","The exact formula.",alignmentFormulaHTML(),()=>{},"Close","∑");}
function habitStreak(h){
  /* a rest day (Reading & Focus, Habits) is neutral: it neither counts nor breaks the run */
  const rest=k=>typeof isRestDay==="function"&&isRestDay(k);
  let s=0,d=new Date(),g=0;
  if(!(h.history&&h.history[dayKey(d)]))d=addDays(d,-1);
  while(g++<4000){const k=dayKey(d);if(h.history&&h.history[k])s++;else if(!rest(k))break;d=addDays(d,-1);}
  return s;
}
function habitPct(h,days){
  days=days||7;let n=0;
  for(let i=0;i<days;i++)if(h.history&&h.history[dayKey(addDays(new Date(),-i))])n++;
  return Math.round(n/days*100);
}
function greeting(){const h=new Date().getHours();return h<5?"Late night":h<12?"Good morning":h<17?"Good afternoon":"Good evening";}
function toggleHabit(id){
  const h=byId(S.habits,id);if(!h)return;
  commit("toggle-habit",()=>{h.history=h.history||{};const k=dayKey();if(h.history[k])delete h.history[k];else h.history[k]=true;});
  Regions.habits();Regions.dashScore();Regions.dashStats();Regions.dashToday();updateMiniScore();
  if(h.history[dayKey()])popCheck(id);
}
/* checking something off answers with a small pop and a drawn tick (only the box you pressed) */
function popCheck(id){
  if(document.documentElement.dataset.motionEffective==="reduced")return;
  const sel=`.check.on[data-id="${String(id).replace(/["\\]/g,"")}"]`;
  document.querySelectorAll(sel).forEach(el=>{el.classList.remove("just");void el.offsetWidth;el.classList.add("just");});
}
function countUp(el,target,dec){
  dec=dec||0;
  if(document.documentElement.dataset.motionEffective==="reduced"){el.textContent=(+target||0).toFixed(dec);return;}
  const dur=900,t0=performance.now();
  function fr(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);
    el.textContent=(target*e).toFixed(dec);
    if(p<1)requestAnimationFrame(fr);}
  requestAnimationFrame(fr);
}
function animateCounts(){$$("#view [data-count]").forEach(el=>countUp(el,parseFloat(el.dataset.count),parseInt(el.dataset.dec||"0",10)));}
function fuzzy(hay,needle){
  hay=String(hay).toLowerCase();needle=String(needle).toLowerCase();let i=0;
  for(const c of hay){if(c===needle[i])i++;if(i>=needle.length)return true;}
  return i>=needle.length;
}

/* ================================================================
   LAYER 6 — Templates + surgical region patchers
================================================================ */
function setHTML(sel,html){const el=$(sel);if(el)el.innerHTML=html;}
function emptyHTML(big,msg,act){return `<div class="empty"><div class="big">${big}</div>${esc(msg)}${act?`<div class="empty-act">${act}</div>`:""}</div>`;}
function segSelect(el){
  const group=el.closest(".seg");if(!group)return;
  $$("button",group).forEach(b=>{b.classList.remove("sel");b.setAttribute("aria-pressed","false");});
  el.classList.add("sel");el.setAttribute("aria-pressed","true");
}
/* ---- tasks ---- */
function taskRow(x){
  return `<div class="row-item ${x.done?"done":""}">
    <button class="check ${x.done?"on":""}" role="checkbox" aria-checked="${!!x.done}" aria-label="Toggle task: ${esc(x.title)}" data-action="toggle-task" data-id="${x.id}">${x.done?UI_I.check:""}</button>
    <div class="t"><b>${x.top?UI_I.zap+" ":""}${x.mustWin?UI_I.target+" ":""}${esc(x.title)}</b><small>${x.due?("Due "+fmtD(x.due)):"No due date"}${x.estimated?` · ~${esc(x.estimated)} min`:""}${x.projectId&&byId(S.projects,x.projectId)?` · ${UI_I.atom} ${esc(byId(S.projects,x.projectId).title)}`:""}</small></div>
    <span class="pill ${x.due&&x.due<dayKey()&&!x.done?"pri-overdue":x.priority==="high"?"pri-high":esc(x.priority)}">${esc(x.priority)}${x.due&&x.due<dayKey()&&!x.done?" · overdue":""}</span>
    ${rowMenuHTML(x.title,[[UI_I.pen+" Edit",`data-action="edit-task" data-id="${x.id}"`],[UI_I.link+" Linked records",`data-action="record-open" data-kind="tasks" data-id="${x.id}"`],[UI_I.trash+" Delete",`data-action="del-task" data-id="${x.id}"`,true]])}</div>`;
}
function tasksListHTML(){
  const list=S.tasks.filter(x=>taskFilter==="all"?true:taskFilter==="done"?x.done:!x.done);
  if(!list.length)return `<div class="card">${emptyHTML(UI_I.check,taskFilter==="done"?"Nothing finished yet.":"No open tasks. Add the next thing you need to do.",taskFilter==="done"?"":`<button class="btn btn-primary btn-sm" data-action="add-task">${UI_I.plus} New task</button>`)}</div>`;
  if(taskFilter==="done")return list.map(taskRow).join("");
  const t=dayKey(),wk=dayKey(addDays(new Date(),7));
  const shown=list.filter(x=>x.done||!(x.top&&taskFilter==="open")); /* top priority already sits above */
  const groups=[["Overdue",x=>!x.done&&x.due&&x.due<t],["Today",x=>!x.done&&x.due===t],["Next 7 days",x=>!x.done&&x.due>t&&x.due<=wk],
    ["Later",x=>!x.done&&x.due>wk],["No date",x=>!x.done&&!x.due],["Done",x=>x.done]];
  const out=groups.map(([label,fn])=>{const g=shown.filter(fn).sort((a,b)=>(a.due||"9").localeCompare(b.due||"9"));
    return g.length?`<section class="task-sec${label==="Overdue"?" late":""}"><h4 class="sec-h">${label} <span class="lx-count">${g.length}</span></h4>${g.map(taskRow).join("")}</section>`:"";}).join("");
  return out||`<p class="sub">Your top-priority task is above.</p>`;
}
function topTasksHTML(){
  const top=S.tasks.filter(x=>x.top&&!x.done);
  if(!top.length)return "";
  return `<div class="card" style="margin-bottom:1rem;border-color:color-mix(in srgb,var(--warn) 45%,var(--border))"><h3>${UI_I.zap} Top Priority</h3><div style="margin-top:.6rem">${top.map(taskRow).join("")}</div></div>`;
}
/* ---- habits ---- */
function habitCells(h,n){
  let c="";for(let i=n-1;i>=0;i--){const k=dayKey(addDays(new Date(),-i));c+=`<div class="cell ${h.history&&h.history[k]?"full":""}" title="${k}"></div>`;}
  return c;
}
function habitCardHTML(h){
  const on=h.history&&h.history[dayKey()];
  return `<div class="card lift"><div style="display:flex;gap:.85rem;align-items:center">
    <button class="check ${on?"on":""}" role="checkbox" aria-checked="${!!on}" aria-label="Toggle habit today: ${esc(h.name)}" style="width:30px;height:30px;font-size:.9rem" data-action="toggle-habit" data-id="${h.id}">${on?UI_I.check:""}</button>
    <div class="habit-dot" aria-hidden="true">${esc(h.icon||"◎")}</div>
    <div class="t" style="flex:1"><b style="font-size:1rem">${esc(h.name)}</b><div class="sub"><span class="streak">${UI_I.flame} ${habitStreak(h)} day streak</span> · ${habitPct(h)}% this week</div></div>
    ${rowMenuHTML(h.name,[[UI_I.pen+" Edit",`data-action="edit-habit" data-id="${h.id}"`],[UI_I.trash+" Delete",`data-action="del-habit" data-id="${h.id}"`,true]])}</div>
    <div class="heat" role="img" aria-label="Last 7 days consistency">${habitCells(h,7)}</div>
    <div class="sub" style="margin-top:.35rem;font-size:.74rem">Last 7 days · toggle today to check in</div></div>`;
}
function habitRowMini(h){
  const on=h.history&&h.history[dayKey()];
  return `<div class="row-item"><button class="check ${on?"on":""}" role="checkbox" aria-checked="${!!on}" aria-label="Toggle habit: ${esc(h.name)}" data-action="toggle-habit" data-id="${h.id}">${on?UI_I.check:""}</button>
    <div class="habit-dot" aria-hidden="true">${esc(h.icon||"◎")}</div>
    <div class="t"><b>${esc(h.name)}</b><small><span class="streak">${UI_I.flame} ${habitStreak(h)}</span> day streak · ${habitPct(h)}% this week</small></div></div>`;
}
/* ---- notes ---- */
function noteSearchBlob(n){return (n.title+" "+(n.body||"")+" "+(n.tags||[]).join(" ")).toLowerCase();}
function noteCardHTML(n){
  const type=n.type||"concept";
  return `<article class="card lift note-card nt-${esc(type)}" data-search="${esc(noteSearchBlob(n))}" data-ntype="${esc(type)}">
    <div class="note-top"><span class="note-type">${esc(type[0].toUpperCase()+type.slice(1))}</span>
      <span class="lx-acts">${rowMenuHTML(n.title,[[UI_I.pen+" Edit",`data-action="edit-note" data-id="${n.id}"`],[UI_I.trash+" Delete",`data-action="del-note" data-id="${n.id}"`,true]])}</span></div>
    <h3 class="font-display"><button type="button" class="lx-name" data-action="edit-note" data-id="${n.id}">${esc(n.title)}</button></h3>
    <div class="note-body">${esc(n.body||"")}</div>
    ${(n.tags||[]).length?`<div class="note-tags">${n.tags.map(t=>`<span>#${esc(t)}</span>`).join("")}</div>`:""}
    <div class="note-foot"><small>Updated ${fmtD(n.updated)}</small></div></article>`;
}
let noteQuery="";
let noteTypeFilter="all";
function filterNotes(){
  const q=noteQuery.trim().toLowerCase();let visible=0;
  $$("#noteGrid .note-card").forEach(card=>{
    const typeOk=noteTypeFilter==="all"||card.dataset.ntype===noteTypeFilter;
    const hit=typeOk&&(!q||card.dataset.search.includes(q));
    card.classList.toggle("hide",!hit);if(hit)visible++;
  });
  const e=$("#noteEmpty");if(e)e.style.display=visible?"none":"";
}
/* ---- projects / goals / books ---- */
function projectCardHTML(p){
  return `<div class="card lift"><div style="display:flex;justify-content:space-between;gap:.5rem;align-items:flex-start"><h3 class="font-display">${esc(p.title)}</h3>
    ${rowMenuHTML(p.title,[[UI_I.pen+" Edit",`data-action="edit-project" data-id="${p.id}"`],[UI_I.link+" Linked records",`data-action="record-open" data-kind="projects" data-id="${p.id}"`],[UI_I.trash+" Delete",`data-action="del-project" data-id="${p.id}"`,true]])}</div>
    <div class="sub" style="margin:.4rem 0 .7rem;line-height:1.55">${esc(p.desc||"")}</div>
    ${p.next?`<div class="sub" style="margin-bottom:.6rem">${UI_I.arrow} <b style="color:var(--text)">Next:</b> ${esc(p.next)}</div>`:""}
    ${p.goalId&&byId(S.goals,p.goalId)?`<div class="sub" style="margin-bottom:.5rem">${UI_I.target} <b style="color:var(--text)">Goal:</b> ${esc(byId(S.goals,p.goalId).title)}</div>`:""}
    ${(p.milestones||[]).length?`<div style="margin-bottom:.6rem">${p.milestones.slice(0,4).map(m=>`<div class="sub" style="padding:.18rem 0">${m.done?UI_I.check:"○"} ${esc(m.title)}${m.due?` <span class="mono" style="color:var(--faint)">${fmtD(m.due)}</span>`:""}</div>`).join("")}${p.milestones.length>4?`<div class="sub">+${p.milestones.length-4} more…</div>`:""}</div>`:""}
    <div style="display:flex;justify-content:space-between;align-items:center"><span class="pill ${p.status==="Active"?"info":p.status==="Done"?"low":"neutral"}">${esc(p.status||"Active")}</span><b class="mono">${p.progress}%</b></div>
    <div class="bar" role="progressbar" aria-valuenow="${p.progress}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.progress}%"></i></div>
    <div class="tags">${(p.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div></div>`;
}
function goalCardHTML(g){
  return `<div class="card lift"><div style="display:flex;justify-content:space-between;gap:.5rem;align-items:flex-start">
    <h3 class="font-display">${g.done?UI_I.check+" ":""}${esc(g.title)}</h3>
    ${rowMenuHTML(g.title,[[UI_I.pen+" Edit",`data-action="edit-goal" data-id="${g.id}"`],[UI_I.link+" Linked records",`data-action="record-open" data-kind="goals" data-id="${g.id}"`],[UI_I.trash+" Delete",`data-action="del-goal" data-id="${g.id}"`,true]])}</div>
    <div class="sub" style="margin:.35rem 0">${UI_I.target} Target date: <b class="mono" style="color:var(--text)">${fmtD(g.targetDate)}</b></div>
    ${g.metric?`<div class="sub" style="margin-bottom:.35rem">${UI_I.chart} ${esc(g.metric)}: <b class="mono">${esc(g.baseline||"—")}</b> → <b class="mono" style="color:var(--accent)">${esc(g.target||"—")}</b></div>`:""}
    ${g.nextAction?`<div class="sub" style="margin-bottom:.5rem">${UI_I.arrow} <b style="color:var(--text)">Next action:</b> ${esc(g.nextAction)}</div>`:""}
    ${S.projects.filter(p=>p.goalId===g.id).length?`<div class="tags" style="margin-bottom:.5rem">${S.projects.filter(p=>p.goalId===g.id).map(p=>`<span class="tag">${UI_I.atom} ${esc(p.title)}</span>`).join("")}</div>`:""}
    <div style="display:flex;justify-content:space-between;align-items:center"><span class="pill ${g.done?"low":"info"}">${g.done?"Done":"In progress"}</span><b class="mono">${g.progress}%</b></div>
    <div class="bar" role="progressbar" aria-valuenow="${g.progress}" aria-valuemin="0" aria-valuemax="100"><i style="width:${g.progress}%"></i></div>
    ${!g.done?`<button class="btn btn-ghost btn-xs" data-action="goal-done" data-id="${g.id}" style="margin-top:.7rem">Mark done ✓</button>`:""}</div>`;
}
function bookCardHTML(b){
  return `<div class="card lift"><div style="display:flex;justify-content:space-between;gap:.5rem;align-items:flex-start"><h3 class="font-display">${esc(b.title)}</h3>
    ${rowMenuHTML(b.title,[[UI_I.pen+" Edit",`data-action="edit-book" data-id="${b.id}"`],[UI_I.trash+" Delete",`data-action="del-book" data-id="${b.id}"`,true]])}</div>
    <div class="sub" style="margin:.3rem 0 .6rem">${esc(b.author||"")}</div>
    <div style="display:flex;justify-content:space-between;align-items:center"><span class="pill ${b.status==="done"?"low":b.status==="reading"?"info":"neutral"}">${esc(b.status)}</span><b class="mono">${b.progress}%</b></div>
    <div class="bar" role="progressbar" aria-valuenow="${b.progress}" aria-valuemin="0" aria-valuemax="100"><i style="width:${b.progress}%"></i></div>
    ${b.totalPages>0?`<div class="sub" style="margin-top:.5rem"><span class="mono">${+b.pagesRead||0} / ${b.totalPages}</span> pages · ${esc(bookForecastText(b))}</div>`:""}</div>`;
}
function bookListHTML(){
  const list=S.books.filter(b=>bookFilter==="all"?true:b.status===bookFilter);
  return list.map(bookCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.book,"No books here.")}</div>`;
}
/* ---- planner ---- */
const ZOOMS={compact:30,normal:46,detailed:68};
let plannerZoom="normal",plannerMode="day";
/* The day the Planner shows. It is view state for this visit only, never saved:
   opening Habitus always shows today, a planner left on "today" follows the
   clock into the next day, and a past day you were browsing gives way to the
   new today when the date changes (see planOnNewDay). */
let planViewDate=null;
function planDate(){return planViewDate||dayKey();}
function setPlanDate(d){planViewDate=!d||d===dayKey()?null:d;}
function planOnNewDay(){if(planViewDate&&planViewDate<dayKey())planViewDate=null;}
let HOUR_H=ZOOMS[plannerZoom];
const DOMAIN_COLORS={"DFT / CASTEP":["rgba(139,92,246,.28)","#a78bfa"],"GRE Physics":["rgba(34,211,238,.22)","#67e8f9"],"Reading":["rgba(52,211,153,.22)","#6ee7b7"],"Content":["rgba(244,114,182,.22)","#f9a8d4"],"General":["rgba(148,163,184,.18)","#94a3b8"]};
/* any other domain gets its own steady colour from its name */
const DOMAIN_PALETTE=[["rgba(251,146,60,.22)","#fdba74"],["rgba(96,165,250,.22)","#93c5fd"],["rgba(250,204,21,.2)","#fde047"],["rgba(45,212,191,.22)","#5eead4"],["rgba(232,121,249,.22)","#f0abfc"],["rgba(163,230,53,.2)","#bef264"],["rgba(248,113,113,.22)","#fca5a5"],["rgba(129,140,248,.24)","#a5b4fc"]];
const dColor=dom=>{if(!dom||DOMAIN_COLORS[dom])return DOMAIN_COLORS[dom]||DOMAIN_COLORS.General;let h=0;for(const ch of String(dom))h=(h*31+ch.charCodeAt(0))>>>0;return DOMAIN_PALETTE[h%DOMAIN_PALETTE.length];};
/* the plan for a day; time logged as already done is actual, not plan (loggedBlocks) */
function plannerBlocks(date){
  return S.timelineBlocks.filter(b=>b.date===date&&!b.logged).sort((a,b)=>a.start-b.start);
}
/* Narrow screens keep both tracks, with more room for the plan. */
const isMobileTl=()=>{try{return window.matchMedia&&matchMedia("(max-width:640px)").matches;}catch(e){return false;}};
function blockHTML(b,i,date,acts){
  date=date||b.date;acts=acts||pvaActuals(date);
  const[bg,bd]=dColor(b.domain);
  const w=pvaWindow(b,acts),st=pvaStatus(b,date,acts),[stL,stC]=PVA_ST[st];
  const mob=isMobileTl();
  const vt=w?pvaStartText(w.start-b.start):"",h=Math.max(34,b.dur/60*HOUR_H-6),compact=h<50;
  const chip=`<span class="pva-chip ${stC}">${stL}${vt&&st!=="now"?" · "+vt:""}</span>`;
  return `<div class="tl-block st-${st} ${b.done?"done":""}" data-bl="${b.id}" role="listitem" style="left:${mob?"48px":"64px"};right:${mob?"36%":"44%"};top:${b.start/60*HOUR_H}px;height:${h}px;background:${bg};border-color:${bd}66;border-left:3px solid ${bd};--d:${(i||0)*70}ms" aria-label="${esc(b.title)}, planned ${minFmt(b.start)} for ${b.dur} minutes, ${stL}${w?`, ran ${minFmt(w.start)} to ${minFmt(w.end)}`:""}">
    <div style="display:flex;justify-content:space-between;gap:.4rem;align-items:center"><button type="button" class="tt bl-edit" data-action="bl-edit" data-id="${b.id}" title="Edit block">${esc(b.title)}</button>${compact?chip:""}
    <span style="flex-shrink:0"><button class="icon-btn good" data-action="bl-done" data-id="${b.id}" title="${b.done?"Reopen block":"Close block and record what happened"}" style="font-size:.75rem" aria-label="${b.done?"Reopen block":"Close block"}">${b.done?UI_I.check:"○"}</button><button class="icon-btn danger" data-action="bl-del" data-id="${b.id}" title="Delete block" aria-label="Delete block">${UI_I.trash}</button></span></div>
    ${compact?"":`<div class="tm mono">${pvaRange(b.start,b.start+b.dur)} · ${b.dur}m${chip}</div>`}</div>`;
}
function tlConnectorsHTML(blocks,acts){
  const mob=isMobileTl(),x1=mob?64:56,x2=mob?66:58;
  const paths=(acts||[]).filter(x=>x.b&&!x.b.logged).map(x=>{
    const y1=x.b.start+x.b.dur/2,y2=(x.start+x.end)/2;
    return `<path d="M${x1} ${y1} C${x1+1.5} ${y1} ${x2-1.5} ${y2} ${x2} ${y2}" vector-effect="non-scaling-stroke"/>`;
  }).join("");
  return `<svg class="tl-connect" viewBox="0 0 100 1440" preserveAspectRatio="none" style="height:${24*HOUR_H}px" aria-hidden="true">${paths}</svg>`;
}
function execChecklistHTML(bl){
  const acts=bl.length?pvaActuals(bl[0].date):[];
  return bl.map(b=>execRowHTML(b,acts)).join("")||emptyHTML(UI_I.clock,"No blocks planned yet.");
}
function sessRowHTML(s){
  const linked=s.blockId||s.taskId||s.projectId;
  return `<div class="row-item"><div class="habit-dot" aria-hidden="true">${UI_I.focus}</div><div class="t"><b>${esc(s.type)} · ${esc(s.subject||"General")}</b><small>${s.minutes} min · ${+s.distractions||0} distraction${(+s.distractions||0)===1?"":"s"}${+s.quality?` · quality ${s.quality}/5`:""}${linked?` · <span class="tag">${UI_I.link} linked</span>`:""}</small>${s.outcome?`<small style="white-space:normal">“${esc(s.outcome)}”</small>`:""}</div><button class="icon-btn danger" data-action="del-sess" data-id="${s.id}" title="Delete session" aria-label="Delete session">${UI_I.trash}</button></div>`;
}
/* ---- region patchers: surgical updates, never a full wipe ---- */
const Regions={
  tasks(){setHTML("#taskList",tasksListHTML());setHTML("#taskTop",topTasksHTML());setHTML("#dashTodayTasks",todayTasksHTML());setHTML("#dashMustWin",mustWinHTML());},
  habits(){setHTML("#habitGrid",S.habits.map(habitCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.focus,"No habits yet.")}</div>`);},
  notes(){setHTML("#noteGrid",S.notes.map(noteCardHTML).join(""));filterNotes();},
  projects(){setHTML("#projGrid",S.projects.map(projectCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.atom,"No projects yet.")}</div>`);},
  goals(){setHTML("#goalGrid",S.goals.map(goalCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.target,"No goals yet.")}</div>`);},
  books(){setHTML("#bookGrid",bookListHTML());},
  plannerBlocks(){const d=planDate();setHTML("#tlBlocks",tlInnerHTML(d));setHTML("#pvaSummary",pvaSummaryHTML(d));setHTML("#pvaReview",pvaReviewHTML(d));},
  exec(){setHTML("#execCol",execColHTML());},
  sessions(){const t=dayKey();setHTML("#sessList",S.focusSessions.filter(s=>s.date===t).map(sessRowHTML).join("")||emptyHTML(UI_I.focus,"No sessions yet today."));},
  dashScore(){setHTML("#dashScore",dashScoreHTML());},
  dashStats(){setHTML("#dashStats",dashStatsHTML());},
  dashWater(){setHTML("#dashWater",dashWaterHTML());},
  dashToday(){
    /* keep what you were typing in quick add */
    const qa=document.querySelector("#quickAdd input"),typed=qa?qa.value:"",had=qa&&document.activeElement===qa;
    setHTML("#dashToday",dashTodayHTML());setHTML("#todayHabits",habitsTodayHTML());setHTML("#todaySess",todaySessHTML());
    const qb=document.querySelector("#quickAdd input");if(qb){qb.value=typed;if(had)qb.focus();}
  },
  journalPast(){setHTML("#journalPast",journalPastHTML());},
  reviewPast(){setHTML("#reviewPast",reviewPastHTML());},
  learnQueue(){if(route==="learn"){viewLearn();return;}setHTML("#learnQueue",learnQueueHTML());},
  topics(){if(route==="learn"){viewLearn();return;}setHTML("#topicMap",topicMapHTML());},
  problems(){setHTML("#problemList",problemListHTML());setHTML("#errorCats",errorCatsHTML());},
  resources(){setHTML("#resList",resListHTML());},
  labMatrix(){setHTML("#convMatrix",convMatrixHTML());},
  runs(){setHTML("#runList",runListHTML());},
  papers(){setHTML("#paperList",paperListHTML());},
  manuscripts(){setHTML("#msPipe",msPipeHTML());},
  studio(){if(route==="studio"){viewStudio();return;}setHTML("#studioPipe",studioPipeHTML());}
};
