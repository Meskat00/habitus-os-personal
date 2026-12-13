"use strict";
const BUILD="5.3.2"; /* bump every release; shown in Settings + DB dialog */
/* ---------- application namespace (single public surface) ---------- */
window.Habitus=window.Habitus||{};
/* Recoverable diagnostics log: noncritical failures land here, never thrown to the user.
   Surfaced in Settings → Diagnostics. Ring buffer, max 120 entries. */
const Diag={
  _buf:[],
  log(area,msg,detail){
    try{
      this._buf.push({t:Date.now(),area:String(area||"?"),msg:String(msg||"?"),
        detail:detail!=null?String(detail).slice(0,300):""});
      if(this._buf.length>120)this._buf.splice(0,this._buf.length-120);
    }catch(e){hwarn("core.log",e);}
  },
  list(){return this._buf.slice().reverse();},
  clear(){this._buf.length=0;}
};
/* ================================================================
   LAYER 0 — Utilities
================================================================ */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clamp=(lo,hi,v)=>Math.min(hi,Math.max(lo,v));
const dayKey=(d=new Date())=>{const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate());};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const parseD=iso=>{const[a,b,c]=String(iso).split("-").map(Number);return new Date(a,(b||1)-1,c||1);};
const fmtD=iso=>{if(!iso)return "—";return parseD(iso).toLocaleDateString(undefined,{month:"short",day:"numeric"});};
const fmtDT=iso=>{if(!iso)return "—";return parseD(iso).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});};
const mondayOf=(d=new Date())=>{const x=new Date(d);const dow=(x.getDay()+6)%7;x.setDate(x.getDate()-dow);return dayKey(x);};
const minFmt=m=>{let h=Math.floor(m/60)%24;const ap=h>=12?"PM":"AM";h=h%12||12;return h+":"+String(m%60).padStart(2,"0")+" "+ap;};
const debounce=(fn,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};

/* ================================================================
   LAYER 1 — Store: state, validation, quota-safe persistence
================================================================ */
function mkHist(pattern){const h={};for(let i=0;i<10;i++){if(pattern(i))h[dayKey(addDays(new Date(),-i))]=true;}return h;}
const FC_THEMES=["cockpit","quantum","deepfocus","paper","terminal","present","custom"];
const FC_ANIMS=["real","gentle","crossfade","none"];
function defaultClockPrefs(){return{
  mode:"clock",h12:false,seconds:true,showDate:true,tzLabel:true,
  theme:"cockpit",cardSize:"md",anim:"real",
  flipSound:false,tickSound:false,tickHidden:false,chime:false,volume:0.6,
  worldClocks:[],wakeLock:false,notifications:false,keepImmersive:false,presVibrate:false,
  focusSecs:1500,customPresets:[],recentDurations:[],
  focusPreset:50,breakMin:5,longBreakMin:15,sessionsBeforeLong:4,overtime:true,breakAfter:true,
  presWarn1:5,presWarn2:2,presWarnMode:"time",presDir:"down",presOvertime:true,
  customCard:"#161c2b",customDigit:"#eef2ff",customBg:"#0a0d16",customAccent:"#8b5cf6"
};}
function seedState(){
  return {
    v:2, schemaVersion:"5.1", onboarded:false,
    identity:"I am a disciplined researcher",
    roles:["Physics researcher"], focusAreas:["DFT / CASTEP","Quantum Computing","GRE Physics"],
    preferredStudy:"Evening", deepWorkTarget:90, studyTarget:120, waterTarget:8,
    scoreWeights:{execution:30,focus:30,learning:20,wellbeing:20},
    theme:{preset:"cockpit",accent:"#8b5cf6",bgfx:"aurora",radius:16,fontScale:100,density:"auto",nav:"full"},
    clock:defaultClockPrefs(),
    habits:[], tasks:[], projects:[], notes:[], focusSessions:[], timelineBlocks:[],
    journalEntries:[], weeklyReviews:[], goals:[], books:[], topics:[], problems:[],
    calcRuns:[], papers:[], manuscripts:[], resources:[], studioItems:[],
        water:{}, blocksDate:null, trash:[], showScore:true,
    weeklyPlan:{weekKey:"",mits:[{text:"",done:false},{text:"",done:false},{text:"",done:false}],intention:"",ifThens:[]},
    monthlyPlan:{monthKey:"",theme:"",goals:[{text:"",done:false},{text:"",done:false},{text:"",done:false}]}
  };
}
/* Best-effort migration from legacy keys */
function migrateLegacy(){
  for(const key of ["habitus-os:v1","habitus-full:v1","habitusPro.state.v1"]){
    try{
      const raw=localStorage.getItem(key);if(!raw)continue;
      const o=JSON.parse(raw),d=(o&&typeof o==="object")?(o.state||o):null;
      if(!d||typeof d!=="object")continue;
      const S=seedState();let touched=false;
      const take=(k,fn)=>{if(Array.isArray(d[k])&&d[k].length){fn(d[k]);touched=true;}};
      take("habits",a=>{S.habits=a.map(h=>({id:h.id||uid(),name:h.name||h.title||"Habit",icon:h.icon||"◎",history:h.history||h.days||{}}));});
      take("tasks",a=>{S.tasks=a.map(x=>({id:x.id||uid(),title:x.title||x.text||"Untitled task",priority:x.priority||"med",top:!!(x.top||x.topPriority),mustWin:!!x.mustWin,due:x.due||x.dueDate||"",done:!!x.done,doneDate:x.doneDate||"",createdAt:x.createdAt||dayKey()}));});
      take("researchProjects",a=>{S.projects=a;});take("projects",a=>{S.projects=a;});
      take("conceptNotes",a=>{S.notes=a;});take("notes",a=>{S.notes=a;});
      take("focusSessions",a=>{S.focusSessions=a;});take("timelineBlocks",a=>{S.timelineBlocks=a;});
      take("journalEntries",a=>{S.journalEntries=a;});take("weeklyReviews",a=>{S.weeklyReviews=a;});
      take("goals",a=>{S.goals=a;});take("books",a=>{S.books=a;});
      if(typeof d.identity==="string"&&d.identity){S.identity=d.identity;touched=true;}
      if(Array.isArray(d.roles)&&d.roles.length){S.roles=d.roles;touched=true;}
      if(Array.isArray(d.focusAreas)&&d.focusAreas.length){S.focusAreas=d.focusAreas;touched=true;}
      const w=d.scoreWeights||d.weights;
      if(w&&typeof w==="object"){S.scoreWeights=Object.assign(S.scoreWeights,w);touched=true;}
      ["deepWorkTarget","studyTarget","waterTarget","preferredStudy"].forEach(k=>{if(d[k]!==undefined){S[k]=d[k];touched=true;}});
      if(d.theme&&typeof d.theme==="object"){
        const th=d.theme;
        if(th.preset)S.theme.preset=th.preset;
        if(th.accent)S.theme.accent=th.accent;
        if(th.bgfx)S.theme.bgfx=th.bgfx;else if(th.bg)S.theme.bgfx=th.bg;
        ["radius","fontScale","density","nav"].forEach(k=>{if(th[k]!==undefined)S.theme[k]=th[k];});
        touched=true;
      }
      if(d.water&&typeof d.water==="object"){S.water=d.water;touched=true;}
      if(touched){S.onboarded=true;return S;}
    }catch(e){/* try next key */}
  }
  return null;
}
const Store={
  state:null,
  validate(){
    const S=this.state;
    return !!S&&typeof S==="object"&&
      ["habits","tasks","projects","notes","focusSessions","timelineBlocks","journalEntries","weeklyReviews","goals","books"]
      .every(k=>Array.isArray(S[k]));
  },
  /** Single choke-point for every mutation: mutate → validate → persist. */
  commit(label,fn){
    fn(this.state);
    if(!this.validate())console.warn("[store] validation failed after",label);
    this.save();
    try{if(window.Cloud)Cloud.noteChange();}catch(e){hwarn("core.commit",e);}
  },
  save(){Persist.soon();},
  isQuotaError(err){
    return !!err&&(err.code===22||err.code===1014||
      err.name==="QuotaExceededError"||err.name==="NS_ERROR_DOM_QUOTA_REACHED"||
      /quota/i.test(err.message||""));
  },
  onSaveError(err){
    if(this.isQuotaError(err)){
      if(!document.querySelector(".quota-banner")){
        document.body.insertAdjacentHTML("afterbegin",
          `<div class="quota-banner" role="alert">⚠ Local storage is full — new changes may not persist. An emergency backup was downloaded; consider deleting old history or exporting & resetting.</div>`);
      }
      Toast.show("⚠ Storage full — emergency backup downloaded",4200);
      exportData("habitus-EMERGENCY-backup-"+dayKey()+".json");
    }else{
      Toast.show("Couldn't save: "+(err&&err.message||"unknown error"));
    }
  }
};
const S=seedState();
Store.state=S;
const save=()=>Store.save();
const commit=(label,fn)=>Store.commit(label,fn);
/* ---------- repositories: centralized entity access (use for new code) ----------
   All reads/writes go through here: id-stamped, metadata-stamped, committed,
   and routed to trash on delete. Keeps one canonical record per entity. */
const Repos={
  all(kind){return S[kind]||[];},
  byId(kind,id){return id?(S[kind]||[]).find(x=>x&&x.id===id)||null:null;},
  add(kind,obj,label){
    const rec=meta51(Object.assign({id:uid(),createdAt:Date.now(),updatedAt:Date.now()},obj||{}));
    commit(label||("add-"+kind),()=>{if(!Array.isArray(S[kind]))S[kind]=[];S[kind].push(rec);});
    return rec;
  },
  update(kind,id,patch,label){
    const x=this.byId(kind,id);if(!x)return null;
    commit(label||("upd-"+kind),()=>{Object.assign(x,patch||{},{updatedAt:Date.now()});});
    return x;
  },
  /* delete → trash (Archive/Unlink offered by callers where dependents exist) */
  remove(kind,id,label){
    const arr=S[kind]||[];const i=arr.findIndex(x=>x&&x.id===id);if(i<0)return false;
    const[item]=arr.splice(i,1);
    commit(label||("del-"+kind),()=>{S.trash.push({tid:uid(),kind,item,deletedAt:Date.now()});});
    return true;
  },
  /* referential-integrity check for one record's link fields */
  brokenRefs(kind,x,links){
    const out=[];
    for(const[f,tk]of links){const id=x[f];if(id&&!this.byId(tk,id))out.push({field:f,kind:tk,id});}
    return out;
  }
};
/* ---------- formatter family (durations derive from seconds) ----------
   minFmt  : minutes-of-day → "HH:MM"   (clock times: block starts)
   fmtClock: seconds → "MM:SS"          (compact durations)
   fmtDur  : seconds → "HH:MM:SS"/"MM:SS" (full durations, respects 12/24h pref)
   a11yDur : seconds → "1 hour 2 minutes" (screen-reader speech)
   fmtP    : seconds → "1h05"/"25m"     (preset chips)            */
const fmtP=s=>{s=Math.max(0,Math.round(s));return s>=3600?`${Math.floor(s/3600)}h${String(Math.floor(s%3600/60)).padStart(2,"0")}`:`${Math.round(s/60)}m`;};

/* ================================================================
   LAYER 2 — Theme engine
================================================================ */
const ACCENTS=["#8b5cf6","#22d3ee","#34d399","#fbbf24","#fb7185","#f472b6"];
/* Density resolution: "auto" picks compact on phones / narrow screens. */
function resolvedDensity(){
  const d=(S.theme&&S.theme.density)||"comfortable";
  if(d!=="auto")return d;
  try{
    if(window.matchMedia&&matchMedia("(max-width:720px)").matches)return "compact";
    if(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent||""))return "compact";
  }catch(e){hwarn("core.resolvedDensity",e);}
  return "comfortable";
}
function applyTheme(){
  const t=S.theme;
  document.documentElement.dataset.theme=t.preset;
  document.body.dataset.bgfx=t.bgfx;
  const r=document.documentElement.style;
  r.setProperty("--accent",t.accent);
  r.setProperty("--radius",t.radius+"px");
  r.setProperty("--font-scale",(t.fontScale/100).toFixed(2));
  document.body.classList.toggle("density-compact",resolvedDensity()==="compact");
  document.body.classList.toggle("nav-icons",t.nav==="icons");
  $("#identityMini").textContent=S.identity||"";
  syncCollapseIcon();updateMiniScore();
}
function applyMotion(){
  const m=S.motion||"full";
  document.documentElement.dataset.motion=m;
  const mq=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.dataset.motionEffective=(m==="none"||m==="reduced"||mq)?"reduced":"full";
}
/* Re-resolve Auto density when the viewport crosses the phone breakpoint
   (e.g. rotating the phone, resizing a desktop window). */
try{
  const __dmq=window.matchMedia&&window.matchMedia("(max-width:720px)");
  if(__dmq&&__dmq.addEventListener)__dmq.addEventListener("change",()=>{try{applyTheme();}catch(e){hwarn("core.applyMotion",e);}});
}catch(e){hwarn("core.applyMotion",e);}
/* Re-layout the planner timeline when crossing the mobile breakpoint (rotation/resize). */
try{
  const __tlmq=window.matchMedia&&window.matchMedia("(max-width:640px)");
  if(__tlmq&&__tlmq.addEventListener)__tlmq.addEventListener("change",()=>{
    try{if(typeof route!=="undefined"&&route==="planner"&&window.Regions&&Regions.plannerBlocks)Regions.plannerBlocks();}catch(e){hwarn("core.applyMotion",e);}
  });
}catch(e){hwarn("core.applyMotion",e);}
function updateMiniScore(){
  const sc=dailyScore(new Date());
  const ms=$("#miniScore");if(!ms)return;
  if(sc.total==null){ms.textContent="–";$("#miniRing").style.strokeDashoffset=100.5;}
  else{ms.textContent=Math.round(sc.total);$("#miniRing").style.strokeDashoffset=(100.5*(1-sc.total/100)).toFixed(1);}
}

/* ================================================================
   LAYER 3 — Toast + Modal (focus-trapped dialog)
================================================================ */
const Toast={
  show(msg,ms){
    const d=document.createElement("div");d.className="toast";
    d.innerHTML=`<span aria-hidden="true">✦</span><span></span>`;
    d.lastChild.textContent=msg;
    $("#toastRoot").appendChild(d);
    setTimeout(()=>{d.style.transition="opacity .4s";d.style.opacity="0";setTimeout(()=>d.remove(),400);},ms||2600);
  }
};
const toast=(m,ms)=>Toast.show(m,ms);
const Modal={
  onSubmit:null,opener:null,
  open({icon,title,sub,body,onSubmit,submitLabel,closeLabel}){
    this.opener=document.activeElement;this.onSubmit=onSubmit;
    const root=$("#modalRoot");
    root.innerHTML=
    `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><div class="modal-icon" aria-hidden="true">${esc(icon||"✦")}</div>
        <div><h2 class="font-display">${esc(title)}</h2>${sub?`<div class="m-sub">${esc(sub)}</div>`:""}</div>
        <button type="button" class="icon-btn" data-action="m-close" title="Close (Esc)" aria-label="Close dialog">✕</button></div>
      <form id="mForm"><div class="modal-body">${body}</div>
        <div class="modal-foot">${onSubmit
          ?`<button type="button" class="btn btn-ghost" data-action="m-close">Cancel</button>
          <button type="submit" class="btn btn-primary">${esc(submitLabel||"Save")} →</button>`
          /* no submit handler: the choices live in the body, so offer only a way out */
          :`<button type="button" class="btn btn-ghost" data-action="m-close">${esc(closeLabel||"Close")}</button>`}
        </div>
      </form></div></div>`;
    const back=$(".modal-back",root);
    back.addEventListener("click",e=>{if(e.target===back)this.close();});
    document.addEventListener("keydown",this.onKey);
    const f=$("#mForm .input",root);if(f)f.focus();
  },
  onKey(e){
    const root=$("#modalRoot");if(!root.firstChild)return;
    if(e.key==="Escape"){Modal.close();return;}
    if(e.key!=="Tab")return;
    const items=$$(".modal button,.modal input,.modal select,.modal textarea,.modal [tabindex]",root)
      .filter(el=>!el.disabled&&el.getClientRects().length>0);
    if(!items.length)return;
    const first=items[0],last=items[items.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  },
  close(){
    document.removeEventListener("keydown",this.onKey);
    const m=$("#modalRoot .modal");
    const done=()=>{$("#modalRoot").innerHTML="";this.onSubmit=null;if(this.opener&&this.opener.focus)this.opener.focus();};
    if(m&&document.documentElement.dataset.motionEffective!=="reduced"){m.classList.add("closing");setTimeout(done,160);}
    else done();
  },
  submit(){
    const fd=new FormData($("#mForm"));const v={};fd.forEach((val,k)=>{v[k]=val;});
    const fn=this.onSubmit;this.close();if(fn)fn(v);
  }
};
function openModal(title,sub,bodyHTML,onSubmit,submitLabel,icon,closeLabel){
  Modal.open({icon,title,sub,body:bodyHTML,onSubmit,submitLabel,closeLabel});
}
const field=(label,name,val,ph,type)=>`<label class="f">${esc(label)}<input class="input" style="margin-top:.32rem" name="${esc(name)}" type="${type||"text"}" value="${esc(val??"")}" placeholder="${esc(ph||"")}"/></label>`;

/* ================================================================
   LAYER 4 — Chart registry (extensible, no runtime patching)
================================================================ */
const Charts={
  registry:{},
  register(name,fn){this.registry[name]=fn;},
  draw(scope){
    $$("canvas[data-chart]",scope||document).forEach(cv=>{
      const fn=this.registry[cv.dataset.chart];
      if(fn){try{fn(cv);}catch(e){console.warn("[chart]",cv.dataset.chart,e);}}
    });
  }
};
function setupCanvas(cv,h){
  const dpr=window.devicePixelRatio||1,w=cv.clientWidth||600;
  cv.width=w*dpr;cv.height=h*dpr;cv.style.height=h+"px";
  const c=cv.getContext("2d");c.scale(dpr,dpr);return[c,w,h];
}
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
function accentGrad(c,W,H,horizontal){
  const g=horizontal?c.createLinearGradient(0,0,W,0):c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,cssVar("--accent")||"#8b5cf6");g.addColorStop(1,cssVar("--accent2")||"#22d3ee");return g;
}
function paintBars(cv,vals,labels){
  const[c,W,H]=setupCanvas(cv,170);
  const nums=vals.filter(v=>v!=null);
  if(!nums.length){c.fillStyle=cssVar("--faint")||"#888";c.font="13px Inter";c.textAlign="center";c.fillText("No data yet.",W/2,H/2);return;}
  const max=Math.max(...nums,1),n=vals.length,gap=6,bw=(W-gap*(n-1))/n,grad=accentGrad(c,W,H);
  vals.forEach((v,i)=>{
    if(v==null)return;
    const bh=Math.max(3,(H-24)*v/max),x=i*(bw+gap),y=H-16-bh;
    c.fillStyle=grad;c.beginPath();
    if(c.roundRect)c.roundRect(x,y,bw,bh,4);else c.rect(x,y,bw,bh);
    c.fill();
    if(labels&&labels[i]){c.fillStyle=cssVar("--faint")||"#888";c.font="9px Inter";c.textAlign="center";c.fillText(labels[i],x+bw/2,H-3);}
  });
}
function paintHbars(cv,rows){
  const[c,W,H]=setupCanvas(cv,Math.max(120,rows.length*34+20));
  if(!rows.length){c.fillStyle=cssVar("--faint")||"#888";c.font="13px Inter";c.textAlign="center";c.fillText("No data yet.",W/2,H/2);return;}
  const max=Math.max(...rows.map(r=>r.v),1),grad=accentGrad(c,W,H,true);
  const trackX=140,trackW=Math.max(40,W-trackX-72);
  rows.forEach((r,i)=>{
    const y=10+i*34,bw=trackW*r.v/max;
    c.fillStyle=cssVar("--muted")||"#999";c.font="11px Inter";c.textAlign="left";
    c.fillText(String(r.k).slice(0,20),0,y+11);
    c.fillStyle="rgba(148,163,184,.18)";c.beginPath();
    if(c.roundRect)c.roundRect(trackX,y,trackW,12,6);else c.rect(trackX,y,trackW,12);
    c.fill();
    c.fillStyle=grad;c.beginPath();
    if(c.roundRect)c.roundRect(trackX,y,Math.max(4,bw),12,6);else c.rect(trackX,y,Math.max(4,bw),12);
    c.fill();
    c.fillStyle=cssVar("--text")||"#fff";c.font="600 11px 'JetBrains Mono',monospace";c.textAlign="right";
    c.fillText(r.d!=null?String(r.d):String(Math.round(r.v)),W-4,y+11);
  });
}
Charts.register("trend",cv=>{const t=scoreTrend(+(cv.dataset.n||14));paintBars(cv,t.vals,t.labels);});
Charts.register("subjects",cv=>{const m=subjectMinutes(+(cv.dataset.n||7));paintHbars(cv,Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([k,v])=>({k,v,d:v+" min"})));});
Charts.register("domains",cv=>{const m=domainMinutes(+(cv.dataset.n||7));paintHbars(cv,Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([k,v])=>({k,v,d:(Math.round(v/60*10)/10)+"h"})));});
Charts.register("momentum",cv=>{const subs=[...new Set(S.focusSessions.map(s=>s.subject||"General"))].slice(0,4);
  paintHbars(cv,subs.map(s=>{const vals=[];for(let i=6;i>=0;i--)vals.push(focusMinOn(dayKey(addDays(new Date(),-i)),s));const avg=vals.reduce((a,b)=>a+b,0)/7;return{k:s,v:Math.round(avg),d:Math.round(avg)+"m/d"};}));});
Charts.register("eff",cv=>{const vals=[],labels=[];for(let i=13;i>=0;i--){const dk=dayKey(addDays(new Date(),-i));const done=S.tasks.filter(x=>x.done&&x.doneDate===dk).length;const made=S.tasks.filter(x=>x.createdAt===dk).length;vals.push(made?Math.min(1.5,done/Math.max(1,made)):0);labels.push(i%3?"":String(addDays(new Date(),-i).getDate()));}paintBars(cv,vals,labels);});
Charts.register("adherence",cv=>{const vals=[],labels=[];for(let i=13;i>=0;i--){const dk=dayKey(addDays(new Date(),-i));const bl=S.timelineBlocks.filter(b=>b.date===dk);vals.push(bl.length?bl.filter(b=>b.done).length/bl.length:0);labels.push(i%3?"":String(addDays(new Date(),-i).getDate()));}paintBars(cv,vals,labels);});
Charts.register("balance",cv=>{const m=subjectMinutes(7);paintHbars(cv,Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>({k,v,d:(Math.round(v/60*10)/10)+"h"})));});
/* Derived datasets for charts */
function scoreTrend(n){
  const vals=[],labels=[];
  for(let i=n-1;i>=0;i--){const d=addDays(new Date(),-i);
    const t=dailyScore(d).total;
    vals.push(t==null?null:Math.round(t));
    labels.push(i%(n>20?5:2)?"":String(d.getDate()));}
  return {vals,labels};
}
function subjectMinutes(days){
  const m={};
  S.focusSessions.filter(s=>s.date>=dayKey(addDays(new Date(),-(days-1))))
    .forEach(s=>{m[s.subject||"General"]=(m[s.subject||"General"]||0)+s.minutes;});
  return m;
}
