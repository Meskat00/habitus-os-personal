"use strict";
/* ================================================================
   LAYER 7 — Views (shell renders once per route; regions patch)
================================================================ */
const navIcon=(paths)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const NAV_ICONS={
  portfolio:navIcon('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>'),
  visual:navIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M5 13c1.6-4.5 3.2-4.5 4.8 0s3.2 4.5 4.8 0 2.6-3 4.4-1.5"/>'),
  gre:navIcon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6"/><path d="m9 12 1.6 1.6L14 10"/><path d="M9 17h6"/>'),
  inbox:navIcon('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'),
  apps:navIcon('<path d="m22 9-10-5L2 9l10 5 10-5z"/><path d="M6 11.2V16c3.5 2.6 8.5 2.6 12 0v-4.8"/><path d="M22 9v6"/>'),
  today:navIcon('<path d="M12 3v3"/><path d="m5.6 5.6 2.2 2.2"/><path d="m18.4 5.6-2.2 2.2"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M3 18h18"/><path d="M2 22h20"/>'),
  planner:navIcon('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M7 14h.01"/><path d="M12 14h.01"/><path d="M17 14h.01"/><path d="M7 17.5h.01"/><path d="M12 17.5h.01"/>'),
  focus:navIcon('<circle cx="12" cy="12" r="8"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><circle cx="12" cy="12" r="1.6"/>'),
  tasks:navIcon('<path d="m3.5 6 1.6 1.6L8 4.7"/><path d="M11 6h9.5"/><path d="m3.5 12 1.6 1.6L8 10.7"/><path d="M11 12h9.5"/><path d="m3.5 18 1.6 1.6L8 16.7"/><path d="M11 18h9.5"/>'),
  goals:navIcon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>'),
  quantum:navIcon('<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="10" ry="4.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)"/>'),
  topics:navIcon('<path d="M2 9.5 12 4l10 5.5-10 5.5z"/><path d="M6 12v4.2c0 1.8 2.7 3.3 6 3.3s6-1.5 6-3.3V12"/><path d="M22 9.5V15"/>'),
  review:navIcon('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'),
  problems:navIcon('<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4.1 12.7c.6.5 1.1 1.4 1.1 2.3h6c0-.9.5-1.8 1.1-2.3A7 7 0 0 0 12 2z"/>'),
  resources:navIcon('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>'),
  notes:navIcon('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8.5 3v18"/><path d="M12.5 8.5h4"/><path d="M12.5 12.5h4"/><path d="M12.5 16.5h2.5"/>'),
  workspace:navIcon('<path d="M10 2v6.2L4.6 18a2 2 0 0 0 1.8 3h11.2a2 2 0 0 0 1.8-3L14 8.2V2"/><path d="M8.5 2h7"/><path d="M7.2 15h9.6"/>'),
  calculations:navIcon('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8.5 6.5h7"/><path d="M8.5 11h.01"/><path d="M12 11h.01"/><path d="M15.5 11h.01"/><path d="M8.5 14.5h.01"/><path d="M12 14.5h.01"/><path d="M15.5 14.5h.01"/><path d="M8.5 18h.01"/><path d="M12 18h.01"/><path d="M15.5 18h.01"/>'),
  manuscripts:navIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6"/><path d="M9 17h6"/>'),
  studio:navIcon('<path d="M3.5 9.5h17V19a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="m3.5 9.5 1.6-5.2A2 2 0 0 1 7 3h11.4a2 2 0 0 1 1.9 2.5l.2 4"/><path d="m8.2 3.6-1.7 5.9"/><path d="m14.2 3.4-1.7 6.1"/><path d="m20 3.8-1.6 5.7"/>'),
  journal:navIcon('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/><path d="M12 15.5s-2.6-1.7-2.6-3.4c0-1 .8-1.8 1.7-1.8.4 0 .7.2.9.5.2-.3.5-.5.9-.5.9 0 1.7.8 1.7 1.8 0 1.7-2.6 3.4-2.6 3.4z"/>'),
  weekly:navIcon('<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3.2 2"/>'),
  habits:navIcon('<path d="M12 22c4.4 0 7.5-3 7.5-7.2 0-3.2-2.1-5.7-3.7-7.3C14.3 5.9 13.2 4 13.2 2c-3.1 2-5.2 4.7-5.2 7.3-.9-.5-1.7-1.4-2.1-2.6C5.3 8.2 4.8 10.2 4.8 12.6 4.8 18 7.9 22 12 22z"/>'),
  reading:navIcon('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/><path d="M15 13l2-3 2 2"/>'),
  analytics:navIcon('<path d="M4 3v18h17"/><path d="M8 17v-5"/><path d="M12.5 17V7"/><path d="M17 17v-8"/>'),
  settings:navIcon('<path d="M4 7h9"/><circle cx="16" cy="7" r="2.4"/><path d="M20.5 7H18.4"/><path d="M4 17h3"/><circle cx="10" cy="17" r="2.4"/><path d="M20.5 17h-8.1"/>')
};
/* Settings lives in the sidebar footer, not in this list. */
/* Six places, each answering one question. A page's title is exactly its label here.
   Today is a single page; the other places open one at a time (the current one). */
const NAV=[
  {group:"Today",key:"t",single:true,q:"What do I do now?",children:[
    {id:"today",icon:NAV_ICONS.today,label:"Today"}]},
  {group:"Plan",key:"p",q:"When will I do it?",children:[
    {id:"planner",icon:NAV_ICONS.planner,label:"Planner"},
    {id:"inbox",icon:NAV_ICONS.inbox,label:"Inbox"},
    {id:"tasks",icon:NAV_ICONS.tasks,label:"Tasks"},
    {id:"goals",icon:NAV_ICONS.goals,label:"Goals"},
    {id:"habits",icon:NAV_ICONS.habits,label:"Habits"}]},
  {group:"Study",key:"s",q:"What am I learning?",children:[
    {id:"learn/quantum",icon:NAV_ICONS.quantum,label:"Quantum Computing"},
    {id:"gre",icon:NAV_ICONS.gre,label:"GRE trainer"},
    {id:"learn/review",icon:NAV_ICONS.review,label:"Spaced review"},
    {id:"learn/topics",icon:NAV_ICONS.topics,label:"Topics"},
    {id:"learn/problems",icon:NAV_ICONS.problems,label:"Problems"},
    {id:"notes",icon:NAV_ICONS.notes,label:"Concept notes"},
    {id:"resources",icon:NAV_ICONS.resources,label:"Resource Hub"}]},
  {group:"Applications",key:"a",q:"Where am I applying?",children:[
    {id:"apps",icon:NAV_ICONS.apps,label:"Applications"},
    {id:"portfolio",icon:NAV_ICONS.portfolio,label:"Research portfolio"},
    {id:"research/projects",icon:NAV_ICONS.workspace,label:"Projects"},
    {id:"research/calculations",icon:NAV_ICONS.calculations,label:"Calculations"},
    {id:"research/manuscripts",icon:NAV_ICONS.manuscripts,label:"Manuscripts"}]},
  {group:"Create",key:"c",q:"What am I making?",children:[
    {id:"studio",icon:NAV_ICONS.studio,label:"Content Studio"},
    {id:"visual",icon:NAV_ICONS.visual,label:"Visual Lab"}]},
  {group:"Reflect",key:"r",q:"What is working?",children:[
    {id:"journal",icon:NAV_ICONS.journal,label:"Journal"},
    {id:"review",icon:NAV_ICONS.weekly,label:"Weekly review"},
    {id:"insights",icon:NAV_ICONS.analytics,label:"Insights",also:["analytics","reading","connections"]}]}
];
/* Analytics, Connections and Reading & Focus are tabs of Insights; their routes still work. */
function navItemFor(rid){
  rid=String(rid||"");const base=rid.split("/")[0];
  for(const g of NAV)for(const c of g.children){
    if(c.id===rid||(c.also||[]).includes(base))return c;
  }
  for(const g of NAV)for(const c of g.children){if(c.id.split("/")[0]===base)return c;}
  return null;
}
function navGroupFor(rid){
  const c=navItemFor(rid);
  return c?NAV.find(g=>g.children.includes(c)):undefined;
}
function renderNav(){
  const cur=route+(routeParam?"/"+routeParam:"");
  const curItem=navItemFor(cur);
  $("#nav").innerHTML=NAV.map(g=>{
    const open=g.single||S.theme.nav==="icons"||!!S.navOpen[g.group];
    const items=open?g.children.map(c=>{
      const isActive=c===curItem&&(c.id===cur||!c.id.includes("/"));
      const n=typeof navBadge==="function"?navBadge(c.id):0;
      return `<button class="nav-btn nav-sub ${isActive?"active":""}" data-route="${c.id}" title="${c.label}"${isActive?' aria-current="page"':""}><span class="ico" aria-hidden="true">${c.icon}</span><span class="txt">${c.label}</span>${n?`<span class="nav-badge mono" aria-label="${n} waiting">${n}</span>`:""}</button>`;
    }).join(""):"";
    const head=g.single?"":`<button class="nav-group-head ${open?"open":""}" data-action="nav-group" data-g="${g.group}" aria-expanded="${open}" title="${g.q}"><span class="txt">${g.group}</span><span class="chev" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5.5 9.5 6.5 6.5 6.5-6.5"/></svg></span></button>`;
    return `<div class="nav-group${g.single?" nav-group-single":""}" data-place="${g.group}">${head}<div class="nav-group-items">${items}</div></div>`;
  }).join("");
  const sb=document.getElementById("navSettings");
  if(sb){const on=route==="settings";sb.classList.toggle("active",on);if(on)sb.setAttribute("aria-current","page");else sb.removeAttribute("aria-current");}
  navIndPlace();
  if(typeof placesRender==="function")placesRender();
}
let NAV_IND=null; /* last place of the highlight, so the next one starts there and glides */
function navIndPlace(){
  const nav=document.getElementById("nav");if(!nav)return;
  const act=nav.querySelector(".nav-btn.active");
  if(!act||!act.offsetHeight){NAV_IND=null;nav.classList.remove("has-ind");return;} /* hidden drawer: the button keeps its own highlight */
  const ind=document.createElement("span");ind.className="nav-ind";ind.setAttribute("aria-hidden","true");
  const to={y:act.offsetTop,h:act.offsetHeight};
  const glide=NAV_IND&&document.documentElement.dataset.motionEffective!=="reduced";
  const from=glide?NAV_IND:to;
  ind.style.transform=`translateY(${from.y}px)`;ind.style.height=from.h+"px";
  nav.prepend(ind);
  if(glide&&(from.y!==to.y||from.h!==to.h)){void ind.offsetWidth;ind.classList.add("move");ind.style.transform=`translateY(${to.y}px)`;ind.style.height=to.h+"px";}
  nav.classList.add("has-ind");
  NAV_IND=to;
}
/* Insights: one page, four tabs. Each tab keeps its own route so links and shortcuts still work. */
const INS_TABS=[["insights","Patterns"],["connections","Connections"],["analytics","Overview"],["analytics/planning","Planning"],["reading","Reading & Focus"]];
function insTabsHTML(){
  const cur=route+(routeParam?"/"+routeParam:"");
  return `<div class="seg ins-tabs" role="tablist" aria-label="Insights sections">${INS_TABS.map(([r,l])=>{
    const on=r===cur;
    return `<button type="button" role="tab" aria-selected="${on}" class="${on?"sel":""}" data-route="${r}">${l}</button>`;}).join("")}</div>`;
}
const viewHead=(title,sub,actions)=>`<div class="view-head"><div><h1 class="font-display">${title}</h1><p>${sub}</p></div>${actions?`<div class="head-actions">${actions}</div>`:""}</div>`;

/* ---------- dashboard regions ---------- */
function dashScoreHTML(){
  const sc=alignmentScore(new Date()),C=2*Math.PI*54;
  const allKeys=["execution","focus","learning","wellbeing"];
  const present=new Set(sc.comps.map(c=>c.key));
  const compRows=sc.comps.map(c=>`<div class="kv"><span class="k">${c.label}</span><span class="mono">${Math.round(c.value*100)} <small style="color:var(--faint)">· w${c.weight}</small></span></div>`).join("")
    +allKeys.filter(k=>!present.has(k)).map(k=>`<div class="kv"><span class="k" style="text-transform:capitalize;color:var(--faint)">${k}</span><span class="sub">No data</span></div>`).join("");
  if(sc.total==null){
    return `<div class="card lift" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6rem;height:100%;min-height:280px">
      <div class="empty"><div class="big">—</div>Alignment is off.<br/><span class="sub">Enable it in Settings → Targets.</span></div>
      <div style="width:100%">${compRows}</div>
      <button class="btn btn-ghost btn-xs" data-action="score-formula">How is this computed?</button></div>`;
  }
  return `<div class="card lift" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6rem;height:100%">
    <div class="ring" style="width:150px;height:150px" role="img" aria-label="Today's alignment ${Math.round(sc.total)} out of 100">
      <svg width="150" height="150" aria-hidden="true"><circle cx="75" cy="75" r="54" fill="none" stroke="var(--surface2)" stroke-width="11"/><circle cx="75" cy="75" r="54" fill="none" stroke="url(#dg)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-sc.total/100)).toFixed(1)}" transform="rotate(-90 75 75)" style="transition:stroke-dashoffset .9s cubic-bezier(.22,.8,.3,1)"/><defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent2)"/></linearGradient></defs></svg>
      <div class="tval"><div><b class="font-display mono" data-count="${Math.round(sc.total)}">0</b><br/><small>Alignment</small></div></div></div>
    <div style="width:100%">${compRows}</div>
    <button class="btn btn-ghost btn-xs" data-action="score-formula">How is this computed?</button></div>`;
}
function dashStatsHTML(){
  const tasks30=S.tasks.filter(x=>x.done).length;
  const deep30=Array.from({length:30},(_,i)=>focusMinOn(dayKey(addDays(new Date(),-i)))).reduce((a,b)=>a+b,0);
  const study30=S.focusSessions.filter(s=>s.date>=dayKey(addDays(new Date(),-30))&&s.type==="Study").reduce((a,s)=>a+(+s.minutes||0),0);
  const avg30=Array.from({length:30},(_,i)=>dailyScore(addDays(new Date(),-i)).total).reduce((a,b)=>a+b,0)/30;
  return `
  <div class="card lift stat"><span class="k">Tasks done · 30d</span><span class="v mono"><span data-count="${tasks30}">0</span></span><span class="delta">Task Efficiency in Analytics</span></div>
  <div class="card lift stat"><span class="k">Deep work · 30d</span><span class="v mono"><span data-count="${Math.round(deep30/60)}">0</span><span class="unit">h</span></span><span class="delta">${deep30} minutes total</span></div>
  <div class="card lift stat"><span class="k">Study · 30d</span><span class="v mono"><span data-count="${Math.round(study30/60)}">0</span><span class="unit">h</span></span><span class="delta">target ${S.studyTarget} min/day</span></div>
  <div class="card lift stat"><span class="k">Avg score · 30d</span><span class="v mono"><span data-count="${Math.round(avg30)}">0</span></span><span class="delta">daily score trend below</span></div>`;
}
function dashWaterHTML(){
  const done=S.water[dayKey()]||0;
  return `<h3>${UI_I.drop} Water</h3><div class="sub">${done}/${S.waterTarget} glasses today</div>
  <div class="water-row" role="group" aria-label="Water intake">${Array.from({length:S.waterTarget},(_,i)=>`<button class="water-g ${i<done?"on":""}" data-action="water" data-n="${i+1}" aria-pressed="${i<done}" aria-label="Glass ${i+1} of ${S.waterTarget}">${UI_I.drop}</button>`).join("")}</div>`;
}
function mustWinHTML(){
  const mw=S.tasks.filter(x=>x.mustWin&&!x.done).slice(0,3);
  return mw.length?mw.map(taskRow).join(""):`<div class="sub">No one thing named yet.</div>`;
}
function dashHeatHTML(){
  if(!S.habits.length)return emptyHTML(UI_I.focus,"No habits yet.");
  return S.habits.map(h=>`<div style="display:flex;align-items:center;gap:.6rem;margin-top:.45rem"><span style="width:120px;font-size:.76rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h.icon||"")} ${esc(h.name)}</span><div class="heat" style="flex:1;margin-top:0" role="img" aria-label="${esc(h.name)} last 14 days">${habitCells(h,14)}</div></div>`).join("");
}
function dashTodayHTML(){
  const t=dayKey();
  const todays=S.tasks.filter(x=>x.due===t);
  const dq=dueReviewCount();
  return `<div class="card"><div class="plan-col-head"><h3>Due today</h3><span class="sub">${todays.length?todays.length+(todays.length===1?" task":" tasks"):"nothing due"}</span></div>
      <form id="quickAdd" class="today-add"><input class="input" name="title" placeholder="Add a task…" autocomplete="off" aria-label="Quick add a task" aria-describedby="quickAddHint"/><button class="btn" type="submit">Add</button></form>
      <div class="qa-hint sub" id="quickAddHint" aria-live="polite">Try: “Call lab tomorrow !high” or “Read paper fri”</div>
      ${dq?`<button class="btn btn-ghost btn-sm" data-route="learn/review" style="margin-bottom:.7rem">${UI_I.grad} ${dq} review${dq>1?"s":""} due</button>`:""}
      <div id="dashTodayTasks">${todays.map(taskRow).join("")||emptyHTML(UI_I.coffee,"No tasks due today.")}</div></div>`;
}
function habitsTodayHTML(){
  const done=S.habits.filter(h=>h.history&&h.history[dayKey()]).length;
  return `<div class="card"><div class="plan-col-head"><h3>Habits</h3><span class="sub">${S.habits.length?done+" of "+S.habits.length+" today":""}</span></div>
      <div id="dashHabits">${S.habits.map(habitRowMini).join("")||emptyHTML(UI_I.focus,"No habits yet.",`<button class="btn btn-sm" data-action="add-habit">${UI_I.plus} New habit</button>`)}</div>
      ${S.habits.length?`<button class="btn btn-ghost btn-sm" data-route="habits" style="margin-top:.6rem">Manage habits</button>`:""}</div>`;
}
function todaySessHTML(){
  const todaySess=S.focusSessions.filter(s=>s.date===dayKey());
  return `<h3>Today's sessions</h3><div class="sub" style="margin-bottom:.6rem">${todaySess.length?todaySess.length+(todaySess.length===1?" session · ":" sessions · ")+todaySess.reduce((a,s)=>a+(+s.minutes||0),0)+" min":"No sessions yet today."}</div>
    <div id="dashSess">${todaySess.map(sessRowHTML).join("")}</div>`;
}
/* ---------- Today: decision-focused ----------
   The hero is today's one thing (js/places.js: oneThing). When it is done, or not
   named yet, the hero shows the next planned block or the top open task. */
function mustWinTask(){
  const o=oneThing(dayKey());
  return o&&o.taskId&&!o.done?byId(S.tasks,o.taskId):null;
}
function nextActionInfo(skipId){
  const t=dayKey(),nowMin=new Date().getHours()*60+new Date().getMinutes();
  const upcoming=S.timelineBlocks.filter(b=>b.date===t&&!b.done&&!b.logged&&b.start+b.dur>nowMin&&(!skipId||b.taskId!==skipId)).sort((a,b)=>a.start-b.start)[0];
  if(upcoming)return{label:upcoming.title,detail:`${upcoming.start<=nowMin?"Now":"Next"} · ${minFmt(upcoming.start)}–${minFmt(upcoming.start+upcoming.dur)}`,blockId:upcoming.id,blockTask:upcoming.taskId||null};
  /* dated work (due today or overdue) comes before Inbox items; then priority */
  const top=S.tasks.filter(x=>!x.done&&x.id!==skipId&&(!x.due||x.due<=t)).sort((a,b)=>(a.due?0:1)-(b.due?0:1)||({high:0,med:1,low:2}[a.priority]-{high:0,med:1,low:2}[b.priority])||(a.due||"9").localeCompare(b.due||"9"))[0];
  if(top)return{label:top.title,detail:top.due&&top.due<t?`Overdue since ${fmtD(top.due)}`:top.due===t?"Due today":"Top open task",taskId:top.id};
  return{label:"Nothing queued",detail:"Add a task or plan a block, or take a real break."};
}
/* The next thing after today's one thing: a planned block, else the top open task. */
function thenAfterInfo(skipId){
  const n=nextActionInfo(skipId);
  return n.blockId||n.taskId?{label:n.label,detail:n.blockId?minFmt(byId(S.timelineBlocks,n.blockId).start):""}:null;
}
function oneThingHTML(){
  const one=oneThing(dayKey());
  const live=one&&!one.done;
  const na=live?null:nextActionInfo(one&&one.taskId);
  const title=live?one.title:na.label;
  const startAttr=live?(one.taskId?`data-action="f-start-task" data-id="${one.taskId}"`:`data-action="one-focus"`)
    :na.taskId?`data-action="f-start-task" data-id="${na.taskId}"`:na.blockId?`data-action="f-start-block" data-id="${na.blockId}"`:"";
  const then=live?thenAfterInfo(one.taskId):null;
  const eyebrow=live?`${UI_I.target} Today's one thing`:one?`${UI_I.check} Today's one thing is done · next`:na.blockId||na.taskId?`${UI_I.target} Next up`:`${UI_I.target} Today's one thing`;
  const doneBtn=live?`<button class="btn btn-ghost btn-sm" data-action="one-done">Mark done</button>`
    :na.taskId?`<button class="btn btn-ghost btn-sm" data-action="toggle-task" data-id="${na.taskId}">Mark done</button>`:"";
  const detailsId=live?one.taskId:na&&na.taskId;
  return `<div class="card hero-card one-thing${one&&one.done?" is-done":""}">
    <div class="eyebrow">${eyebrow}</div>
    <h2 class="font-display">${esc(title)}</h2>
    ${!live&&startAttr?`<p class="then">${esc(na.detail)}</p>`:""}
    ${live&&one.due&&one.due!==dayKey()?`<p class="then">${one.due<dayKey()?"Overdue since":"Due"} ${fmtD(one.due)}</p>`:""}
    ${then&&then.label!==title?`<p class="then">Then: ${esc(then.label)}${then.detail?` · ${esc(then.detail)}`:""}</p>`:""}
    ${typeof gaHeroChipHTML==="function"?gaHeroChipHTML():""}${typeof greHeroChipHTML==="function"?greHeroChipHTML():""}
    <div class="head-actions">${startAttr
      ?`<button class="btn btn-primary" ${startAttr}>${UI_I.play} Start focus</button>${doneBtn}
        ${detailsId?`<button class="btn btn-ghost btn-sm" data-action="record-open" data-kind="tasks" data-id="${detailsId}">Details</button>`:""}
        <button class="btn btn-ghost btn-sm" data-action="one-set" data-d="${dayKey()}">${live?"Change":"Name today's one thing"}</button>`
      :`<button class="btn btn-primary" data-action="one-set" data-d="${dayKey()}">${UI_I.plus} Name today's one thing</button>`}</div></div>`;
}
function alignMiniHTML(){
  const al=alignmentScore(new Date());
  const vals=Array.from({length:7},(_,i)=>{const r=alignmentScore(addDays(new Date(),-6+i));return r.total==null?null:Math.round(r.total);});
  const pts=vals.map((v,i)=>v==null?null:[(i/6*100).toFixed(1),(100-v).toFixed(1)]).filter(Boolean);
  const spark=pts.length>=2?`<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Alignment, last 7 days"><polyline points="${pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke" pathLength="1" data-draw="align-7d"/></svg>`:`<span class="sub">A trend shows after two days of data.</span>`;
  return `<div class="plan-col-head"><h3>Daily alignment</h3><button class="icon-btn" data-action="score-formula" aria-label="How alignment is worked out" title="How it's worked out">${UI_I.info}</button></div>
    <div class="align-mini"><b class="font-display mono">${al.total==null?"—":Math.round(al.total)}</b>${spark}</div>
    <p class="hint">Today, and the last 7 days. The weekly trend matters more than one day.</p>`;
}
function todayBlocksSorted(d){return S.timelineBlocks.filter(b=>b.date===(d||dayKey())&&!b.logged).sort((a,b)=>a.start-b.start);}
function todayPlanActualHTML(){
  const t=dayKey();
  const blocks=todayBlocksSorted(t);
  if(!blocks.length)return emptyHTML(UI_I.calendar,"Nothing planned today. Open the Planner and give the day a shape.");
  return blocks.map(b=>{
    const hasA=b.actualStart!=null&&b.actualEnd!=null;
    const sv=hasA?b.actualStart-b.start:0, dv=hasA?(b.actualEnd-b.actualStart)-b.dur:0;
    const maxEnd=Math.max(b.start+b.dur,hasA?b.actualEnd:b.start+b.dur);
    const span=Math.max(1,maxEnd-b.start);
    const actW=hasA?Math.max(4,(b.actualEnd-b.actualStart)/span*100):0;
    const actL=hasA?Math.max(0,(b.actualStart-b.start)/span*100):0;
    return `<div class="pa-row"><div class="t"><b>${esc(b.title)}</b>
      <small class="mono">${minFmt(b.start)} → ${minFmt(b.start+b.dur)} · planned ${b.dur}m${hasA?` · actual ${minFmt(b.actualStart)} → ${minFmt(b.actualEnd)} (${b.actualEnd-b.actualStart}m)`:""}</small>
      <div class="pa-tracks" aria-hidden="true"><div class="pa-plan" style="width:100%"></div>
      ${hasA?`<div class="pa-actual" style="left:${actL}%;width:${actW}%"></div>`:""}</div></div>
      <div>${b.done?`<span class="pill low">${esc(b.execState||"completed")}</span>`:hasA?`<span class="pill info">in progress</span>`:`<span class="pill neutral">planned</span>`}
      ${hasA&&(sv||dv)?`<span class="pill ${sv>0?"high":"low"}">${sv>0?"+":""}${sv}m start</span><span class="pill ${dv>0?"high":"low"}">${dv>0?"+":""}${dv}m duration</span>`:""}</div></div>`;
  }).join("");
}
function capacityHTML(){
  const t=dayKey(),p=pdPrefs(),WORK=Math.max(1,p.workEnd-p.workStart);
  const scheduled=todayBlocksSorted(t).filter(b=>!b.logged).reduce((a,b)=>a+(+b.dur||0),0);
  const free=Math.max(0,WORK-scheduled);
  const pct=Math.min(100,Math.round(scheduled/WORK*100));
  return `<div class="kv"><span class="k">Scheduled</span><span class="mono">${scheduled} min</span></div>
  <div class="kv"><span class="k">Realistic capacity left (${minFmt(p.workStart)}–${minFmt(p.workEnd)})</span><span class="mono">${free} min</span></div>
  <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Scheduled share of working hours"><i style="width:${pct}%"></i></div>
  <p class="hint">${pct>100?"Over-scheduled — something has to move.":pct>85?"Nearly full — protect buffers.":"Room to breathe."}</p>`;
}
function atRiskHTML(){
  const t=dayKey();
  const overdue=S.tasks.filter(x=>!x.done&&x.due&&x.due<t);
  const dueToday=S.tasks.filter(x=>!x.done&&x.due===t).length;
  const revDue=dueReviewCount();
  const slipped=S.timelineBlocks.filter(b=>b.date===t&&!b.logged&&b.actualStart!=null&&b.actualEnd!=null&&(b.actualStart-b.start>20)).length;
  const rows=[];
  if(overdue.length)rows.push(`<div class="kv"><span class="k" style="color:var(--bad)">${overdue.length} overdue task${overdue.length>1?"s":""}</span><button class="btn btn-ghost btn-xs" data-route="tasks">Triage →</button></div>`);
  if(revDue)rows.push(`<div class="kv"><span class="k">${revDue} review${revDue>1?"s":""} due</span><button class="btn btn-ghost btn-xs" data-route="learn/review">Review →</button></div>`);
  if(dueToday)rows.push(`<div class="kv"><span class="k">${dueToday} due today</span><span class="mono">on the board</span></div>`);
  if(slipped)rows.push(`<div class="kv"><span class="k">${slipped} block${slipped>1?"s":""} started 20m+ late</span><span class="sub">see Planner</span></div>`);
  return rows.length?rows.join(""):emptyHTML(UI_I.shield,"Nothing at risk. The day is yours.");
}
function tomorrowPreviewHTML(){
  const tm=dayKey(addDays(new Date(),1));
  const blocks=todayBlocksSorted(tm);
  const one=oneThing(tm);
  return `${one?`<div class="row-item"><div class="t"><b>${UI_I.target} ${esc(one.title)}</b><small>tomorrow's one thing</small></div></div>`:""}
  ${blocks.length?blocks.map(b=>`<div class="row-item"><div class="t"><b>${esc(b.title)}</b><small class="mono">${minFmt(b.start)} · ${b.dur}m</small></div></div>`).join(""):emptyHTML(UI_I.sunrise,"Nothing scheduled tomorrow yet.")}`;
}
function shutdownHTML(){
  const hr=new Date().getHours();
  if(hr<17)return "";
  const hasJournal=journalOn(dayKey());
  return `<div class="card" style="margin-top:1rem;border-color:color-mix(in srgb,var(--accent) 40%,var(--border))">
    <div class="plan-col-head"><h3>${UI_I.moon} Shutdown review</h3><span class="sub">close the day cleanly</span></div>
    <p class="sub" style="margin:.4rem 0 .8rem;line-height:1.6">Write what happened, name tomorrow's one thing, then stop. ${hasJournal?"Journal written ✓":"Journal not written yet."}</p>
    <div class="head-actions"><button class="btn btn-sm" data-route="journal">Write journal</button><button class="btn btn-sm" data-action="one-set" data-d="${dayKey(addDays(new Date(),1))}">${oneThing(dayKey(addDays(new Date(),1)))?"Change tomorrow's one thing":"Name tomorrow's one thing"}</button><button class="btn btn-ghost btn-sm" data-route="planner">Plan tomorrow</button></div></div>`;
}
function alignmentSparkHTML(){
  const vals=Array.from({length:7},(_,i)=>{const r=alignmentScore(addDays(new Date(),-6+i));return r.total==null?null:Math.round(r.total);});
  const pts=vals.map((v,i)=>v==null?null:[i/(vals.length-1)*100,100-v]).filter(Boolean);
  if(pts.length<2)return `<p class="hint">Not enough data for a trend yet.</p>`;
  const line=pts.map(p=>p.join(",")).join(" ");
  return `<svg viewBox="0 0 100 100" style="width:100%;height:56px" role="img" aria-label="Alignment trend, last 7 days"><polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/></svg>
  <div class="sub" style="display:flex;justify-content:space-between"><span>7 days ago</span><span>today</span></div>`;
}
/* ---------- rotating physicist quote (Today page header) ----------
   One quote per minute, deterministic by clock so every device shows the same one. */
/* Quotes from physicists and scientists: [words, who, where it comes from]. A new one every
   2 minutes, stepping through the list so the same person rarely comes twice in a row. */
const PHYS_QUOTES=[
 ["Imagination is more important than knowledge.", "Albert Einstein", "interview, 1929"],
 ["Life is like riding a bicycle. To keep your balance, you must keep moving.", "Albert Einstein", "letter to his son Eduard, 1930"],
 ["The important thing is not to stop questioning.", "Albert Einstein", "LIFE, 1955"],
 ["Subtle is the Lord, but malicious He is not.", "Albert Einstein", "Princeton, 1921"],
 ["The eternal mystery of the world is its comprehensibility.", "Albert Einstein", "Physics and Reality, 1936"],
 ["Look deep into nature, and then you will understand everything better.", "Albert Einstein", ""],
 ["What I cannot create, I do not understand.", "Richard Feynman", "his last blackboard, 1988"],
 ["The first principle is that you must not fool yourself, and you are the easiest person to fool.", "Richard Feynman", "Caltech commencement, 1974"],
 ["Nature isn't classical, dammit, and if you want to make a simulation of nature, you'd better make it quantum mechanical.", "Richard Feynman", "Simulating Physics with Computers, 1981"],
 ["I think I can safely say that nobody understands quantum mechanics.", "Richard Feynman", "The Character of Physical Law, 1965"],
 ["Nature uses only the longest threads to weave her patterns.", "Richard Feynman", "The Character of Physical Law, 1965"],
 ["I learned very early the difference between knowing the name of something and knowing something.", "Richard Feynman", "What Do You Care What Other People Think?, 1988"],
 ["There's plenty of room at the bottom.", "Richard Feynman", "lecture at Caltech, 1959"],
 ["Science is the belief in the ignorance of experts.", "Richard Feynman", "What Is Science?, 1966"],
 ["I think it's much more interesting to live not knowing than to have answers which might be wrong.", "Richard Feynman", "BBC Horizon, 1981"],
 ["The 'paradox' is only a conflict between reality and your feeling of what reality 'ought to be'.", "Richard Feynman", "The Feynman Lectures, Vol. III"],
 ["Nothing in life is to be feared, it is only to be understood.", "Marie Curie", ""],
 ["One never notices what has been done; one can only see what remains to be done.", "Marie Curie", "letter to her brother, 1894"],
 ["I was taught that the way of progress was neither swift nor easy.", "Marie Curie", "Pierre Curie, 1923"],
 ["An expert is a person who has made all the mistakes that can be made in a very narrow field.", "Niels Bohr", ""],
 ["Every great and deep difficulty bears in itself its own solution.", "Niels Bohr", ""],
 ["Anyone who is not shocked by quantum theory has not understood it.", "Niels Bohr", "as recalled by Heisenberg"],
 ["The opposite of a correct statement is a false statement. But the opposite of a profound truth may well be another profound truth.", "Niels Bohr", "as recalled by his son Hans"],
 ["It is wrong to think that the task of physics is to find out how nature is. Physics concerns what we can say about nature.", "Niels Bohr", "as recalled by Aage Petersen, 1963"],
 ["What we observe is not nature itself, but nature exposed to our method of questioning.", "Werner Heisenberg", "Physics and Philosophy, 1958"],
 ["Not only is the universe stranger than we think, it is stranger than we can think.", "Werner Heisenberg", "Across the Frontiers, 1974"],
 ["If a man never contradicts himself, the reason must be that he virtually never says anything at all.", "Erwin Schrödinger", ""],
 ["A physical law must possess mathematical beauty.", "Paul Dirac", "Moscow, 1956"],
 ["If I have seen further it is by standing on the shoulders of Giants.", "Isaac Newton", "letter to Robert Hooke, 1675"],
 ["Truth is ever to be found in simplicity, and not in the multiplicity and confusion of things.", "Isaac Newton", ""],
 ["All truths are easy to understand once they are discovered; the point is to discover them.", "Galileo Galilei", ""],
 ["Where there is matter, there is geometry.", "Johannes Kepler", "1601"],
 ["Give me a place to stand, and I will move the earth.", "Archimedes", "as told by Pappus"],
 ["Nothing is too wonderful to be true, if it be consistent with the laws of nature.", "Michael Faraday", "laboratory journal, 1849"],
 ["It is by logic that we prove, but by intuition that we discover.", "Henri Poincaré", "Science and Method, 1908"],
 ["Science is built up of facts, as a house is built of stones; but an accumulation of facts is no more a science than a heap of stones is a house.", "Henri Poincaré", "Science and Hypothesis, 1902"],
 ["The scientist does not study nature because it is useful; he studies it because he delights in it.", "Henri Poincaré", "Science and Method, 1908"],
 ["Mathematics is the art of giving the same name to different things.", "Henri Poincaré", ""],
 ["Young man, in mathematics you don't understand things. You just get used to them.", "John von Neumann", "as recalled by Felix Smith"],
 ["What is proved by impossibility proofs is lack of imagination.", "John Bell", "1982"],
 ["Spacetime tells matter how to move; matter tells spacetime how to curve.", "John Archibald Wheeler", ""],
 ["It from bit.", "John Archibald Wheeler", "1989"],
 ["Information is physical.", "Rolf Landauer", "Physics Today, 1991"],
 ["Shut up and calculate!", "N. David Mermin", "Physics Today, 1989"],
 ["Quantum computation is… nothing less than a distinctively new way of harnessing nature.", "David Deutsch", "The Fabric of Reality, 1997"],
 ["Problems are inevitable. Problems are soluble.", "David Deutsch", "The Beginning of Infinity, 2011"],
 ["The black holes of nature are the most perfect macroscopic objects there are in the universe.", "Subrahmanyan Chandrasekhar", "The Mathematical Theory of Black Holes, 1983"],
 ["Scientific thought and its creation is the common and shared heritage of mankind.", "Abdus Salam", "Nobel banquet, 1979"],
 ["However difficult life may seem, there is always something you can do and succeed at.", "Stephen Hawking", ""],
 ["Remember to look up at the stars and not down at your feet.", "Stephen Hawking", "London Paralympics, 2012"],
 ["Extraordinary claims require extraordinary evidence.", "Carl Sagan", "Cosmos, 1980"],
 ["We're made of star-stuff.", "Carl Sagan", "Cosmos, 1980"],
 ["If you wish to make an apple pie from scratch, you must first invent the universe.", "Carl Sagan", "Cosmos, 1980"],
 ["Science is a way of thinking much more than it is a body of knowledge.", "Carl Sagan", "Broca's Brain, 1979"],
 ["Equipped with his five senses, man explores the universe around him and calls the adventure Science.", "Edwin Hubble", "The Nature of Science, 1954"],
 ["Chance favours only the prepared mind.", "Louis Pasteur", "lecture at Lille, 1854"],
 ["Research is to see what everybody else has seen, and to think what nobody else has thought.", "Albert Szent-Györgyi", ""],
 ["The good thing about science is that it's true whether or not you believe in it.", "Neil deGrasse Tyson", "2011"],
 ["Nature does nothing in vain.", "Aristotle", "Politics"],
 ["There is no royal road to geometry.", "Euclid", "as told by Proclus"]
];
const PQ_MS=120000;
function physQuoteIdx(off){const n=PHYS_QUOTES.length,k=Math.floor(Date.now()/PQ_MS)+(off||0);return ((k*7)%n+n)%n;}
/* Evidence-based planning psychology: one tip per day, deterministic by date. */
const PSYCH_TIPS=[
 ["Eat the frog first.","Do your hardest, most important task before anything else. Morning willpower is finite — spend it on what matters most. — Brian Tracy"],
 ["If-then planning.","Don't just set a goal — set a trigger: “If it is 9 AM, then I will open my research notes.” Implementation intentions double follow-through. — Peter Gollwitzer"],
 ["The 2-minute rule.","If a task takes less than two minutes, do it now. Small completions build momentum and clear mental clutter. — David Allen, GTD"],
 ["Time-block your day.","Assign every important task a specific block on your calendar. What gets scheduled gets done. — Cal Newport, Deep Work"],
 ["Weekly review.","Spend 20 minutes each week reviewing what worked, what didn't, and what's next. Reflection compounds like interest. — GTD"],
 ["Temptation bundling.","Pair something you must do with something you enjoy — e.g., listen to music only while exercising. — Katherine Milkman"],
 ["Parkinson's Law.","Work expands to fill the time available. Give important tasks tight, realistic deadlines. — Cyril Parkinson"],
 ["The Zeigarnik effect.","Your mind fixates on unfinished tasks. Write them down to free working memory — then close the loop. — Bluma Zeigarnik"],
 ["One MIT per day.","Choose a single Most Important Task each morning. If that's all you finish, the day is still a win. — Ivy Lee method"],
 ["Batch shallow work.","Group emails, admin, and messages into 1–2 batches. Context-switching can cost 20+ minutes per switch. — Cal Newport"],
 ["Progress principle.","Small daily wins are the biggest motivator. Track progress visibly — momentum beats motivation. — Teresa Amabile"],
 ["Pre-commit.","Decide tonight what tomorrow's first task will be. Morning-you will thank evening-you. — Behavioral design"],
];
function psychTipIdx(){const d=new Date();return (d.getFullYear()*372+d.getMonth()*31+d.getDate())%PSYCH_TIPS.length;}
/* Called every few seconds from boot; swaps the quote when the minute rolls over. */
function tickPhysQuote(){
  const el=document.getElementById("physQuote");if(!el)return;
  const i=physQuoteIdx();
  if(String(i)===el.dataset.qidx)return;
  el.dataset.qidx=String(i);
  const Q=PHYS_QUOTES[i],tx=el.querySelector(".pq-text"),by=el.querySelector(".pq-by");
  if(tx)tx.textContent=Q[0];
  if(by)by.textContent="\u2014 "+Q[1];
  el.classList.remove("pq-fade");void el.offsetWidth;el.classList.add("pq-fade");
}
function viewToday(){
  const t=dayKey(),i=physQuoteIdx(),Q=PHYS_QUOTES[i];
  /* reading order: what to do now, then the day's plan and tasks, then the quieter details */
  setHTML("#view",`<div class="stack today">
  <div class="today-head">
  ${viewHead(esc(greeting()),
    `${fmtDT(t)}${S.identity?` · ${esc(S.identity)}`:""}<br><span class="today-quote" id="physQuote" data-qidx="${i}"><span class="pq-text">${esc(Q[0])}</span> <span class="pq-by">&mdash; ${esc(Q[1])}</span></span>`,
    `<button class="btn" data-action="add-task">${UI_I.plus} New task</button>`)}
  </div>
  ${oneThingHTML()}
  ${pdTodayCardHTML()}
  ${fqTodayNotesHTML()}
  <div class="today-grid">
    <div class="today-main">
      <div class="card"><div class="plan-col-head"><h3>Today's plan</h3><button class="btn btn-ghost btn-xs" data-route="planner">Open planner</button></div>
        <div id="todayPA">${todayPlanActualHTML()}</div></div>
      <div id="dashToday">${dashTodayHTML()}</div>
      ${shutdownHTML()}
      <div class="card" id="todaySess">${todaySessHTML()}</div>
      ${quantumTodayHTML()}
      ${countdownsTodayHTML()}
    </div>
    <aside class="today-rail" aria-label="Day details">
      ${gaTodayHTML()}
      ${greTodayHTML()}
      <div id="todayHabits">${habitsTodayHTML()}</div>
      ${fqTodayHTML()}
      <div class="card quiet"><div class="plan-col-head"><h3>Capacity</h3><span class="sub">working hours</span></div><div id="todayCap">${capacityHTML()}</div></div>
      <div class="card quiet"><div class="plan-col-head"><h3>At risk</h3></div><div id="todayRisk">${atRiskHTML()}</div></div>
      <div class="card quiet"><div class="plan-col-head"><h3>Tomorrow</h3><button class="btn btn-ghost btn-xs" data-route="planner">Plan</button></div><div id="tmPrev">${tomorrowPreviewHTML()}</div></div>
      <div class="card quiet">${alignMiniHTML()}</div>
    </aside>
  </div>
  </div>`);
}

/* ---------- focus ---------- */
const FOCUS_TYPES=["Deep Work","Study","Reading","Research","Coding","Content"];
const TYPE_ICONS={"Deep Work":UI_I.brain,"Study":UI_I.book,"Reading":UI_I.file,"Research":UI_I.atom,"Coding":UI_I.code,"Content":UI_I.clapper};
function viewFocus(){
  rdAutoImport();
  const t=dayKey(),today=S.focusSessions.filter(s=>s.date===t);
  if(FOCUS){focusActiveHTML();return;}
  const wk=S.focusSessions.filter(s=>s.date>=dayKey(addDays(new Date(),-7)));
  const mins=wk.reduce((a,s)=>a+(+s.minutes||0),0);
  const avgQ=wk.length?wk.reduce((a,s)=>a+(+s.quality||0),0)/wk.length:0;
  const avgD=wk.length?wk.reduce((a,s)=>a+(+s.distractions||0),0)/wk.length:0;
  setHTML("#view",`
  ${viewHead(`Focus`,`One thing at a time, done deeply. ${today.reduce((a,s)=>a+(+s.minutes||0),0)} min banked today.`)}
  <div class="focus-col stack">
  <div class="card focus-hero">
    <div class="eyebrow">New session</div>
    <h2 class="font-display" style="font-size:var(--fs-5);margin:.4rem 0 1rem;letter-spacing:-.01em">What deserves your full attention?</h2>
    <div class="type-grid" id="fTypes" role="group" aria-label="Focus session type">${FOCUS_TYPES.map((x,i)=>`<button type="button" class="type-card ${i===0?"sel":""}" data-action="f-type" data-v="${x}" aria-pressed="${i===0}"><span class="ti" aria-hidden="true">${TYPE_ICONS[x]}</span><b>${x}</b></button>`).join("")}</div>
    <div class="f-row" style="text-align:left;margin-top:1.1rem">
      <div><label class="f" for="fSubject">Subject</label>
      <input class="input" id="fSubject" list="subjList" placeholder="e.g. DFT / CASTEP" value="${esc(S.focusAreas[0]||"")}"/>
      <datalist id="subjList">${[...new Set([...S.focusAreas,...S.focusSessions.map(s=>s.subject)])].filter(Boolean).map(s=>`<option value="${esc(s)}">`).join("")}</datalist></div>
      <div><label class="f" for="fTask">Link to task <span style="text-transform:none;letter-spacing:0;font-weight:400">(optional)</span></label>
      <select class="input" id="fTask"><option value="">— No link —</option>${S.tasks.filter(t=>!t.done).map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join("")}</select></div>
    </div>
    <div class="dur-big mono"><span id="fDurOut">50</span><small> min</small></div>
    <div class="chips" style="justify-content:center;margin-top:.4rem" role="group" aria-label="Duration presets">${[25,50,90,120].map(m=>`<button type="button" class="chip" data-action="f-preset" data-v="${m}">${m} min</button>`).join("")}</div>
    <div class="slider-row" style="max-width:440px;margin:.8rem auto 0"><input type="range" id="fDur" min="10" max="180" step="5" value="50" aria-label="Duration in minutes"/></div>
    <button class="btn btn-primary" data-action="f-start" style="margin-top:1.3rem;width:100%;justify-content:center;padding:.95rem;font-size:1rem">${UI_I.play} Start Focus Session</button>
    <p class="sub" style="margin-top:.8rem">Timer stays accurate even if the tab sleeps. Distractions get logged, not judged.</p>
  </div>
  <div class="card">
    <div class="plan-col-head"><h3 class="font-display">Today's sessions</h3><span class="sub">${today.reduce((a,s)=>a+(+s.minutes||0),0)} min total</span></div>
    <div id="sessList">${today.map(sessRowHTML).join("")||emptyHTML(UI_I.focus,"No sessions yet today.")}</div></div>
  <div class="grid g4 focus-stats">
    <div class="card stat"><span class="k">Sessions · 7d</span><span class="v mono"><span data-count="${wk.length}">0</span></span><span class="delta">${today.length} today</span></div>
    <div class="card stat"><span class="k">Minutes · 7d</span><span class="v mono"><span data-count="${mins}">0</span></span><span class="delta">${Math.round(mins/7)} per day avg</span></div>
    <div class="card stat"><span class="k">Average quality</span><span class="v mono"><span data-count="${avgQ.toFixed(1)}" data-dec="1">0</span><span class="unit">/5</span></span><span class="delta">session quality rating</span></div>
    <div class="card stat"><span class="k">Avg distractions</span><span class="v mono"><span data-count="${avgD.toFixed(1)}" data-dec="1">0</span></span><span class="delta">per session</span></div>
  </div>
  <details class="card fold"><summary><span><b>Timer statistics</b><span class="sub">Last 30 days, from the clock and your focus sessions</span></span></summary>${fcAnalyticsHTML()}</details>
  </div>`);}
let fcFocusInst=null;
function focusActiveHTML(){
  const f=FOCUS;
  const lk=f.link||{},task=lk.taskId?byId(S.tasks,lk.taskId):null;
  setHTML("#view",`
  ${viewHead(`In session`,`${esc(f.type)} · ${esc(f.subject)} — distractions are just data.`,
    `<button class="btn btn-sm" data-action="fc-open" data-v="countdown" title="Open my clock">${UI_I.clock} My Clock</button>
     <a class="btn btn-sm" href="./clock.html" target="_blank" rel="noopener" title="Open clock full page">${UI_I.maximize}</a>`)}
  <div class="focus-col">
  <div class="card focus-active focus-live" style="position:relative">
    <div class="fc-ambient" aria-hidden="true"></div>
    <div class="eyebrow">${esc(f.type)} · ${esc(f.subject)}</div>
    <iframe class="fc-clock-frame" title="My flip clock timer" src="./clock.html?embed=1&mode=focus" style="width:100%;border:none;border-radius:20px;margin:1rem 0;background:#07080b"></iframe>
    <div class="fc-label" id="fcFocusState">${f.paused?"paused":"remaining"}</div>
    ${task?`<div class="fc-sub">${UI_I.target} <b>${esc(task.title)}</b></div>`:""}
    <div class="fc-progress" role="progressbar" aria-label="Session progress" style="margin:0 auto"><i id="fProgBar"></i></div>
    <div class="grid g3" style="margin:1.3rem auto;max-width:440px">
      <div><b class="mono" style="font-size:1.25rem" id="fDistN2">${f.distractions}</b><div class="sub">distractions</div></div>
      <div><b class="mono" style="font-size:1.25rem">${Math.round((f.total-f.left)/60)}m</b><div class="sub">elapsed</div></div>
      <div><b class="mono" style="font-size:1.25rem">${Math.round(f.total/60)}m</b><div class="sub">planned</div></div>
    </div>
    <div class="fc-controls" style="margin-top:.4rem">
      ${[["-5","−5m"],["-1","−1m"],["+1","+1m"],["+5","+5m"]].map(x=>`<button class="fc-btn" data-action="fc-adj" data-v="${x[0]}" aria-label="Adjust ${x[0]} minutes">${x[1]}</button>`).join("")}
    </div>
    <button class="dist-pill" data-action="f-dist">${UI_I.zap} Tap to log a distraction</button>
    <div class="focus-controls">
      <button class="btn" data-action="f-pause">${f.paused?"▶ Resume":"⏸ Pause"}</button>
      <button class="btn btn-primary" data-action="f-end">■ End session</button>
    </div></div></div>`);
  tickFocus();
  fcMountFocusFlip();
}
function fcMountFocusFlip(){
  /* Meskat's clock (iframe above) is the Focus clock; keep progress/state live */
  const upd=()=>{
    const st=document.getElementById("fcFocusState");
    if(!st){clearInterval(iv);return;}
    st.textContent=FOCUS?(FOCUS.overtime?"overtime":(FOCUS.paused?"paused":"remaining")):"";
    const pb=document.getElementById("fProgBar");
    if(pb&&FOCUS)pb.style.width=Math.min(100,100*(1-fcFocusLeft(Date.now())/FOCUS.total))+"%";
  };
  const iv=setInterval(upd,1000);upd();
}

/* ---------- planner ---------- */
function execColHTML(){
  const blocks=planDate();
  const bl=plannerBlocks(blocks);
  const done=bl.filter(b=>b.done).length;
  const adh=bl.length?Math.round(done/bl.length*100):0;
  const C=2*Math.PI*34;
  const todaySess=S.focusSessions.filter(s=>s.date===blocks);
  const execMin=todaySess.reduce((a,s)=>a+(+s.minutes||0),0);
  return `
  <div class="card">
    <div class="plan-col-head"><h3 class="font-display">${UI_I.zap} Execution</h3><span class="pill ${adh>=70?"low":adh>=40?"med":"high"}">${adh}%</span></div>
    <div class="exec-ring">
      <svg width="86" height="86" viewBox="0 0 86 86" role="img" aria-label="Plan adherence ${adh} percent"><circle cx="43" cy="43" r="34" fill="none" stroke="var(--surface2)" stroke-width="9"/><circle cx="43" cy="43" r="34" fill="none" stroke="url(#eg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-adh/100)).toFixed(1)}" transform="rotate(-90 43 43)" style="transition:stroke-dashoffset .8s cubic-bezier(.22,.8,.3,1)"/><defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent2)"/></linearGradient></defs><text x="43" y="48" text-anchor="middle" fill="var(--text)" font-size="15" font-weight="700" font-family="'JetBrains Mono',monospace">${done}/${bl.length}</text></svg>
      <div><b>Plan adherence</b><div class="sub" style="margin-top:.25rem;line-height:1.55">${done} of ${bl.length} blocks executed<br/>${execMin} min of focused execution logged</div></div>
    </div></div>
  <div class="card">
    <div class="plan-col-head"><h3 class="font-display">Checklist</h3><span class="sub">execute top-down</span></div>
    <div id="execChecklist">${execChecklistHTML(bl)}</div></div>
  <div class="card">
    <div class="plan-col-head"><h3 class="font-display">Executed focus</h3><span class="sub">${todaySess.length} sessions</span></div>
    ${todaySess.map(sessRowHTML).join("")||`<div class="sub">No focus sessions logged ${blocks===dayKey()?"yet today":"this day"}.</div>`}</div>
  ${(()=>{const un=todaySess.filter(s=>!s.blockId);return un.length?`<div class="card"><div class="plan-col-head"><h3 class="font-display">Unplanned work</h3><span class="sub">${un.length} session(s) · not on the plan</span></div>
    ${un.map(s=>`<div class="row-item"><div class="habit-dot" aria-hidden="true">${UI_I.zap}</div><div class="t"><b>${esc(s.subject||s.type)}</b><small>${s.minutes} min${+s.startedAt>0?` · ${minFmt(new Date(+s.startedAt).getHours()*60+new Date(+s.startedAt).getMinutes())}`:""} · not on the plan</small></div></div>`).join("")}</div>`:"";})()}`;
}
function weekStartOf(dk){const d=parseD(dk);const dow=(d.getDay()+6)%7;return dayKey(addDays(d,-dow));}
function plannerWeekHTML(anchor){
  const ws=weekStartOf(anchor);
  const days=Array.from({length:7},(_,i)=>dayKey(addDays(parseD(ws),i)));
  return `<div class="card"><div class="plan-col-head"><h3 class="font-display">Week</h3><span class="sub">${fmtD(days[0])} – ${fmtD(days[6])}</span></div>
  <div class="week-grid">${days.map(d=>{
    const bl=plannerBlocks(d);
    return `<button class="week-col" data-action="week-goto" data-v="${d}" aria-label="${fmtD(d)}, ${bl.length} blocks">
      <div class="sub">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][days.indexOf(d)]}</div>
      <div class="mono" style="font-size:1.05rem;margin:.15rem 0">${d===dayKey()?`<b style="color:var(--accent)">${d.slice(8)}</b>`:d.slice(8)}</div>
      ${bl.slice(0,4).map(b=>`<span class="week-chip${b.done?" done":""}">${esc(b.title.slice(0,18))}</span>`).join("")}
      ${bl.length>4?`<span class="sub">+${bl.length-4}</span>`:(!bl.length?'<span class="sub">—</span>':"")}
    </button>`;}).join("")}</div></div>`;
}
function plannerAgendaHTML(anchor){
  const days=Array.from({length:7},(_,i)=>dayKey(addDays(parseD(anchor),i)));
  return `<div class="card"><div class="plan-col-head"><h3 class="font-display">Agenda</h3><span class="sub">next 7 days · plan vs actual</span></div>
  ${days.map(d=>{
    const bl=plannerBlocks(d);
    if(!bl.length)return "";
    return `<div class="agenda-day"><div class="sub" style="margin:.7rem 0 .3rem"><b style="color:var(--text)">${d===dayKey()?"Today":fmtD(d)}</b></div>
    ${bl.map(b=>{const hasA=b.actualStart!=null;const sv=hasA?b.actualStart-b.start:0;
      return `<div class="row-item"><div class="t"><b>${esc(b.title)}</b>
      <small class="mono">plan ${minFmt(b.start)} (${b.dur}m)${hasA?` · actual ${minFmt(b.actualStart)} (${sv>0?"+":""}${sv}m)`:""}</small></div>
      ${b.done?`<span class="pill low">${esc(b.execState||"done")}</span>`:`<span class="pill neutral">planned</span>`}</div>`;}).join("")}</div>`;
  }).join("")||emptyHTML(UI_I.clipboard,"Nothing planned in the next 7 days.")}</div>`;
}
/* ---------- Weekly / Monthly intention planning ---------- */
function weekKeyOf(d){return mondayOf(d);}
function monthKeyOf(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");}
function ensurePlanRollover(){
  const wk=weekKeyOf(new Date()),mk=monthKeyOf(new Date());
  let changed=false;
  if(S.weeklyPlan.weekKey!==wk){
    S.weeklyPlan={weekKey:wk,mits:[{text:"",done:false},{text:"",done:false},{text:"",done:false}],intention:"",ifThens:[]};
    changed=true;
  }
  if(S.monthlyPlan.monthKey!==mk){
    S.monthlyPlan={monthKey:mk,theme:"",goals:[{text:"",done:false},{text:"",done:false},{text:"",done:false}]};
    changed=true;
  }
  if(changed)Persist.soon();
}
function weekRangeLabel(){
  const m=mondayOf(new Date());
  const s=new Date(m);s.setDate(s.getDate()+6);
  const f=d=>d.toLocaleDateString(undefined,{month:"short",day:"numeric"});
  return f(new Date(m))+" – "+f(s);
}
function monthLabel(){
  return new Date().toLocaleDateString(undefined,{month:"long",year:"numeric"});
}
function intentionCardsHTML(){
  ensurePlanRollover();
  const wp=S.weeklyPlan,mp=S.monthlyPlan;
  const mitDone=wp.mits.filter(m=>m.done&&m.text).length;
  const goalDone=mp.goals.filter(g=>g.done&&g.text).length;
  return `
  <div class="intention-grid">
    <div class="card intention-card">
      <div class="intention-head">
        <div><div class="eyebrow accent">${UI_I.sparkle} This week</div>
        <h3 class="font-display" style="margin:.2rem 0">This week's top 3</h3>
        <div class="sub">${weekRangeLabel()} · ${mitDone}/3 complete</div></div>
      </div>
      <div class="mit-list">
        ${wp.mits.map((m,i)=>`
        <div class="mit-row ${m.done?"done":""}">
          <button class="mit-check" data-action="mit-toggle" data-v="${i}" aria-label="Mark top ${i+1} done">${m.done?UI_I.check:""}</button>
          <input class="input mit-input" data-mit="${i}" value="${esc(m.text)}" placeholder="Top ${i+1} this week…" aria-label="This week's top ${i+1}">
        </div>`).join("")}
      </div>
      <div class="intention-field">
        <label class="sub" for="wpIntention">${UI_I.target} Weekly intention <span class="faint">— one sentence, present tense</span></label>
        <input class="input" id="wpIntention" data-wp="intention" value="${esc(wp.intention)}" placeholder="e.g. I make steady progress on my thesis every morning…">
      </div>
      <div class="ifthen-block">
        <div class="sub" style="margin:.6rem 0 .4rem">${UI_I.zap} If-then plans <span class="faint">— triggers that double follow-through</span></div>
        ${wp.ifThens.map((p,i)=>`
        <div class="ifthen-row">
          <span class="ifthen-if">If</span>
          <input class="input" data-ifthen="${i}:iff" value="${esc(p.iff)}" placeholder="it's 9 AM…" aria-label="If condition ${i+1}">
          <span class="ifthen-then">then</span>
          <input class="input" data-ifthen="${i}:then" value="${esc(p.then)}" placeholder="I open my research notes" aria-label="Then action ${i+1}">
          <button class="btn btn-ghost btn-xs" data-action="ifthen-del" data-v="${i}" aria-label="Remove plan">${UI_I.x}</button>
        </div>`).join("")}
        <button class="btn btn-ghost btn-sm" data-action="ifthen-add">${UI_I.plus} Add if-then plan</button>
      </div>
    </div>
    <div class="card intention-card">
      <div class="intention-head">
        <div><div class="eyebrow accent">${UI_I.sunrise} This month</div>
        <h3 class="font-display" style="margin:.2rem 0">${esc(monthLabel())}</h3>
        <div class="sub">${goalDone}/3 outcomes complete</div></div>
      </div>
      <div class="intention-field">
        <label class="sub" for="mpTheme">${UI_I.moon} Monthly theme <span class="faint">— one word that guides everything</span></label>
        <input class="input theme-input" id="mpTheme" data-mp="theme" value="${esc(mp.theme)}" placeholder="e.g. Deep Focus">
      </div>
      <div class="sub" style="margin:.6rem 0 .4rem">${UI_I.target} 3 monthly outcomes</div>
      <div class="mit-list">
        ${mp.goals.map((g,i)=>`
        <div class="mit-row ${g.done?"done":""}">
          <button class="mit-check" data-action="mgoal-toggle" data-v="${i}" aria-label="Toggle goal ${i+1}">${g.done?UI_I.check:""}</button>
          <input class="input mit-input" data-mgoal="${i}" value="${esc(g.text)}" placeholder="Monthly outcome ${i+1}…" aria-label="Monthly goal ${i+1}">
        </div>`).join("")}
      </div>
      <div class="month-progress">
        <div class="mp-bar"><i style="width:${Math.round(new Date().getDate()/new Date(new Date().getFullYear(),new Date().getMonth()+1,0).getDate()*100)}%"></i></div>
        <div class="sub faint">Month elapsed</div>
      </div>
    </div>
  </div>
`;
}
/* One-line week summary on the Planner; the full weekly and monthly cards open under Edit. */
let plIntentOpen=false;
document.addEventListener("toggle",e=>{if(e.target&&e.target.id==="plIntent")plIntentOpen=e.target.open;},true);
function weekLineHTML(){
  ensurePlanRollover();
  const wp=S.weeklyPlan,mp=S.monthlyPlan;
  const mitDone=wp.mits.filter(m=>m.done&&m.text).length;
  const focus=(wp.intention||"").trim()||(mp.theme||"").trim();
  return `<details class="card pl-intent-line" id="plIntent"${plIntentOpen?" open":""}>
    <summary><span class="pl-intent-txt"><b>This week's top 3:</b> ${mitDone} of 3 done${focus?` · ${esc(focus)}`:` · <span class="faint">no intention set</span>`}</span><span class="pl-intent-edit">Edit</span></summary>
    <div class="pl-intent-body">${intentionCardsHTML()}</div>
  </details>`;
}
function psychTipHTML(){
  const tip=PSYCH_TIPS[psychTipIdx()];
  return `<div class="card psych-tip-card">
    <div class="psych-tip-head"><span class="eyebrow accent">${UI_I.brain} Psychology tip</span><span class="sub faint">changes daily</span></div>
    <div class="psych-tip-title font-display">“${esc(tip[0])}”</div>
    <p class="sub" style="margin:.4rem 0 0">${esc(tip[1])}</p>
  </div>`;
}
function viewPlanner(){
  const t=dayKey(),blocks=planDate();
  const nowMin=new Date().getHours()*60+new Date().getMinutes();
  let hours="";for(let h=0;h<24;h++)hours+=`<div class="tl-hour${h<8||h>=18?" off":""}" style="height:${HOUR_H}px"><span>${h%12||12} ${h>=12?"PM":"AM"}</span></div>`;
  const modeSeg=`<div class="seg" role="group" aria-label="Planner view">${["day","week","agenda"].map(m=>`<button data-action="pl-mode" data-v="${m}" class="${plannerMode===m?"sel":""}" aria-pressed="${plannerMode===m}">${m[0].toUpperCase()+m.slice(1)}</button>`).join("")}</div>`;
  const zoomSeg=`<div class="seg" role="group" aria-label="Timeline zoom">${Object.keys(ZOOMS).map(z=>`<button data-action="pl-zoom" data-v="${z}" class="${plannerZoom===z?"sel":""}" aria-pressed="${plannerZoom===z}" title="Timeline zoom: ${z}">${z[0].toUpperCase()+z.slice(1)}</button>`).join("")}</div>`;
  let main="";
  if(plannerMode==="week")main=plannerWeekHTML(blocks);
  else if(plannerMode==="agenda")main=plannerAgendaHTML(blocks);
  else{
    const bl=plannerBlocks(blocks);
    main=`<div class="card">
      <div class="plan-col-head tl-card-head"><h3 class="font-display">${UI_I.clock} Plan vs Actual</h3><span class="sub" id="tlCount"></span>
        <span class="tl-card-tools">${zoomSeg}<button class="btn btn-sm" data-action="tl-now" title="Jump to now">${UI_I.focus} Now</button></span></div>
      <div id="pvaSummary">${pvaSummaryHTML(blocks)}</div>
      <div class="tl-heads" aria-hidden="true"><span class="p">Plan</span><span class="a">Actual</span></div>
      <div class="timeline" id="tl" role="list" aria-label="24 hour timeline, plan on the left, what actually happened on the right">${hours}
        <div class="tl-workhours" style="top:${9*HOUR_H}px;height:${8*HOUR_H}px" aria-hidden="true"></div>
        ${blocks===t?`<div class="tl-now" style="top:${nowMin/60*HOUR_H}px" aria-hidden="true"><span class="tl-now-t mono">${minFmt(nowMin)}</span></div>`:""}
        <div id="tlBlocks">${tlInnerHTML(blocks)}</div>
      </div>
      <p class="sub" style="margin-top:.7rem;color:var(--faint);font-size:.78rem">Plan on the left; on the right, your focus sessions at the times they ran (striped when not on the plan) and times you recorded when closing a block. Drag a planned block to move it in 15-minute steps.</p>
    </div>
    <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3 class="font-display">Variance review</h3><span class="sub">Block by block</span></div><div id="pvaReview">${pvaReviewHTML(blocks)}</div></div>`;
  }
  setHTML("#view",`
  ${viewHead(`Planner`,`Plan with intent · execute with focus.`)}
  <div class="pl-toolbar" role="toolbar" aria-label="Planner">
    <div class="pl-zone pl-zone-date">
      <button class="btn btn-sm" data-action="tl-prev" aria-label="Previous day">←</button>
      <button class="btn btn-sm" data-action="tl-today">${blocks===t?"Today":fmtD(blocks)}</button>
      <button class="btn btn-sm" data-action="tl-next" aria-label="Next day">→</button>
    </div>
    <div class="pl-zone pl-zone-mode">${modeSeg}</div>
    <div class="pl-zone pl-zone-act">
      <span class="menu-wrap"><button class="btn btn-sm" id="plPlanBtn" data-menu aria-haspopup="menu" aria-expanded="false" aria-controls="plPlanMenu">Plan ▾</button>
        <div class="menu" id="plPlanMenu" role="menu" hidden>
          <button class="menu-item" role="menuitem" data-action="pd-open-plan">Plan my day</button>
          ${blocks===t?`<button class="menu-item" role="menuitem" data-action="rp-open">Replan rest of today</button>`:""}
          <button class="menu-item" role="menuitem" data-action="plan-from-tasks">Plan from tasks</button>
          <button class="menu-item" role="menuitem" data-action="move-unfinished">Move unfinished to tomorrow</button>
        </div></span>
      <button class="btn btn-primary btn-sm" data-action="add-block">${UI_I.plus} Add block</button>
    </div>
  </div>
  ${gaPlannerHTML(blocks)}
  ${(()=>{const o=oneThing(blocks);return o?`<div class="card pl-one" style="margin-top:1rem"><span class="sub">${blocks===t?"Today's one thing":"One thing for "+fmtD(blocks)}</span> <b>${esc(o.title)}</b>${o.done?" ✓":""}<button class="btn btn-ghost btn-xs" data-action="one-set" data-d="${blocks}">Change</button></div>`:`<div class="card pl-one" style="margin-top:1rem"><span class="sub">${blocks===t?"Today's one thing":"One thing for "+fmtD(blocks)}</span> <span class="faint">not named yet</span><button class="btn btn-ghost btn-xs" data-action="one-set" data-d="${blocks}">Name it</button></div>`;})()}
  <div class="plan-grid" style="margin-top:1rem">
    <div>${main}</div>
    <div id="execCol" style="display:flex;flex-direction:column;gap:1rem">${execColHTML()}</div>
  </div>
  <div style="margin-top:1rem">${weekLineHTML()}</div>`);
  const n=plannerBlocks(blocks).length;const c=$("#tlCount");if(c)c.textContent=n+" blocks · drag to reschedule";
  /* Senior touch: auto-scroll the day timeline to the relevant window (2h before now, clamped to morning). */
  if(plannerMode==="day"){const tl=document.getElementById("tl");
    if(tl){const nh=new Date().getHours();const target=Math.min(Math.max(nh-2,6),15);
      requestAnimationFrame(()=>{tl.scrollTop=target*HOUR_H;});}}
}

/* ---------- tasks / habits / research / notes ---------- */
let taskFilter="open";
function viewTasks(){
  const open=S.tasks.filter(x=>!x.done).length;
  setHTML("#view",`
  ${viewHead(`Tasks`,`${open} open · ${S.tasks.length-open} completed`,
    `<button class="btn btn-primary" data-action="add-task">${UI_I.plus} New task</button>`)}
  <div id="taskTop">${topTasksHTML()}</div>
  <div class="search-row"><div class="seg" role="group" aria-label="Task filter">${["open","all","done"].map(f=>`<button data-action="task-filter" data-v="${f}" class="${taskFilter===f?"sel":""}" aria-pressed="${taskFilter===f}">${f[0].toUpperCase()+f.slice(1)}</button>`).join("")}</div></div>
  <div id="taskList">${tasksListHTML()}</div>`);
}
function viewHabits(){
  const doneToday=S.habits.filter(h=>h.history&&h.history[dayKey()]).length;
  setHTML("#view",`
  ${viewHead(`Habits`,`${doneToday}/${S.habits.length} done today · targets: deep work ${S.deepWorkTarget} min/day · study ${S.studyTarget} min/day`,
    `<button class="btn" data-action="rest-today" aria-pressed="${isRestDay(dayKey())}" title="A rest day never breaks a streak">${isRestDay(dayKey())?"Rest day today ✓":"Take today as a rest day"}</button><button class="btn btn-primary" data-action="add-habit">${UI_I.plus} New habit</button>`)}
  <div class="grid g2" id="habitGrid">${S.habits.map(habitCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.focus,"No habits yet.")}</div>`}</div>
  <div class="mt-4">${habitYearHTML()}</div>`);
  hyScrollToNewest();
}
/* The year map is wider than a phone: start it at this week, not last January. */
function hyScrollToNewest(){
  requestAnimationFrame(()=>{const g=document.querySelector(".hy-scroll")||(document.querySelector(".hy-grid")||{}).parentElement;
    if(g&&g.scrollWidth>g.clientWidth)g.scrollLeft=g.scrollWidth;});
}
const RES_TABS=[["projects","Projects"],["calculations","Calculations"],["manuscripts","Manuscripts"]];
function resTabsHTML(){
  return `<div class="seg" role="tablist" aria-label="Research workspace" style="margin-bottom:1rem">${RES_TABS.map(([id,label])=>`<button role="tab" aria-selected="${researchTab===id}" class="${researchTab===id?"sel":""}" data-action="res-tab" data-v="${id}">${label}</button>`).join("")}</div>`;
}
function viewResearch(){
  const acts=researchTab==="projects"?`<button class="btn btn-primary" data-action="add-project">${UI_I.plus} New research project</button>`
    :researchTab==="calculations"?`<button class="btn btn-primary btn-sm" data-action="add-calcrun">${UI_I.plus} Run</button>`
    :`<button class="btn btn-primary btn-sm" data-action="add-manuscript">${UI_I.plus} Manuscript</button>`;
  let body="";
  if(researchTab==="projects"){
    body=`<div class="grid g3" id="projGrid">${S.projects.map(projectCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.atom,"No research projects yet. Add one to link its runs, papers and manuscripts.",`<button class="btn btn-primary btn-sm" data-action="add-project">${UI_I.plus} New project</button>`)}</div>`}</div>`;
  }else if(researchTab==="calculations"){
    body=`<div class="card"><div class="plan-col-head"><h3>Convergence matrix</h3>
      <label class="sub" for="convProj">Project <select class="input" id="convProj" data-set="convProject" style="width:auto;display:inline-block;padding:.3rem .6rem">${S.projects.map(p=>`<option value="${p.id}"${(convProject||(S.projects[0]||{}).id)===p.id?" selected":""}>${esc(p.title)}</option>`).join("")}</select></label></div>
      <div id="convMatrix">${convMatrixHTML()}</div></div>
    <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Calculation run log</h3>
      <div class="seg" role="group" aria-label="Run filter">${["all","queued","running","converged","failed"].map(f=>`<button data-action="run-filter" data-v="${f}" class="${runFilter===f?"sel":""}" aria-pressed="${runFilter===f}">${f[0].toUpperCase()+f.slice(1)}</button>`).join("")}</div></div>
      <div id="runList">${runListHTML()}</div></div>`;
  }else{
    body=`<div class="card"><div class="plan-col-head"><h3>Manuscript pipeline</h3><span class="sub">idea → published</span></div>
      <div id="msPipe">${msPipeHTML()}</div>
      <p class="hint" style="margin-top:.6rem">Papers you read live in the <a href="#" data-route="resources/papers" style="color:var(--accent)">Resource Hub</a>.</p></div>`;
  }
  setHTML("#view",`
  ${viewHead(researchTab==="calculations"?`Calculations`:researchTab==="manuscripts"?`Manuscripts`:`Projects`,`${S.projects.length} projects · ${S.calcRuns.length} runs · ${S.manuscripts.length} manuscripts`,acts)}
  ${body}`);
}
function viewLab(){researchTab="calculations";viewResearch();}
function viewNotes(){
  setHTML("#view",`
  ${viewHead(`Concept Notes`,`${S.notes.length} note${S.notes.length===1?"":"s"}. Write each idea until it’s obvious.`,
    `<button class="btn btn-primary" data-action="add-note">${UI_I.plus} New note</button>`)}
  <div class="search-row lx-search"><input class="input" id="noteSearch" type="search" placeholder="Search titles, text and tags" value="${esc(noteQuery)}" aria-label="Search notes"/>
  <div class="seg" role="group" aria-label="Note type">${["all",...NOTE_TYPES].filter(f=>f==="all"||S.notes.some(n=>(n.type||"concept")===f)||noteTypeFilter===f).map(f=>{const c=f==="all"?S.notes.length:S.notes.filter(n=>(n.type||"concept")===f).length;return `<button data-action="note-type" data-v="${f}" class="${noteTypeFilter===f?"sel":""}" aria-pressed="${noteTypeFilter===f}">${f[0].toUpperCase()+f.slice(1)}<span class="lx-count">${c}</span></button>`;}).join("")}</div></div>
  <div class="grid g3" id="noteGrid">${S.notes.map(noteCardHTML).join("")}</div>
  <div class="card" id="noteEmpty" style="display:none;margin-top:1rem">${emptyHTML(UI_I.pen,"No notes match.")}</div>`);
  filterNotes();
}
/* ---------- journal / review ---------- */
const FACES=["😞","😐","🙂","😄","🤩"];
function journalPastHTML(){
  const t=dayKey();
  const past=S.journalEntries.filter(j=>j.date!==t).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12);
  return past.map(j=>`<div class="row-item" style="align-items:flex-start"><div style="font-size:1.4rem" aria-hidden="true">${FACES[(j.mood||3)-1]}</div><div class="t"><b>${fmtDT(j.date)}</b><small style="white-space:normal;display:block;margin-top:.25rem;line-height:1.5">${esc(j.accomplished||"—")}</small></div><button class="icon-btn danger" data-action="del-journal" data-id="${j.id}" title="Delete entry" aria-label="Delete entry">${UI_I.trash}</button></div>`).join("")
    ||emptyHTML(UI_I.quote,"No past entries yet.");
}
function viewJournal(){
  const t=dayKey();
  const e=S.journalEntries.find(j=>j.date===t)||{mood:4,accomplished:"",well:"",lessons:""};
  setHTML("#view",`
  ${viewHead(`Journal`,`${fmtDT(t)} · honest beats impressive.`)}
  <div class="grid g2">
    <div class="card"><h3>Today's entry</h3>
      <label class="f" id="jMoodLabel">Mood (1–5)</label><div class="mood-row" id="jMood" role="group" aria-labelledby="jMoodLabel">${[1,2,3,4,5].map(i=>`<button type="button" class="mood-btn ${e.mood===i?"sel":""}" data-action="journal-mood" data-v="${i}" aria-pressed="${e.mood===i}" aria-label="Mood ${i} of 5">${FACES[i-1]}</button>`).join("")}</div>
      <label class="f" for="jAcc">What did you accomplish?</label><textarea class="input" id="jAcc" rows="3" placeholder="Concrete wins…">${esc(e.accomplished)}</textarea>
      <label class="f" for="jWell">What went well today?</label><textarea class="input" id="jWell" rows="3" placeholder="…">${esc(e.well)}</textarea>
      <label class="f" for="jLes">Lessons learned</label><textarea class="input" id="jLes" rows="3" placeholder="…">${esc(e.lessons)}</textarea>
      <button class="btn btn-primary mt-4" data-action="save-journal">Save entry</button>
    </div>
    <div class="card"><h3>Past entries</h3><div id="journalPast" class="mt-3 scroll-box">${journalPastHTML()}</div></div>
  </div>`);
}
function reviewPastHTML(){
  const ws=mondayOf();
  const past=S.weeklyReviews.filter(x=>x.weekStart!==ws).sort((a,b)=>b.weekStart.localeCompare(a.weekStart)).slice(0,8);
  return past.map(x=>`<div class="row-item" style="align-items:flex-start"><div class="t"><b>Week of ${fmtD(x.weekStart)}</b><small style="white-space:normal;display:block;margin-top:.25rem;line-height:1.5"><b style="color:var(--text)">Plan was:</b> ${esc(x.nextWeek||"—")}</small></div></div>`).join("")
    ||emptyHTML(UI_I.history,"No past reviews yet.");
}
function viewReview(){
  const ws=mondayOf();
  const r=S.weeklyReviews.find(x=>x.weekStart===ws)||{wentWell:"",improve:"",nextWeek:""};
  setHTML("#view",`
  ${viewHead(`Weekly review`,`Week starting (Monday) · ${fmtD(ws)}`)}
  ${wrStepsHTML()}
  <div class="grid g2">
    <div class="card"><h3>This week's review</h3>
      <label class="f" for="rWell">What went well?</label><textarea class="input" id="rWell" rows="3">${esc(r.wentWell)}</textarea>
      <label class="f" for="rImp">What to improve?</label><textarea class="input" id="rImp" rows="3">${esc(r.improve)}</textarea>
      <label class="f" for="rNext">Next week plan</label><textarea class="input" id="rNext" rows="4" placeholder="What should next week's top 3 be?">${esc(r.nextWeek)}</textarea>
      <button class="btn btn-primary mt-4" data-action="save-review">Save review</button>
    </div>
    <div class="card q-card"><h3>${UI_I.atom} Quantum prompts</h3>
      <ol class="sub prompt-list">
      ${Q_WEEKLY_PROMPTS.map(p=>`<li>${esc(p)}</li>`).join("")}</ol>
      <label class="f" for="rQuantum">Quantum week</label><textarea class="input" id="rQuantum" rows="4" placeholder="Answer the prompts above…">${esc(r.quantum||"")}</textarea>
    </div>
  </div>
  <h3 class="sec-h">How the weeks went</h3>
  ${reviewPeriodsHTML()}
  <div class="grid g2 mt-4">
    <div class="card"><h3>Past reviews</h3><div id="reviewPast" class="mt-3 scroll-box">${reviewPastHTML()}</div></div>
    <div>${psychTipHTML()}</div>
  </div>`);
}
/* ---------- goals / library ---------- */
function viewGoals(){
  setHTML("#view",`
  ${viewHead(`Goals`,`${S.goals.filter(g=>!g.done).length} active goals · name the next action.`,
    `<button class="btn btn-primary" data-action="add-goal">${UI_I.plus} New goal</button>`)}
  <div class="grid g2" id="goalGrid">${S.goals.map(goalCardHTML).join("")||`<div class="card">${emptyHTML(UI_I.target,"No goals yet. A goal with a next action turns into progress.",`<button class="btn btn-primary btn-sm" data-action="add-goal">${UI_I.plus} New goal</button>`)}</div>`}</div>`);
}
let bookFilter="all";
const RES_HUB_TABS=[["books","Books"],["papers","Papers"],["reading","Reading"],["watching","Watching"]];
let resTabPicked=false;
function viewResources(){
  const counts={books:S.books.length,papers:S.papers.length,
    reading:S.resources.filter(r=>r.kind==="reading").length,watching:S.resources.filter(r=>r.kind==="watching").length};
  if(!resTabPicked&&!counts[resTab]){const f=RES_HUB_TABS.find(([id])=>counts[id]);if(f)resTab=f[0];}
  let body="",acts="";
  if(resTab==="books"){
    acts=`<button class="btn btn-primary" data-action="add-book">${UI_I.plus} Add book</button>`;
    body=`<div class="search-row"><div class="seg" role="group" aria-label="Book filter">${["all","reading","queued","done"].map(f=>`<button data-action="book-filter" data-v="${f}" class="${bookFilter===f?"sel":""}" aria-pressed="${bookFilter===f}">${f[0].toUpperCase()+f.slice(1)}</button>`).join("")}</div></div>
    <div class="grid g3" id="bookGrid">${bookListHTML()}</div>`;
  }else if(resTab==="papers"){
    acts=`<button class="btn btn-primary" data-action="add-paper">${UI_I.plus} Add paper</button>`;
    body=`<div class="card"><div class="plan-col-head"><h3>Literature matrix</h3>
      <div class="seg" role="group" aria-label="Paper filter">${["all","to-read","reading","read"].map(f=>`<button data-action="paper-filter" data-v="${f}" class="${paperFilter===f?"sel":""}" aria-pressed="${paperFilter===f}">${f.replace("-"," ")}</button>`).join("")}</div></div>
      <div id="paperList">${paperListHTML()}</div></div>`;
  }else{
    resFilter=resTab;
    acts=`<button class="btn btn-primary" data-action="add-resource">${UI_I.plus} Add ${resTab}</button>`;
    body=`<div class="card"><div class="plan-col-head"><h3>${resTab==="watching"?"To watch":"To read"}</h3><span class="sub">${resTab==="watching"?"Lectures, talks and videos":"Articles, chapters and lecture notes"}</span></div><div id="resList">${resListHTML()}</div></div>`;
  }
  setHTML("#view",`
  ${viewHead(`Resource Hub`,`Books, papers, articles and videos on one shelf.`,acts)}
  <div class="seg" role="tablist" aria-label="Resource hub" style="margin-bottom:1rem">${RES_HUB_TABS.map(([id,label])=>`<button role="tab" aria-selected="${resTab===id}" class="${resTab===id?"sel":""}" data-action="res-hub-tab" data-v="${id}">${label}<span class="lx-count">${counts[id]}</span></button>`).join("")}</div>
  ${body}`);
}
function viewLibrary(){resTab="books";resTabPicked=true;viewResources();}
/* ---------- analytics ---------- */
let analyticsRange=30;
function analyticsCSV(){
  const t=scoreTrend(analyticsRange);
  const rows=["date,alignment",...t.labels.map((l,i)=>`${l},${t.vals[i]==null?"":t.vals[i]}`)];
  const blob=new Blob([rows.join("\n")],{type:"text/csv"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="habitus-alignment-"+dayKey()+".csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("CSV exported");
}
function viewAnalytics(){
  const prev=scoreTrend(analyticsRange*2);
  const cur=prev.vals.slice(analyticsRange),old=prev.vals.slice(0,analyticsRange);
  const avg=a=>{const v=a.filter(x=>x!=null);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null;};
  const cA=avg(cur),oA=avg(old);
  const delta=(cA!=null&&oA!=null)?Math.round(cA-oA):null;
  const planning=routeParam==="planning";
  const rangeSeg=`<div class="seg" role="group" aria-label="Date range">${[7,14,30,90].map(n=>`<button data-action="an-range" data-v="${n}" class="${analyticsRange===n?"sel":""}" aria-pressed="${analyticsRange===n}">${n}d</button>`).join("")}</div>
     <button class="btn btn-sm" data-action="an-csv">${UI_I.download} CSV</button>`;
  const overview=`
  <div class="grid g2" style="margin-bottom:1rem">
    <div class="card"><div class="plan-col-head"><h3>Alignment Trend</h3><span class="sub">${delta==null?"":(delta>=0?"+":"")+delta+" vs prior "+analyticsRange+"d"}</span></div>
    <div class="sub">Last ${analyticsRange} days · <button class="btn btn-ghost btn-xs" data-action="score-formula">formula</button></div>
    <canvas class="chart" data-chart="trend" data-n="${analyticsRange}" role="img" aria-label="Alignment trend, ${analyticsRange} days"></canvas></div>
    <div class="card"><h3>Balance Index across Domains</h3><div class="sub">How evenly focus spreads · <b class="mono" id="balanceIdx" style="color:var(--accent);font-size:1.1rem">–</b></div><canvas class="chart" data-chart="balance" role="img" aria-label="Balance across domains"></canvas></div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>Subject Momentum</h3><div class="sub">Avg min/day · 7d</div><canvas class="chart" data-chart="momentum" role="img" aria-label="Subject momentum"></canvas></div>
    <div class="card"><h3>Task Efficiency</h3><div class="sub">Completed ÷ created · 14d</div><canvas class="chart" data-chart="eff" role="img" aria-label="Task efficiency"></canvas></div>
  </div>`;
  const planHTML=`
  <div class="grid g2" style="margin-bottom:1rem">
    <div class="card"><h3>Plan Adherence</h3><div class="sub">Blocks done ÷ planned · 14d</div><canvas class="chart" data-chart="adherence" role="img" aria-label="Plan adherence"></canvas></div>
    <div class="card"><h3>Plan vs Actual hours</h3><div class="sub">Last 7 days · planned vs executed block time</div><canvas class="chart" data-chart="planactual" role="img" aria-label="Planned versus actual hours"></canvas></div>
  </div>
  <div class="card"><h3>Variance insights</h3><div class="sub">Last 30 days · completed blocks with actuals</div><div id="varInsights">${varianceInsightsHTML()}</div></div>
  ${calAnalyticsHTML()}`;
  setHTML("#view",`
  ${viewHead(planning?`Plan<span class="grad">ning</span>`:`Analy<span class="grad">tics</span>`,planning?`How your plans compare with what happened.`:`What gets measured gets managed.`,planning?"":rangeSeg)}
  ${insTabsHTML()}
  ${planning?planHTML:overview}`);
  const m=subjectMinutes(7),bi=$("#balanceIdx");
  const rows=Object.entries(m).sort((a,b)=>b[1]-a[1]);
  if(bi&&rows.length){const vs=rows.map(r=>r[1]),mean=vs.reduce((a,b)=>a+b,0)/vs.length,dev=vs.reduce((a,v)=>a+Math.abs(v-mean),0)/vs.length;
    bi.textContent=Math.max(0,Math.round(100*(1-dev/(mean||1))));}
}
/* ---------- settings ---------- */
const PRESETS=[
  {id:"cockpit",name:"Calm Cockpit",desc:"Minimal motion, soft gradients",css:"linear-gradient(135deg,#0b0e17,#232a4a)"},
  {id:"zen",name:"Zen Analytical",desc:"Simple, clean visuals",css:"linear-gradient(135deg,#ffffff,#d7e0f2)"},
  {id:"lab",name:"High-Energy Lab",desc:"Stronger glow, dynamic charts",css:"linear-gradient(135deg,#07040f,#0e3a52)"}
];
const OB_ROLES=["Physics researcher","Quantum Computing Learner","Content Creator"];
const OB_AREAS=["DFT / CASTEP","Quantum Computing","GRE Physics","Content Production"];
const OB_PERIODS=["Morning","Afternoon","Evening","Late Night"];
/* Settings is long: a row of jump links keeps every section one tap away */
const SET_SECTIONS=[["look","Appearance"],["profile","Profile and targets"],["planner","Planner"],["clock","Clock"],["quantum","Quantum"],["reminders","Reminders"],["diag","Diagnostics"],["sync","Account and sync"],["data","Your data"],["trash","Trash"],["danger","Danger zone"]];
function viewSettings(){
  const t=S.theme,w=S.scoreWeights;
  const allRoles=[...new Set([...OB_ROLES,...S.roles])],allAreas=[...new Set([...OB_AREAS,...S.focusAreas])];
  const seg=(name,opts,cur)=>`<div class="seg" role="group" aria-label="${name}">${opts.map(([v,l])=>`<button data-action="${name}" data-v="${v}" class="${cur===v?"sel":""}" aria-pressed="${cur===v}">${l}</button>`).join("")}</div>`;
  setHTML("#view",`
  ${viewHead(`Settings`,`Appearance, targets, reminders and your data. Changes save on this device as you make them.`,
    `<button class="btn btn-ghost btn-sm" data-action="re-onboard">⟳ Re-run "Judge Me" setup</button><button class="btn btn-ghost btn-sm" data-action="theme-reset">${UI_I.history} Reset theme</button>`)}
  <nav class="set-index" aria-label="Settings sections">${SET_SECTIONS.map(([id,l])=>`<button type="button" class="chip" data-action="set-jump" data-v="${id}">${l}</button>`).join("")}</nav>
  <div class="grid g2" id="setAnchor-look">
    <div class="card"><h3>Theme preset</h3><div class="grid g3" style="margin-top:.7rem" role="group" aria-label="Theme preset">
      ${PRESETS.map(p=>`<button class="theme-opt ${t.preset===p.id?"sel":""}" data-action="set-preset" data-v="${p.id}" aria-pressed="${t.preset===p.id}"><div class="theme-prev" style="background:${p.css}"></div><div class="nm font-display">${p.name}</div><div class="ds">${p.desc}</div></button>`).join("")}
    </div>
      <h3 class="set-sub">Accent color</h3>
      <div class="swatches" role="group" aria-label="Accent color">${ACCENTS.map(a=>`<button class="swatch ${t.accent.toLowerCase()===a?"sel":""}" style="background:${a}" data-action="set-accent" data-v="${a}" aria-pressed="${t.accent.toLowerCase()===a}" aria-label="Accent ${a}"></button>`).join("")}
      <div class="swatch" style="background:conic-gradient(#f55,#ff5,#5f5,#5ff,#55f,#f5f,#f55)" title="Custom color"><input type="color" data-set="accentCustom" value="${esc(t.accent)}" aria-label="Custom accent color"/></div></div>
      <h3 class="set-sub">Background</h3>
      ${seg("set-bgfx",[["aurora","Aurora"],["dots","Dots"],["grid","Grid"],["none","Minimal"]],t.bgfx)}
    </div>
    <div class="card"><h3>Typography & layout</h3>
      <label class="f" for="setRadius">Corner roundness</label><div class="slider-row"><input type="range" id="setRadius" data-set="radius" min="6" max="26" value="${t.radius}"/><output id="radiusOut" class="mono">${t.radius}px</output></div>
      <label class="f" for="setFont">Text size</label><div class="slider-row"><input type="range" id="setFont" data-set="fontScale" min="88" max="118" value="${t.fontScale}"/><output id="fontOut" class="mono">${t.fontScale}%</output></div>
      <label class="f">Density</label>${seg("set-density",[["comfortable","Comfortable"],["compact","Compact"],["auto","Auto"]],t.density)}
      <p class="hint" style="margin-top:.3rem">Auto uses the compact layout on phones and narrow screens.</p>
      <div style="margin-top:.8rem"><label class="f">Sidebar</label>${seg("set-nav",[["full","Full"],["icons","Icons only"]],t.nav)}</div>
      <div style="margin-top:.8rem"><label class="f">Motion</label>${seg("set-motion",[["full","Full"],["reduced","Reduced"],["none","None"]],S.motion||"full")}
      <p class="hint" style="margin-top:.35rem">Reduced respects your system's reduced-motion preference too.</p></div>
    </div>
  </div>
  <div class="grid g2" id="setAnchor-profile" style="margin-top:1rem">
    <div class="card"><h3>Identity</h3>
      <label class="f" for="setIdentity">I am…</label><input class="input" id="setIdentity" data-set="identity" value="${esc(S.identity)}" placeholder="e.g. I am a disciplined researcher"/>
      <label class="f">Roles</label><div class="chips" role="group" aria-label="Roles">${allRoles.map(r=>`<button class="chip ${S.roles.includes(r)?"sel":""}" data-action="toggle-role" data-v="${esc(r)}" aria-pressed="${S.roles.includes(r)}">${esc(r)}</button>`).join("")}</div>
      <div style="display:flex;gap:.5rem;margin-top:.5rem"><input class="input" id="roleNew" placeholder="Add custom role…" aria-label="Add custom role"/><button class="btn btn-sm" data-action="role-add">Add</button></div>
      <label class="f">Focus areas</label><div class="chips" role="group" aria-label="Focus areas">${allAreas.map(a=>`<button class="chip ${S.focusAreas.includes(a)?"sel":""}" data-action="toggle-area" data-v="${esc(a)}" aria-pressed="${S.focusAreas.includes(a)}">${esc(a)}</button>`).join("")}</div>
      <div style="display:flex;gap:.5rem;margin-top:.5rem"><input class="input" id="areaNew" placeholder="Add focus area…" aria-label="Add focus area"/><button class="btn btn-sm" data-action="area-add">Add</button></div>
      <label class="f">Preferred study period</label>${seg("set-period",OB_PERIODS.map(p=>[p,p]),S.preferredStudy)}
    </div>
    <div class="card"><h3>Targets</h3>
      <label class="f" for="setDeep">Deep work target · minutes / day</label><div class="slider-row"><input type="range" id="setDeep" data-set="deepWorkTarget" min="15" max="300" step="15" value="${S.deepWorkTarget}"/><output id="deepOut" class="mono">${S.deepWorkTarget}</output></div>
      <label class="f" for="setStudy">Study target · minutes / day</label><div class="slider-row"><input type="range" id="setStudy" data-set="studyTarget" min="15" max="300" step="15" value="${S.studyTarget}"/><output id="studyOut" class="mono">${S.studyTarget}</output></div>
      <label class="f" for="setWater">Water target · glasses</label><div class="slider-row"><input type="range" id="setWater" data-set="waterTarget" min="2" max="16" value="${S.waterTarget}"/><output id="waterOut" class="mono">${S.waterTarget}</output></div>
      <div style="margin-top:1.2rem"><h3>Daily Alignment Tuning</h3>
      <label class="checkline"><input type="checkbox" data-set="showScore" ${S.showScore?"checked":""}/> Show overall daily alignment</label>
      <label class="checkline"><input type="checkbox" data-set="showQuote" ${S.showQuote!==false?"checked":""}/> Show a physicist's quote on Today</label>
      <div class="sub" style="margin:.25rem 0 .4rem">Components with no applicable data are excluded — shown as "No data", never counted as 0%. Set a weight to 0 to remove a component. <a href="#" data-action="score-formula" style="color:var(--accent)">How is this computed?</a></div>
      ${["execution","focus","learning","wellbeing"].map(k=>`<label class="f" for="setW_${k}" style="text-transform:capitalize">${k} weight</label><div class="slider-row"><input type="range" id="setW_${k}" data-set="weight" data-k="${k}" min="0" max="60" value="${w[k]??20}"/><output id="wOut_${k}" class="mono">${w[k]??20}</output></div>`).join("")}
      </div>
    </div>
  </div>
  <div id="setAnchor-planner">${pdSettingsHTML()}</div>
  <div class="card" id="setAnchor-clock" style="margin-top:1rem"><h3>${UI_I.clock} My Clock</h3>
    <div class="sub" style="margin-bottom:.6rem">Appearance, sound, format and animation. <button class="btn btn-ghost btn-xs" data-action="fc-open" data-v="clock">Open clock →</button></div>
    <div id="clockSettings">${fcSettingsHTML()}</div>
  </div>
  <div class="card q-card" id="setAnchor-quantum" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.atom} Quantum Computing</h3><button class="btn btn-ghost btn-xs" data-route="learn/quantum">Workspace →</button></div>
    ${qSettingsHTML()}
  </div>
  <div id="setAnchor-reminders">${premiumSettingsHTML()}</div>
  <div class="card" id="setAnchor-diag" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.search} Diagnostics</h3>
    <div style="display:flex;gap:.4rem;flex-wrap:wrap">
      <button class="btn btn-sm" data-action="diag-scan">Run integrity scan</button>
      <button class="btn btn-sm" data-action="diag-export">Export diagnostics</button>
      <button class="btn btn-sm" data-action="diag-snap">Create snapshot</button>
    </div></div>
    <div id="diagBody">${diagHTML()}</div>
  </div>
  <div id="setAnchor-sync">${cloudAccountHTML()}${cloudSyncHTML()}${cloudDeviceHTML()}${cloudInstallHTML()}</div>
  <div class="card" id="setAnchor-data" style="margin-top:1rem"><h3>Storage health</h3>
    <div class="kv"><span class="k">App build</span><span class="mono">${BUILD}</span></div>
    <div class="kv"><span class="k">Database</span><span class="mono" id="dbStatus">…</span></div>
    <div class="kv"><span class="k">Storage used</span><span class="mono" id="dbUsage">…</span></div>
    <div class="bar" role="progressbar" aria-label="Storage used"><i id="dbUsageBar" style="width:0%"></i></div>
    <div class="kv"><span class="k">Persistent storage</span><span id="dbPersist">…</span></div>
    <div class="kv"><span class="k">Last successful save</span><span class="mono" id="dbSave">…</span></div>
    <div class="kv"><span class="k">Last verified backup</span><span class="mono" id="dbVerified">…</span></div>
    <div class="kv"><span class="k">External backup</span><span class="mono" id="dbExtBackup">…</span></div>
    <div class="kv"><span class="k">Records</span><span class="mono" id="dbCounts">…</span></div>
    <div class="head-actions" style="margin-top:.9rem"><button class="btn btn-sm" data-action="req-persist">Request persistent storage</button><button class="btn btn-sm" data-action="snap-now">${UI_I.camera} Snapshot now</button><button class="btn btn-sm" data-action="db-verify">${UI_I.check} Verify backup</button><button class="btn btn-sm" data-action="db-scan">${UI_I.search} Integrity scan</button></div>
    <p class="hint" id="mirrorNote"></p>
  </div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Snapshots</h3><span class="sub">tiered retention</span></div>
    <div class="field-row" style="margin-bottom:.6rem">${["daily","weekly","monthly","manual"].map(t=>`<div><label class="f" for="ret_${t}" style="text-transform:capitalize">${t} keep</label><input class="input" id="ret_${t}" data-ret="${t}" type="number" min="1" max="60" value="${S.retention[t]}" style="margin-top:.25rem"/></div>`).join("")}</div>
    <div id="snapList"><div class="sub">Loading…</div></div></div>
  <div class="card" id="setAnchor-trash" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.trash} Trash</h3><span class="sub">Empty it from Danger zone below</span></div><div id="trashList">${trashListHTML()}</div></div>
  <div class="card" style="margin-top:1rem"><h3>Your data</h3>
    <p class="sub" style="margin:.4rem 0 .9rem;line-height:1.6">${window.Cloud&&Cloud.enabled
      ?"Synced through your private Cloud Firestore (owner-only). This browser also keeps a local IndexedDB mirror, timer recovery, snapshots and exports."
      :"Everything lives in this browser's IndexedDB — nothing leaves your device."} Imports are validated, and a pre-import snapshot is saved automatically.</p>
    <div class="head-actions"><button class="btn btn-sm" data-action="data-export">${UI_I.download} Export JSON</button><button class="btn btn-sm" data-action="data-import">⤒ Import JSON</button></div>
  </div>
  ${dangerZoneHTML()}`);
  setTimeout(()=>fillDataCards(),60);
}
/* Every step that erases data, in one place at the end of Settings.
   Each one asks again in a dialog that names the step. */
function dangerZoneHTML(){
  const c=window.Cloud,signedIn=!!(c&&c.enabled&&c.user);
  const row=(title,desc,action,label)=>`<div class="dz-row"><div><b>${title}</b><p class="sub">${desc}</p></div><button class="btn btn-sm btn-danger" data-action="${action}">${label}</button></div>`;
  return `<section class="card danger-zone" id="setAnchor-danger" style="margin-top:1rem" aria-labelledby="dzTitle">
    <h3 id="dzTitle">${UI_I.warn} Danger zone</h3>
    <p class="sub" style="margin-bottom:.4rem">These can't be undone. Each one asks you again first.</p>
    ${row("Empty trash","Deletes everything in Trash for good.","trash-empty","Empty trash")}
    ${signedIn?row("Sign out and remove local data","Signs out and erases this device's copy. Your cloud copy stays.","cloud-signout-wipe","Sign out and erase"):""}
    ${c&&c.enabled?row("Remove local offline data","Clears the offline database and caches on this device, then restarts.","cloud-remove-local","Remove local data"):""}
    ${row("Reset all data","Returns to the starter workspace. A snapshot is saved first.","data-reset","Reset all data")}
  </section>`;
}
/* ---------- modal form builders ---------- */
function taskModal(x){
  const isNew=!x||!x.id,orig=isNew?null:x;x=Object.assign({title:"",priority:"med",due:"",estimated:"",top:false,mustWin:false},x||{});
  const wasOne=!!orig&&isOneThingTask(orig);
  openModal(isNew?"New task":"Edit task","Capture it, then execute.",
    field("Title","title",x.title,"e.g. Shankar Ch. 4 problems")+
    `<div class="field-row"><div><label class="f">Priority</label><div class="seg" id="prioSeg" role="group" aria-label="Priority" style="margin-top:.32rem">${[["high",UI_I.zap+" High"],["med","Medium"],["low","Low"]].map(([v,l])=>`<button type="button" data-p="${v}" class="${x.priority===v?"sel":""}" aria-pressed="${x.priority===v}">${l}</button>`).join("")}</div><input type="hidden" name="priority" id="prioVal" value="${x.priority}"/></div>
    <div>${field("Due date","due",x.due,"","date")}</div></div>`+
    field("Estimated minutes","estimated",x.estimated,"45","number")+
    `<div class="field-row"><div><label class="f" for="mTProj">Project</label><select class="input" id="mTProj" name="projectId" style="margin-top:.32rem"><option value="">—</option>${S.projects.map(pr=>`<option value="${pr.id}"${x.projectId===pr.id?" selected":""}>${esc(pr.title)}</option>`).join("")}</select></div>
    <div><label class="f" for="mTGoal">Goal</label><select class="input" id="mTGoal" name="goalId" style="margin-top:.32rem"><option value="">—</option>${S.goals.map(g=>`<option value="${g.id}"${x.goalId===g.id?" selected":""}>${esc(g.title)}</option>`).join("")}</select></div></div>`+
    `<div class="field-row"><div><label class="f">Energy needed</label><div class="seg" id="eSeg" role="group" aria-label="Energy needed" style="margin-top:.32rem">${[["low","Low"],["med","Med"],["high","High"]].map(([vv,ll])=>`<button type="button" data-e="${vv}" class="${(x.energy||"med")===vv?"sel":""}" aria-pressed="${(x.energy||"med")===vv}">${ll}</button>`).join("")}</div><input type="hidden" name="energy" id="eVal" value="${x.energy||"med"}"/></div>
    <div>${field("Actual minutes","actualMin",x.actualMin??"","","number")}</div></div>`+
    `<label class="checkline"><input type="checkbox" name="oneThing" ${wasOne?"checked":""}/> Make this today's one thing</label>
    <label class="checkline"><input type="checkbox" name="evening" ${x.evening?"checked":""}/> Save it for this evening</label>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled task",priority:v.priority,due:v.due,estimated:v.estimated,top:false,
      projectId:v.projectId||null,goalId:v.goalId||null,energy:v.energy||"med",evening:!!v.evening,actualMin:v.actualMin===""||v.actualMin==null?null:clamp(0,10080,+v.actualMin||0)};
      let id=orig?orig.id:uid();
      commit(isNew?"add-task":"edit-task",()=>{if(isNew)S.tasks.unshift(Object.assign({id,done:false,doneDate:"",createdAt:dayKey(),mustWin:false},obj));else Object.assign(orig,obj);
        if(v.oneThing&&!wasOne)oneThingSet(dayKey(),{taskId:id});
        else if(!v.oneThing&&wasOne)oneThingClear(dayKey());});
      Regions.tasks();Regions.dashToday();Regions.dashStats();Regions.dashScore();updateMiniScore();toast(isNew?"Task added":"Task updated");},
    isNew?"Add task":"Save changes",UI_I.check);
  const pseg=$("#prioSeg");
  if(pseg)pseg.addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(!b)return;
    $$("button",pseg).forEach(y=>{y.classList.remove("sel");y.setAttribute("aria-pressed","false");});
    b.classList.add("sel");b.setAttribute("aria-pressed","true");
    const pv=$("#prioVal");if(pv)pv.value=b.dataset.p;});
  const eseg=$("#eSeg");
  if(eseg)eseg.addEventListener("click",e=>{const b=e.target.closest("[data-e]");if(!b)return;
    $$("button",eseg).forEach(y=>{y.classList.remove("sel");y.setAttribute("aria-pressed","false");});
    b.classList.add("sel");b.setAttribute("aria-pressed","true");
    const ev=$("#eVal");if(ev)ev.value=b.dataset.e;});
}
function habitModal(h){
  const isNew=!h;h=h||{name:"",icon:"🧠"};
  const HICONS=["🧠","📄","⚛️","📝","🏃","💧","📖","💻","🎯","🧘","🎨","💪","📚","🔬"];
  const curIcon=HICONS.includes(h.icon)?h.icon:"🧠";
  openModal(isNew?"New habit":"Edit habit","What identity are you reinforcing?",
    field("Habit name","name",h.name,"e.g. Deep work · 90 min")+
    `<label class="f">Icon</label><div class="chips" id="hIconPick" role="group" aria-label="Habit icon">${HICONS.map(e=>`<button type="button" class="chip ${curIcon===e?"sel":""}" data-ic="${e}" aria-pressed="${curIcon===e}" style="font-size:1.25rem;padding:.45rem .85rem" aria-label="Icon ${e}">${e}</button>`).join("")}</div><input type="hidden" name="icon" id="hIconVal" value="${curIcon}"/>`,
    v=>{commit(isNew?"add-habit":"edit-habit",()=>{if(isNew)S.habits.push({id:uid(),name:String(v.name||"").trim()||"Untitled habit",icon:v.icon||"🧠",history:{}});else Object.assign(h,{name:v.name,icon:v.icon});});
      Regions.habits();Regions.dashToday();Regions.dashScore();Regions.dashStats();updateMiniScore();toast(isNew?"Habit added":"Habit updated");},
    isNew?"Add habit":"Save changes",UI_I.focus);
  const pk=$("#hIconPick");
  if(pk)pk.addEventListener("click",e=>{const b=e.target.closest("[data-ic]");if(!b)return;
    $$(".chip",pk).forEach(x=>{x.classList.remove("sel");x.setAttribute("aria-pressed","false");});
    b.classList.add("sel");b.setAttribute("aria-pressed","true");
    const hv=$("#hIconVal");if(hv)hv.value=b.dataset.ic;});
}
function projectModal(p){
  const isNew=!p;p=p||{title:"",desc:"",progress:10,status:"Active",tags:[],next:"",goalId:null,milestones:[]};
  let ms=(p.milestones||[]).map(m=>({id:m.id||uid(),title:m.title||"",due:m.due||"",done:!!m.done,evidence:m.evidence||""}));
  const auto=ms.length?Math.round(100*ms.filter(m=>m.done).length/ms.length):0;
  const goalOpts=`<option value="">— No goal —</option>`+S.goals.map(g=>`<option value="${g.id}"${p.goalId===g.id?" selected":""}>${esc(g.title)}</option>`).join("");
  const msHTML=()=>ms.map((m,i)=>`<div class="row-item${m.done?" done":""}"><button type="button" class="check${m.done?" on":""}" data-ms="${i}" aria-label="Toggle milestone">${m.done?UI_I.check:""}</button><div class="t"><b>${esc(m.title)||"Untitled"}</b><small>${m.due?"Due "+fmtD(m.due):"No due date"}${m.evidence?" · "+esc(m.evidence):""}</small></div><button type="button" class="icon-btn" data-msdel="${i}" aria-label="Delete milestone">${UI_I.x}</button></div>`).join("")||`<p class="sub">No milestones yet.</p>`;
  openModal(isNew?"New research project":"Edit project","Define the mission, name the next action.",
    field("Title","title",p.title,"e.g. MoS₂ monolayer band structure")+
    `<label class="f" for="mPGoal">Linked goal</label><select class="input" id="mPGoal" name="goalId" style="margin-top:.32rem">${goalOpts}</select>`+
    `<label class="f" for="mDesc">Description</label><textarea class="input" id="mDesc" style="margin-top:.32rem" name="desc" placeholder="What is this project about?">${esc(p.desc||"")}</textarea>`+
    field("Next action","next",p.next,"e.g. Build input files")+
    `<label class="f">Milestones</label><div id="msList">${msHTML()}</div>
     <div class="field-row" style="margin-top:.5rem"><input class="input" id="msTitle" placeholder="Milestone title" aria-label="Milestone title"/><input class="input" id="msDue" type="date" aria-label="Milestone due date"/></div>
     <button type="button" class="btn btn-ghost btn-sm" id="msAdd" style="margin-top:.5rem">+ Add milestone</button>
     <p class="hint">Auto progress from milestones: <b class="mono">${auto}%</b> — the slider is a manual override.</p>`+
    `<label class="f" for="mProg">Progress · <output id="pOut" class="mono">${p.progress}%</output></label><input type="range" id="mProg" name="progress" min="0" max="100" value="${p.progress}" data-out="pOut"/>`+
    `<label class="f" for="mStatus">Status</label><select class="input" id="mStatus" style="margin-top:.32rem" name="status">${["Active","Paused","Done"].map(s=>`<option${p.status===s?" selected":""}>${s}</option>`).join("")}</select>`+
    field("Tags (comma separated)","tags",(p.tags||[]).join(", "),"CASTEP, 2D materials"),
    v=>{const obj={title:String(v.title||"").trim()||"Untitled",goalId:v.goalId||null,desc:v.desc,next:v.next,milestones:ms,progress:clamp(0,100,+v.progress||0),status:v.status,tags:String(v.tags||"").split(",").map(s=>s.trim()).filter(Boolean)};
      commit(isNew?"add-project":"edit-project",()=>{if(isNew)S.projects.push(Object.assign({id:uid()},obj));else Object.assign(p,obj);});
      Regions.projects();toast(isNew?"Project created":"Project updated");},
    isNew?"Create project":"Save changes",UI_I.atom);
  const paint=()=>{const el=$("#msList");if(el)el.innerHTML=msHTML();};
  const ml=$("#msList");
  if(ml)ml.addEventListener("click",e=>{
    const t=e.target.closest("[data-ms]"),d=e.target.closest("[data-msdel]");
    if(t){ms[+t.dataset.ms].done=!ms[+t.dataset.ms].done;paint();}
    else if(d){ms.splice(+d.dataset.msdel,1);paint();}
  });
  const add=$("#msAdd");
  if(add)add.onclick=()=>{const ti=$("#msTitle"),du=$("#msDue");if(!ti.value.trim()){ti.focus();return;}
    ms.push({id:uid(),title:ti.value.trim(),due:du.value,done:false,evidence:""});ti.value="";du.value="";paint();};
}
const NOTE_TYPES=["concept","research","literature","derivation","content","quantum"];
function noteModal(n){
  const isNew=!n;n=n||{title:"",body:"",tags:[],type:"concept"};
  openModal(isNew?"New note":"Edit note","Distill it until it's obvious.",
    `<div class="field-row"><div>${field("Title","title",n.title,"e.g. Bloch's theorem")}</div>
    <div><label class="f" for="mNType">Note type</label><select class="input" id="mNType" name="type" style="margin-top:.32rem">${NOTE_TYPES.map(t=>`<option${(n.type||"concept")===t?" selected":""}>${t}</option>`).join("")}</select></div></div>`+
    `<label class="f" for="mBody">Body</label><textarea class="input" id="mBody" style="margin-top:.32rem" name="body" rows="6" placeholder="Write the concept in your own words…">${esc(n.body||"")}</textarea>`+
    field("Tags (comma separated)","tags",(n.tags||[]).join(", "),"Solid State, Theory"),
    v=>{const obj={title:String(v.title||"").trim()||"Untitled concept",type:v.type||"concept",body:v.body,tags:String(v.tags||"").split(",").map(s=>s.trim()).filter(Boolean),updated:dayKey()};
      commit(isNew?"add-note":"edit-note",()=>{if(isNew)S.notes.unshift(Object.assign({id:uid()},obj));else Object.assign(n,obj);});
      Regions.notes();Regions.dashStats();toast(isNew?"Note saved":"Note updated");},
    isNew?"Save note":"Save changes",UI_I.pen);
}
function goalModal(g){
  const isNew=!g;g=g||{title:"",targetDate:"",nextAction:"",progress:0,motivation:"",metric:"",baseline:"",target:"",status:"active"};
  const linked=S.projects.filter(p=>p.goalId===(g.id||null));
  openModal(isNew?"New goal":"Edit goal","Aim, then name the next physical action.",
    field("Goal","title",g.title,"e.g. Ship 4 Manim explainer videos")+
    `<label class="f" for="mMot">Motivation — why does this matter?</label><textarea class="input" id="mMot" style="margin-top:.32rem" name="motivation" rows="2" placeholder="The deeper reason…">${esc(g.motivation||"")}</textarea>`+
    `<div class="field-row"><div>${field("Metric","metric",g.metric,"e.g. chapters done")}</div><div>${field("Baseline","baseline",g.baseline,"e.g. 0")}</div></div>`+
    `<div class="field-row"><div>${field("Target","target",g.target,"e.g. 8")}</div><div><label class="f" for="mGStatus">Status</label><select class="input" id="mGStatus" name="status" style="margin-top:.32rem">${["active","paused","done","archived"].map(s=>`<option${(g.status||"active")===s?" selected":""}>${s}</option>`).join("")}</select></div></div>`+
    field("Target date","targetDate",g.targetDate,"","date")+
    field("Next action","nextAction",g.nextAction,"e.g. Script video 1")+
    (linked.length?`<p class="hint">${UI_I.link} ${linked.length} linked project${linked.length>1?"s":""}: ${linked.map(p=>esc(p.title)).join(" · ")}</p>`:"")+
    `<label class="f" for="mGoal">Progress · <output id="gOut" class="mono">${g.progress}%</output></label><input type="range" id="mGoal" name="progress" min="0" max="100" value="${g.progress}" data-out="gOut"/>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled goal",targetDate:v.targetDate,nextAction:v.nextAction,progress:clamp(0,100,+v.progress||0),
      motivation:String(v.motivation||"").trim(),metric:String(v.metric||"").trim(),baseline:String(v.baseline||"").trim(),target:String(v.target||"").trim(),
      status:v.status||"active",done:v.status==="done"};
      commit(isNew?"add-goal":"edit-goal",()=>{if(isNew)S.goals.push(Object.assign({id:uid()},obj));else Object.assign(g,obj);});
      Regions.goals();toast(isNew?"Goal added":"Goal updated");},
    isNew?"Add goal":"Save changes",UI_I.target);
}
function bookModal(b){
  const isNew=!b;b=b||{title:"",author:"",status:"queued",progress:0,totalPages:0,pagesRead:0};
  openModal(isNew?"Add book":"Edit book","Feed the reading queue.",
    field("Title","title",b.title,"e.g. Electronic Structure")+field("Author","author",b.author,"e.g. R. M. Martin")+
    `<label class="f" for="mBStatus">Status</label><select class="input" id="mBStatus" style="margin-top:.32rem" name="status">${["queued","reading","done"].map(s=>`<option ${b.status===s?"selected":""}>${s}</option>`).join("")}</select>`+
    `<div class="field-row"><div>${field("Total pages","totalPages",b.totalPages||"","e.g. 320","number")}</div><div>${field("Pages read","pagesRead",b.pagesRead||"","0","number")}</div></div>`+
    `<p class="hint">With total pages set, progress follows the pages you log in My Clock and you get a finish date.</p>`+
    `<label class="f" for="mBProg">Progress · <output id="bOut" class="mono">${b.progress}%</output></label><input type="range" id="mBProg" name="progress" min="0" max="100" value="${b.progress}" data-out="bOut"/>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled",author:v.author,status:v.status,progress:clamp(0,100,+v.progress||0)};
      const tp=Math.max(0,Math.min(100000,Math.round(+v.totalPages||0))),pr=Math.max(0,Math.min(100000,Math.round(+v.pagesRead||0)));
      commit(isNew?"add-book":"edit-book",()=>{const t=isNew?Object.assign({id:uid()},obj):Object.assign(b,obj);if(isNew)S.books.push(t);
        if(obj.status==="reading"&&!t.startedOn)t.startedOn=dayKey();if(obj.status==="done"&&!t.finishedOn)t.finishedOn=dayKey();
        if(tp||pr||t.totalPages)bookPagesSet(t,pr,tp);});
      rdSendClock();
      Regions.books();toast(isNew?"Book added":"Book updated");},
    isNew?"Add book":"Save changes",UI_I.book);
}
