"use strict";
/* ================================================================
   LAYER 8 — Data helpers, export/import
================================================================ */
function domainMinutes(days){
  const m={};
  S.timelineBlocks.filter(b=>b.date>=dayKey(addDays(new Date(),-(days-1))))
    .forEach(b=>{m[b.domain||"General"]=(m[b.domain||"General"]||0)+b.dur;});
  return m;
}
function todayTasksHTML(){const t=dayKey();return S.tasks.filter(x=>x.due===t).map(taskRow).join("")||emptyHTML(UI_I.coffee,"No tasks due today.");}
async function sha256(str){
  const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(str));
  return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
const b64e=arr=>btoa(String.fromCharCode(...arr));
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function encryptBackup(pass,plaintext){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:120000,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(plaintext));
  return{app:"habitus-os",encrypted:true,exportedAt:new Date().toISOString(),salt:b64e(salt),iv:b64e(iv),data:b64e(new Uint8Array(ct))};
}
async function decryptBackup(pass,doc){
  const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64d(doc.salt),iterations:120000,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(doc.iv)},key,b64d(doc.data));
  return JSON.parse(new TextDecoder().decode(pt));
}
function exportModal(){
  openModal("Export backup","Download a portable backup of your workspace.",
    `<label class="f" for="mExpName">File name</label><input class="input" id="mExpName" name="fname" style="margin-top:.32rem" value="habitus-os-backup-${dayKey()}"/>`+
    `<label class="f" style="display:flex;gap:.5rem;align-items:center;margin-top:.6rem"><input type="checkbox" name="enc" style="width:18px;height:18px"/> Encrypt with passphrase (AES-256-GCM)</label>`+
    `<div id="mExpPassWrap" style="display:none"><label class="f" for="mExpPass">Passphrase</label><input class="input" id="mExpPass" name="pass" type="password" style="margin-top:.32rem" placeholder="Choose a strong passphrase" autocomplete="new-password"/></div>`+
    `<p class="sub" style="margin-top:.6rem">Backups include a checksum and record counts so imports can be verified. Store a copy outside this browser.</p>
     <div style="margin-top:.6rem"><button class="btn btn-ghost btn-sm" data-action="q-export-portable">${UI_I.download} Quantum workspace only (portable JSON)</button></div>`,
    v=>{exportData(v.fname,v.enc,v.pass);},"Download ⤓",UI_I.save);
  $("#mExpName").closest("form").querySelector('[name="enc"]').addEventListener("change",e=>{
    $("#mExpPassWrap").style.display=e.target.checked?"block":"none";
  });
}
async function exportData(name,encrypt,pass){
  try{
    const{kinds,prefs}=DB.splitState(JSON.parse(JSON.stringify(S)));
    const counts={};for(const k of DB_KINDS)counts[k]=(kinds[k]||[]).length;
    const body={app:"habitus-os",v:3,exportedAt:new Date().toISOString(),kinds,prefs,counts};
    body.checksum=await sha256(JSON.stringify({kinds:body.kinds,prefs:body.prefs}));
    let out=body,ext="json";
    if(encrypt){
      if(!pass||pass.length<4){toast("Passphrase too short");return;}
      out=await encryptBackup(pass,JSON.stringify(body));ext="enc.json";
    }
    const blob=new Blob([JSON.stringify(out,null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download=(name||("habitus-os-backup-"+dayKey()))+"."+ext;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    commit("backup",()=>{S.lastExternalBackup=Date.now();});
    toast(encrypt?"Encrypted backup downloaded":"Backup downloaded");
  }catch(err){toast("Export failed: "+err.message);}
}
function backupAgeCheck(){
  const last=S.lastExternalBackup||0;if(!last)return;
  const days=Math.floor((Date.now()-last)/864e5);
  if(days>=14)setTimeout(()=>toast(days>=30?`No external backup for ${days} days — export one from Settings → Data.`:`No external backup for ${days} days. Consider exporting from Settings → Data.`),2500);
}
function syncCollapseIcon(){const i=$("#navCollapseIco");if(i)i.style.transform=S.theme.nav==="icons"?"rotate(180deg)":"";}
function toggleNav(){commit("nav",()=>{S.theme.nav=S.theme.nav==="icons"?"full":"icons";});applyTheme();renderNav();}

/* ================================================================
   LAYER 9 — Router (shell renders once per route change)
================================================================ */
let researchTab="projects",resTab="books";
const VIEWS={
  today:()=>viewToday(),dashboard:()=>viewToday(),
  focus:viewFocus,planner:viewPlanner,tasks:viewTasks,habits:viewHabits,
  research:()=>viewResearch(),lab:()=>{researchTab="calculations";viewResearch();},
  learn:()=>viewLearn(),
  notes:viewNotes,journal:viewJournal,review:viewReview,goals:viewGoals,
  library:()=>{resTab="books";resTabPicked=true;viewResources();},resources:()=>viewResources(),
  studio:()=>viewStudio(),analytics:viewAnalytics,insights:()=>viewInsights(),reading:()=>viewReading(),settings:()=>viewSettings()
};
let route="today",routeParam=null,lastRoute=null,lastRouteParam=null;
function go(r){
  const s=String(r||"today").split("/");route=s[0]||"today";routeParam=s[1]||null;
  if(route==="learn"&&!routeParam)routeParam="topics";
  if(route==="research"&&!routeParam)routeParam="projects";
  if(route==="learn")learnTab=routeParam;
  if(route==="research")researchTab=routeParam;
  if(route==="settings"&&routeParam)settingsAnchor=routeParam;
  if(route==="resources"&&routeParam){resTab=routeParam;resTabPicked=true;}
  const g=navGroupFor(r);
  if(g){for(const k of Object.keys(S.navOpen))S.navOpen[k]=false;S.navOpen[g.group]=true;Persist.soon();}
  document.body.classList.remove("menu-open");render();
}
let settingsAnchor=null,learnTab="topics";
function ensureNavOpen(){
  const g=navGroupFor(route+(routeParam?"/"+routeParam:""));
  if(g&&!S.navOpen[g.group])S.navOpen[g.group]=true;
}
function render(){
  const cur=route+"/"+(routeParam||"");
  const changed=cur!==lastRoute;lastRoute=cur;
  ensureNavOpen();
  renderNav();
  document.body.dataset.appRoute=route;
  const v=$("#view");
  v.classList.toggle("anim",changed);
  (VIEWS[route]||VIEWS.today)();
  Charts.draw();
  if(changed)animateCounts();
  $("#identityMini").textContent=S.identity||"";
  updateMiniScore();syncCollapseIcon();
  if(route==="settings"&&settingsAnchor)setTimeout(()=>{const el=document.getElementById("setAnchor-"+settingsAnchor);if(el&&el.scrollIntoView)el.scrollIntoView({block:"start"});},60);
}

/* ================================================================
   LAYER 10 — Central action map (single delegated click handler)
================================================================ */
function applySetting(key,input){
  const v=input.value;
  const setOut=(id,txt)=>{const o=document.getElementById(id);if(o)o.textContent=txt;};
  switch(key){
    case "radius":S.theme.radius=+v;setOut("radiusOut",v+"px");applyTheme();break;
    case "fontScale":S.theme.fontScale=+v;setOut("fontOut",v+"%");applyTheme();break;
    case "deepWorkTarget":S.deepWorkTarget=+v;setOut("deepOut",v);break;
    case "studyTarget":S.studyTarget=+v;setOut("studyOut",v);break;
    case "waterTarget":S.waterTarget=+v;setOut("waterOut",v);Regions.dashWater();break;
    case "weight":S.scoreWeights[input.dataset.k]=+v;setOut("wOut_"+input.dataset.k,v);updateMiniScore();break;
    case "accentCustom":S.theme.accent=v;applyTheme();break;
    case "identity":S.identity=v;setOut("identityMini",v);break;
    case "convProject":convProject=v||null;Regions.labMatrix();break;
    case "showScore":S.showScore=!!input.checked;updateMiniScore();break;
    case "showQuote":S.showQuote=!!input.checked;break;
    default:return;
  }
  saveSoon();
}
const saveSoon=debounce(()=>Store.save(),400);

const Actions={
  /* shell */
  "goto":(el,ds)=>go(ds.v),
  "quick-focus":()=>go("focus"),
  "cmdk-open":()=>Cmdk.open(),
  "nav-collapse":()=>toggleNav(),
  "m-close":()=>Modal.close(),
  /* tasks */
  "add-task":()=>taskModal(),
  "edit-task":(el,ds)=>{const x=byId(S.tasks,ds.id);if(x)taskModal(x);},
  "del-task":(el,ds)=>{if(!byId(S.tasks,ds.id))return;
    commit("del-task",()=>{trashPut("tasks",ds.id);});
    Undo.push("delete task",()=>{const t=S.trash.find(t=>t.kind==="tasks"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.tasks();Regions.dashStats();Regions.dashScore();updateMiniScore();toastUndo("Task moved to Trash");},
  "toggle-task":(el,ds)=>{const x=byId(S.tasks,ds.id);if(!x)return;commit("toggle-task",()=>{x.done=!x.done;x.doneDate=x.done?dayKey():"";});
    const refresh=pop=>{Regions.tasks();Regions.dashStats();Regions.dashScore();updateMiniScore();if(pop)popCheck(x.id);};
    /* finishing a task shows the tick first; then the list updates (an open list lets it go) */
    const row=el&&el.classList&&el.classList.contains("check")?el.closest(".row-item"):null;
    if(x.done&&row&&document.documentElement.dataset.motionEffective!=="reduced"){
      el.classList.add("on","just");el.setAttribute("aria-checked","true");el.innerHTML=UI_I.check;row.classList.add("done","leaving");
      setTimeout(()=>refresh(false),380);
    }else refresh(x.done);
    toast(x.done?"Task completed":"Task reopened");},
  "set-jump":(el,ds)=>{const t=document.getElementById("setAnchor-"+ds.v);if(t)t.scrollIntoView({behavior:document.documentElement.dataset.motionEffective==="reduced"?"auto":"smooth",block:"start"});},
  "task-filter":(el,ds)=>{taskFilter=ds.v;segSelect(el);Regions.tasks();},
  /* weekly / monthly intention planning */
  "mit-toggle":(el,ds)=>{const i=+ds.v;commit("wp-mit-toggle",()=>{S.weeklyPlan.mits[i].done=!S.weeklyPlan.mits[i].done;});render();},
  "mgoal-toggle":(el,ds)=>{const i=+ds.v;commit("mp-goal-toggle",()=>{S.monthlyPlan.goals[i].done=!S.monthlyPlan.goals[i].done;});render();},
  "ifthen-add":()=>{commit("wp-ifthen-add",()=>{S.weeklyPlan.ifThens.push({iff:"",then:""});});render();},
  "ifthen-del":(el,ds)=>{const i=+ds.v;commit("wp-ifthen-del",()=>{S.weeklyPlan.ifThens.splice(i,1);});render();},
  /* habits */
  "add-habit":()=>habitModal(),
  "edit-habit":(el,ds)=>{const h=byId(S.habits,ds.id);if(h)habitModal(h);},
  "del-habit":(el,ds)=>{if(!byId(S.habits,ds.id))return;
    commit("del-habit",()=>{trashPut("habits",ds.id);});
    Undo.push("delete habit",()=>{const t=S.trash.find(t=>t.kind==="habits"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.habits();Regions.dashToday();Regions.dashStats();Regions.dashScore();updateMiniScore();toastUndo("Habit moved to Trash");},
  "toggle-habit":(el,ds)=>toggleHabit(ds.id),
  /* projects */
  "add-project":()=>projectModal(),
  "edit-project":(el,ds)=>{const p=byId(S.projects,ds.id);if(p)projectModal(p);},
  "del-project":(el,ds)=>{if(!byId(S.projects,ds.id))return;
    commit("del-project",()=>{trashPut("projects",ds.id);});
    Undo.push("delete project",()=>{const t=S.trash.find(t=>t.kind==="projects"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.projects();toastUndo("Project moved to Trash");},
  /* notes */
  "add-note":()=>noteModal(),
  "edit-note":(el,ds)=>{const n=byId(S.notes,ds.id);if(n)noteModal(n);},
  "del-note":(el,ds)=>{if(!byId(S.notes,ds.id))return;
    commit("del-note",()=>{trashPut("notes",ds.id);});
    Undo.push("delete note",()=>{const t=S.trash.find(t=>t.kind==="notes"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.notes();toastUndo("Note moved to Trash");},
  /* sessions */
  "del-sess":(el,ds)=>{if(!byId(S.focusSessions,ds.id))return;
    commit("del-sess",()=>{trashPut("focusSessions",ds.id);});
    Undo.push("delete session",()=>{const t=S.trash.find(t=>t.kind==="focusSessions"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.sessions();Regions.dashToday();Regions.dashStats();Regions.dashScore();updateMiniScore();toastUndo("Session moved to Trash");},
  /* planner */
  "add-block":()=>blockModal(),
  "bl-done":(el,ds)=>{const b=byId(S.timelineBlocks,ds.id);if(!b)return;
    if(!b.done){completeBlockModal(b);return;}
    commit("bl-reopen",()=>{b.done=false;b.status="planned";b.actualStart=null;b.actualEnd=null;b.varianceReason="";});
    Regions.plannerBlocks();Regions.exec();toast("Block reopened");},
  "bl-del":(el,ds)=>{if(!byId(S.timelineBlocks,ds.id))return;
    commit("bl-del",()=>{trashPut("timelineBlocks",ds.id);});
    Undo.push("delete block",()=>{const t=S.trash.find(t=>t.kind==="timelineBlocks"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.plannerBlocks();Regions.exec();toastUndo("Block moved to Trash");},
  "tl-prev":()=>{setPlanDate(dayKey(addDays(parseD(planDate()),-1)));render();},
  "tl-next":()=>{setPlanDate(dayKey(addDays(parseD(planDate()),1)));render();},
  "tl-today":()=>{setPlanDate(null);render();},
  /* goals */
  "add-goal":()=>goalModal(),
  "edit-goal":(el,ds)=>{const g=byId(S.goals,ds.id);if(g)goalModal(g);},
  "del-goal":(el,ds)=>{if(!byId(S.goals,ds.id))return;
    commit("del-goal",()=>{trashPut("goals",ds.id);});
    Undo.push("delete goal",()=>{const t=S.trash.find(t=>t.kind==="goals"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.goals();toastUndo("Goal moved to Trash");},
  "goal-done":(el,ds)=>{const g=byId(S.goals,ds.id);if(!g)return;commit("goal-done",()=>{g.done=true;g.progress=100;});Regions.goals();toast("Goal completed");},
  /* books */
  "add-book":()=>bookModal(),
  "edit-book":(el,ds)=>{const b=byId(S.books,ds.id);if(b)bookModal(b);},
  "del-book":(el,ds)=>{if(!byId(S.books,ds.id))return;
    commit("del-book",()=>{trashPut("books",ds.id);});
    Undo.push("delete book",()=>{const t=S.trash.find(t=>t.kind==="books"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.books();toastUndo("Book moved to Trash");},
  "book-filter":(el,ds)=>{bookFilter=ds.v;segSelect(el);Regions.books();},
  "res-hub-tab":(el,ds)=>{resTab=ds.v;resTabPicked=true;viewResources();},
  "learn-tab":(el,ds)=>{go("learn/"+ds.v);},
  "note-type":(el,ds)=>{noteTypeFilter=ds.v;segSelect(el);filterNotes();},
  /* journal */
  "journal-mood":(el)=>{$$("#jMood .mood-btn").forEach(b=>{const on=b===el;b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});},
  "del-journal":(el,ds)=>{if(!byId(S.journalEntries,ds.id))return;
    commit("del-journal",()=>{trashPut("journalEntries",ds.id);});
    Undo.push("delete journal entry",()=>{const t=S.trash.find(t=>t.kind==="journalEntries"&&t.item.id===ds.id);if(t)trashRestore(t.tid);});
    Regions.journalPast();Regions.dashScore();updateMiniScore();toastUndo("Entry moved to Trash");},
  "save-journal":()=>{
    const sel=$("#jMood .mood-btn.sel");
    const obj={mood:sel?+sel.dataset.v:4,accomplished:$("#jAcc").value.trim(),well:$("#jWell").value.trim(),lessons:$("#jLes").value.trim()};
    commit("save-journal",()=>{const t=dayKey();const ex=S.journalEntries.find(j=>j.date===t);if(ex)Object.assign(ex,obj);else S.journalEntries.push(Object.assign({id:uid(),date:t},obj));});
    Regions.journalPast();Regions.dashScore();updateMiniScore();toast("Journal saved");
  },
  /* review */
  "save-review":()=>{
    const obj={wentWell:$("#rWell").value.trim(),improve:$("#rImp").value.trim(),nextWeek:$("#rNext").value.trim(),
      quantum:($("#rQuantum")||{value:""}).value.trim()};
    commit("save-review",()=>{const ws=mondayOf();const ex=S.weeklyReviews.find(x=>x.weekStart===ws);if(ex)Object.assign(ex,obj);else S.weeklyReviews.push(Object.assign({id:uid(),weekStart:ws},obj));});
    Regions.reviewPast();toast("Review saved");
  },
  /* water */
  "water":(el,ds)=>{const t=dayKey(),n=+ds.n,cur=S.water[t]||0;commit("water",()=>{S.water[t]=cur>=n?n-1:n;});Regions.dashWater();},
  /* focus */
  "f-type":(el)=>{$$("#fTypes .type-card").forEach(b=>{const on=b===el;b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});},
  "f-preset":(el,ds)=>{const d=$("#fDur"),o=$("#fDurOut");if(d)d.value=ds.v;if(o)o.textContent=ds.v;},
  "f-start":()=>{const sel=$("#fTypes .type-card.sel");const type=sel?sel.dataset.v:"Deep Work";
    const subj=(($("#fSubject")||{}).value||"").trim()||"General";
    const mins=+((($("#fDur")||{}).value)||50);
    const tsel=$("#fTask");const taskId=tsel&&tsel.value?tsel.value:null;
    const task=taskId?byId(S.tasks,taskId):null;
    startFocusSession(type,subj,mins,{taskId,projectId:task&&task.projectId?task.projectId:null});},
  "f-pause":()=>{const f=FOCUS;if(!f)return;
    if(f.paused){f.pausedTotal+=Date.now()-f.pauseStart;f.paused=false;f.status="running";a11yAnnounce("Session resumed.");}
    else{f.paused=true;f.pauseStart=Date.now();f.status="paused";a11yAnnounce("Session paused.");}
    TE.kick();persistFocusSoon();
    try{if(window.Cloud&&Cloud.enabled&&FOCUS)Cloud.claimTimer({kind:"focus",label:FOCUS.subject,paused:FOCUS.paused});}catch(e){hwarn("app",e);}
    viewFocus();},
  "f-dist":()=>{if(!FOCUS)return;FOCUS.distractions++;persistFocusSoon();const n=$("#fDistN2");if(n)n.textContent=FOCUS.distractions;toast("Distraction logged");},
  "f-end":()=>endFocusSession(false),
  /* settings */
  "set-preset":(el,ds)=>{commit("set-preset",()=>{S.theme.preset=ds.v;});$$(".theme-opt").forEach(b=>{const on=b===el;b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});applyTheme();},
  "set-accent":(el,ds)=>{commit("set-accent",()=>{S.theme.accent=ds.v;});$$('.swatches [data-action="set-accent"]').forEach(b=>{const on=b===el;b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});applyTheme();},
  "set-bgfx":(el,ds)=>{commit("set-bgfx",()=>{S.theme.bgfx=ds.v;});segSelect(el);applyTheme();},
  "set-density":(el,ds)=>{commit("set-density",()=>{S.theme.density=ds.v;});segSelect(el);applyTheme();},
  "set-nav":(el,ds)=>{commit("set-nav",()=>{S.theme.nav=ds.v;});segSelect(el);applyTheme();renderNav();},
  "set-motion":(el,ds)=>{commit("set-motion",()=>{S.motion=ds.v;});segSelect(el);applyMotion();},
  "set-period":(el,ds)=>{commit("set-period",()=>{S.preferredStudy=ds.v;});segSelect(el);},
  "toggle-role":(el,ds)=>{const r=ds.v;commit("toggle-role",()=>{const i=S.roles.indexOf(r);i>=0?S.roles.splice(i,1):S.roles.push(r);});const on=S.roles.includes(r);el.classList.toggle("sel",on);el.setAttribute("aria-pressed",String(on));},
  "toggle-area":(el,ds)=>{const a=ds.v;commit("toggle-area",()=>{const i=S.focusAreas.indexOf(a);i>=0?S.focusAreas.splice(i,1):S.focusAreas.push(a);});const on=S.focusAreas.includes(a);el.classList.toggle("sel",on);el.setAttribute("aria-pressed",String(on));},
  "score-formula":()=>alignmentFormulaModal(),
  "record-open":(el,ds)=>{Modal.close();setTimeout(()=>openRecord(ds.kind,ds.id),60);},
  /* one place open at a time: opening a place closes the others */
  "nav-group":(el,ds)=>{const g=ds.g,was=!!S.navOpen[g];for(const k of Object.keys(S.navOpen))S.navOpen[k]=false;S.navOpen[g]=!was;commit("nav-group",()=>{});renderNav();},
  "role-add":()=>{const inp=$("#roleNew"),v=(inp.value||"").trim();if(v&&!S.roles.includes(v)){commit("role-add",()=>S.roles.push(v));render();}},
  "area-add":()=>{const inp=$("#areaNew"),v=(inp.value||"").trim();if(v&&!S.focusAreas.includes(v)){commit("area-add",()=>S.focusAreas.push(v));render();}},
  "data-export":()=>exportModal(),
  "data-import":()=>$("#importFile").click(),
  "data-reset":async()=>{if(!await confirmDanger({title:"Reset all data?",body:"Everything goes back to the starter workspace. A snapshot of your current data is saved first, so you can restore it from Snapshots.",verb:"Reset all data"}))return;
    Snapshots.take("pre-reset").catch(()=>null).then(()=>{
      commit("reset",()=>{const th=S.theme;const fresh=seedState();for(const k of Object.keys(S))delete S[k];Object.assign(S,fresh);S.theme=th;S.onboarded=true;normalizeState(S);});
      applyTheme();render();toast("Workspace reset — snapshot kept");});},
  "theme-reset":()=>{commit("theme-reset",()=>{const a=S.theme.accent;S.theme=Object.assign(seedState().theme,{accent:a});});applyTheme();render();toast("Theme reset");},
  "re-onboard":()=>Onboarding.start(),
  "req-persist":async()=>{try{
      if(navigator.storage&&navigator.storage.persist){const p=await navigator.storage.persist();Health.persisted=p;toast(p?"Persistent storage granted":"Request declined — data still saved, but the browser may evict it under pressure");}
      else toast("Persistent-storage API not available here");
    }catch(e){toast("Request failed");}fillDataCards();},
  "snap-now":async()=>{const id=await Snapshots.take("manual");toast(id?"Snapshot saved":"Snapshots unavailable");fillDataCards();},
  "snap-restore":(el,ds)=>Snapshots.restore(ds.id),
  "snap-del":async(el,ds)=>{if(!await confirmDanger({title:"Delete this snapshot?",body:"This snapshot can't be restored after it's deleted.",verb:"Delete snapshot"}))return;await DB.delSnap(ds.id);fillDataCards();toast("Snapshot deleted");},
  "db-verify":()=>verifyBackup(),
  "db-scan":()=>scanIntegrity(),
  "db-retry":async()=>{
    const b=document.getElementById("idbBanner");if(b)b.remove();
    toast("Retrying database…");
    const ok=await DB.open();
    if(ok){
      try{
        const loaded=await DB.loadAll().catch(()=>null);
        if(loaded&&(loaded.prefs||DB_KINDS.some(k=>(loaded.kinds[k]||[]).length))){
          const st=Object.assign({},loaded.prefs||{});
          for(const k of DB_KINDS)st[k]=loaded.kinds[k]||[];
          for(const k of Object.keys(S))delete S[k];
          Object.assign(S,normalizeState(st));
          applyTheme();applyMotion();render();
        }
      }catch(e){hwarn("app",e);}
      toast("Database connected — IndexedDB active");
    }else{DB.showFallbackBanner();toast("Still unavailable — see “Why?”");}
  },
  "db-why":()=>dbWhyModal(),
  "db-diag":()=>{
    const e=DB.lastError||{};
    const diag={when:new Date().toISOString(),protocol:location.protocol,
      indexedDB:("indexedDB" in window),errorName:e.name||null,errorMessage:String(e.message||e).slice(0,300),
      dbVersion:DB.VER,userAgent:String(navigator.userAgent).slice(0,160)};
    const txt=JSON.stringify(diag,null,2);
    const done=()=>toast("Diagnostics copied — paste them to Muse");
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done).catch(()=>{prompt("Copy diagnostics:",txt);});
    else prompt("Copy diagnostics:",txt);
  },
  "db-reset":async()=>{
    if(!await confirmDanger({title:"Reset the local database?",body:"Your current data is saved to the local backup first, then the database is rebuilt and your data restored.",verb:"Reset database"}))return;
    try{Persist.now&&Persist.now();}catch(e){hwarn("app.done",e);}
    await new Promise(r=>setTimeout(r,700));
    try{await new Promise((res,rej)=>{const rq=indexedDB.deleteDatabase(DB.NAME);rq.onsuccess=()=>res();rq.onerror=()=>rej(rq.error||new Error("delete-failed"));rq.onblocked=()=>rej(new Error("blocked"));});}
    catch(e){toast("Could not reset (another tab may hold the DB). Close other tabs and retry.");return;}
    toast("Database reset — reloading…");
    setTimeout(()=>location.reload(),600);
  },
  "an-range":(el,ds)=>{analyticsRange=+ds.v;segSelect(el);viewAnalytics();},
  "an-csv":()=>analyticsCSV(),
  "trash-restore":(el,ds)=>{if(trashRestore(ds.tid)){commit("trash-restore",()=>{});render();toast("Restored from Trash");}},
  "trash-purge":async(el,ds)=>{
    const t=S.trash.find(x=>x.tid===ds.tid);if(!t)return;
    const kids=t.kind?linkedChildren(t.kind,t.item.id):[];
    const impact=kids.length?` Linked records are kept but unlinked: ${kids.map(k=>k.n+" "+k.kind).join(", ")}.`:"";
    if(!await confirmDanger({title:"Delete forever?",body:`“${(t.item.title||t.item.name||t.kind)}” will be gone for good and can't be restored.${impact}`,verb:"Delete forever"}))return;
    if(!S.trash.some(x=>x.tid===ds.tid))return;
    commit("trash-purge",()=>{unlinkChildren(t.kind,t.item.id);S.trash=S.trash.filter(x=>x.tid!==ds.tid);});render();toast("Deleted forever — links unlinked, children kept");},
  "trash-empty":async()=>{if(!S.trash.length){toast("Trash is already empty");return;}
    if(!await confirmDanger({title:"Empty the trash?",body:`${S.trash.length} item${S.trash.length>1?"s":""} will be deleted for good and can't be restored.`,verb:"Empty trash"}))return;
    commit("trash-empty",()=>{S.trash=[];});render();toast("Trash emptied");},
  "f-start-block":(el,ds)=>{const b=byId(S.timelineBlocks,ds.id);if(!b)return;
    go("focus");setTimeout(()=>startFocusSession("Deep Work",b.domain||"General",b.dur,{blockId:b.id,projectId:b.projectId||null}),160);},
  "f-start-task":(el,ds)=>{const x=byId(S.tasks,ds.id);if(!x)return;
    go("focus");setTimeout(()=>startFocusSession("Deep Work",x.title||"General",x.estimated||25,{taskId:x.id,projectId:x.projectId||null,goalId:x.goalId||null}),160);},
  "pl-mode":(el,ds)=>{plannerMode=ds.v;segSelect(el);viewPlanner();},
  "pl-zoom":(el,ds)=>{plannerZoom=ds.v;HOUR_H=ZOOMS[plannerZoom];segSelect(el);viewPlanner();},
  "tl-now":()=>{setPlanDate(null);viewPlanner();setTimeout(()=>{const tl=$("#tl");if(!tl)return;const nowMin=new Date().getHours()*60+new Date().getMinutes();tl.scrollTop=Math.max(0,nowMin/60*HOUR_H-tl.clientHeight/2);},80);},
  "week-goto":(el,ds)=>{setPlanDate(ds.v);plannerMode="day";viewPlanner();},
  "plan-from-tasks":()=>planFromTasksModal(),
  "move-unfinished":()=>{const date=planDate();const open=plannerBlocks(date).filter(b=>!b.done);
    if(!open.length){toast("Nothing unfinished on "+fmtD(date));return;}
    const tmr=dayKey(addDays(parseD(date),1));
    if(!confirm(`Move ${open.length} unfinished block(s) to tomorrow (${fmtD(tmr)})?`))return;
    commit("move-unfinished",()=>{open.forEach(b=>{b.date=tmr;b.status="planned";});});
    Regions.plannerBlocks();Regions.exec();toast(`Moved ${open.length} block(s) to tomorrow →`);},
  /* --- learn --- */
  "add-topic":(el,ds)=>topicModal(null,ds.parent||null),
  "edit-topic":(el,ds)=>{const t=byId(S.topics,ds.id);if(t)topicModal(t);},
  "del-topic":(el,ds)=>{const t=byId(S.topics,ds.id);if(!t)return;
    commit("del-topic",()=>{trashPut("topics",ds.id);S.topics.forEach(c=>{if(c.parentId===ds.id)c.parentId=null;});});
    Undo.push("delete topic",()=>{const x=S.trash.find(x=>x.kind==="topics"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.topics();Regions.learnQueue();toastUndo("Topic moved to Trash");},
  "add-problem":()=>problemModal(null),
  "edit-problem":(el,ds)=>{const p=byId(S.problems,ds.id);if(p)problemModal(p);},
  "del-problem":(el,ds)=>{if(!byId(S.problems,ds.id))return;
    commit("del-problem",()=>{trashPut("problems",ds.id);});
    Undo.push("delete problem",()=>{const x=S.trash.find(x=>x.kind==="problems"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.problems();Regions.learnQueue();toastUndo("Problem moved to Trash");},
  "prob-filter":(el,ds)=>{probFilter=ds.v;segSelect(el);Regions.problems();},
  "add-resource":()=>resourceModal(null),
  "edit-resource":(el,ds)=>{const r=byId(S.resources,ds.id);if(r)resourceModal(r);},
  "del-resource":(el,ds)=>{if(!byId(S.resources,ds.id))return;
    commit("del-resource",()=>{trashPut("resources",ds.id);});
    Undo.push("delete resource",()=>{const x=S.trash.find(x=>x.kind==="resources"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.resources();toastUndo("Resource moved to Trash");},
  "res-filter":(el,ds)=>{resFilter=ds.v;Regions.resources();},
  "review-one":(el,ds)=>{const arr=S[ds.kind];const it=arr?byId(arr,ds.id):null;if(it)reviewModal({kind:ds.kind,it});},
  "start-review":()=>{const q=reviewQueue();if(!q.length){toast("All caught up");return;}reviewModal(q[0]);},
  "gre-drill":()=>greDrillModal(),
  /* --- lab --- */
  "add-calcrun":()=>calcRunModal(null),
  "edit-calcrun":(el,ds)=>{const r=byId(S.calcRuns,ds.id);if(r)calcRunModal(r);},
  "del-calcrun":(el,ds)=>{if(!byId(S.calcRuns,ds.id))return;
    commit("del-calcrun",()=>{trashPut("calcRuns",ds.id);});
    Undo.push("delete run",()=>{const x=S.trash.find(x=>x.kind==="calcRuns"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.runs();Regions.labMatrix();toastUndo("Run moved to Trash");},
  "run-filter":(el,ds)=>{runFilter=ds.v;Regions.runs();},
  "add-paper":()=>paperModal(null),
  "edit-paper":(el,ds)=>{const p=byId(S.papers,ds.id);if(p)paperModal(p);},
  "del-paper":(el,ds)=>{if(!byId(S.papers,ds.id))return;
    commit("del-paper",()=>{trashPut("papers",ds.id);});
    Undo.push("delete paper",()=>{const x=S.trash.find(x=>x.kind==="papers"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.papers();toastUndo("Paper moved to Trash");},
  "res-tab":(el,ds)=>{researchTab=ds.v;viewResearch();},
  "paper-filter":(el,ds)=>{paperFilter=ds.v;Regions.papers();},
  "add-manuscript":()=>manuscriptModal(null),
  "edit-manuscript":(el,ds)=>{const m=byId(S.manuscripts,ds.id);if(m)manuscriptModal(m);},
  "del-manuscript":(el,ds)=>{if(!byId(S.manuscripts,ds.id))return;
    commit("del-manuscript",()=>{trashPut("manuscripts",ds.id);});
    Undo.push("delete manuscript",()=>{const x=S.trash.find(x=>x.kind==="manuscripts"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.manuscripts();toastUndo("Manuscript moved to Trash");},
  "ms-move":(el,ds)=>{const m=byId(S.manuscripts,ds.id);if(!m)return;
    const i=MS_STAGES.indexOf(m.stage)+(+ds.d||0);if(i<0||i>=MS_STAGES.length)return;
    commit("ms-move",()=>{m.stage=MS_STAGES[i];m.updated=dayKey();});Regions.manuscripts();},
  /* --- studio --- */
  "add-studio":()=>studioModal(null),
  "st-add":(el,ds)=>studioModal(null,ds.stage),
  "st-pick":(el,ds)=>{const f=el.closest("form");if(!f)return;const inp=f.querySelector(`input[name="${ds.name}"]`);if(inp)inp.value=ds.v;
    el.parentElement.querySelectorAll("[data-action=st-pick]").forEach(c=>{const on=c===el;c.classList.toggle("sel",on);c.setAttribute("aria-checked",String(on));});},
  "st-del":(el,ds)=>{Modal.close();setTimeout(()=>Actions["del-studio"](el,ds),180);},
  "edit-studio":(el,ds)=>{const s=byId(S.studioItems,ds.id);if(s)studioModal(s);},
  "del-studio":(el,ds)=>{if(!byId(S.studioItems,ds.id))return;
    commit("del-studio",()=>{trashPut("studioItems",ds.id);});
    Undo.push("delete piece",()=>{const x=S.trash.find(x=>x.kind==="studioItems"&&x.item.id===ds.id);if(x)trashRestore(x.tid);});
    Regions.studio();toastUndo("Piece moved to Trash");},
  "st-move":(el,ds)=>{const s=byId(S.studioItems,ds.id);if(!s)return;
    const i=ST_STAGES.indexOf(s.stage)+(+ds.d||0);if(i<0||i>=ST_STAGES.length)return;
    commit("st-move",()=>{s.stage=ST_STAGES[i];s.updated=dayKey();});Regions.studio();}

};

/* ================================================================
   LAYER 11 — Global delegation: click / submit / input / keys / drag
================================================================ */
document.addEventListener("click",e=>{
  const rt=e.target.closest("[data-route]");
  if(rt){go(rt.dataset.route);return;}
  const el=e.target.closest("[data-action]");
  if(!el)return;
  const fn=Actions[el.dataset.action];
  if(fn)fn(el,el.dataset,e);
});
document.addEventListener("submit",e=>{
  if(e.target.id==="mForm"){e.preventDefault();Modal.submit();return;}
  if(e.target.id==="quickAdd"){e.preventDefault();
    const raw=String(new FormData(e.target).get("title")||"").trim();
    if(!raw)return;
    /* Smart quick add (js/premium.js): dates and !priority in plain words. */
    const q=parseQuickAdd(raw);const title=q.title||raw;
    commit("quick-add",()=>{S.tasks.unshift(Object.assign({id:uid(),title,priority:q.priority,due:q.due,top:q.top,done:false,doneDate:"",createdAt:dayKey()},q.evening?{evening:true}:{}));});
    e.target.reset();const hint=$("#quickAddHint");if(hint)hint.textContent="";
    Regions.tasks();Regions.dashStats();Regions.dashScore();updateMiniScore();
    toast(q.due===""?"Added to Inbox":q.parsed?"Task added · "+quickAddSummary(q):"Task added");
  }
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset&&t.dataset.fcchk!==undefined){const k=t.dataset.fcchk;commit("fc-chk",()=>{S.clock[k]=!!t.checked;});return;}
  if(t.id==="fcEndTime"&&t.value){
    const [eh,em]=String(t.value).split(":").map(Number);
    if(Number.isFinite(eh)&&Number.isFinite(em)){
      const end=new Date();end.setHours(eh,em,0,0);
      let diff=Math.round((end.getTime()-Date.now())/1000);
      if(diff<=0)diff+=86400;
      commit("fc-endtime",()=>{S.clock.focusSecs=diff;});
      fcSyncCustom(diff);
      toast(`Counting down to ${t.value}`);
    }
    return;
  }
});
document.addEventListener("input",e=>{
  const t=e.target;
  if(t.dataset&&t.dataset.fcvol!==undefined){const v=Math.max(0,Math.min(100,+t.value||0));commit("fc-vol",()=>{S.clock.volume=v/100;});const o=document.getElementById("fcVolOut");if(o)o.textContent=v+"%";return;}
  if(t.dataset&&t.dataset.fcnum!==undefined){const k=t.dataset.fcnum;commit("fc-num",()=>{S.clock[k]=Math.max(0,+t.value||0);});return;}
  if(t.dataset&&t.dataset.pres!==undefined){const k=t.dataset.pres;commit("fc-pres",()=>{S.clock[k]=Math.max(0,+t.value||0);});return;}
  if(t.dataset&&t.dataset.fccol!==undefined){const k=t.dataset.fccol;commit("fc-col",()=>{S.clock[k]=t.value;});return;}
  if(t.id==="noteSearch"){noteQuery=t.value;filterNotes();return;}
  if(t.id==="fcWcSearch"){fcWcRender(t.value);return;}
  if(t.id==="fDur"){const o=$("#fDurOut");if(o)o.textContent=t.value;return;}
  if(t.dataset&&t.dataset.ret){commit("retention",()=>{S.retention[t.dataset.ret]=clamp(1,60,+t.value||5);});Snapshots.prune();fillDataCards();return;}
  if(t.dataset&&t.dataset.qset){const k=t.dataset.qset;
    commit("qset-"+k,()=>{S.quantum[k]=t.type==="checkbox"?t.checked:(t.type==="range"?+t.value:t.value);});
    const o=document.getElementById("qs_"+k+"Out");if(o)o.textContent=t.value;return;}
  if(t.dataset&&t.dataset.set)applySetting(t.dataset.set,t);
  /* weekly / monthly intention planning */
  if(t.dataset&&t.dataset.mit!==undefined){const i=+t.dataset.mit;
    commit("wp-mit",()=>{S.weeklyPlan.mits[i].text=t.value;});return;}
  if(t.dataset&&t.dataset.wp==="intention"){
    commit("wp-intention",()=>{S.weeklyPlan.intention=t.value;});return;}
  if(t.dataset&&t.dataset.ifthen){const [i,f]=t.dataset.ifthen.split(":");
    commit("wp-ifthen",()=>{S.weeklyPlan.ifThens[+i][f]=t.value;});return;}
  if(t.dataset&&t.dataset.mp==="theme"){
    commit("mp-theme",()=>{S.monthlyPlan.theme=t.value;});return;}
  if(t.dataset&&t.dataset.mgoal!==undefined){const i=+t.dataset.mgoal;
    commit("mp-goal",()=>{S.monthlyPlan.goals[i].text=t.value;});return;}
});
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
    if($("#modalRoot").firstChild||$("#obBack"))return;
    e.preventDefault();Cmdk.open();
  }
});
/* Timeline drag: transform-based, clamped, commit-on-release */
document.addEventListener("pointerdown",e=>{
  if(route!=="planner")return;
  const blk=e.target.closest(".tl-block");
  if(!blk||e.target.closest("button"))return;
  const b=byId(S.timelineBlocks,blk.dataset.bl);if(!b)return;
  e.preventDefault();
  const startY=e.clientY,origTop=b.start/60*HOUR_H;
  const maxTop=Math.max(0,(24*60-b.dur)/60*HOUR_H);
  blk.style.transition="none";blk.style.zIndex="9";
  let curTop=origTop;
  blk.classList.add("lifting");
  const move=ev=>{curTop=clamp(0,maxTop,origTop+(ev.clientY-startY));blk.style.transform=`translateY(${curTop-origTop}px) scale(1.02)`;};
  const up=()=>{
    blk.removeEventListener("pointermove",move);
    blk.removeEventListener("pointerup",up);
    blk.removeEventListener("pointercancel",up);
    blk.style.transition="";blk.style.zIndex="";blk.style.transform="";blk.classList.remove("lifting");
    window.__tlDrop=Date.now(); /* the block is already where you dropped it: no slide (js/motion.js) */
    const snapped=clamp(0,24*60-b.dur,Math.round((curTop/(HOUR_H/60))/15)*15);
    if(snapped!==b.start){commit("block-move",()=>{b.start=snapped;});Regions.plannerBlocks();Regions.exec();toast(`Moved to ${minFmt(snapped)}`);}
  };
  blk.addEventListener("pointermove",move);
  blk.addEventListener("pointerup",up);
  blk.addEventListener("pointercancel",up);
  try{blk.setPointerCapture(e.pointerId);}catch(err){hwarn("app.up",err);}
});

/* ================================================================
   LAYER 12 — Focus timer (timestamp-based, drift-proof)
================================================================ */
let FOCUS=null;
function fmtClock(s){s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
function startFocusSession(type,subject,minutes,link){
  if(FOCUS&&FOCUS.timer)clearInterval(FOCUS.timer);
  const total=Math.max(1,Math.round(minutes*60)); /* keep seconds precision from custom countdown */
  FOCUS={id:uid(),type,subject,total,left:total,distractions:0,paused:false,pausedTotal:0,pauseStart:0,
    endsAt:Date.now()+total*1000,startedAt:Date.now(),link:link||null,timer:null,
    status:"running",plannedMin:Math.max(1,Math.round(minutes)),adjustments:[]};
  TE.kick();
  persistFocusSoon();
  try{document.documentElement.classList.add("focusing");}catch(e){hwarn("app.startFocusSession",e);}
  a11yAnnounce(`Focus session started. ${subject}. ${Math.round(minutes)} minutes.`);
  try{if(window.Cloud&&Cloud.enabled)Cloud.claimTimer({kind:"focus",label:subject,totalSeconds:total});}catch(e){hwarn("app.startFocusSession",e);}
  viewFocus();
}
function tickFocus(){
  const f=FOCUS;if(!f)return;
  document.title=(f.overtime?"+":"")+fmtClock(Math.max(0,f.left))+" · Focusing — Habitus OS";
  persistFocusSoon();
}
/* Canonical session classification: focus analytics count only genuine focus work.
   A linked block/task references the ONE session record — never a copied time value. */
const NON_FOCUS_SESSION_TYPES=["Stopwatch","Calculation","Practice","Actual"];
const isFocusSession=s=>s&&!NON_FOCUS_SESSION_TYPES.includes(s.type);
/* Timer lifecycle: planned → running → paused → completed | completed-with-overtime
   | ended-early | cancelled | interrupted | recovered. Cancelled ≠ ended-early. */
function buildSessionRecord(f,{status,finished}){
  const now=Date.now();
  const plannedMin=f.plannedMin||Math.max(1,Math.round(f.total/60));
  const pauseSecs=Math.round(((f.pausedTotal||0)+(f.paused?now-(f.pauseStart||now):0))/1000);
  const otSecs=f.overtime?Math.max(0,Math.round((now-(f.overtimeStart||now))/1000)):0;
  const wallSecs=Math.max(0,Math.round((now-(f.startedAt||now))/1000));
  const focusedSecs=Math.max(0,wallSecs-pauseSecs);
  return{
    id:f.id||uid(),date:dayKey(),type:f.type,subject:f.subject,
    originalPlannedSeconds:plannedMin*60,
    adjustedTotalSeconds:Math.round(f.total),
    actualWallSeconds:wallSecs,
    actualFocusedSeconds:focusedSecs,
    pausedSeconds:pauseSecs,
    overtimeSeconds:otSecs,
    minutes:finished?Math.max(1,Math.round(f.total/60)):Math.max(1,Math.round(focusedSecs/60)),
    distractions:f.distractions||0,quality:4,
    taskId:null,projectId:((f.link||{}).projectId)||null,blockId:null,
    linkedQuantumTopicId:((f.link||{}).quantumTopicId)||null,
    linkedQuantumProjectId:((f.link||{}).quantumProjectId)||null,
    outcome:"",difficulty:3,energy:3,note:"",
    bookId:f.bookId||null,pages:Math.max(0,Math.round(+f.pages||0)),clockId:f.clockId||null,
    startedAt:f.startedAt||null,endedAt:now,
    status,
    plannedStart:f.startedAt||null,
    plannedEnd:(f.startedAt||now)+plannedMin*60000,
    plannedDuration:plannedMin*60,          /* original plan — never mutated by ± adjustments */
    actualStart:f.startedAt||null,actualEnd:now,
    actualFocusedDuration:focusedSecs,      /* wall time minus pauses */
    adjustedDuration:Math.round(f.total),   /* plan ± adjustments */
    pauseDuration:pauseSecs,overtimeDuration:otSecs,
    adjustments:(f.adjustments||[]).slice(),
    /* legacy compat */
    completed:status==="completed"||status==="completed-with-overtime",
    plannedMin,overtimeMin:Math.round(otSecs/60),pausedMin:Math.round(pauseSecs/60)
  };
}
function endFocusSession(finished){
  const f=FOCUS;if(!f)return;clearInterval(f.timer);FOCUS=null;
  try{if(window.Cloud&&Cloud.enabled)Cloud.releaseTimer();}catch(e){hwarn("app.endFocusSession",e);}
  try{document.documentElement.classList.remove("focusing");}catch(e){hwarn("app.endFocusSession",e);}
  if(fcFocusInst){FC.remove(fcFocusInst);fcFocusInst=null;}
  if(DB.available)DB.putMeta("focus",null).catch(e=>hwarn("app.endFocusSession",e));
  document.title="Habitus OS — Research Command Center";
  if(finished&&!f.overtime){
    FC_Audio.focusDone(S.clock.volume);
    notifyUser("Focus session complete",`${f.subject||"Session"} is complete.`,"habitus-focus-complete");
    a11yAnnounce("Focus session complete.");
  }
  TE.persistSoon();
  const status=finished?(f.overtime?"completed-with-overtime":"completed"):"ended-early";
  const rec=buildSessionRecord(f,{status,finished});
  const mins=rec.minutes;
  const lk=f.link||{};
  const dayBlocks=S.timelineBlocks.filter(bl=>bl.date===dayKey()&&!bl.logged).sort((a,b)=>a.start-b.start);
  const nowM=new Date().getHours()*60+new Date().getMinutes();
  const sug=lk.blockId||(dayBlocks.find(bl=>nowM>=bl.start-30&&nowM<=bl.start+bl.dur+30)||{}).id||"";
  const openTasks=S.tasks.filter(t=>!t.done);
  openModal("Session complete",`${f.type} · ${f.subject} — ${mins} min · ${f.distractions} distraction(s) logged`,
    `<div class="field-row">
      <div><label class="f" for="mSBlock">Linked plan block</label><select class="input" id="mSBlock" name="blockId" style="margin-top:.32rem"><option value="">—</option>${dayBlocks.map(bl=>`<option value="${bl.id}"${sug===bl.id?" selected":""}>${minFmt(bl.start)} · ${esc(bl.title)}</option>`).join("")}</select></div>
      <div><label class="f" for="mSTask">Linked task</label><select class="input" id="mSTask" name="taskId" style="margin-top:.32rem"><option value="">—</option>${openTasks.map(t=>`<option value="${t.id}"${lk.taskId===t.id?" selected":""}>${esc(t.title)}</option>`).join("")}</select></div>
    </div>`+
    field("Outcome","outcome","","What came out of this session?")+
    `<div class="field-row">
      <div><label class="f" for="mDiff">Difficulty (1–5)</label><select class="input" id="mDiff" name="difficulty" style="margin-top:.32rem">${[1,2,3,4,5].map(i=>`<option${i===3?" selected":""}>${i}</option>`).join("")}</select></div>
      <div><label class="f" for="mEnergy">Energy (1–5)</label><select class="input" id="mEnergy" name="energy" style="margin-top:.32rem">${[1,2,3,4,5].map(i=>`<option${i===3?" selected":""}>${i}</option>`).join("")}</select></div>
    </div>`+
    `<label class="f" id="qLabel">Session quality (1–5)</label><div class="mood-row" id="qRow" role="group" aria-labelledby="qLabel">${[1,2,3,4,5].map(i=>`<button type="button" class="mood-btn ${i===4?"sel":""}" data-q="${i}" aria-pressed="${i===4}" aria-label="Quality ${i} of 5">${["😞","😐","🙂","😄","🤩"][i-1]}</button>`).join("")}</div><input type="hidden" name="quality" id="qVal" value="4"/>`+
    `<label class="f" for="mNote">Session note</label><textarea class="input" id="mNote" name="note" rows="2" style="margin-top:.32rem" placeholder="Key insight, blocker, next step…"></textarea>`,
    v=>{
      const task=byId(S.tasks,v.taskId)||null;
      const projId=task&&task.projectId?task.projectId:(lk.projectId||null);
      const sess={...rec,
        taskId:v.taskId||null,projectId:projId,blockId:v.blockId||null,
        _noSync:!!(window.Cloud&&Cloud.supersededTimer),
        quality:+v.quality||4,outcome:String(v.outcome||"").trim(),
        difficulty:+v.difficulty||3,energy:+v.energy||3,note:String(v.note||"").trim()};
      commit("end-session",()=>{
        S.focusSessions.push(sess);
        if(sess.bookId&&sess.pages)rdAddBookPages(sess.bookId,sess.pages);
        if(sess.blockId){const b=byId(S.timelineBlocks,sess.blockId);
          if(b){b.sessionIds=b.sessionIds||[];if(!b.sessionIds.includes(sess.id))b.sessionIds.push(sess.id);
            /* Actual execution record from the session timestamps */
            if(b.actualStart==null&&sess.startedAt&&sess.endedAt){
              const d=new Date(sess.startedAt);
              b.actualStart=d.getHours()*60+d.getMinutes();
              b.actualEnd=b.actualStart+Math.max(1,Math.round((sess.endedAt-sess.startedAt)/60000));
              if(!b.done){b.done=true;b.status="done";b.execState="completed";}
            }}}
      });
      if(S.clock.breakAfter&&!FC_BREAK.active){
        const todayCount=S.focusSessions.filter(s=>s.date===dayKey()&&isFocusSession(s)).length;
        fcStartBreak(todayCount>0&&todayCount%S.clock.sessionsBeforeLong===0);
      }
      Regions.sessions();Regions.exec();Regions.dashToday();Regions.dashStats();Regions.dashScore();updateMiniScore();toast("Session logged");},
    "Save session",UI_I.focus);
  const qr=$("#qRow");
  if(qr)qr.addEventListener("click",e=>{const b=e.target.closest("[data-q]");if(!b)return;
    $$("#qRow .mood-btn").forEach(x=>{const on=x===b;x.classList.toggle("sel",on);x.setAttribute("aria-pressed",String(on));});
    const qv=$("#qVal");if(qv)qv.value=b.dataset.q;});
}

/* ================================================================
   LAYER 13 — Command palette
================================================================ */
const Cmdk={
  cmds:[
    {t:"Today",s:"Go to",i:UI_I.sunrise,run:()=>go("today")},{t:"Focus",s:"Go to",i:UI_I.focus,run:()=>go("focus")},
    {t:"Planner",s:"Go to",i:UI_I.calendar,run:()=>go("planner")},{t:"Tasks",s:"Go to",i:UI_I.check,run:()=>go("tasks")},
    {t:"Habits",s:"Go to",i:UI_I.focus,run:()=>go("habits")},{t:"Projects",s:"Go to",i:UI_I.atom,run:()=>go("research/projects")},
    {t:"Concept notes",s:"Go to",i:UI_I.pen,run:()=>go("notes")},{t:"Journal",s:"Go to",i:UI_I.quote,run:()=>go("journal")},
    {t:"Weekly review",s:"Go to",i:UI_I.history,run:()=>go("review")},{t:"Goals",s:"Go to",i:UI_I.target,run:()=>go("goals")},
    {t:"Resource Hub",s:"Go to",i:UI_I.book,run:()=>go("resources")},{t:"Content Studio",s:"Go to",i:UI_I.clapper,run:()=>go("studio")},
    {t:"Topics",s:"Go to",i:UI_I.grad,run:()=>go("learn/topics")},{t:"Calculations",s:"Go to",i:UI_I.flask,run:()=>go("lab")},
    {t:"Analytics",s:"Go to",i:UI_I.chart,run:()=>go("analytics")},{t:"Connections",s:"Go to",i:UI_I.sparkle,run:()=>go("connections")},
    {t:"Settings",s:"Go to",i:UI_I.sliders,run:()=>go("settings")},
    {t:"Start review queue",s:"Action",i:UI_I.star,run:()=>{go("learn/topics");setTimeout(()=>{const q=reviewQueue();if(q.length)reviewModal(q[0]);},120);}},
    {t:"Problem flashcards",s:"Action",i:UI_I.target,run:()=>{go("learn/topics");setTimeout(greDrillModal,120);}},
    {t:"Log calculation run",s:"Create",i:UI_I.flask,run:()=>{go("lab");setTimeout(()=>calcRunModal(null),120);}},
    {t:"Start focus session",s:"Action",i:UI_I.play,run:()=>go("focus")},
    {t:"Open flip clock",s:"Action",i:UI_I.clock,run:()=>openClock("clock")},
    {t:"Open my clock",s:"Action",i:UI_I.timer,run:()=>{location.href="./clock.html";}},
    {t:"Open scientific calculator",s:"Action",i:UI_I.calc||UI_I.focus,run:()=>openCalculator()},
    {t:"Plan my day",s:"Action",i:UI_I.sunrise,run:()=>pdOpen(dayKey())},
    {t:"Replan rest of today",s:"Action",i:UI_I.clock,run:()=>rpOpen()},
    {t:"Start flip countdown",s:"Action",i:UI_I.focus,run:()=>openClock("countdown")},
    {t:"Open stopwatch",s:"Action",i:UI_I.timer,run:()=>openClock("stopwatch")},
    {t:"New task",s:"Create",i:UI_I.plus,run:()=>{go("tasks");setTimeout(taskModal,90);}},
    {t:"New habit",s:"Create",i:UI_I.plus,run:()=>{go("habits");setTimeout(habitModal,90);}},
    {t:"New block",s:"Create",i:UI_I.plus,run:()=>{go("planner");setTimeout(blockModal,90);}},
    {t:"New concept note",s:"Create",i:UI_I.plus,run:()=>{go("notes");setTimeout(noteModal,90);}},
    {t:"New goal",s:"Create",i:UI_I.plus,run:()=>{go("goals");setTimeout(goalModal,90);}},
    {t:"Add book",s:"Create",i:UI_I.plus,run:()=>{go("resources");setTimeout(bookModal,90);}},
    {t:"Quantum Computing",s:"Go to",i:UI_I.atom,run:()=>go("learn/quantum")},
    {t:"Add Quantum topic",s:"Create",i:UI_I.plus,run:()=>{go("learn/quantum");setTimeout(()=>qTopicModal(null),120);}},
    {t:"Start Quantum Focus",s:"Action",i:UI_I.play,run:()=>{go("learn/quantum");setTimeout(()=>qFocusModal(null),120);}},
    {t:"Open quantum review queue",s:"Action",i:UI_I.repeat,run:()=>{go("learn/quantum");setTimeout(()=>{quantumTab="reviews";QuantumWorkspace.render();},120);}},
    {t:"Add Qiskit experiment",s:"Create",i:UI_I.plus,run:()=>{go("learn/quantum");setTimeout(()=>qExperimentModal(null),120);}},
    {t:"Add Quantum paper",s:"Create",i:UI_I.plus,run:()=>{go("resources");setTimeout(()=>paperModal(null),120);}},
    {t:"Create Quantum project",s:"Create",i:UI_I.plus,run:()=>{go("learn/quantum");setTimeout(()=>qProjectTemplateModal(),120);}},
    {t:"Plan Quantum study",s:"Action",i:UI_I.calendar,run:()=>{go("learn/quantum");setTimeout(()=>qPlanModal(null),120);}},
    {t:"Capture Quantum question",s:"Create",i:UI_I.zap,run:()=>qCaptureModal()},
    {t:"Export backup (JSON)",s:"Data",i:UI_I.download,run:()=>exportModal()},
    {t:"Toggle sidebar",s:"View",i:UI_I.swap,run:()=>toggleNav()},
    {t:"Customize theme",s:"View",i:UI_I.contrast,run:()=>go("settings")}
  ],
  sel:0,
  items(q){q=(q||"").trim();
    if(!q)return this.cmds;
    const staticHits=this.cmds.filter(c=>fuzzy(c.t+" "+c.s,q));
    /* entity search: tasks, goals, projects, notes, papers, resources, quantum */
    const dyn=[];
    const push=(label,type,run)=>{if(fuzzy(label,q)&&dyn.length<12)dyn.push({t:label,s:type,i:UI_I.search,run});};
    for(const t of S.tasks)push(t.title,"Task",()=>{go("tasks");});
    for(const g of S.goals)push(g.title,"Goal",()=>{go("goals");});
    for(const p of S.projects)push(p.title,"Project",()=>{go("research/projects");});
    for(const n of S.notes)push(n.title,"Note",()=>{go("notes");});
    for(const p of S.papers)push(p.title,"Paper",()=>{go("resources");});
    for(const r of S.resources)push(r.title,"Resource",()=>{go("resources");});
    for(const t of S.quantumTopics)push(t.title,"Quantum topic",()=>{go("learn/quantum");setTimeout(()=>{quantumTab="topics";qTopicDrawer(t);},150);});
    for(const e of S.quantumExercises)push(e.title,"Quantum exercise",()=>{go("learn/quantum");setTimeout(()=>{quantumTab="practice";QuantumWorkspace.render();},150);});
    for(const p of S.quantumProjects)push(p.title,"Quantum project",()=>{go("learn/quantum");setTimeout(()=>{quantumTab="projects";QuantumWorkspace.render();},150);});
    for(const x of S.quantumExperiments)push(x.title,"Qiskit experiment",()=>{go("learn/quantum");setTimeout(()=>{quantumTab="lab";QuantumWorkspace.render();},150);});
    return staticHits.concat(dyn).slice(0,20);
  },
  open(){
    const root=$("#cmdkRoot");
    root.innerHTML=`<div class="cmdk-back"><div class="cmdk" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="cmdk-input"><span style="opacity:.55" aria-hidden="true">⌘</span><input id="cmdkIn" placeholder="Jump to a panel or run an action…" autocomplete="off" aria-label="Command search"/><span class="kbd">esc</span></div>
      <div class="cmdk-list" id="cmdkList" role="listbox"></div></div></div>`;
    const inp=$("#cmdkIn"),list=$("#cmdkList");this.sel=0;
    const paint=()=>{
      const items=this.items(inp.value);
      list.innerHTML=items.slice(0,9).map((c,i)=>`<div class="cmdk-item ${i===this.sel?"sel":""}" role="option" aria-selected="${i===this.sel}" data-ci="${this.cmds.indexOf(c)}"><span class="ci" aria-hidden="true">${c.i}</span><span>${esc(c.t)}</span><small>${esc(c.s)}</small></div>`).join("")||`<div class="empty">No matches.</div>`;
      $$(".cmdk-item",list).forEach(el=>{
        el.onclick=()=>{this.close();this.cmds[+el.dataset.ci].run();};
        el.onmousemove=()=>{const i=[...list.children].indexOf(el);if(i>=0&&i!==this.sel){this.sel=i;$$(".cmdk-item",list).forEach((x,j)=>{x.classList.toggle("sel",j===i);x.setAttribute("aria-selected",String(j===i));});}};
      });
    };
    inp.oninput=()=>{this.sel=0;paint();};
    inp.onkeydown=e=>{
      const items=this.items(inp.value).slice(0,9);
      if(e.key==="ArrowDown"){e.preventDefault();this.sel=Math.min(items.length-1,this.sel+1);paint();}
      else if(e.key==="ArrowUp"){e.preventDefault();this.sel=Math.max(0,this.sel-1);paint();}
      else if(e.key==="Enter"){const c=items[this.sel];if(c){this.close();c.run();}}
      else if(e.key==="Escape")this.close();
    };
    $(".cmdk-back",root).addEventListener("click",e=>{if(e.target.classList.contains("cmdk-back"))this.close();});
    paint();setTimeout(()=>inp.focus(),30);
  },
  close(){$("#cmdkRoot").innerHTML="";}
};

/* ================================================================
   LAYER 14 — Onboarding overlay ("Judge Me" wizard)
================================================================ */
const Onboarding={
  data:null,
  steps(){return 7;},
  start(){
    this.close(); /* never stack overlays: duplicate IDs left the visible Continue inert */
    this.data={step:0,identity:S.identity||"I am a disciplined researcher",
      roles:new Set(S.roles),areas:new Set(S.focusAreas),
      deep:S.deepWorkTarget,study:S.studyTarget,water:S.waterTarget,period:S.preferredStudy||"Evening"};
    this.render();
  },
  render(){
    const d=this.data,n=this.steps();
    const bar=Array.from({length:n},(_,i)=>`<i class="${i<=d.step?"on":""}" aria-hidden="true"></i>`).join("");
    let body="";
    if(d.step===0)body=`<p class="ob-promise font-display">${HABITUS_PROMISE}</p><div class="ob-eyebrow">Step 1 of ${n} · Identity</div><h2 class="font-display">Who are <span class="grad">you</span> becoming?</h2><p class="ob-sub">Habits follow identity. Write it as a fact, not a wish.</p><label class="f" for="obId">I am…</label><input class="input" id="obId" value="${esc(d.identity)}" placeholder="e.g. I am a disciplined researcher"/>`;
    else if(d.step===1)body=`<div class="ob-eyebrow">Step 2 of ${n} · Roles</div><h2 class="font-display">Which <span class="grad">roles</span> matter now?</h2><p class="ob-sub">Pick every hat you wear. These shape your dashboard and focus areas.</p><div class="chips" id="obRoles" role="group" aria-label="Roles">${[...new Set([...OB_ROLES,...S.roles])].map(r=>`<button type="button" class="chip ${d.roles.has(r)?"sel":""}" data-r="${esc(r)}" aria-pressed="${d.roles.has(r)}">${esc(r)}</button>`).join("")}</div><div class="ob-hint">Tap to toggle. Your existing roles are already selected.</div>`;
    else if(d.step===2)body=`<div class="ob-eyebrow">Step 3 of ${n} · Focus areas</div><h2 class="font-display">Where does <span class="grad">attention</span> go?</h2><p class="ob-sub">Your deep-work subjects and planning domains.</p><div class="chips" id="obAreas" role="group" aria-label="Focus areas">${[...new Set([...OB_AREAS,...S.focusAreas])].map(a=>`<button type="button" class="chip ${d.areas.has(a)?"sel":""}" data-a="${esc(a)}" aria-pressed="${d.areas.has(a)}">${esc(a)}</button>`).join("")}</div>`;
    else if(d.step===3)body=`<div class="ob-eyebrow">Step 4 of ${n} · Deep work</div><h2 class="font-display">Daily <span class="grad">deep work</span> target</h2><p class="ob-sub">The non-negotiable minutes of real focus per day.</p><div class="dur-big mono"><span id="obDeepO">${d.deep}</span><small> min / day</small></div><div class="slider-row" style="max-width:420px"><input type="range" id="obDeep" min="15" max="300" step="15" value="${d.deep}" aria-label="Deep work target minutes"/></div>`;
    else if(d.step===4)body=`<div class="ob-eyebrow">Step 5 of ${n} · Study</div><h2 class="font-display">Daily <span class="grad">study</span> target</h2><p class="ob-sub">GRE, papers, courses — learning time per day.</p><div class="dur-big mono"><span id="obStudyO">${d.study}</span><small> min / day</small></div><div class="slider-row" style="max-width:420px"><input type="range" id="obStudy" min="15" max="300" step="15" value="${d.study}" aria-label="Study target minutes"/></div>`;
    else if(d.step===5)body=`<div class="ob-eyebrow">Step 6 of ${n} · Rhythm</div><h2 class="font-display">When do you do your <span class="grad">best</span> work?</h2><p class="ob-sub">Your dashboard greets you and plans around this.</p><div class="seg" id="obPeriod" role="group" aria-label="Preferred study period" style="margin-top:.6rem">${OB_PERIODS.map(p=>`<button type="button" data-p="${p}" class="${d.period===p?"sel":""}" aria-pressed="${d.period===p}">${p}</button>`).join("")}</div><div class="dur-big mono" style="margin-top:1.4rem"><span id="obWaterO">${d.water}</span><small> ${UI_I.drop} glasses / day</small></div><div class="slider-row" style="max-width:420px"><input type="range" id="obWater" min="2" max="16" value="${d.water}" aria-label="Water target glasses"/></div>`;
    else body=`<div class="ob-eyebrow">Step 7 of ${n} · Ready</div><h2 class="font-display">Your command center is <span class="grad">calibrated</span>.</h2><p class="ob-sub">Here's your operating contract:</p><div class="kv"><span class="k">Identity</span><span>${esc(d.identity)}</span></div><div class="kv"><span class="k">Roles</span><span>${esc([...d.roles].join(" · ")||"—")}</span></div><div class="kv"><span class="k">Focus areas</span><span>${esc([...d.areas].join(" · ")||"—")}</span></div><div class="kv"><span class="k">Deep work</span><span class="mono">${d.deep} min/day</span></div><div class="kv"><span class="k">Study</span><span class="mono">${d.study} min/day</span></div><div class="kv"><span class="k">Water</span><span class="mono">${d.water} glasses/day</span></div>`;
    document.body.insertAdjacentHTML("beforeend",`<div class="ob-back" id="obBack"><div class="ob-card" role="dialog" aria-modal="true" aria-label="Setup wizard"><div class="ob-steps" aria-hidden="true">${bar}</div>${body}<div class="ob-foot"><button class="btn btn-ghost" id="obBackBtn" ${d.step===0?"disabled style='opacity:0'":""}>← Back</button><button class="btn btn-primary" id="obNext">${d.step===n-1?"Enter Habitus OS →":"Continue →"}</button></div></div></div>`);
    this.wire();
  },
  wire(){
    const d=this.data,next=$("#obNext"),back=$("#obBackBtn");
    const sync=()=>{const v=$("#obId");if(v)d.identity=v.value;};
    const r=$("#obRoles");if(r)r.addEventListener("click",e=>{const b=e.target.closest("[data-r]");if(!b)return;const v=b.dataset.r;d.roles.has(v)?d.roles.delete(v):d.roles.add(v);const on=d.roles.has(v);b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});
    const a=$("#obAreas");if(a)a.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;const v=b.dataset.a;d.areas.has(v)?d.areas.delete(v):d.areas.add(v);const on=d.areas.has(v);b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});
    const od=$("#obDeep");if(od)od.oninput=()=>{d.deep=+od.value;$("#obDeepO").textContent=od.value;};
    const os=$("#obStudy");if(os)os.oninput=()=>{d.study=+os.value;$("#obStudyO").textContent=os.value;};
    const ow=$("#obWater");if(ow)ow.oninput=()=>{d.water=+ow.value;$("#obWaterO").textContent=ow.value;};
    const op=$("#obPeriod");if(op)op.addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(!b)return;d.period=b.dataset.p;$$("button",op).forEach(x=>{const on=x===b;x.classList.toggle("sel",on);x.setAttribute("aria-pressed",String(on));});});
    const inp=$("#obId");if(inp){setTimeout(()=>inp.focus(),60);inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();next.click();}};}
    if(back&&d.step>0)back.onclick=()=>{sync();this.close();d.step--;this.render();};
    next.onclick=()=>{sync();if(d.step<this.steps()-1){this.close();d.step++;this.render();}else this.finish();};
  },
  close(){document.querySelectorAll(".ob-back").forEach(b=>b.remove());},
  finish(){
    const d=this.data;
    commit("onboarding",()=>{S.identity=(d.identity||"").trim()||S.identity;S.roles=[...d.roles];S.focusAreas=[...d.areas];S.deepWorkTarget=d.deep;S.studyTarget=d.study;S.waterTarget=d.water;S.preferredStudy=d.period;S.onboarded=true;});
    this.close();applyTheme();render();toast("Welcome to Habitus OS");
  }
};

/* ================================================================
   LAYER 15 — Boot
================================================================ */
let _lastDayKey=dayKey();
function tick(){
  const n=new Date();let h=n.getHours();const ap=h>=12?"PM":"AM";h=h%12||12;
  $("#clock").textContent=h+":"+String(n.getMinutes()).padStart(2,"0")+" "+ap;
  $("#dateLine").textContent=n.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
  // Day rollover: refresh the workspace when midnight passes while the app is open
  const dk=dayKey(n);
  if(dk!==_lastDayKey){
    _lastDayKey=dk;
    try{
      // Active timers keep running; just re-render the current view with the new day's data
      planOnNewDay();
      render();
      toast("New day — workspace refreshed");
    }catch(e){hwarn("app.tick",e);}
  }
}
$("#menuFab").addEventListener("click",()=>document.body.classList.toggle("menu-open"));
/* One table pattern on phones: wide data tables become stacked cards, each cell labelled with its column. */
function stackTables(root){
  (root||document).querySelectorAll("table.tbl,table.dtable,table.pd-table,table.pva-t").forEach(t=>{
    if(t.dataset.stacked===String(t.rows.length))return;
    const head=t.tHead&&t.tHead.rows[0];if(!head)return;
    if(t.querySelector("[colspan],[rowspan]"))return;
    const labels=[...head.cells].map(c=>c.textContent.trim());
    t.classList.add("stack-t");
    [...t.tBodies].forEach(b=>[...b.rows].forEach(r=>[...r.cells].forEach((c,i)=>{if(!c.hasAttribute("data-l"))c.setAttribute("data-l",labels[i]||"");})));
    t.dataset.stacked=String(t.rows.length);
  });
}
{const v=document.getElementById("view");if(v&&"MutationObserver" in window){let q=0;
  new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;stackTables(v);});}).observe(v,{childList:true,subtree:true});}}
/* Show the search shortcut the way this keyboard writes it (touch screens hide it in CSS). */
{const k=document.getElementById("cmdkKey");if(k){const mac=/Mac|iPhone|iPad/i.test((navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||"");k.textContent=mac?"⌘K":"Ctrl K";}}
$("#scrim").addEventListener("click",()=>document.body.classList.remove("menu-open"));
$("#importFile").addEventListener("change",e=>{
  const f=e.target.files[0];if(!f)return;
  handleImportFile(f);e.target.value="";
});
/* Range sliders show their value in a sibling <output>: <input data-out="pOut">.
   Replaces inline oninput="" handlers, which a content security policy blocks. */
document.addEventListener("input",e=>{
  const id=e.target&&e.target.dataset&&e.target.dataset.out;if(!id)return;
  const o=document.getElementById(id);if(o)o.textContent=e.target.value+"%";
});
