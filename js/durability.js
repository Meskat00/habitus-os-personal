"use strict";
/* ================================================================
   LAYER 16 — Durability foundation (P0): IndexedDB, snapshots,
   validated import, undo/trash, focus recovery, storage health
================================================================ */
const LS_MIRROR="habitus-os:mirror:v1";
const ENTITY_KINDS=["habits","tasks","projects","notes","focusSessions","timelineBlocks","journalEntries","weeklyReviews","goals","books","topics","problems","calcRuns","papers","manuscripts","resources","studioItems",
  "breaks","presentations","quantumPaths","quantumTopics","quantumSkills","quantumExercises","quantumProjects","quantumExperiments","quantumReviews","trash"];
function idbReq(rq){return new Promise((res,rej)=>{rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error||new Error("indexeddb"));});}
const DB_KINDS=ENTITY_KINDS.filter(k=>k!=="trash");
const PREF_KEYS=["theme","scoreWeights","identity","roles","focusAreas","preferredStudy","deepWorkTarget","studyTarget","waterTarget","showScore","onboarded","water","blocksDate","trash","retention","lastExternalBackup","lastVerified","motion","navOpen","clock","quantum","schemaVersion","weeklyPlan","monthlyPlan","reading","restDays","countdowns","workHours","dayEnd","breakPrefs","highlights","insDismiss","grad","gre","greSession","portfolio","figImages","qpath","manimScenes","showQuote","dayClosed","focusLen","deepWorkGoal","autoBuffer","blockTemplates","focusDrip","focusDripAudio"];
const DB={
  db:null,available:false,NAME:"habitus-os",VER:3, /* v3: quantum + breaks + presentations stores */
  kstore:k=>"k_"+k,
  async open(){
    if(!("indexedDB" in window))return false;
    try{
      this.db=await new Promise((res,rej)=>{
        const rq=indexedDB.open(this.NAME,this.VER);
        rq.onupgradeneeded=e=>{
          const db=e.target.result,oldV=e.oldVersion||0;
          /* schema only — data migration runs after open, isolated per record */
          for(const k of DB_KINDS)if(!db.objectStoreNames.contains("k_"+k))db.createObjectStore("k_"+k,{keyPath:"id"});
          if(!db.objectStoreNames.contains("meta"))db.createObjectStore("meta",{keyPath:"k"});
          if(!db.objectStoreNames.contains("snaps"))db.createObjectStore("snaps",{keyPath:"id"});
          if(oldV<2&&db.objectStoreNames.contains("records"))DB._v1present=true;
        };
        rq.onsuccess=e=>res(e.target.result);
        rq.onerror=e=>rej(e.target.error||new Error("open-failed"));
        rq.onblocked=()=>rej(new Error("blocked"));
      });
      await this.probe();
      if(DB._v1present){DB._v1present=false;await DB._migrateV1().catch(e=>console.warn("[db] v1 migration:",e));}
      this.available=true;this.lastError=null;return true;
    }catch(err){console.warn("[db] unavailable:",err);this.available=false;this.lastError=err;
      try{this.inIframe=(window.self!==window.top);}catch(e){this.inIframe=true;}
      try{if(this.db)this.db.close();}catch(_e){hwarn("durability.onblocked",_e);}this.db=null;return false;}
  },
  async _migrateV1(){
    /* one bad record must never abort the migration: every put is isolated */
    const putSafe=(store,val)=>new Promise(done=>{
      let r;try{r=store.put(val);}catch(e){done(false);return;}
      r.onsuccess=()=>done(true);
      r.onerror=e=>{try{e.preventDefault();}catch(_e){hwarn("durability.onerror",_e);}done(false);};
    });
    const tx=this.db.transaction(["records","snaps",...DB_KINDS.map(k=>"k_"+k),"meta"],"readwrite");
    const rec=tx.objectStore("records"),snap=tx.objectStore("snaps"),meta=tx.objectStore("meta");
    const cur=await idbReq(rec.get(["state","current"])).catch(()=>null);
    if(cur&&cur.state){
      const st=cur.state;
      await putSafe(snap,{id:"pre-migration-"+Date.now(),ts:Date.now(),reason:"pre-migration",tier:"manual",schemaV:2,state:st});
      let moved=0,failed=0;
      for(const k of DB_KINDS){
        if(!Array.isArray(st[k]))continue;
        const ks=tx.objectStore("k_"+k);
        for(const it of st[k]){
          if(!it||!it.id)continue;
          (await putSafe(ks,it))?moved++:failed++;
        }
      }
      const prefs={};for(const k of PREF_KEYS)prefs[k]=st[k];
      await putSafe(meta,{k:"prefs",v:prefs,savedAt:Date.now()});
      console.info(`[db] v1 migration: ${moved} records moved${failed?`, ${failed} failed (isolated)`:""}`);
    }
    /* NOTE: the legacy "records" store is intentionally left in place (stale, unread).
       Removing it needs a versionchange; it will be cleaned on the next schema bump. */
    await this._txDone(tx).catch(e=>hwarn("durability.onerror",e));
  },
  async probe(){
    const tx=this.db.transaction("meta","readwrite");
    const done=this._txDone(tx);
    const st=tx.objectStore("meta");
    await idbReq(st.put({k:"__probe",v:Date.now()}));
    const back=await idbReq(st.get("__probe"));
    if(!back||back.k!=="__probe")throw new Error("probe read mismatch");
    await idbReq(st.delete("__probe"));
    await done;
  },
  async diagnose(){
    const d={hasAPI:"indexedDB" in window,protocol:location.protocol,inIframe:null,
      lastError:null,existingVersion:null,stores:null,openError:null,verdict:"unknown"};
    try{d.inIframe=(window.self!==window.top);}catch(e){d.inIframe=true;}
    if(this.lastError)d.lastError={name:this.lastError.name||"?",message:String(this.lastError.message||this.lastError).slice(0,220)};
    if(!d.hasAPI){d.verdict="no-api";return d;}
    try{
      const db=await new Promise((res,rej)=>{
        const rq=indexedDB.open(this.NAME);
        rq.onsuccess=e=>res(e.target.result);
        rq.onerror=e=>rej(e.target.error||new Error("open-failed"));
        rq.onblocked=()=>rej(new Error("blocked"));
      });
      d.existingVersion=db.version;
      try{d.stores=Array.from(db.objectStoreNames);}catch(e){d.stores=null;}
      db.close();
      d.verdict="api-works";
    }catch(e){
      d.openError={name:e.name||"?",message:String(e.message||e).slice(0,220)};
      d.verdict="api-blocked";
    }
    return d;
  },
  _txDone(tx){return new Promise((res,rej)=>{tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error||new Error("tx"));tx.onabort=()=>rej(tx.error||new Error("abort"));});},
  async _txAll(mode,fn){
    const tx=this.db.transaction([...DB_KINDS.map(k=>this.kstore(k)),"meta","snaps"],mode);
    const out=await fn(tx);
    await this._txDone(tx);
    return out;
  },
  splitState(s){const kinds={},prefs={};for(const k of DB_KINDS)kinds[k]=Array.isArray(s[k])?s[k]:[];for(const k of PREF_KEYS)prefs[k]=s[k];return{kinds,prefs};},
  async saveAll(s){
    const{kinds,prefs}=this.splitState(JSON.parse(JSON.stringify(s)));
    return this._txAll("readwrite",async tx=>{
      for(const k of DB_KINDS){
        const st=tx.objectStore(this.kstore(k));
        await idbReq(st.clear());
        for(const it of kinds[k])await idbReq(st.put(it));
      }
      await idbReq(tx.objectStore("meta").put({k:"prefs",v:prefs,savedAt:Date.now()}));
    });
  },
  async loadAll(){
    return this._txAll("readonly",async tx=>{
      const kinds={};
      for(const k of DB_KINDS)kinds[k]=await idbReq(tx.objectStore(this.kstore(k)).getAll());
      const p=await idbReq(tx.objectStore("meta").get("prefs"));
      return{kinds,prefs:p?p.v:null,savedAt:p&&p.savedAt?p.savedAt:null};
    });
  },
  async countAll(){
    const c=await this._txAll("readonly",async tx=>{
      const o={};
      for(const k of DB_KINDS)o[k]=await idbReq(tx.objectStore(this.kstore(k)).count());
      return o;
    });
    return c;
  },
  async putMeta(k,v){const tx=this.db.transaction("meta","readwrite");const st=tx.objectStore("meta");await idbReq(st.put({k,v}));await this._txDone(tx);},
  async getMeta(k){const tx=this.db.transaction("meta","readonly");const st=tx.objectStore("meta");const r=await idbReq(st.get(k));await this._txDone(tx).catch(e=>hwarn("durability.getMeta",e));return r?r.v:undefined;},
  async putSnap(s){const tx=this.db.transaction("snaps","readwrite");await idbReq(tx.objectStore("snaps").put(s));await this._txDone(tx);},
  async listSnaps(){const tx=this.db.transaction("snaps","readonly");const a=await idbReq(tx.objectStore("snaps").getAll());await this._txDone(tx).catch(e=>hwarn("durability.listSnaps",e));return (a||[]).sort((x,y)=>y.ts-x.ts);},
  async delSnap(id){const tx=this.db.transaction("snaps","readwrite");await idbReq(tx.objectStore("snaps").delete(id));await this._txDone(tx);},
  async wipe(){return this._txAll("readwrite",async tx=>{for(const k of DB_KINDS)await idbReq(tx.objectStore(this.kstore(k)).clear());});}
};
const LS_PREFS="habitus-os:prefs:v1";
const Health={lastSave:null,lastBackup:null,lastVerified:null,quota:null,usage:null,persisted:null,mirrorSkipped:false};
const Persist={
  t:null,
  soon(){clearTimeout(this.t);this.t=setTimeout(()=>this.now(),600);},
  prefsDoc(){const p={};for(const k of PREF_KEYS)p[k]=S[k];return p;},
  async now(){
    try{
      if(DB.available){await DB.saveAll(S);Health.lastSave=Date.now();}
      try{
        localStorage.setItem(LS_PREFS,JSON.stringify(this.prefsDoc()));
        const payload=JSON.stringify(S);
        if(payload.length<1500000){localStorage.setItem(LS_MIRROR,payload);Health.mirrorSkipped=false;}
        else{localStorage.removeItem(LS_MIRROR);Health.mirrorSkipped=true;}
      }catch(e){/* mirror is best-effort */}
      if(DB.available){try{await DB.putMeta("health",{lastSave:Health.lastSave,lastBackup:Health.lastBackup,lastVerified:Health.lastVerified});}catch(e){hwarn("durability.now",e);}}
      maybeDailySnapshot();
    }catch(err){Store.onSaveError(err);}
  }
};
function emergencyMirror(){
  try{
    localStorage.setItem(LS_PREFS,JSON.stringify(Persist.prefsDoc()));
    const payload=JSON.stringify(S);
    if(payload.length<1500000)localStorage.setItem(LS_MIRROR,payload);
  }catch(e){hwarn("durability.emergencyMirror",e);}
}
window.addEventListener("beforeunload",emergencyMirror);
/* Applications (v5.12): programs, professors, recommenders and the statement, one synced preference */
/* Physics GRE trainer (js/gre.js). Synced: answers, practice-test scores, review
   cards, your own questions. Kept on this device only: the set in progress. */
const GRE_AREA_IDS=["cm","em","ow","th","qm","at","sr","lab","sp"];
const GRE_WHY_IDS=["concept","algebra","misread","time","guess"];
function normGre(g){
  g=g&&typeof g==="object"?g:{};
  const isD=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v);
  const str=(v,n)=>String(v==null?"":v).slice(0,n);
  const out={testDate:isD(g.testDate)?g.testDate:"",target:clamp(30,100,Math.round(+g.target||70)),
    pace:clamp(30,300,Math.round(+g.pace||103)),lastSid:str(g.lastSid,40)};
  out.answers=(Array.isArray(g.answers)?g.answers:[]).filter(a=>a&&typeof a==="object"&&typeof a.q==="string"&&GRE_AREA_IDS.includes(a.area))
    .slice(-1000).map(a=>({sid:str(a.sid,40),q:str(a.q,40),area:a.area,ok:!!a.ok,c:Number.isInteger(a.c)?clamp(-1,4,a.c):-1,
      sec:clamp(0,7200,Math.round(+a.sec||0)),at:isD(a.at)?a.at:"",mode:["drill","mixed","mock","review"].includes(a.mode)?a.mode:"drill",
      why:GRE_WHY_IDS.includes(a.why)?a.why:""}));
  out.mocks=(Array.isArray(g.mocks)?g.mocks:[]).filter(m=>m&&typeof m==="object"&&isD(m.date)).slice(-100).map(m=>{
    const total=clamp(1,200,Math.round(+m.total||1)),correct=clamp(0,total,Math.round(+m.correct||0));
    return{id:str(m.id,40)||uid(),date:m.date,correct,total,pct:Math.round(correct/total*100),min:clamp(0,600,Math.round(+m.min||0)),
      source:m.source==="official"?"official":"habitus",name:str(m.name,80)};});
  out.cards={};
  const cards=g.cards&&typeof g.cards==="object"?g.cards:{};
  for(const k of Object.keys(cards).slice(0,1000)){const c=cards[k];if(!c||typeof c!=="object"||!isD(c.due))continue;
    out.cards[str(k,40)]={due:c.due,ok:(Array.isArray(c.ok)?c.ok:[]).filter(isD).slice(-2)};}
  out.custom=(Array.isArray(g.custom)?g.custom:[]).filter(q=>q&&typeof q==="object"&&GRE_AREA_IDS.includes(q.area)&&Array.isArray(q.choices)&&q.choices.length===5)
    .slice(0,100).map(q=>({id:str(q.id,40)||("c-"+uid()),area:q.area,stem:str(q.stem,1500),choices:q.choices.map(c=>str(c,300)),
      answer:clamp(0,4,Math.round(+q.answer||0)),explain:str(q.explain,1500),source:str(q.source,120)}));
  return out;
}
/* the set in progress; null when none */
function normGreSession(s){
  if(!s||typeof s!=="object"||!["drill","mixed","mock","review"].includes(s.mode)||!Array.isArray(s.qids)||!s.qids.length)return null;
  const qids=s.qids.filter(q=>typeof q==="string").slice(0,100).map(q=>q.slice(0,40));
  const isPerm=p=>Array.isArray(p)&&p.length===5&&[0,1,2,3,4].every(i=>p.includes(i));
  const order={},picks={};
  for(const q of qids){
    const o=s.order&&s.order[q];order[q]=isPerm(o)?o.slice():[0,1,2,3,4];
    const p=s.picks&&s.picks[q];
    if(p&&typeof p==="object")picks[q]={c:Number.isInteger(p.c)?clamp(-1,4,p.c):-1,sec:clamp(0,7200,Math.round(+p.sec||0)),flag:!!p.flag,done:!!p.done};
  }
  return{id:String(s.id||uid()).slice(0,40),mode:s.mode,area:GRE_AREA_IDS.includes(s.area)?s.area:"",qids,order,picks,
    i:clamp(0,qids.length-1,Math.round(+s.i||0)),startedAt:+s.startedAt||Date.now(),endsAt:+s.endsAt||0,revealed:!!s.revealed};
}
/* Research portfolio (js/portfolio.js). Synced: who you are, figures (no image data)
   and outputs. Figure images stay on this device (figImages). */
const PF_FIG_KINDS=["band","convergence","lab","manim","plot","other"];
const PF_OUT_KINDS=["paper","preprint","poster","talk","code","dataset"];
function normPortfolio(p){
  p=p&&typeof p==="object"?p:{};
  const isD=v=>typeof v==="string"&&/^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(v);
  const str=(v,n)=>String(v==null?"":v).slice(0,n);
  const url=v=>{const s=str(v,600).trim();return /^https?:\/\//i.test(s)?s:"";};
  const me=p.me&&typeof p.me==="object"?p.me:{};
  return{
    me:{name:str(me.name,120),email:str(me.email,160),school:str(me.school,160),field:str(me.field,160),web:url(me.web)},
    figures:(Array.isArray(p.figures)?p.figures:[]).filter(f=>f&&typeof f==="object").slice(0,200).map(f=>({id:str(f.id,40)||uid(),
      title:str(f.title,200),caption:str(f.caption,1200),kind:PF_FIG_KINDS.includes(f.kind)?f.kind:"other",projectId:str(f.projectId,40),
      runId:str(f.runId,40),code:url(f.code),date:isD(f.date)?f.date:""})),
    outputs:(Array.isArray(p.outputs)?p.outputs:[]).filter(o=>o&&typeof o==="object").slice(0,300).map(o=>({id:str(o.id,40)||uid(),
      kind:PF_OUT_KINDS.includes(o.kind)?o.kind:"paper",title:str(o.title,300),link:url(o.link),date:isD(o.date)?o.date:"",
      contribution:str(o.contribution,300),projectId:str(o.projectId,40)}))
  };
}
function normFigImages(m){
  const out={};
  if(!m||typeof m!=="object")return out;
  for(const k of Object.keys(m).slice(0,400)){const v=m[k];if(typeof v==="string"&&/^data:image\/(png|jpeg|webp);base64,/.test(v)&&v.length<3e6)out[String(k).slice(0,40)]=v;}
  return out;
}
/* Quantum path (6 stages) and the Manim scene library */
const QP_IDS=["s1","s2","s3","s4","s5","s6"];
const QP_BUILD_ST=["planned","building","done"];
function normQpath(q){
  q=q&&typeof q==="object"?q:{};
  const src=q.stages&&typeof q.stages==="object"?q.stages:{},out={stages:{}};
  const str=(v,n)=>typeof v==="string"?v.slice(0,n):"",num=(v,lo,hi)=>typeof v==="number"&&isFinite(v)?Math.min(hi,Math.max(lo,Math.round(v))):0;
  for(const id of QP_IDS){
    const s=src[id]&&typeof src[id]==="object"?src[id]:{},b=s.build&&typeof s.build==="object"?s.build:{},c=s.cp&&typeof s.cp==="object"?s.cp:{};
    out.stages[id]={read:(Array.isArray(s.read)?s.read:[]).slice(0,12).map(x=>x===true),
      build:{title:str(b.title,200),url:/^https?:\/\//i.test(b.url||"")?str(b.url,500):"",status:QP_BUILD_ST.includes(b.status)?b.status:"planned",
        projectId:str(b.projectId,40),pfId:str(b.pfId,40)},
      cp:{best:num(c.best,0,100),last:num(c.last,0,100),n:num(c.n,0,10000),at:typeof c.at==="string"&&/^\d{4}-\d\d-\d\d$/.test(c.at)?c.at:""}};
  }
  return out;
}
function normManim(list){
  const str=(v,n)=>typeof v==="string"?v.slice(0,n):"";
  return (Array.isArray(list)?list:[]).filter(x=>x&&typeof x==="object"&&str(x.cls,120).trim()).slice(0,300).map(x=>({
    id:str(x.id,40)||uid(),cls:str(x.cls,120).trim(),code:str(x.code,30000),
    tags:(Array.isArray(x.tags)?x.tags:[]).map(t=>str(t,40).trim()).filter(Boolean).slice(0,12),
    preview:/^https?:\/\//i.test(x.preview||"")?str(x.preview,500):"",note:str(x.note,1000),
    updated:typeof x.updated==="string"&&/^\d{4}-\d\d-\d\d$/.test(x.updated)?x.updated:""}));
}
/* the work inside a Studio piece: brief, script, storyboard, publishing and numbers */
const ST_CHECK_IDS=["hook","one","visual","eq","sources"];
function normStudioPiece(x){
  const str=(v,n)=>typeof v==="string"?v.slice(0,n):"",nn=v=>typeof v==="number"&&isFinite(v)&&v>=0?Math.round(v):null;
  x.takeaway=str(x.takeaway,1000);x.qStage=QP_IDS.includes(x.qStage)?x.qStage:"";
  x.greArea=GRE_AREA_IDS.includes(x.greArea)?x.greArea:"";x.script=str(x.script,60000);
  x.frames=(Array.isArray(x.frames)?x.frames:[]).filter(f=>f&&typeof f==="object"&&typeof f.key==="string").slice(0,60).map(f=>({
    id:str(f.id,40)||uid(),key:str(f.key,120),visual:str(f.visual,500),src:["manim","vlab","footage"].includes(f.src)?f.src:"",ref:str(f.ref,300)}));
  const t=Array.isArray(x.titleOpts)?x.titleOpts:[];x.titleOpts=[0,1,2].map(i=>str(t[i],200));
  x.desc=str(x.desc,5000);
  x.links=(Array.isArray(x.links)?x.links:[]).filter(l=>l&&typeof l==="object"&&/^https?:\/\//i.test(l.url||"")).slice(0,8).map(l=>({label:str(l.label,60),url:str(l.url,500)}));
  const c=x.checks&&typeof x.checks==="object"?x.checks:{};x.checks={};for(const k of ST_CHECK_IDS)x.checks[k]=c[k]===true;
  for(const k of ["m7","m28"]){const m=x[k]&&typeof x[k]==="object"?x[k]:{};x[k]={views:nn(m.views),avd:nn(m.avd),comments:nn(m.comments)};}
  x.parentId=typeof x.parentId==="string"&&x.parentId.length<=64?x.parentId:"";
  return x;
}
function normGrad(g){
  g=g&&typeof g==="object"?g:{};
  const str=(v,n)=>typeof v==="string"?v.slice(0,n):"",day=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)?v:"";
  const id=v=>typeof v==="string"&&v?v.slice(0,40):uid(),arr=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[];
  const one=(v,list,d)=>list.includes(v)?v:d,ST=["researching","preparing","submitted","interview","admitted","waitlisted","declined","accepted"],TEST=["","required","optional","none"];
  const DOCS=["cv","sop","why","transcripts","scores","fee"];
  const programs=arr(g.programs).slice(0,200).map(p=>{const docs={};for(const k of DOCS)docs[k]=!!(p.docs&&p.docs[k]);
    return {id:id(p.id),school:str(p.school,120)||"Untitled school",name:str(p.name,160),deadline:day(p.deadline),status:one(p.status,ST,"researching"),
      pgre:one(p.pgre,TEST,""),gre:one(p.gre,TEST,""),english:str(p.english,80),fee:str(p.fee,40),waiver:!!p.waiver,
      portal:/^https?:\/\//i.test(p.portal||"")?str(p.portal,500):"",page:/^https?:\/\//i.test(p.page||"")?str(p.page,500):"",
      checked:day(p.checked),decision:day(p.decision),limit:clamp(0,5000,Math.round(+p.limit)||0),docs,why:str(p.why,6000),notes:str(p.notes,4000)};});
  const pids=new Set(programs.map(p=>p.id));
  const profs=arr(g.profs).slice(0,300).map(x=>({id:id(x.id),name:str(x.name,120)||"Unnamed",school:str(x.school,120),lab:str(x.lab,160),
    match:clamp(1,5,Math.round(+x.match)||3),papers:str(x.papers,1000),emailed:day(x.emailed),reply:one(x.reply,["none","positive","neutral","no"],"none"),
    next:str(x.next,300),notes:str(x.notes,2000)}));
  const recs=arr(g.recs).slice(0,20).map(r=>{const programs={};
    if(r.programs&&typeof r.programs==="object")for(const [k,v] of Object.entries(r.programs))if(pids.has(k)&&["ask","requested","submitted"].includes(v))programs[k]=v;
    return {id:id(r.id),name:str(r.name,120)||"Unnamed",role:str(r.role,120),requested:day(r.requested),thanked:!!r.thanked,programs};});
  const s=g.sop&&typeof g.sop==="object"?g.sop:{};
  const sop={base:str(s.base,20000),versions:arr(s.versions).filter(v=>typeof v.text==="string"&&isFinite(+v.at)).slice(-10).map(v=>({at:+v.at,text:v.text.slice(0,12000)})),
    checks:{}};
  if(s.checks&&typeof s.checks==="object")for(const k of ["question","result","profs","short"])sop.checks[k]=!!s.checks[k];
  return {programs,profs,recs,sop};
}
/* a pause is {s, e} in milliseconds; 5.31 saved [s, e], which the cloud can't store,
   and the cloud guard turns lists into {0, 1}: read every shape, give back [s, e] or null */
function pausePair(p){
  if(!p||typeof p!=="object")return null;
  const a=Array.isArray(p)?+p[0]:+(p.s??p[0]),b=Array.isArray(p)?+p[1]:+(p.e??p[1]);
  return a>0&&b>a?[a,b]:null;
}
function normalizeState(st){
  const d=seedState();
  for(const k of ENTITY_KINDS)if(!Array.isArray(st[k]))st[k]=[];
  for(const k of ENTITY_KINDS){if(k==="trash")continue;for(const x of st[k])meta51(x);}
  if(!st.quantum||typeof st.quantum!=="object")st.quantum={};
  const q=st.quantum;
  if(!["qiskit","q#","cirq","general"].includes(q.framework))q.framework="qiskit";
  if(!q.stage)q.stage="Foundations";
  if(typeof q.weeklyStudyTarget!=="number")q.weeklyStudyTarget=180;
  if(typeof q.weeklyCodingTarget!=="number")q.weeklyCodingTarget=120;
  if(typeof q.weeklyPaperTarget!=="number")q.weeklyPaperTarget=2;
  if(typeof q.preferredSessionMin!=="number")q.preferredSessionMin=45;
  if(!Array.isArray(q.reviewDays))q.reviewDays=[1,3,5];
  if(typeof q.showPrereqs!=="boolean")q.showPrereqs=true;
  if(typeof q.enableQML!=="boolean")q.enableQML=false;
  if(typeof q.enableMaterials!=="boolean")q.enableMaterials=true;
  if(!q.defaultEnv)q.defaultEnv="local";
  if(!q.defaultQiskit)q.defaultQiskit="";
  if(!q.defaultSimulator)q.defaultSimulator="qasm_simulator";
  if(!q.defaultBackend)q.defaultBackend="";
  st.quantum=q;
  st.theme=Object.assign(d.theme,st.theme||{});
  // Map old weight names before defaults are filled in, or the defaults hide them.
  const sw0=(st.scoreWeights&&typeof st.scoreWeights==="object")?st.scoreWeights:{};
  st.scoreWeights=Object.assign(d.scoreWeights,sw0);
  if(sw0.habits!=null){if(sw0.wellbeing==null)st.scoreWeights.wellbeing=sw0.habits;delete st.scoreWeights.habits;}
  if(sw0.tasks!=null){if(sw0.execution==null)st.scoreWeights.execution=sw0.tasks;delete st.scoreWeights.tasks;}
  if(st.scoreWeights.journal!=null)delete st.scoreWeights.journal;
  for(const k of["execution","focus","learning","wellbeing"])if(typeof st.scoreWeights[k]!=="number")st.scoreWeights[k]=d.scoreWeights[k];
  if(!st.water||typeof st.water!=="object")st.water={};
  if(!st.weeklyPlan||typeof st.weeklyPlan!=="object")st.weeklyPlan={};
  const wp=st.weeklyPlan;
  if(typeof wp.weekKey!=="string")wp.weekKey="";
  if(!Array.isArray(wp.mits))wp.mits=[];
  wp.mits=wp.mits.map(m=>typeof m==="string"?{text:m,done:false}:(m&&typeof m==="object"?{text:m.text||"",done:!!m.done}:{text:"",done:false}));
  while(wp.mits.length<3)wp.mits.push({text:"",done:false});
  if(typeof wp.intention!=="string")wp.intention="";
  if(!Array.isArray(wp.ifThens))wp.ifThens=[];
  wp.ifThens=wp.ifThens.map(x=>({iff:x.iff||x.if||"",then:x.then||""})).filter(x=>x.iff||x.then);
  if(!st.monthlyPlan||typeof st.monthlyPlan!=="object")st.monthlyPlan={};
  const mp=st.monthlyPlan;
  if(typeof mp.monthKey!=="string")mp.monthKey="";
  if(typeof mp.theme!=="string")mp.theme="";
  if(!Array.isArray(mp.goals))mp.goals=[];
  mp.goals=mp.goals.map(g=>typeof g==="string"?{text:g,done:false}:(g&&typeof g==="object"?{text:g.text||"",done:!!g.done}:{text:"",done:false}));
  while(mp.goals.length<3)mp.goals.push({text:"",done:false});
  if(!Array.isArray(st.roles))st.roles=[];
  if(!Array.isArray(st.focusAreas))st.focusAreas=[];
  if(typeof st.showScore!=="boolean")st.showScore=true;
  if(typeof st.showQuote!=="boolean")st.showQuote=true;
  if(!(st.focusLen==="block"||[25,50,90].includes(+st.focusLen)))st.focusLen=50;else if(st.focusLen!=="block")st.focusLen=+st.focusLen;
  st.deepWorkGoal=Math.max(0,Math.min(80,Math.round((+st.deepWorkGoal||0)*2)/2));
  st.autoBuffer=st.autoBuffer===true;
  st.focusDrip=st.focusDrip!==false;st.focusDripAudio=st.focusDripAudio!==false;delete st.focusDripSound;
  if(Array.isArray(st.blockTemplates))st.blockTemplates=st.blockTemplates.filter(x=>x&&typeof x.title==="string"&&x.title.trim()).slice(0,12)
    .map(x=>({title:String(x.title).trim().slice(0,80),dur:clamp(15,480,Math.round((+x.dur||60)/15)*15),domain:String(x.domain||"General").slice(0,120)}));
  else delete st.blockTemplates;
  st.dayClosed=[...new Set((Array.isArray(st.dayClosed)?st.dayClosed:[]).filter(k=>typeof k==="string"&&/^\d{4}-\d\d-\d\d$/.test(k)))].sort().slice(-60);
  if(!st.retention||typeof st.retention!=="object")st.retention={daily:7,weekly:8,monthly:12,manual:5};
  for(const k of["daily","weekly","monthly","manual"])st.retention[k]=clamp(1,60,+st.retention[k]||5);
  if(!["full","reduced","none"].includes(st.motion))st.motion="full";
  if(!st.navOpen||typeof st.navOpen!=="object")st.navOpen={};
  st.blocksDate=null; // the Planner's day is no longer saved (it pinned the Planner to an old day)
  if(!st.reading||typeof st.reading!=="object")st.reading={};
  {const r=st.reading;r.goal=+r.goal>0?clamp(5,720,Math.round(+r.goal)):60;r.streakMin=+r.streakMin>0?clamp(1,240,Math.round(+r.streakMin)):15;
    if(!["reading","all"].includes(r.filter))r.filter="reading";if(![7,30,90,365,0].includes(r.range))r.range=30;}
  st.restDays=[...new Set((Array.isArray(st.restDays)?st.restDays:[]).filter(k=>typeof k==="string"&&/^\d{4}-\d\d-\d\d$/.test(k)))].sort().slice(-400);
  st.countdowns=(Array.isArray(st.countdowns)?st.countdowns:[]).filter(c=>c&&typeof c==="object"&&/^\d{4}-\d\d-\d\d$/.test(c.date)&&typeof c.title==="string")
    .map(c=>({id:typeof c.id==="string"&&c.id?c.id.slice(0,40):uid(),title:c.title.slice(0,60),date:c.date})).slice(-20);
  {const wh=st.workHours&&typeof st.workHours==="object"?st.workHours:{};
   st.workHours={start:clamp(0,1439,Math.round(+wh.start)||540),end:clamp(1,1440,Math.round(+wh.end)||1020)};
   if(st.workHours.end<=st.workHours.start)st.workHours={start:540,end:1020};
   st.dayEnd=clamp(60,1440,Math.round(+st.dayEnd)||1320);
   const br=st.breakPrefs&&typeof st.breakPrefs==="object"?st.breakPrefs:{};
   st.breakPrefs={between:clamp(0,60,Math.round(br.between==null?10:+br.between)),long:clamp(0,90,Math.round(br.long==null?15:+br.long)),
     longAfter:clamp(30,480,Math.round(+br.longAfter)||90)};
   st.insDismiss=st.insDismiss&&typeof st.insDismiss==="object"?st.insDismiss:{};
   st.grad=normGrad(st.grad);
   st.gre=normGre(st.gre);st.greSession=normGreSession(st.greSession);
   st.portfolio=normPortfolio(st.portfolio);st.figImages=normFigImages(st.figImages);
   st.qpath=normQpath(st.qpath);st.manimScenes=normManim(st.manimScenes);
   const hl=st.highlights&&typeof st.highlights==="object"?st.highlights:{};
   st.highlights={};
   for(const k of Object.keys(hl).filter(k=>/^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-120)){
     const v=hl[k]&&typeof hl[k]==="object"?hl[k]:{};
     st.highlights[k]={title:String(v.title||"").slice(0,300),taskId:typeof v.taskId==="string"?v.taskId:null,
       done:!!v.done,planned:!!v.planned};
   }}
  st.clock=Object.assign(defaultClockPrefs(),st.clock||{});
  if(!FC_THEMES.includes(st.clock.theme))st.clock.theme="cockpit";
  if(!FC_ANIMS.includes(st.clock.anim))st.clock.anim="real";
  if(!Array.isArray(st.clock.worldClocks))st.clock.worldClocks=[];
  if(typeof st.lastExternalBackup!=="number")st.lastExternalBackup=0;
  if(typeof st.lastVerified!=="number")st.lastVerified=0;
  for(const b of st.timelineBlocks){b.taskId=b.taskId||null;b.projectId=b.projectId||null;b.intention=b.intention||"";b.buffer=!!b.buffer;
    b.status=b.status||(b.done?"done":"planned");b.actualStart=b.actualStart??null;b.actualEnd=b.actualEnd??null;
    b.varianceReason=b.varianceReason||"";b.outcome=b.outcome||"";b.fixed=!!b.fixed;if(!Array.isArray(b.sessionIds))b.sessionIds=[];
    if(Array.isArray(b.items)){b.items=b.items.filter(x=>x&&typeof x.t==="string"&&x.t.trim()).slice(0,30).map(x=>({t:x.t.trim().slice(0,160),done:!!x.done}));if(!b.items.length)delete b.items;}else delete b.items;
    if(!["completed","partial","cancelled","replaced","interrupted"].includes(b.execState))b.execState=b.done?"completed":null;}
  for(const t of st.tasks){if(t.top){t.top=false;t.priority="high";} /* v5.13: "top priority" became high priority */
    t.projectId=t.projectId||null;t.goalId=t.goalId||null;t.blockId=t.blockId||null;
    t.energy=t.energy||"med";t.actualMin=t.actualMin??null;if(!Array.isArray(t.tags))t.tags=[];t.status=t.status||(t.done?"done":"open");}
  for(const s of st.focusSessions){s.taskId=s.taskId||null;s.projectId=s.projectId||null;s.blockId=s.blockId||null;
    s.outcome=s.outcome||"";s.note=s.note||"";s.difficulty=s.difficulty??null;s.energy=s.energy??null;s.startedAt=s.startedAt||null;s.endedAt=s.endedAt||null;
    /* a session belongs to the day it started: repair ones saved under the day they ended (before 5.30) */
    if(Array.isArray(s.pauses)){s.pauses=s.pauses.map(pausePair).filter(Boolean).slice(0,100).map(([a,b])=>({s:a,e:b}));if(!s.pauses.length)delete s.pauses;}else delete s.pauses;
    if(+s.startedAt>0&&+s.endedAt>0&&typeof dayKey==="function"){const sd=dayKey(new Date(+s.startedAt)),ed=dayKey(new Date(+s.endedAt));if(s.date===ed&&sd<ed)s.date=sd;}}
  for(const g of st.goals){g.motivation=g.motivation||"";g.metric=g.metric||"";g.baseline=g.baseline||"";g.target=g.target||"";g.status=g.status||(g.done?"done":"active");}
  for(const p of st.projects){p.goalId=p.goalId||null;if(!Array.isArray(p.milestones))p.milestones=[];}
  for(const x of st.topics){x.parentId=x.parentId||null;x.mastery=x.mastery??20;x.confidence=x.confidence??3;x.notes=x.notes||"";
    x.lastReviewed=x.lastReviewed||null;x.nextReview=x.nextReview||dayKey();x.reviewCount=x.reviewCount||0;x.ease=x.ease||2.5;x.prevInterval=x.prevInterval||0;
    if(!["learning","practicing","review","mastered"].includes(x.stage))x.stage=(x.mastery||0)>=85?"mastered":(x.mastery||0)>=55?"practicing":"learning";
    if(!Array.isArray(x.formulas))x.formulas=[];}
  for(const x of st.problems){x.topicId=x.topicId||null;x.subject=x.subject||"";x.source=x.source||"";x.statement=x.statement||"";
    x.attempt=x.attempt||"";x.errorCat=mapOldErrCat(x.errorCat||"Conceptual");x.lesson=x.lesson||"";x.status=x.status||"open";x.difficulty=x.difficulty??3;
    x.lastReviewed=x.lastReviewed||null;x.nextReview=x.nextReview||dayKey();x.reviewCount=x.reviewCount||0;x.ease=x.ease||2.5;x.prevInterval=x.prevInterval||0;
    if(!Array.isArray(x.attempts))x.attempts=[];}
  for(const x of st.calcRuns){x.projectId=x.projectId||null;x.code=x.code||"CASTEP";x.version=x.version||"";x.structure=x.structure||"";
    x.method=x.method||"";x.cutoff=x.cutoff??null;x.kgrid=x.kgrid||"";x.convCrit=x.convCrit||"";x.status=x.status||"queued";
    x.energy=x.energy??null;x.outputPath=x.outputPath||"";x.result=x.result||"";x.notes=x.notes||"";x.date=x.date||dayKey();}
  for(const x of st.papers){x.authors=x.authors||"";x.year=x.year??null;x.venue=x.venue||"";x.url=x.url||"";
    x.status=x.status||"to-read";x.rating=x.rating||0;x.relevance=x.relevance??3;x.keyFindings=x.keyFindings||"";
    x.projectId=x.projectId||null;x.notes=x.notes||"";}
  for(const x of st.manuscripts){x.projectId=x.projectId||null;x.stage=x.stage||"idea";x.target=x.target||"";x.notes=x.notes||"";x.updated=x.updated||dayKey();}
  for(const x of st.resources){x.url=x.url||"";x.kind=x.kind||"reading";x.topicId=x.topicId||null;
    x.status=x.status||"to-do";x.rating=x.rating||0;x.notes=x.notes||"";
    x.quantum=!!x.quantum;x.quantumTopicId=x.quantumTopicId||null;
    x.quantumStage=x.quantumStage??null;x.progress=clamp(0,100,+x.progress||0);
    if(!["book","paper","reading","watching"].includes(x.kind))x.kind="reading";}
  for(const x of st.notes){if(!["concept","research","literature","derivation","content","quantum"].includes(x.type))x.type="concept";x.tags=Array.isArray(x.tags)?x.tags:[];x.updated=x.updated||dayKey();}
  for(const x of st.studioItems){x.kind=x.kind||"video";x.stage=mapStudioStage(x.stage);x.goalId=x.goalId||null;x.notes=x.notes||"";x.updated=x.updated||dayKey();
    x.audience=x.audience||"";x.objective=x.objective||"";x.hook=x.hook||"";x.manimClass=x.manimClass||"";x.renderStatus=x.renderStatus||"";x.publishDate=x.publishDate||"";x.lessons=x.lessons||"";normStudioPiece(x);}
  for(const x of st.papers){x.doi=x.doi||"";x.citationKey=x.citationKey||"";x.journal=x.journal||"";x.volume=x.volume||"";x.pages=x.pages||"";
    x.material=x.material||"";x.method=x.method||"";x.numericalResult=x.numericalResult||"";x.limitation=x.limitation||"";x.quote=x.quote||"";x.readDate=x.readDate||"";
    x.quantumCategory=x.quantumCategory||"";x.readingStage=x.readingStage||"inbox";
    x.arxiv=typeof x.arxiv==="string"?x.arxiv.slice(0,40):"";x.claim=typeof x.claim==="string"?x.claim.slice(0,500):"";x.openQ=typeof x.openQ==="string"?x.openQ.slice(0,500):"";
    x.profId=typeof x.profId==="string"?x.profId.slice(0,40):"";x.qStage=QP_IDS.includes(x.qStage)?x.qStage:"";
    x.researchQuestion=x.researchQuestion||"";x.mainResult=x.mainResult||"";x.claimedAdvantage=x.claimedAdvantage||"";
    if(!Array.isArray(x.linkedTopicIds))x.linkedTopicIds=[];if(!Array.isArray(x.linkedQuantumProjectIds))x.linkedQuantumProjectIds=[];}
  for(const x of st.calcRuns){x.wallTime=x.wallTime||"";x.errorMessage=x.errorMessage||"";x.machine=x.machine||"";
    x.xc=x.xc||x.method||"";x.pseudo=x.pseudo||"";x.spin=x.spin||"";x.soc=!!x.soc;}
  return st;
}
/* ---------- snapshots ---------- */
function snapshotTier(reason){
  if(reason!=="auto-daily")return "manual";
  const d=new Date();
  if(d.getDate()===1)return "monthly";
  if(d.getDay()===0)return "weekly";
  return "daily";
}
const Snapshots={
  async take(reason,stateOverride){
    if(!DB.available)return null;
    const src=JSON.parse(JSON.stringify(stateOverride||S));
    const{kinds,prefs}=DB.splitState(src);
    const tier=snapshotTier(reason);
    const snap={id:uid(),ts:Date.now(),reason:reason||"manual",tier,schemaV:DB.VER,kinds,prefs};
    await DB.putSnap(snap);
    await this.prune();
    Health.lastBackup=Date.now();
    try{await DB.putMeta("health",{lastSave:Health.lastSave,lastBackup:Health.lastBackup,lastVerified:Health.lastVerified});}catch(e){hwarn("durability.take",e);}
    return snap.id;
  },
  async prune(){
    const all=await DB.listSnaps();
    const ret=S.retention||{daily:7,weekly:8,monthly:12,manual:5};
    const keep=new Set();
    for(const tier of["daily","weekly","monthly","manual"]){
      const n=ret[tier]??5;
      all.filter(s=>(s.tier||"manual")===tier).slice(0,n).forEach(s=>keep.add(s.id));
    }
    for(const s of all)if(!keep.has(s.id))await DB.delSnap(s.id);
  },
  async list(){return DB.available?await DB.listSnaps():[];},
  _materialize(s){
    if(s.kinds){const st=Object.assign({},s.prefs||{});for(const k of DB_KINDS)st[k]=(s.kinds[k]||[]).map(x=>JSON.parse(JSON.stringify(x)));return st;}
    return JSON.parse(JSON.stringify(s.state));
  },
  async restore(id){
    const all=await DB.listSnaps();const s=all.find(x=>x.id===id);if(!s)return;
    if(!confirm("Restore snapshot from "+new Date(s.ts).toLocaleString()+" ("+s.reason+")? Current state will be snapshotted first."))return;
    await this.take("pre-restore");
    commit("restore",()=>{const st=this._materialize(s);for(const k of Object.keys(S))delete S[k];Object.assign(S,normalizeState(st));});
    applyTheme();applyMotion();render();toast("Snapshot restored");
  }
};
async function maybeDailySnapshot(){
  if(!DB.available)return;
  try{
    const all=await DB.listSnaps();const t=dayKey();
    if(!all.some(s=>dayKey(new Date(s.ts))===t))await Snapshots.take("auto-daily");
  }catch(e){hwarn("durability.maybeDailySnapshot",e);}
}
/* ---------- migration from legacy localStorage ---------- */
async function migrateFromLocalStorage(){
  let raw=null;
  try{const m=JSON.parse(localStorage.getItem(LS_MIRROR));if(m&&(m.state||m.habits))raw=m.state||m;}catch(e){hwarn("durability.migrateFromLocalStorage",e);}
  const legacy=raw||migrateLegacy();
  if(!legacy)return null;
  const st=normalizeState(legacy);
  try{
    await DB.saveAll(st);
    await DB.putMeta("migrated",{at:Date.now(),from:"localStorage"});
    await Snapshots.take("migration",st);
    const back=await DB.loadAll();
    if(back&&back.prefs)for(const k of ["habitus-os-arch:v1","habitus-full:v1","habitus-os:v1","habitusPro.state.v1","habitus-os:v1"]){
      try{localStorage.removeItem(k);}catch(e){hwarn("durability.migrateFromLocalStorage",e);}
    }
    setTimeout(()=>toast("Workspace migrated to the durable database"),800);
  }catch(err){console.warn("[migrate] idb write failed:",err);}
  return st;
}
/* ================================================================
   Pro 5 → Pro 5.1 schema migration.
   Pipeline: snapshot → validate → transform → write → read back →
   integrity check. The pre-migration snapshot is preserved on failure
   and the user gets a clear recovery option. Never touches user data
   except through this pipeline.
================================================================ */
const SCHEMA_VERSION="5.1";
function meta51(x){
  if(!x||typeof x!=="object")return x;
  if(!x.id)x.id=uid();
  if(x.createdAt==null)x.createdAt=null;
  if(x.updatedAt==null)x.updatedAt=x.createdAt;
  if(x.archivedAt==null)x.archivedAt=null;
  if(x.deletedAt==null)x.deletedAt=null;
  x.schemaVersion="5.1";
  return x;
}
function migrateSession51(s){
  /* seconds are canonical from 5.1 on — derive from the best available minutes fields */
  const plannedSecs=Math.round((s.plannedMin??s.minutes??0)*60);
  if(s.originalPlannedSeconds==null)s.originalPlannedSeconds=plannedSecs;
  if(s.adjustedTotalSeconds==null)s.adjustedTotalSeconds=Math.round(s.adjustedDuration??plannedSecs);
  const wall=s.startedAt&&s.endedAt?Math.max(0,Math.round((s.endedAt-s.startedAt)/1000)):Math.round((s.minutes??0)*60);
  if(s.actualWallSeconds==null)s.actualWallSeconds=wall;
  if(s.pausedSeconds==null)s.pausedSeconds=Math.round((s.pausedMin??0)*60);
  if(s.overtimeSeconds==null)s.overtimeSeconds=Math.round((s.overtimeMin??0)*60);
  if(s.actualFocusedSeconds==null)s.actualFocusedSeconds=Math.max(0,wall-s.pausedSeconds);
  if(!s.status){
    s.status=s.completed?(s.overtimeMin>0||s.overtimeSeconds>0?"completed-with-overtime":"completed"):"ended-early";
  }
  return meta51(s);
}
function validatePre51(st){
  const issues=[];
  for(const k of ENTITY_KINDS){
    if(k==="trash")continue;
    const arr=st[k];
    if(arr==null)continue; /* new kinds simply don't exist yet */
    if(!Array.isArray(arr)){issues.push(k+": not an array — will be reset");continue;}
    const seen=new Set();let noid=0,dup=0;
    for(const x of arr){
      if(!x||!x.id){noid++;continue;}
      if(seen.has(x.id))dup++;seen.add(x.id);
    }
    if(noid)issues.push(`${k}: ${noid} record(s) without id (ids will be assigned)`);
    if(dup)issues.push(`${k}: ${dup} duplicate id(s)`);
  }
  return issues;
}
function transformTo51(st){
  const out=JSON.parse(JSON.stringify(st));
  let moved=0;
  for(const k of ENTITY_KINDS){
    if(k==="trash")continue;
    if(!Array.isArray(out[k]))out[k]=[];
    for(const x of out[k]){meta51(x);moved++;}
  }
  for(const s of out.focusSessions)migrateSession51(s);
  /* quantum + timer-history kinds are seeded empty here; the quantum
     roadmap template is seeded by the Quantum module on first open */
  for(const k of["breaks","presentations","quantumPaths","quantumTopics","quantumSkills","quantumExercises","quantumProjects","quantumExperiments","quantumReviews"])
    if(!Array.isArray(out[k]))out[k]=[];
  out.schemaVersion="5.1";
  return{state:out,moved};
}
function verifyMigration51(back,report){
  /* read-back check: every kind round-tripped with the same record count */
  if(!back||!back.kinds)return{ok:false,problems:["read-back failed: no data"]};
  const problems=[];
  for(const k of ENTITY_KINDS){
    if(k==="trash")continue;
    const want=(report.counts[k]||0),got=(back.kinds[k]||[]).length;
    if(want!==got)problems.push(`${k}: wrote ${want}, read back ${got}`);
  }
  const integ=integrityCheck51(back.kinds);
  return{ok:problems.length===0,problems:problems.concat(integ.slice(0,12).map(i=>"broken-ref: "+i))};
}
function integrityCheck51(kinds){
  const broken=[];
  const has=(kind,id)=>!!id&&Array.isArray(kinds[kind])&&kinds[kind].some(x=>x&&x.id===id);
  const link=(label,arr,kind,field)=>{for(const x of arr||[]){const id=x[field];if(id&&!has(kind,id))broken.push(`${label} "${x.title||x.subject||x.name||x.id}" → missing ${kind} ${id}`);}};
  link("task",kinds.tasks,"projects","projectId");link("task",kinds.tasks,"goals","goalId");
  link("block",kinds.timelineBlocks,"tasks","taskId");link("block",kinds.timelineBlocks,"projects","projectId");
  link("session",kinds.focusSessions,"timelineBlocks","blockId");link("session",kinds.focusSessions,"tasks","taskId");
  link("qtopic",kinds.quantumTopics,"quantumTopics","parentId");
  link("qexercise",kinds.quantumExercises,"quantumTopics","topicId");
  link("qexperiment",kinds.quantumExperiments,"quantumProjects","linkedProjectId");
  return broken;
}
async function migrateTo51(st){
  const from=st&&st.schemaVersion?String(st.schemaVersion):"5.0";
  if(from>="5.1")return{state:st,migrated:false,from};
  const t0=Date.now();
  /* 1. pre-migration snapshot (raw state, before any transform) */
  let snapId=null;
  if(DB.available){
    try{
      const{kinds,prefs}=DB.splitState(JSON.parse(JSON.stringify(st)));
      snapId="pre-51-"+t0;
      await DB.putSnap({id:snapId,ts:t0,reason:"pre-migration-5.1",tier:"manual",schemaV:DB.VER,kinds,prefs});
    }catch(e){Diag.log("migration","pre-migration snapshot failed",e.message);}
  }else{Diag.log("migration","no DB — snapshot skipped, transform only");}
  /* 2. validate old data */
  const issues=validatePre51(st);
  /* 3. transform */
  const{state,moved}=transformTo51(st);
  const counts={};for(const k of ENTITY_KINDS){if(k!=="trash")counts[k]=(state[k]||[]).length;}
  Diag.log("migration",`5.0→5.1 transform: ${moved} records`,issues.join("; ")||"no issues");
  return{state,migrated:true,from,snapId,report:{moved,counts,issues,ms:Date.now()-t0}};
}
function migrationRecoveryOffer(snapId,problems){
  openModal("Migration needs attention","Pro 5.1 upgrade verification found a problem.",
    `<p class="ob-sub2">Your data is safe — the pre-migration snapshot was preserved. You can restore it, or continue with the upgraded state and run a diagnostics scan.</p>
     <div class="kv"><span class="k">Problems</span><span class="mono">${esc(problems.slice(0,5).join("; "))}</span></div>`,
    ()=>{Snapshots.restore(snapId);},"Restore pre-migration snapshot",UI_I.warn);
}
/* ---------- import validation ---------- */
const vId=v=>typeof v==="string"&&v.length>0&&v.length<=64;
const vStr=(v,m)=>typeof v==="string"&&v.length<=(m||20000);
const vDate=v=>v===""||v==null||/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
const vNum=(v,lo,hi)=>typeof v==="number"&&isFinite(v)&&v>=(lo??-1e9)&&v<=(hi??1e9);
const vBool=v=>typeof v==="boolean";
const vArr=v=>Array.isArray(v);
function validateFields(k,it){
  const bad=f=>`"${f}" invalid`;
  const chk=(f,fn,req)=>{if(it[f]===undefined||it[f]===null)return req?bad(f):null;return fn(it[f])?null:bad(f);};
  const R=[];
  R.push(k==="trash"?chk("tid",vId,true):chk("id",vId,true));
  switch(k){
    case "habits":R.push(chk("name",v=>vStr(v,300),true),chk("icon",v=>vStr(v,20)),chk("history",v=>typeof v==="object"));break;
    case "tasks":R.push(chk("title",v=>vStr(v,500),true),chk("priority",v=>["high","med","low"].includes(v)),chk("top",vBool),chk("mustWin",vBool),chk("evening",vBool),chk("due",vDate),chk("done",vBool),chk("doneDate",vDate),chk("createdAt",vDate),chk("estimated",v=>vStr(v,20)),
      chk("projectId",vId),chk("goalId",vId),chk("blockId",vId),chk("energy",v=>["low","med","high"].includes(v)),chk("actualMin",v=>vNum(v,0,10080)),chk("tags",vArr),chk("status",v=>vStr(v,30)),chk("steps",vArr));break;
    case "projects":R.push(chk("title",v=>vStr(v,300),true),chk("desc",v=>vStr(v,20000)),chk("progress",v=>vNum(v,0,100)),chk("status",v=>vStr(v,40)),chk("tags",vArr),chk("next",v=>vStr(v,500)),
      chk("goalId",vId),chk("milestones",vArr));break;
    case "notes":R.push(chk("title",v=>vStr(v,300),true),chk("type",v=>NOTE_TYPES.includes(v)),chk("body",v=>vStr(v,100000)),chk("tags",vArr),chk("updated",vDate));break;
    case "focusSessions":R.push(chk("date",vDate,true),chk("type",v=>vStr(v,60)),chk("subject",v=>vStr(v,120)),chk("minutes",v=>vNum(v,0,1440)),chk("distractions",v=>vNum(v,0,1000)),chk("quality",v=>vNum(v,0,5)),
      chk("taskId",vId),chk("projectId",vId),chk("blockId",vId),chk("outcome",v=>vStr(v,2000)),chk("note",v=>vStr(v,20000)),chk("difficulty",v=>vNum(v,1,5)),chk("energy",v=>vNum(v,1,5)),chk("startedAt",v=>vNum(v,0,1e15)),chk("endedAt",v=>vNum(v,0,1e15)),
      chk("bookId",vId),chk("pages",v=>vNum(v,0,100000)),chk("clockId",v=>vStr(v,40)),chk("intention",v=>vStr(v,500)));break;
    case "timelineBlocks":R.push(chk("date",vDate,true),chk("title",v=>vStr(v,300),true),chk("start",v=>vNum(v,0,1440)),chk("dur",v=>vNum(v,1,1440)),chk("done",vBool),chk("domain",v=>vStr(v,120)),
      chk("taskId",vId),chk("projectId",vId),chk("intention",v=>vStr(v,500)),chk("buffer",vBool),chk("status",v=>vStr(v,30)),chk("actualStart",v=>vNum(v,0,1440)),chk("actualEnd",v=>vNum(v,0,2880)),chk("varianceReason",v=>vStr(v,80)),chk("outcome",v=>vStr(v,2000)),chk("sessionIds",vArr),chk("logged",vBool),chk("fixed",vBool),chk("icon",v=>vStr(v,20)),chk("items",vArr));break;
    case "journalEntries":R.push(chk("date",vDate,true),chk("mood",v=>vNum(v,1,5)),chk("accomplished",v=>vStr(v,20000)),chk("well",v=>vStr(v,20000)),chk("lessons",v=>vStr(v,20000)));break;
    case "weeklyReviews":R.push(chk("weekStart",vDate,true),chk("wentWell",v=>vStr(v,20000)),chk("improve",v=>vStr(v,20000)),chk("nextWeek",v=>vStr(v,20000)));break;
    case "goals":R.push(chk("title",v=>vStr(v,300),true),chk("targetDate",vDate),chk("nextAction",v=>vStr(v,500)),chk("progress",v=>vNum(v,0,100)),chk("done",vBool),
      chk("motivation",v=>vStr(v,2000)),chk("metric",v=>vStr(v,300)),chk("baseline",v=>vStr(v,300)),chk("target",v=>vStr(v,300)),chk("status",v=>vStr(v,30)));break;
    case "books":R.push(chk("title",v=>vStr(v,300),true),chk("author",v=>vStr(v,200)),chk("status",v=>["queued","reading","done","paused"].includes(v)),chk("progress",v=>vNum(v,0,100)),
      chk("totalPages",v=>vNum(v,0,100000)),chk("pagesRead",v=>vNum(v,0,100000)),chk("startedOn",vDate),chk("finishedOn",vDate));break;
    case "topics":R.push(chk("name",v=>vStr(v,200),true),chk("subject",v=>vStr(v,80)),chk("parentId",vId),chk("mastery",v=>vNum(v,0,100)),chk("confidence",v=>vNum(v,1,5)),chk("notes",v=>vStr(v,20000)),chk("lastReviewed",vDate),chk("nextReview",vDate),chk("reviewCount",v=>vNum(v,0,100000)),chk("ease",v=>vNum(v,1,10)),chk("prevInterval",v=>vNum(v,0,3650)),chk("stage",v=>["learning","practicing","review","mastered"].includes(v)),chk("formulas",vArr));break;
    case "problems":R.push(chk("greArea",v=>v===""||GRE_AREA_IDS.includes(v)),chk("topicId",vId),chk("subject",v=>vStr(v,120)),chk("source",v=>vStr(v,300)),chk("statement",v=>vStr(v,5000)),chk("attempt",v=>vStr(v,10000)),chk("errorCat",v=>vStr(v,60)),chk("lesson",v=>vStr(v,10000)),chk("status",v=>["open","reviewed","mastered"].includes(v)),chk("difficulty",v=>vNum(v,1,5)),chk("date",vDate),chk("lastReviewed",vDate),chk("nextReview",vDate),chk("reviewCount",v=>vNum(v,0,100000)),chk("ease",v=>vNum(v,1,10)),chk("attempts",vArr));break;
    case "calcRuns":R.push(chk("projectId",vId),chk("code",v=>vStr(v,40)),chk("version",v=>vStr(v,40)),chk("structure",v=>vStr(v,200)),chk("method",v=>vStr(v,300)),chk("cutoff",v=>vNum(v,0,100000)),chk("kgrid",v=>vStr(v,40)),chk("convCrit",v=>vStr(v,300)),chk("status",v=>["queued","running","converged","failed"].includes(v)),chk("energy",v=>vNum(v,-1e12,1e12)),chk("outputPath",v=>vStr(v,500)),chk("result",v=>vStr(v,2000)),chk("notes",v=>vStr(v,20000)),chk("date",vDate),chk("wallTime",v=>vStr(v,60)),chk("errorMessage",v=>vStr(v,5000)),chk("machine",v=>vStr(v,200)),chk("xc",v=>vStr(v,120)),chk("pseudo",v=>vStr(v,200)),chk("spin",v=>vStr(v,120)),chk("soc",v=>typeof v==="boolean"));break;
    case "papers":R.push(chk("title",v=>vStr(v,500),true),chk("authors",v=>vStr(v,500)),chk("year",v=>vNum(v,1800,2100)),chk("venue",v=>vStr(v,300)),chk("url",v=>vStr(v,1000)),chk("status",v=>["to-read","reading","read"].includes(v)),chk("rating",v=>vNum(v,0,5)),chk("relevance",v=>vNum(v,1,5)),chk("keyFindings",v=>vStr(v,5000)),chk("projectId",vId),chk("notes",v=>vStr(v,20000)),chk("doi",v=>vStr(v,200)),chk("citationKey",v=>vStr(v,120)),chk("journal",v=>vStr(v,300)),chk("volume",v=>vStr(v,60)),chk("pages",v=>vStr(v,60)),chk("material",v=>vStr(v,300)),chk("method",v=>vStr(v,300)),chk("numericalResult",v=>vStr(v,500)),chk("limitation",v=>vStr(v,5000)),chk("quote",v=>vStr(v,5000)),chk("readDate",vDate),
      chk("arxiv",v=>vStr(v,40)),chk("claim",v=>vStr(v,500)),chk("openQ",v=>vStr(v,500)),chk("profId",v=>vStr(v,40)),chk("qStage",v=>v===""||QP_IDS.includes(v)));break;
    case "manuscripts":R.push(chk("title",v=>vStr(v,300),true),chk("projectId",vId),chk("stage",v=>["idea","outline","draft","revision","submitted","published"].includes(v)),chk("target",v=>vStr(v,300)),chk("notes",v=>vStr(v,20000)),chk("updated",vDate));break;
    case "resources":R.push(chk("title",v=>vStr(v,300),true),chk("url",v=>vStr(v,1000)),chk("kind",v=>["reading","watching","book","paper"].includes(v)),chk("topicId",vId),chk("status",v=>["to-do","doing","done"].includes(v)),chk("rating",v=>vNum(v,0,5)),chk("notes",v=>vStr(v,5000)));break;
    case "studioItems":R.push(chk("title",v=>vStr(v,300),true),chk("kind",v=>vStr(v,40)),chk("stage",v=>ST_STAGES.includes(v)),chk("goalId",vId),chk("notes",v=>vStr(v,20000)),chk("updated",vDate),chk("audience",v=>vStr(v,300)),chk("objective",v=>vStr(v,1000)),chk("hook",v=>vStr(v,1000)),chk("manimClass",v=>vStr(v,200)),chk("renderStatus",v=>vStr(v,200)),chk("publishDate",vDate),chk("lessons",v=>vStr(v,10000)),
      chk("script",v=>vStr(v,60000)),chk("takeaway",v=>vStr(v,1000)),chk("qStage",v=>v===""||QP_IDS.includes(v)),chk("greArea",v=>v===""||GRE_AREA_IDS.includes(v)),
      chk("frames",vArr),chk("titleOpts",vArr),chk("links",vArr),chk("desc",v=>vStr(v,5000)),chk("parentId",v=>v===""||vId(v)));break;
    case "trash":R.push(chk("tid",vId,true),chk("kind",v=>vStr(v,40),true),chk("item",v=>typeof v==="object"&&v!==null,true),chk("deletedAt",v=>vNum(v,0,1e15)));break;
    case "breaks":R.push(chk("type",v=>["short","long"].includes(v)),chk("plannedSeconds",v=>vNum(v,1,86400)),chk("actualSeconds",v=>vNum(v,0,86400)),chk("status",v=>["running","completed","skipped","interrupted"].includes(v)),chk("linkedFocusSessionId",vId),chk("startedAt",v=>vNum(v,0,1e15)),chk("endedAt",v=>vNum(v,0,1e15)));break;
    case "presentations":R.push(chk("title",v=>vStr(v,300),true),chk("direction",v=>["up","down"].includes(v)),chk("plannedSeconds",v=>vNum(v,1,86400)),chk("actualSeconds",v=>vNum(v,0,86400)),chk("status",v=>vStr(v,40)),chk("linkedProjectId",vId),chk("linkedStudioItemId",vId));break;
    case "quantumPaths":R.push(chk("stage",v=>vNum(v,0,20),true),chk("name",v=>vStr(v,200),true),chk("description",v=>vStr(v,5000)));break;
    case "quantumTopics":R.push(chk("title",v=>vStr(v,300),true),chk("stage",v=>vNum(v,0,20)),chk("status",v=>Q_TOPIC_STATUSES.includes(v)),chk("priority",v=>["low","normal","high"].includes(v)),chk("confidence",v=>vNum(v,0,5)),chk("parentId",vId),chk("prerequisiteIds",vArr),chk("nextReviewAt",vDate),chk("nextAction",v=>vStr(v,500)));break;
    case "quantumSkills":R.push(chk("title",v=>vStr(v,300),true),chk("level",v=>["not-started","learning","demonstrated","proficient"].includes(v)));break;
    case "quantumExercises":R.push(chk("title",v=>vStr(v,300),true),chk("type",v=>Q_EXERCISE_TYPES.includes(v)),chk("status",v=>["open","attempted","solved","needs-review","mastered"].includes(v)),chk("topicId",vId),chk("difficulty",v=>vNum(v,1,5)),chk("timeSpentSeconds",v=>vNum(v,0,864000)));break;
    case "quantumProjects":R.push(chk("title",v=>vStr(v,300),true),chk("status",v=>["idea","active","paused","completed","archived"].includes(v)));break;
    case "quantumExperiments":R.push(chk("title",v=>vStr(v,300),true),chk("status",v=>Q_EXP_STATUSES.includes(v)),chk("qubitCount",v=>vNum(v,1,10000)),chk("shotCount",v=>vNum(v,1,1e9)),chk("linkedProjectId",vId),chk("linkedPaperId",vId));break;
    case "quantumReviews":R.push(chk("topicId",vId,true),chk("result",v=>["forgot","partial","correct-with-help","correct","strong"].includes(v)),chk("timeSpentSeconds",v=>vNum(v,0,86400)));break;
  }
  return R.find(Boolean)||null;
}
function fkIssuesOf(st){
  const list=k=>Array.isArray(st[k])?st[k]:[];
  const ids={};for(const k of DB_KINDS)ids[k]=new Set(list(k).map(x=>x&&x.id));
  const out=[];
  const chk=(kind,id,label)=>{if(id&&!ids[kind].has(id))out.push(`${label} links to a missing ${kind}.`);};
  for(const t of list("tasks"))chk("projects",t.projectId,`Task "${t.title||"?"}"`),chk("goals",t.goalId,`Task "${t.title||"?"}"`);
  for(const b of list("timelineBlocks"))chk("tasks",b.taskId,`Block "${b.title||"?"}"`),chk("projects",b.projectId,`Block "${b.title||"?"}"`);
  for(const s of list("focusSessions"))chk("tasks",s.taskId,"A focus session"),chk("timelineBlocks",s.blockId,"A focus session"),chk("projects",s.projectId,"A focus session");
  for(const p of list("problems"))chk("topics",p.topicId,"A problem");
  for(const r of list("resources"))chk("topics",r.topicId,`Resource "${r.title||"?"}"`);
  for(const m of list("manuscripts"))chk("projects",m.projectId,`Manuscript "${m.title||"?"}"`);
  for(const t of list("quantumTopics")){chk("quantumTopics",t.parentId,`Quantum topic "${t.title||"?"}"`);for(const pid of t.prerequisiteIds||[])chk("quantumTopics",pid,`Quantum topic "${t.title||"?"}" prerequisite`);}
  for(const e of list("quantumExercises"))chk("quantumTopics",e.topicId,`Exercise "${e.title||"?"}"`);
  for(const x of list("quantumExperiments")){chk("quantumProjects",x.linkedProjectId,`Experiment "${x.title||"?"}"`);chk("papers",x.linkedPaperId,`Experiment "${x.title||"?"}"`);}
  for(const r of list("quantumReviews"))chk("quantumTopics",r.topicId,"A quantum review");
  for(const c of list("calcRuns"))chk("projects",c.projectId,"A calculation run");
  for(const s of list("studioItems"))chk("goals",s.goalId,`Studio piece "${s.title||"?"}"`);
  return out;
}
function validateImport(d){
  const errors=[],warnings=[],counts={};
  if(!d||typeof d!=="object"){errors.push("File is not a JSON object.");return{errors,warnings,counts,state:null,checksum:null,fk:[]};}
  let checksumOk=null,st,__recompute;
  if(d.v===3&&d.kinds){
    const recomputed=JSON.stringify({kinds:d.kinds,prefs:d.prefs});
    if(d.checksum)checksumOk="pending";
    st=Object.assign({},d.prefs||{});for(const k of DB_KINDS)st[k]=d.kinds[k];
    __recompute=recomputed;
  }else{
    st=(d.state&&typeof d.state==="object")?d.state:d;
    __recompute=null;
  }
  const seen=new Set();
  for(const k of ENTITY_KINDS){
    const arr=st[k];if(arr===undefined)continue;
    if(!Array.isArray(arr)){errors.push(`"${k}" must be an array.`);continue;}
    if(arr.length>5000){errors.push(`"${k}" has ${arr.length} records (limit 5,000).`);continue;}
    let ok=0,broken=false;
    for(const it of arr){
      if(!it||typeof it!=="object"){errors.push(`"${k}" contains a non-object record.`);broken=true;break;}
      const rid=k==="trash"?it.tid:it.id;
      if(!vId(rid)){errors.push(`"${k}" has a record with a missing/invalid id.`);broken=true;break;}
      const dk=k+":"+rid;
      if(seen.has(dk)){errors.push(`Duplicate id "${rid}" inside "${k}".`);broken=true;break;}
      seen.add(dk);
      const fe=validateFields(k,it);
      if(fe){errors.push(`"${k}" / "${it.id}": ${fe}.`);broken=true;break;}
      ok++;
    }
    if(!broken)counts[k]=ok;
  }
  const size=JSON.stringify(st).length;
  if(size>40*1024*1024)errors.push("Backup exceeds 40 MB — refusing to import.");
  else if(size>8*1024*1024)warnings.push("Backup is large ("+(size/1048576).toFixed(1)+" MB); import may take a moment.");
  const known=Object.keys(st).filter(k=>ENTITY_KINDS.includes(k)||PREF_KEYS.includes(k));
  const unknown=Object.keys(st).filter(k=>!known.includes(k)&&k!=="v"&&k!=="state"&&k!=="kinds"&&k!=="prefs"&&k!=="counts"&&k!=="checksum"&&k!=="app"&&k!=="exportedAt");
  if(unknown.length)warnings.push("Ignored unknown sections: "+unknown.slice(0,6).join(", "));
  const fk=fkIssuesOf(st);
  if(fk.length)warnings.push(fk.length+" broken link(s) found — linked records will import with the link kept as-is.");
  return{errors,warnings,counts,state:st,checksum:d.checksum||null,recompute:__recompute,fk};
}
async function verifyChecksum(rep){
  if(!rep.checksum||!rep.recompute)return null;
  try{return(await sha256(rep.recompute))===rep.checksum;}catch(e){return null;}
}
async function handleImportFile(file){
  let parsed;
  try{parsed=JSON.parse(await file.text());}
  catch(e){toast("Import failed: not valid JSON");return;}
  if(parsed&&parsed.encrypted){
    openModal("Encrypted backup","Enter the passphrase used when exporting.",
      `<label class="f" for="mDecPass">Passphrase</label><input class="input" id="mDecPass" name="pass" type="password" style="margin-top:.32rem" autocomplete="current-password"/>`,
      async v=>{
        try{const dec=await decryptBackup(v.pass,parsed);Modal.close();importPreview(dec);}
        catch(e){toast("Decryption failed — wrong passphrase?");}
      },"Decrypt",UI_I.lock);
    return;
  }
  importPreview(parsed);
}
async function importPreview(parsed){
  const rep=validateImport(parsed);
  if(rep.errors.length){
    openModal("Import blocked",rep.errors.length+" problem(s) found — nothing was changed.",
      `<div class="card" style="border-color:color-mix(in srgb,var(--bad) 45%,var(--border))"><ul style="padding-left:1.1rem;line-height:1.7;color:var(--bad)">${rep.errors.slice(0,12).map(e=>`<li>${esc(e)}</li>`).join("")}</ul></div>`,
      ()=>{},"OK",UI_I.warn);
    return;
  }
  const chk=await verifyChecksum(rep);
  const rows=Object.entries(rep.counts).map(([k,v])=>`<div class="kv"><span class="k">${k}</span><span class="mono">${v} records</span></div>`).join("")||`<p class="sub">No entity records found.</p>`;
  const chkLine=rep.checksum?(chk===true?`<p class="hint" style="color:var(--ok)">${UI_I.check} Checksum verified — backup is intact.</p>`:chk===false?`<p class="hint" style="color:var(--bad)">${UI_I.warn} Checksum mismatch — file may be corrupted.</p>`:`<p class="hint">Checksum could not be verified.</p>`):`<p class="hint">No checksum in this backup (older format).</p>`;
  const fkLine=rep.fk.length?`<details style="margin-top:.5rem"><summary class="hint">Broken links (${rep.fk.length}) — details</summary><ul style="padding-left:1.1rem;line-height:1.6" class="sub">${rep.fk.slice(0,10).map(f=>`<li>${esc(f)}</li>`).join("")}${rep.fk.length>10?`<li>…and ${rep.fk.length-10} more</li>`:""}</ul></details>`:"";
  openModal("Import preview","A pre-import snapshot is saved automatically. Choose how to apply it.",
    chkLine+(rep.warnings.length?`<p class="hint">${UI_I.warn} ${rep.warnings.map(esc).join("<br/>${UI_I.warn} ")}</p>`:"")+fkLine+rows+
    `<button type="button" class="btn btn-danger" id="impReplace" style="margin-top:1rem;width:100%;justify-content:center">Replace entire workspace</button>
     <p class="hint">Merge adds new records and updates matching ids. Replace swaps the whole workspace.</p>`,
    ()=>doImport(rep.state,"merge"),"Merge into current","⤒");
  const rp=$("#impReplace");
  if(rp)rp.onclick=()=>{Modal.close();doImport(rep.state,"replace");};
}
function doImport(st,mode){
  Snapshots.take("pre-import").then(()=>{
    commit("import",()=>{
      if(mode==="replace"){
        for(const k of ENTITY_KINDS)if(Array.isArray(st[k]))S[k]=st[k];
        const d=seedState();
        S.theme=Object.assign(d.theme,st.theme||{});
        S.scoreWeights=Object.assign(d.scoreWeights,st.scoreWeights||{});
        S.retention=Object.assign(d.retention,st.retention||{});
        ["identity","roles","focusAreas","preferredStudy","deepWorkTarget","studyTarget","waterTarget","showScore","onboarded","water","blocksDate","motion","navOpen","lastExternalBackup","lastVerified"].forEach(k=>{if(st[k]!==undefined)S[k]=st[k];});
      }else{
        const keyOf=(k,x)=>k==="trash"?x.tid:x.id;
        for(const k of ENTITY_KINDS){
          if(!Array.isArray(st[k]))continue;
          for(const it of st[k]){const i=S[k].findIndex(x=>keyOf(k,x)===keyOf(k,it));if(i>=0)S[k][i]=it;else S[k].push(it);}
        }
      }
      normalizeState(S);
    });
    applyTheme();applyMotion();render();
    toast(mode==="replace"?"Workspace replaced from backup":"Backup merged");
  });
}
/* ---------- undo + trash ---------- */
/* Toast.action lives with the other toasts in core.js. */
const Undo={
  stack:[],
  push(label,mut){this.stack.push({label,mut});if(this.stack.length>25)this.stack.shift();},
  undoLast(){
    const u=this.stack.pop();
    if(!u){toast("Nothing to undo");return;}
    commit("undo",()=>{u.mut(S);});
    render();toast("Undone: "+u.label);
  }
};
function toastUndo(msg){Toast.action(msg,"Undo",()=>Undo.undoLast());}
const FK_MAP={
  projects:[["tasks","projectId"],["timelineBlocks","projectId"],["focusSessions","projectId"],["manuscripts","projectId"],["calcRuns","projectId"],["papers","projectId"]],
  goals:[["projects","goalId"],["tasks","goalId"],["studioItems","goalId"],["focusSessions","goalId"]],
  tasks:[["timelineBlocks","taskId"],["focusSessions","taskId"]],
  timelineBlocks:[["focusSessions","blockId"]],
  topics:[["problems","topicId"],["resources","topicId"]]
};
function linkedChildren(kind,id){
  const out=[];
  for(const [ck,fk] of (FK_MAP[kind]||[])){
    const n=(S[ck]||[]).filter(x=>x&&x[fk]===id).length;
    if(n)out.push({kind:ck,n});
  }
  return out;
}
function unlinkChildren(kind,id){
  for(const [ck,fk] of (FK_MAP[kind]||[]))for(const x of (S[ck]||[]))if(x&&x[fk]===id)x[fk]=null;
}
function recLink(kind,id,label){
  return `<button class="btn btn-ghost btn-xs" data-action="record-open" data-kind="${kind}" data-id="${id}" style="margin:.1rem .2rem .1rem 0">${iconLabel(label)}</button>`;
}
function recSec(title,inner){
  return inner?`<div style="margin-top:.9rem"><div class="sub" style="margin-bottom:.4rem">${title}</div>${inner}</div>`:"";
}
function openRecord(kind,id){
  const it=byId(S[kind],id);if(!it)return;
  const title=it.title||it.name||(it.statement||"").slice(0,60)||kind;
  const kindLabel={tasks:"Task",projects:"Research project",goals:"Goal",timelineBlocks:"Planned block",focusSessions:"Focus session",
    topics:"Topic",problems:"Problem",papers:"Paper",manuscripts:"Manuscript",studioItems:"Studio piece",notes:"Note",
    books:"Book",resources:"Resource",habits:"Habit",journalEntries:"Journal entry",weeklyReviews:"Weekly review"}[kind]||kind;
  let parent="",connected="",schedule="",next="",evidence="";
  const proj=id=>id?byId(S.projects,id):null, goal=id=>id?byId(S.goals,id):null, task=id=>id?byId(S.tasks,id):null;
  if(kind==="tasks"){
    if(it.projectId&&proj(it.projectId))parent+=recLink("projects",it.projectId,UI_I.atom+" "+proj(it.projectId).title);
    if(it.goalId&&goal(it.goalId))parent+=recLink("goals",it.goalId,UI_I.target+" "+goal(it.goalId).title);
    const bl=S.timelineBlocks.filter(b=>b.taskId===id);
    const ss=S.focusSessions.filter(s=>s.taskId===id);
    connected=bl.map(b=>recLink("timelineBlocks",b.id,UI_I.calendar+" "+b.title)).join("")+ss.map(s=>recLink("focusSessions",s.id,UI_I.focus+" "+(s.subject||s.date))).join("");
    next=`<p class="sub">${it.done?"Done ✓":"Status: "+(it.priority||"med")+" priority"+(it.due?` · due ${fmtD(it.due)}`:"")}</p>`;
  }else if(kind==="projects"){
    if(it.goalId&&goal(it.goalId))parent+=recLink("goals",it.goalId,UI_I.target+" "+goal(it.goalId).title);
    const ts=S.tasks.filter(x=>x.projectId===id),bl=S.timelineBlocks.filter(b=>b.projectId===id),
      ss=S.focusSessions.filter(s=>s.projectId===id),ms=S.manuscripts.filter(m=>m.projectId===id),
      rn=S.calcRuns.filter(c=>c.projectId===id),pp=S.papers.filter(x=>x.projectId===id);
    connected=ts.map(x=>recLink("tasks",x.id,UI_I.check+" "+x.title)).join("")+bl.map(b=>recLink("timelineBlocks",b.id,UI_I.calendar+" "+b.title)).join("")
      +ss.map(s=>recLink("focusSessions",s.id,UI_I.focus+" "+(s.subject||s.date))).join("")+ms.map(m=>recLink("manuscripts",m.id,UI_I.notebook+" "+m.title)).join("")
      +rn.map(c=>recLink("calcRuns",c.id,UI_I.flask+" "+(c.code||"run"))).join("")+pp.map(x=>recLink("papers",x.id,UI_I.file+" "+x.title)).join("");
    next=it.next?`<p class="sub">${UI_I.arrow} <b style="color:var(--text)">${esc(it.next)}</b></p>`:`<p class="hint">No next action named.</p>`;
    const msDone=(it.milestones||[]).filter(m=>m.done).length,msTot=(it.milestones||[]).length;
    evidence=`<div class="kv"><span class="k">Progress</span><span class="mono">${it.progress||0}%</span></div>
      ${msTot?`<div class="kv"><span class="k">Milestones</span><span class="mono">${msDone}/${msTot}</span></div>`:""}
      <div class="kv"><span class="k">Focus time linked</span><span class="mono">${ss.reduce((a,s)=>a+(+s.minutes||0),0)} min</span></div>`;
    const recent=[...ss.map(s=>({d:s.date,l:UI_I.focus+" "+(s.subject||"session")+" · "+s.minutes+"m"})),...bl.filter(b=>b.done).map(b=>({d:b.date,l:UI_I.calendar+" "+b.title+" ✓"}))]
      .sort((a,b)=>String(b.d).localeCompare(String(a.d))).slice(0,5);
    schedule=recent.map(r=>`<div class="sub" style="padding:.15rem 0">${iconLabel(r.l)} <span class="mono" style="color:var(--faint)">${r.d}</span></div>`).join("");
  }else if(kind==="goals"){
    const pr=S.projects.filter(x=>x.goalId===id),ts=S.tasks.filter(x=>x.goalId===id),st=S.studioItems.filter(x=>x.goalId===id);
    connected=pr.map(x=>recLink("projects",x.id,UI_I.atom+" "+x.title)).join("")+ts.map(x=>recLink("tasks",x.id,UI_I.check+" "+x.title)).join("")
      +st.map(x=>recLink("studioItems",x.id,UI_I.clapper+" "+x.title)).join("");
    next=it.nextAction?`<p class="sub">${UI_I.arrow} <b style="color:var(--text)">${esc(it.nextAction)}</b></p>`:`<p class="hint">No next action named.</p>`;
    evidence=`<div class="kv"><span class="k">Progress</span><span class="mono">${it.progress||0}%</span></div>
      ${it.metric?`<div class="kv"><span class="k">${esc(it.metric)}</span><span class="mono">${esc(it.baseline||"—")} → ${esc(it.target||"—")}</span></div>`:""}`;
  }else if(kind==="timelineBlocks"){
    if(it.taskId&&task(it.taskId))parent+=recLink("tasks",it.taskId,UI_I.check+" "+task(it.taskId).title);
    if(it.projectId&&proj(it.projectId))parent+=recLink("projects",it.projectId,UI_I.atom+" "+proj(it.projectId).title);
    const hasA=it.actualStart!=null&&it.actualEnd!=null;
    schedule=`<div class="kv"><span class="k">Planned</span><span class="mono">${minFmt(it.start)} · ${it.dur}m</span></div>
      ${hasA?`<div class="kv"><span class="k">Actual</span><span class="mono">${minFmt(it.actualStart)} → ${minFmt(it.actualEnd)} (${it.actualEnd-it.actualStart}m)</span></div>
      <div class="kv"><span class="k">State</span><span>${esc(it.execState||"completed")}</span></div>
      ${it.varianceReason?`<div class="kv"><span class="k">Reason</span><span>${esc(it.varianceReason)}</span></div>`:""}
      ${it.outcome?`<p class="sub" style="margin-top:.4rem">Outcome: ${esc(it.outcome)}</p>`:""}`:`<p class="hint">No actuals recorded yet.</p>`}`;
    connected=(it.sessionIds||[]).map(sid=>{const s=byId(S.focusSessions,sid);return s?recLink("focusSessions",sid,UI_I.focus+" "+(s.subject||s.date)):"";}).join("");
  }else if(kind==="focusSessions"){
    if(it.blockId&&byId(S.timelineBlocks,it.blockId))parent+=recLink("timelineBlocks",it.blockId,UI_I.calendar+" "+byId(S.timelineBlocks,it.blockId).title);
    if(it.taskId&&task(it.taskId))parent+=recLink("tasks",it.taskId,UI_I.check+" "+task(it.taskId).title);
    if(it.projectId&&proj(it.projectId))parent+=recLink("projects",it.projectId,UI_I.atom+" "+proj(it.projectId).title);
    evidence=`<div class="kv"><span class="k">Duration</span><span class="mono">${it.minutes||0} min</span></div>
      ${it.quality?`<div class="kv"><span class="k">Quality</span><span class="mono">${it.quality}/5</span></div>`:""}
      ${it.outcome?`<div class="kv"><span class="k">Outcome</span><span>${esc(it.outcome)}</span></div>`:""}
      ${it.difficulty?`<div class="kv"><span class="k">Difficulty</span><span class="mono">${it.difficulty}/5</span></div>`:""}
      ${it.energy?`<div class="kv"><span class="k">Energy</span><span class="mono">${it.energy}/5</span></div>`:""}
      ${it.note?`<p class="sub" style="margin-top:.4rem">${esc(it.note)}</p>`:""}`;
  }else if(kind==="topics"){
    if(it.parentId&&byId(S.topics,it.parentId))parent+=recLink("topics",it.parentId,UI_I.grad+" "+byId(S.topics,it.parentId).name);
    const kids=S.topics.filter(t=>t.parentId===id),ps=S.problems.filter(p=>p.topicId===id),rs=S.resources.filter(r=>r.topicId===id);
    connected=kids.map(t=>recLink("topics",t.id,UI_I.grad+" "+t.name)).join("")+ps.map(p=>recLink("problems",p.id,UI_I.puzzle+" "+(p.statement||"").slice(0,40))).join("")
      +rs.map(r=>recLink("resources",r.id,UI_I.bookmark+" "+r.title)).join("");
    const acc=topicAccuracy(id);
    evidence=`<div class="kv"><span class="k">Mastery</span><span class="mono">${it.mastery||0}%</span></div>
      <div class="kv"><span class="k">Stage</span><span>${esc(it.stage||"learning")}</span></div>
      ${acc!=null?`<div class="kv"><span class="k">Attempt accuracy</span><span class="mono">${Math.round(acc*100)}%</span></div>`:""}
      <div class="kv"><span class="k">Reviews</span><span class="mono">${it.reviewCount||0} · next ${fmtD(it.nextReview)}</span></div>`;
  }else if(kind==="problems"){
    if(it.topicId&&byId(S.topics,it.topicId))parent+=recLink("topics",it.topicId,UI_I.grad+" "+byId(S.topics,it.topicId).name);
    evidence=`<div class="kv"><span class="k">Error type</span><span>${esc(it.errorCat||"—")}</span></div>
      <div class="kv"><span class="k">Status</span><span>${esc(it.status||"open")}</span></div>
      ${(it.attempts||[]).length?`<div class="sub" style="margin:.4rem 0">Attempt history</div>`+it.attempts.map(a=>`<div class="kv"><span class="k mono">${a.date}</span><span class="mono">quality ${a.quality}/5</span></div>`).join(""):`<p class="hint">No attempts logged yet.</p>`}
      ${it.lesson?`<p class="sub" style="margin-top:.4rem">Lesson: ${esc(it.lesson)}</p>`:""}`;
  }else if(kind==="papers"||kind==="manuscripts"||kind==="calcRuns"){
    if(it.projectId&&proj(it.projectId))parent+=recLink("projects",it.projectId,UI_I.atom+" "+proj(it.projectId).title);
    if(kind==="papers")evidence=`${it.doi?`<div class="kv"><span class="k">DOI</span><span class="mono">${esc(it.doi)}</span></div>`:""}${it.citationKey?`<div class="kv"><span class="k">Cite key</span><span class="mono">${esc(it.citationKey)}</span></div>`:""}${it.numericalResult?`<div class="kv"><span class="k">Result</span><span>${esc(it.numericalResult)}</span></div>`:""}`;
    if(kind==="manuscripts")evidence=`<div class="kv"><span class="k">Stage</span><span>${esc(it.stage||"idea")}</span></div>${it.target?`<div class="kv"><span class="k">Target</span><span>${esc(it.target)}</span></div>`:""}`;
    if(kind==="calcRuns")evidence=`<div class="kv"><span class="k">Status</span><span>${esc(it.status||"queued")}</span></div>${it.energy!=null?`<div class="kv"><span class="k">Energy</span><span class="mono">${it.energy} eV</span></div>`:""}`;
  }else if(kind==="studioItems"){
    if(it.goalId&&goal(it.goalId))parent+=recLink("goals",it.goalId,UI_I.target+" "+goal(it.goalId).title);
    evidence=`<div class="kv"><span class="k">Stage</span><span>${esc(it.stage||"idea")}</span></div>${it.publishDate?`<div class="kv"><span class="k">Publish date</span><span class="mono">${it.publishDate}</span></div>`:""}`;
  }else if(kind==="habits"){
    evidence=`<div class="kv"><span class="k">Streak</span><span class="mono">${habitStreak(it)} days</span></div>
      <div class="kv"><span class="k">7-day</span><span class="mono">${habitPct(it,7)}%</span></div>`;
  }else if(kind==="notes"){
    evidence=`<div class="kv"><span class="k">Type</span><span>${esc(it.type||"concept")}</span></div>
      <div class="tags" style="margin-top:.4rem">${(it.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div>`;
  }
  openModal(esc(title),kindLabel,
    recSec("Parent",parent)+recSec("Connected",connected)+recSec("Schedule & sessions",schedule)+recSec("Next action",next)+recSec("Progress evidence",evidence)
    ||`<p class="sub">No linked records yet.</p>`,
    ()=>{},"Close",UI_I.link);
}
function trashPut(kind,id){
  const arr=S[kind];const i=arr.findIndex(x=>x.id===id);if(i<0)return null;
  const [item]=arr.splice(i,1);
  const t={tid:uid(),kind,item,deletedAt:Date.now()};
  S.trash.push(t);return t;
}
function trashRestore(tid){
  const i=S.trash.findIndex(t=>t.tid===tid);if(i<0)return false;
  const [t]=S.trash.splice(i,1);
  if(!Array.isArray(S[t.kind]))S[t.kind]=[];
  if(!S[t.kind].some(x=>x.id===t.item.id))S[t.kind].push(t.item);
  return true;
}
function trashTitle(t){
  const it=t.item||{};
  return it.title||it.name||it.id||t.tid;
}
function trashListHTML(){
  if(!S.trash.length)return emptyHTML(UI_I.trash,"Trash is empty.");
  return [...S.trash].reverse().map(t=>`<div class="row-item"><div class="t"><b>${esc(trashTitle(t))}</b><small>${esc(t.kind)} · deleted ${new Date(t.deletedAt).toLocaleDateString()}</small></div>
    <button class="btn btn-ghost btn-xs" data-action="trash-restore" data-tid="${t.tid}">Restore</button>
    <button class="icon-btn danger" data-action="trash-purge" data-tid="${t.tid}" aria-label="Delete ${esc(trashTitle(t))} forever" title="Delete forever">${UI_I.trash}</button></div>`).join("");
}
/* ---------- focus persistence + recovery ---------- */
/* Saves at most once a second. Not a debounce: tickFocus calls this every 500 ms
   while a session runs, and a debounce would keep postponing the save forever. */
const persistFocusSoon=(()=>{let t=null;return()=>{if(t)return;t=setTimeout(()=>{t=null;persistFocusNow();},1000);};})();
function persistFocusNow(){
  if(!DB.available)return;
  if(!FOCUS){DB.putMeta("focus",null).catch(e=>hwarn("durability.persistFocus",e));return;}
  const f=FOCUS,lk=f.link||{};
  DB.putMeta("focus",{
    id:f.id,type:f.type,subject:f.subject,
    originalPlannedSeconds:Math.round((f.plannedMin||Math.round(f.total/60))*60),
    adjustedTotalSeconds:Math.round(f.total),
    remainingSeconds:Math.max(0,Math.round(f.paused?f.left:(f.endsAt+f.pausedTotal-Date.now())/1000)),
    startedAt:f.startedAt,endsAt:f.endsAt,
    paused:!!f.paused,pausedAt:f.paused?f.pauseMark||f.pauseStart||null:null,
    accumulatedPausedMs:Math.round(f.pausedTotal||0),pauses:(f.pauses||[]).map(pausePair).filter(Boolean).slice(-100).map(([a,b])=>({s:a,e:b})),
    overtime:!!f.overtime,overtimeStartedAt:f.overtimeStart||null,
    distractions:f.distractions||0,status:f.status||"running",
    adjustments:(f.adjustments||[]).slice(-20),
    linkedTaskId:lk.taskId||null,linkedProjectId:lk.projectId||null,
    linkedPlannerBlockId:lk.blockId||null,linkedLearningTopicId:lk.topicId||null,
    linkedQuantumTopicId:lk.quantumTopicId||null,linkedQuantumProjectId:lk.quantumProjectId||null,
    link:f.link||null,plannedMin:f.plannedMin,
    intention:f.intention||"",steps:(f.steps||[]).slice(0,20),bookId:f.bookId||null,pages:f.pages||0,savedAt:Date.now()}).catch(e=>hwarn("durability.persistFocus",e));
}
/* ---------- unified timer recovery: focus, stopwatch, break, presentation, immersive ---------- */
/* (old interval-based focusTickFn removed — TE.checkFocus is the single completion path) */
let TR_RECOVERY=[];
const trTime=t=>{try{return new Date(t).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});}catch(e){return "";}};
/* The saved focus record uses adjustedTotalSeconds/remainingSeconds (see persistFocusSoon);
   older saves used total/left. Returns the record with time left as of now, or null. */
function trFocusRecord(foc,now){
  if(!foc)return null;
  const total=foc.adjustedTotalSeconds??foc.total;
  const saved=foc.remainingSeconds??foc.left;
  if(!total||saved==null)return null;
  const left=foc.paused?saved:Math.max(0,saved-(now-(foc.savedAt||now))/1000);
  if(left<30)return null;
  return{...foc,total,left,remainingSeconds:left};
}
/* Words for the recovery box, built from what it actually offers. */
function trIntro(items){
  const timers=items.filter(it=>it.kind!=="fs");
  if(!timers.length)return{title:"Clock panel was open",
    sub:"The page reloaded while the clock panel was open.",
    text:"Reopen the clock panel where you left it, or dismiss this."};
  const n=timers.length;
  return{title:"Unfinished timers",sub:"Interrupted by reload. Pick up where you left off.",
    text:n===1?"One timer was still running when the page reloaded. Choose what to do with it."
      :`${n} timers were still running when the page reloaded. Choose what to do with each one.`};
}
async function recoverTimers(){
  if(!DB.available)return;
  const now=Date.now();
  let foc,sw,brk,pres,fs;
  try{
    [foc,sw,brk,pres,fs]=await Promise.all([
      DB.getMeta("focus").catch(()=>null),DB.getMeta("timer.sw").catch(()=>null),
      DB.getMeta("timer.break").catch(()=>null),DB.getMeta("timer.pres").catch(()=>null),
      DB.getMeta("timer.fs").catch(()=>null)]);
  }catch(e){return;}
  TR_RECOVERY=[];
  const focRec=trFocusRecord(foc,now);
  if(focRec)TR_RECOVERY.push({kind:"focus",rec:focRec});
  else if(foc)DB.putMeta("focus",null).catch(e=>hwarn("durability.recoverTimers",e));
  if(sw&&(sw.running||(sw.elapsed||0)>5000))TR_RECOVERY.push({kind:"sw",rec:sw});
  if(brk&&brk.endsAt>now-30*60000)TR_RECOVERY.push({kind:"brk",rec:brk});
  if(pres&&(pres.running||(pres.elapsed||0)>5000)&&!pres.finished)TR_RECOVERY.push({kind:"pres",rec:pres});
  if(fs)TR_RECOVERY.push({kind:"fs",rec:fs});
  if(TR_RECOVERY.length)trRender();
}
function trItemHTML(it,i){
  const r=it.rec,when=trTime(r.savedAt);
  const row=(icon,title,sub,btns)=>`<div class="row-item" style="align-items:flex-start;gap:.6rem">
    <div class="t" style="flex:1"><b>${icon} ${esc(title)}</b><small>${sub}</small></div>
    <div style="display:flex;gap:.35rem;flex-wrap:wrap;justify-content:flex-end">${btns}</div></div>`;
  const B=(act,label,primary)=>`<button class="btn ${primary?"btn-primary":"btn-ghost"} btn-xs" data-action="${act}" data-i="${i}">${label}</button>`;
  if(it.kind==="focus")return row("◉","Focus session",`${esc(r.subject||"Session")} · ${Math.ceil(r.left/60)} min left · started ${trTime(r.startedAt||r.savedAt)}`,
    B("tr-focus-resume","Resume",1)+B("tr-focus-interrupt","Save as interrupted")+B("tr-focus-discard","Discard"));
  if(it.kind==="sw")return row("⏱","Stopwatch",`${a11yDur((r.elapsed||0)/1000)} elapsed · ${(r.laps||[]).length} laps · started ${when}`,
    B("tr-sw-resume","Resume",1)+B("tr-sw-interrupt","Save as interrupted")+B("tr-sw-discard","Discard"));
  if(it.kind==="brk"){const left=Math.max(0,Math.round((r.endsAt-Date.now())/1000));
    return row(UI_I.coffee,r.label||"Break",left>0?`${a11yDur(left)} remaining`:`ended while you were away`,
    (left>0?B("tr-brk-resume","Resume",1):"")+B("tr-brk-discard","Discard"));}
  if(it.kind==="pres")return row(UI_I.mic,"Presentation",`${a11yDur(Math.max(0,(r.total||0)-(r.elapsed||0)/1000))} remaining · started ${when}`,
    B("tr-pres-resume","Resume",1)+B("tr-pres-discard","Discard"));
  return row(UI_I.maximize,"Immersive view",`was open (${esc(r.mode||"clock")} mode) — reopen the clock panel?`,
    B("tr-fs-open","Reopen panel",1)+B("tr-fs-dismiss","Dismiss"));
}
function trRender(){
  if(!TR_RECOVERY.length){Modal.close();return;}
  const t=trIntro(TR_RECOVERY);
  openModal(t.title,t.sub,
    `<p class="ob-sub2">${esc(t.text)}</p>
     <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.6rem">
     ${TR_RECOVERY.map((it,i)=>trItemHTML(it,i)).join("")}</div>`,
    null,"","","Decide later");
}
/* A recovered focus session saved as interrupted: counts only the time focused before the reload. */
function trInterruptedFocus(r){
  const end=r.savedAt||Date.now(),total=r.total||0;
  const done=Math.max(0,Math.round(total-(r.remainingSeconds??r.left??total)));
  const start=r.startedAt||end-done*1000;
  return{id:r.id||uid(),date:dayKey(new Date(start)),type:r.type||"Focus",subject:r.subject||"Session",
    originalPlannedSeconds:r.originalPlannedSeconds||Math.round(total),adjustedTotalSeconds:Math.round(total),
    actualWallSeconds:Math.max(0,Math.round((end-start)/1000)),actualFocusedSeconds:done,
    pausedSeconds:Math.round((r.accumulatedPausedMs||0)/1000),overtimeSeconds:0,
    minutes:Math.max(1,Math.round(done/60)),distractions:r.distractions||0,quality:3,
    taskId:r.linkedTaskId||null,projectId:r.linkedProjectId||null,blockId:r.linkedPlannerBlockId||null,
    linkedQuantumTopicId:r.linkedQuantumTopicId||null,linkedQuantumProjectId:r.linkedQuantumProjectId||null,
    outcome:"",difficulty:3,energy:3,note:"Recovered after reload — saved as interrupted",
    startedAt:start,endedAt:end,status:"interrupted",
    plannedStart:start,plannedEnd:start+Math.round(total)*1000,plannedDuration:r.originalPlannedSeconds||Math.round(total),
    actualStart:start,actualEnd:end,actualFocusedDuration:done,adjustedDuration:Math.round(total),
    pauseDuration:Math.round((r.accumulatedPausedMs||0)/1000),overtimeDuration:0,
    adjustments:(r.adjustments||[]).slice(),completed:false,
    plannedMin:Math.round((r.originalPlannedSeconds||total)/60),overtimeMin:0,
    pausedMin:Math.round((r.accumulatedPausedMs||0)/60000)};
}
function trNext(){TR_RECOVERY.shift();trRender();}
const TR_KEYS={focus:"focus",sw:"timer.sw",brk:"timer.break",pres:"timer.pres",fs:"timer.fs"};
function trClear(kind){try{DB.putMeta(TR_KEYS[kind]||"timer."+kind,null).catch(e=>hwarn("durability.trClear",e));}catch(e){hwarn("durability.trClear",e);}}
const TR_ACTIONS={
  "tr-focus-resume":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    /* same session ID, original start, previous pauses/adjustments/overtime — no duplicate session */
    const total=r.adjustedTotalSeconds||r.total;
    FOCUS={id:r.id||uid(),type:r.type,subject:r.subject,total,left:r.remainingSeconds??r.left,
      distractions:r.distractions||0,
      paused:!!r.paused,pausedTotal:r.accumulatedPausedMs||0,pauseStart:r.paused?Date.now():0,pauses:Array.isArray(r.pauses)?r.pauses.map(pausePair).filter(Boolean).map(([a,b])=>({s:a,e:b})):[],pauseMark:r.paused?(r.pausedAt||null):null,
      endsAt:Date.now()+(r.remainingSeconds??r.left)*1000,
      startedAt:r.startedAt||Date.now()-Math.max(0,(total-(r.remainingSeconds??r.left))*1000),
      overtime:!!r.overtime,overtimeStart:r.overtimeStartedAt||(r.overtime?Date.now():0),
      link:r.link||null,timer:null,status:"recovered",
      plannedMin:Math.round((r.originalPlannedSeconds||total*60)/60)||Math.max(1,Math.round(total/60)),
      adjustments:r.adjustments||[],
      intention:r.intention||"",steps:Array.isArray(r.steps)?r.steps:[],bookId:r.bookId||null,pages:+r.pages||0};
    trClear("focus");TE.kick();trNext();go("focus");toast("Session resumed — same session, history kept");},
  "tr-focus-interrupt":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    commit("tr-focus",()=>{S.focusSessions.push(trInterruptedFocus(r));});
    Regions.sessions();trClear("focus");trNext();toast("Saved as interrupted");},
  "tr-focus-discard":()=>{trClear("focus");trNext();},
  "tr-sw-resume":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    const awayMs=Math.max(0,Date.now()-(r.savedAt||Date.now()));
    const away=a11yDur(awayMs/1000);
    openModal("Resume stopwatch",`You were away for <b class="mono">${away}</b>. How should the missing time count?`,
      `<p class="ob-sub2">The stopwatch showed <b class="mono">${a11yDur((r.elapsed||0)/1000)}</b> when the browser closed.</p>
       <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.6rem">
       <button class="btn btn-primary" data-action="tr-sw-inc" data-i="${ds.i}">${UI_I.play} Continue — include the time away</button>
       <button class="btn" data-action="tr-sw-exc" data-i="${ds.i}">${UI_I.play} Continue — exclude the time away</button>
       <button class="btn btn-ghost" data-action="tr-sw-interrupt" data-i="${ds.i}">${UI_I.save} Save at last known time as interrupted</button>
       <button class="btn btn-ghost" data-action="tr-sw-discard" data-i="${ds.i}">${UI_I.x} Discard</button></div>`,
      null,"","");},
  "tr-sw-inc":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    FC_SW.running=!!r.running;FC_SW.elapsed=r.elapsed||0;FC_SW.laps=r.laps||[];
    FC_SW.link=r.link||null;FC_SW.label=r.label||"";
    FC_SW.startedAt=Date.now()-(r.elapsed||0); /* absence counts: keep original timeline */
    FC_SW.finished=false;trClear("sw");trNext();TE.kick();
    fcClockCmdSoon("set-stopwatch",{elapsedMs:FC_SW.elapsed,running:FC_SW.running,laps:FC_SW.laps});
    if(!TR_RECOVERY.length)openClock("stopwatch");
    toast("Stopwatch resumed — time away included");},
  "tr-sw-exc":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    FC_SW.running=!!r.running;FC_SW.elapsed=r.elapsed||0;FC_SW.laps=r.laps||[];
    FC_SW.link=r.link||null;FC_SW.label=r.label||"";FC_SW.startedAt=Date.now();FC_SW.finished=false;
    trClear("sw");trNext();TE.kick();
    fcClockCmdSoon("set-stopwatch",{elapsedMs:FC_SW.elapsed,running:false,laps:FC_SW.laps});
    if(!TR_RECOVERY.length)openClock("stopwatch");
    toast("Stopwatch resumed — time away excluded");},
  "tr-sw-interrupt":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    const mins=Math.max(1,Math.round((r.elapsed||0)/60000));
    commit("tr-sw",()=>{S.focusSessions.push({id:uid(),date:dayKey(new Date(r.savedAt||Date.now())),
      type:"Stopwatch",subject:r.label||"Timed activity",minutes:mins,distractions:0,quality:3,
      status:"interrupted",startedAt:(r.savedAt||Date.now())-(r.elapsed||0),endedAt:r.savedAt||Date.now(),
      outcome:`${(r.laps||[]).length} laps`,note:"Recovered after reload — saved as interrupted"});});
    Regions.sessions();trClear("sw");trNext();toast("Saved as interrupted");},
  "tr-sw-discard":()=>{FC_SW.running=false;FC_SW.elapsed=0;FC_SW.laps=[];FC_SW.label="";FC_SW.link=null;trClear("sw");trNext();},
  "tr-brk-resume":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    FC_BREAK.active=true;FC_BREAK.endsAt=r.endsAt;FC_BREAK.total=r.total;
    FC_BREAK.startedAt=r.startedAt||Date.now();FC_BREAK.label=r.label||"Break";
    trClear("brk");TE.kick();trNext();openClock("countdown");toast("Break resumed");},
  "tr-brk-discard":()=>{FC_BREAK.active=false;trClear("brk");trNext();},
  "tr-pres-resume":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    if(!r.running||r.paused){ /* paused: elapsed is exact, nothing to decide */
      FC_PRES.running=!!r.running;FC_PRES.paused=!!r.paused;FC_PRES.pausedAcc=r.elapsed||0;
      FC_PRES.startedAt=Date.now();FC_PRES.total=r.total||0;FC_PRES.dir=r.dir||"down";FC_PRES.finished=false;
      trClear("pres");TE.kick();trNext();openClock("presentation");toast("Presentation timer resumed");return;}
    const awayMs=Math.max(0,Date.now()-(r.savedAt||Date.now()));
    openModal("Resume presentation timer",`You were away for <b class="mono">${a11yDur(awayMs/1000)}</b>.`,
      `<p class="ob-sub2">Elapsed was <b class="mono">${a11yDur((r.elapsed||0)/1000)}</b> when the browser closed.</p>
       <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.6rem">
       <button class="btn btn-primary" data-action="tr-pres-inc" data-i="${ds.i}">${UI_I.play} Continue — include the time away</button>
       <button class="btn" data-action="tr-pres-exc" data-i="${ds.i}">${UI_I.play} Continue — exclude the time away</button>
       <button class="btn btn-ghost" data-action="tr-pres-discard" data-i="${ds.i}">${UI_I.x} Discard</button></div>`,
      null,"","");},
  "tr-pres-inc":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    const awayMs=Math.max(0,Date.now()-(r.savedAt||Date.now()));
    FC_PRES.running=true;FC_PRES.paused=false;FC_PRES.pausedAcc=(r.elapsed||0)+Math.round(awayMs);
    FC_PRES.startedAt=Date.now();FC_PRES.total=r.total||0;FC_PRES.dir=r.dir||"down";FC_PRES.finished=false;
    trClear("pres");trNext();TE.kick();
    if(!TR_RECOVERY.length)openClock("presentation");
    toast("Presentation resumed — time away included");},
  "tr-pres-exc":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;
    FC_PRES.running=true;FC_PRES.paused=false;FC_PRES.pausedAcc=r.elapsed||0;
    FC_PRES.startedAt=Date.now();FC_PRES.total=r.total||0;FC_PRES.dir=r.dir||"down";FC_PRES.finished=false;
    trClear("pres");trNext();TE.kick();
    if(!TR_RECOVERY.length)openClock("presentation");
    toast("Presentation resumed — time away excluded");},
  "tr-pres-discard":()=>{FC_PRES.running=false;FC_PRES.paused=false;FC_PRES.pausedAcc=0;trClear("pres");trNext();},
  "tr-fs-open":(el,ds)=>{const r=TR_RECOVERY[+ds.i].rec;trClear("fs");trNext();openClock(r.mode||"clock");},
  "tr-fs-dismiss":()=>{trClear("fs");trNext();},
};
Object.assign(Actions,TR_ACTIONS);
/* ---------- storage health UI ---------- */
async function refreshHealth(){
  try{
    if(navigator.storage&&navigator.storage.estimate){
      const e=await navigator.storage.estimate();
      Health.quota=e.quota||null;Health.usage=e.usage||null;
    }
    if(navigator.storage&&navigator.storage.persisted)Health.persisted=await navigator.storage.persisted();
  }catch(e){hwarn("durability.refreshHealth",e);}
  try{const h=await DB.getMeta("health");if(h){Health.lastSave=h.lastSave||null;Health.lastBackup=h.lastBackup||null;}}catch(e){hwarn("durability.refreshHealth",e);}
}
function fmtBytes(b){if(b==null)return "—";if(b<1024)return b+" B";if(b<1048576)return (b/1024).toFixed(1)+" KB";return (b/1048576).toFixed(1)+" MB";}
function fmtTime(ts){return ts?new Date(ts).toLocaleString():"—";}
async function fillDataCards(){
  const set=(id,txt)=>{const el=document.getElementById(id);if(el)el.textContent=txt;};
  set("dbStatus",DB.available?"IndexedDB ✓":"localStorage fallback");
  if(Health.quota){set("dbUsage",fmtBytes(Health.usage)+" / "+fmtBytes(Health.quota));
    const bar=document.getElementById("dbUsageBar");if(bar)bar.style.width=Math.min(100,100*Health.usage/Health.quota).toFixed(1)+"%";}
  else set("dbUsage",fmtBytes(Health.usage));
  set("dbPersist",Health.persisted==null?"unknown":Health.persisted?"granted ✓":"not granted");
  set("dbSave",fmtTime(Health.lastSave));set("dbBackup",fmtTime(Health.lastBackup));
  set("dbVerified",fmtTime(Health.lastVerified));
  const ext=S.lastExternalBackup?Math.floor((Date.now()-S.lastExternalBackup)/864e5)+" days ago":"never";
  set("dbExtBackup",ext);
  try{
    const c=await DB.countAll();
    const total=Object.values(c).reduce((a,b)=>a+(b||0),0);
    set("dbCounts",total+" total ("+Object.entries(c).filter(([k,v])=>v>0).map(([k,v])=>k+":"+v).join(", ")+")");
  }catch(e){set("dbCounts","—");}
  const mn=document.getElementById("mirrorNote");
  if(mn)mn.textContent=Health.mirrorSkipped?"Full localStorage mirror skipped (dataset > 1.5 MB) — preferences still mirrored; rely on IndexedDB + exported backups.":"Local preferences mirrored to localStorage; full mirror kept while the dataset stays under 1.5 MB. Browser storage is convenient, not archival — keep exported backups.";
  const sl=document.getElementById("snapList");
  if(sl){
    const snaps=await Snapshots.list();
    sl.innerHTML=snaps.length?snaps.map(s=>`<div class="row-item"><div class="t"><b>${esc(s.reason)}</b><small>${new Date(s.ts).toLocaleString()} · <span class="pill neutral">${esc(s.tier||"manual")}</span></small></div>
      <button class="btn btn-ghost btn-xs" data-action="snap-restore" data-id="${s.id}">Restore</button>
      <button class="icon-btn danger" data-action="snap-del" data-id="${s.id}" title="Delete snapshot" aria-label="Delete snapshot">${UI_I.trash}</button></div>`).join("")
      :emptyHTML(UI_I.camera,"No snapshots yet. One is taken automatically each day.");
  }
  const tl=document.getElementById("trashList");
  if(tl)tl.innerHTML=trashListHTML();
}
async function verifyBackup(){
  if(!DB.available){toast("Database unavailable");return;}
  try{
    const c=await DB.countAll();
    const mem={};for(const k of DB_KINDS)mem[k]=(S[k]||[]).length;
    const mism=Object.keys(c).filter(k=>(c[k]||0)!==(mem[k]||0));
    if(!mism.length){
      commit("verify",()=>{S.lastVerified=Date.now();Health.lastVerified=S.lastVerified;});
      toast("Backup verified — all record counts match");
    }else toast("Count mismatch in: "+mism.join(", "));
  }catch(e){toast("Verification failed: "+e.message);}
  fillDataCards();
}
function scanIntegrity(){
  const issues=[];
  const seen=new Set();
  for(const k of DB_KINDS)for(const x of S[k]||[]){
    const dk=k+":"+(x&&x.id);
    if(seen.has(dk))issues.push(`Duplicate id in ${k}: ${x.id}`);
    seen.add(dk);
  }
  for(const f of fkIssuesOf(S))issues.push(f);
  openModal("Integrity scan",issues.length?issues.length+" issue(s) found":"Database looks clean ✓",
    issues.length?`<ul style="padding-left:1.1rem;line-height:1.7" class="sub">${issues.slice(0,20).map(i=>`<li>${esc(i)}</li>`).join("")}${issues.length>20?`<li>…and ${issues.length-20} more</li>`:""}</ul>`
    :`<p class="sub">Checked duplicate ids and every linked reference (project, goal, task, block, topic, paper, manuscript, studio) across ${DB_KINDS.length} tables.</p>`,
    ()=>{},"Close",UI_I.search);
}
DB.showFallbackBanner=function(){
  if(document.getElementById("idbBanner"))return;
  const reason=DB.lastError&&DB.lastError.name?DB.lastError.name:"";
  const fileProto=location.protocol==="file:";
  const inIframe=DB.inIframe;
  const msg=inIframe
    ?`⚠ Preview mode: this embedded preview blocks the browser database. <b>Download the file and open it directly in Chrome</b> for full storage — your data still saves here via the fallback.`
    :`⚠ Browser database unavailable${reason?` (${esc(reason)})`:""} — running on the localStorage fallback. Your data still saves; export backups regularly.`;
  document.body.insertAdjacentHTML("afterbegin",
    `<div class="quota-banner" id="idbBanner" role="alert" style="display:flex;gap:.7rem;align-items:center;justify-content:center;flex-wrap:wrap">
      <span>${msg}</span>
      ${inIframe?"":`<button class="btn btn-sm" data-action="db-retry">↻ Retry</button>`}
      <button class="btn btn-sm btn-ghost" data-action="db-why">Why?</button>
    </div>`);
  if(fileProto)DB._fileProto=true;
};
async function dbWhyModal(){
  const fileProto=location.protocol==="file:";
  openModal("Checking the database…","Build "+BUILD+" · Running diagnostics, one moment.",
    `<div style="display:flex;flex-direction:column;gap:.7rem;font-size:.92rem;line-height:1.55"><p class="sub">Probing browser storage…</p></div>`,
    ()=>{},"Close",UI_I.save);
  const dg=await DB.diagnose().catch(()=>null);
  const errLine=(e)=>e?`<span class="mono" style="background:var(--surface2);padding:.15rem .45rem;border-radius:6px">${esc(e.name)}: ${esc(e.message)}</span>`:`<span class="sub">none captured</span>`;
  let verdict="";
  if(dg){
    if(dg.verdict==="no-api")verdict=`<b>${UI_I.warn} This browser exposes no IndexedDB at all.</b> It may be disabled by policy or an extremely old browser. The localStorage fallback is your storage.`;
    else if(dg.verdict==="api-blocked"){
      const nm=(dg.openError&&dg.openError.name)||"";
      if(/SecurityError/i.test(nm))verdict=`<b>${UI_I.warn} The browser is actively blocking storage</b> (${esc(nm)}). This is a browser setting, not an app bug: check <span class="mono">chrome://settings/cookies</span> (site data must be allowed), disable privacy/ad-block extensions for this page, and avoid incognito.`;
      else if(/blocked/i.test(nm))verdict=`<b>${UI_I.warn} Another tab holds the old database open.</b> Close every other Habitus tab, then press “Retry connection”.`;
      else verdict=`<b>${UI_I.warn} IndexedDB open failed</b> (${esc(nm||"unknown")}). See the error detail below.`;
    }
    else if(dg.verdict==="api-works"){
      const missing=dg.stores&&!dg.stores.includes("meta");
      if(missing)verdict=`<b>${UI_I.warn} The database opens, but its tables are damaged</b> (missing “meta”). Press <b>“Reset database”</b> below — your data will be restored from the local backup.`;
      else verdict=`<b>${UI_I.check} Good news: IndexedDB responds now.</b> The failure may have been transient (e.g. another tab just closed). Press <b>“Retry connection”</b>.`;
    }
  }
  const canReset=dg&&dg.verdict==="api-works";
  openModal("Why is the browser database unavailable?",
    "Habitus OS prefers IndexedDB (larger, transactional). Right now it is falling back to localStorage — everything works, but please export backups.",
    `<div style="display:flex;flex-direction:column;gap:.7rem;font-size:.92rem;line-height:1.55">
      <div style="background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:.7rem .9rem">
        <p style="margin-bottom:.4rem"><b>Live diagnosis</b></p>
        <div class="kv"><span class="k">Last failure</span><span>${errLine(dg&&dg.lastError)}</span></div>
        <div class="kv"><span class="k">Storage API now</span><span class="mono">${dg?(dg.verdict==="api-works"?"responding":dg.verdict==="api-blocked"?"blocked":"missing"):"?"}</span></div>
        ${dg&&dg.existingVersion!=null?`<div class="kv"><span class="k">Existing DB</span><span class="mono">v${dg.existingVersion} · ${(dg.stores||[]).length} tables</span></div>`:""}
        <p style="margin-top:.5rem">${verdict}</p>
      </div>
      ${DB.inIframe?`<p style="background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:.7rem .9rem"><b>ⓘ You are viewing an embedded preview</b> (inside another app or panel). Previews run sandboxed and the browser blocks database access there by design — <b>this is not a bug in the app</b>. Download the HTML file and open it directly in Chrome; the database will work there.</p>`:""}
      <p><b>Common causes</b></p>
      <ul style="padding-left:1.2rem;display:flex;flex-direction:column;gap:.35rem">
        <li><b>Private / incognito window</b> — most browsers disable durable storage there. Use a normal window.</li>
        <li><b>Firefox opened via <span class="mono">file://</span></b> — Firefox blocks IndexedDB for local files.${fileProto?" <b>This looks like your case.</b>":""}</li>
        <li><b>Storage blocked</b> — check site settings: the page needs permission to store data.</li>
        <li><b>Another tab</b> holds the database with an old version open — close other Habitus tabs and press Retry.</li>
        <li><b>Chrome:</b> check <span class="mono">chrome://settings/cookies</span> — "Block third-party cookies" is fine, but site data must be allowed; extensions (privacy/ad-blockers) can also block storage for <span class="mono">file://</span> pages.</li>
      </ul>
      ${fileProto?`<p><b>Reliable fix for local files:</b> serve the folder over HTTP instead of double-clicking the file. In a terminal, run:</p>
      <p class="mono" style="background:var(--surface2);padding:.6rem .8rem;border-radius:8px">python3 -m http.server 8000</p>
      <p>then open <b class="mono">http://localhost:8000</b> and pick the file. IndexedDB will work there.</p>`:""}
      <p class="sub">The localStorage fallback keeps every feature working. For safety, export a backup from Settings → Data &amp; Backups.</p>
      <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.4rem">
        <button class="btn btn-sm" data-action="db-diag">${UI_I.clipboard} Copy diagnostics</button>
        <button class="btn btn-sm" data-action="db-retry">↻ Retry connection</button>
        ${canReset?`<button class="btn btn-sm btn-danger" data-action="db-reset">${UI_I.trash} Reset database</button>`:""}
      </div>
    </div>`,
    ()=>{},"Got it",UI_I.save);
}
/* ---------- boot ---------- */
async function boot(){
  /* Single-flight: boot is invoked from several startup paths (classic gate,
     ESM auth module, local fallback, re-sign-in). A second run would
     double-schedule intervals/timers and stack overlays. */
  if(window.__habitusBooted)return; window.__habitusBooted=true;
  const v=$("#view");
  v.innerHTML=`<div class="card" style="max-width:420px;margin:9vh auto;text-align:center"><div class="brand-mark font-display" style="margin:0 auto .9rem">H</div><h3 class="font-display">Opening Habitus OS…</h3><p class="sub">Loading your local workspace.</p></div>`;
  const ok=await DB.open();
  let st=null;
  if(ok){
    const loaded=await DB.loadAll().catch(()=>null);
    if(loaded&&(loaded.prefs||DB_KINDS.some(k=>(loaded.kinds[k]||[]).length))){
      st=Object.assign({},loaded.prefs||{});
      for(const k of DB_KINDS)st[k]=loaded.kinds[k]||[];
      Health.lastSave=loaded.savedAt||null;
    }
    if(!st)st=await migrateFromLocalStorage();
  }else{
    try{st=JSON.parse(localStorage.getItem(LS_MIRROR));}catch(e){hwarn("durability.boot",e);}
    if(!st){try{st=JSON.parse(localStorage.getItem(LS_PREFS));}catch(e){hwarn("durability.boot",e);}}
    if(!st){const l=migrateLegacy();if(l)st=l;}
    DB.showFallbackBanner();
  }
  if(!st)st=seedState();
  const mig=await migrateTo51(st);
  st=mig.state;
  for(const k of Object.keys(S))delete S[k];
  Object.assign(S,normalizeState(st));
  if(mig.migrated){
    if(DB.available){
      await DB.saveAll(S).catch(e=>Diag.log("migration","post-migration save failed",e.message));
      const back=await DB.loadAll().catch(()=>null);
      const vres=verifyMigration51(back,mig.report);
      if(!vres.ok)migrationRecoveryOffer(mig.snapId,vres.problems);
      else setTimeout(()=>toast(`Upgraded to Pro 5.1 — ${mig.report.moved} records, snapshot kept`),900);
    }else{Persist.soon();}
  }
  try{const h=await DB.getMeta("health");if(h)Object.assign(Health,h);}catch(e){hwarn("durability.boot",e);}
  if(typeof greRestoreStash==="function")greRestoreStash(); /* a GRE set answered just before a reload */
  applyTheme();applyMotion();
  if(window.Cloud&&Cloud.enabled&&window.__fbApi){
    try{await Cloud.afterLocalBoot();}catch(e){Diag.log("cloud","afterLocalBoot",e.message);}
  }
  render();tick();setInterval(tick,15000);
  tickPhysQuote();setInterval(tickPhysQuote,5000);
  refreshHealth().then(()=>{fillDataCards();});
  if(navigator.storage&&navigator.storage.persist){navigator.storage.persist().then(p=>{Health.persisted=p;}).catch(e=>hwarn("durability.boot",e));}
  if(!S.onboarded){
    /* never stack the wizard over the sync-setup choice: wait for it to close
       (cloud download may also restore onboarded=true, making the wizard moot) */
    const tryWizard=()=>{if(S.onboarded)return;
      const mr=document.querySelector("#modalRoot");
      if(mr&&mr.firstChild){setTimeout(tryWizard,600);return;}
      Onboarding.start();};
    setTimeout(tryWizard,450);
  }
  else setTimeout(()=>recoverTimers(),600);
  backupAgeCheck();
}
