"use strict";
/* ================================================================
   LAYER 19 — Reading & Focus
   Insights charts over focus sessions (reading or all focus), book
   pages and finish forecasts, rest days that keep streaks alive,
   countdowns, month / year in review, and the data link with
   My Clock (clock.html): sessions, pages and new titles.
   Everything outside the IIFE below is a deliberate global.
================================================================ */
const RD_PAL={d:["#338ced","#e76624","#00a888","#d28e05","#e24d8b","#0aac23","#9887ef","#eb6263"],l:["#257de0","#f47230","#00b894","#f2a600","#ee7fac","#008a17","#6a4ce2","#ec4647"]};
const RD_GRAY={d:"#6f7177",l:"#a3a49f"};
const RD_IMPORTED_KEY="habitus-clock-imported";

/* ---------- preferences ---------- */
function rdPrefs(){
  if(!S.reading||typeof S.reading!=="object")S.reading={};
  const r=S.reading;
  if(!(r.goal>0))r.goal=60;
  if(!(r.streakMin>0))r.streakMin=15;
  if(!["reading","all"].includes(r.filter))r.filter="reading";
  if(![7,30,90,365,0].includes(r.range))r.range=30;
  return r;
}

/* ---------- rest days: a planned day off never breaks a streak ---------- */
function isRestDay(k){return Array.isArray(S.restDays)&&S.restDays.includes(k);}
function toggleRestDay(k){
  k=k||dayKey();
  commit("rest-day",()=>{
    if(!Array.isArray(S.restDays))S.restDays=[];
    const i=S.restDays.indexOf(k);
    if(i>=0)S.restDays.splice(i,1);else{S.restDays.push(k);S.restDays.sort();if(S.restDays.length>400)S.restDays.splice(0,S.restDays.length-400);}
  });
  return isRestDay(k);
}

/* ---------- countdowns ---------- */
function cdDaysLeft(date){return Math.round((parseD(date)-parseD(dayKey()))/864e5);}
function upcomingCountdowns(){
  const apps=(typeof gaCountdowns==="function"?gaCountdowns():[]) /* program deadlines from Applications */
    .concat(typeof greCountdowns==="function"?greCountdowns():[]); /* the Physics GRE date */
  return (Array.isArray(S.countdowns)?S.countdowns:[]).filter(c=>c&&/^\d{4}-\d\d-\d\d$/.test(c.date)&&cdDaysLeft(c.date)>=0).concat(apps)
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
function countdownsTodayHTML(){
  const list=upcomingCountdowns();
  const form=`<form class="rd-cd-form" id="rdCdForm"><input class="input" id="rdCdTitle" maxlength="60" placeholder="e.g. GRE Physics" aria-label="Countdown name"><input class="input" type="date" id="rdCdDate" aria-label="Countdown date"><button class="btn btn-sm" type="submit">${UI_I.plus} Add</button></form>`;
  /* With nothing to count down, Today shows one closed line instead of a whole card. */
  if(!list.length)return `<details class="card rd-cd-card cd-empty"><summary>${UI_I.clock} Countdowns · add an exam, deadline or trip</summary>${form}</details>`;
  return `<div class="card rd-cd-card">
    <div class="plan-col-head"><h3>Countdowns</h3><span class="sub">Shown on My Clock too</span></div>
    <div class="rd-cds">${list.map(c=>{const n=cdDaysLeft(c.date);return `<div class="rd-cd"><b class="mono">${n===0?"Today":n}</b><span>${n===0?"":n===1?"day":"days"}</span><div class="rd-cd-t">${esc(c.title)}</div><div class="sub">${esc(fmtD(c.date))}</div>${c.app?`<button class="icon-btn" data-route="${c.route||"apps"}" aria-label="Open ${esc(c.title)}" title="${c.route==="gre"?"From the GRE trainer":"From Applications"}">${UI_I.grad}</button>`:`<button class="icon-btn danger" data-action="cd-del" data-id="${esc(c.id)}" aria-label="Delete countdown ${esc(c.title)}" title="Delete">${UI_I.trash}</button>`}</div>`;}).join("")}</div>
    ${form}
  </div>`;
}
function countdownAdd(title,date){
  title=String(title||"").trim().slice(0,60);
  if(!title||!/^\d{4}-\d\d-\d\d$/.test(date)){toast("Add a name and a date");return false;}
  if(cdDaysLeft(date)<0){toast("Pick a date that hasn't passed");return false;}
  commit("cd-add",()=>{if(!Array.isArray(S.countdowns))S.countdowns=[];S.countdowns.push({id:uid(),title,date});if(S.countdowns.length>20)S.countdowns.shift();});
  rdSendClock();return true;
}

/* ---------- books: pages and a finish forecast ---------- */
function rdIsReading(s){return !!s&&(s.type==="Reading"||!!s.bookId);}
function bookPagesSet(b,read,total){
  if(total!=null)b.totalPages=Math.max(0,Math.round(+total||0));
  if(read!=null)b.pagesRead=Math.max(0,Math.round(+read||0));
  if(b.totalPages>0){
    b.pagesRead=Math.min(b.pagesRead||0,b.totalPages);
    b.progress=clamp(0,100,Math.round((b.pagesRead||0)/b.totalPages*100));
    if(b.pagesRead>=b.totalPages&&b.status!=="done"){b.status="done";b.finishedOn=dayKey();}
  }
  if((b.pagesRead||0)>0&&b.status==="queued"){b.status="reading";if(!b.startedOn)b.startedOn=dayKey();}
}
function rdAddBookPages(bookId,n){const b=byId(S.books,bookId);if(b&&n)bookPagesSet(b,(+b.pagesRead||0)+n,null);}
/** Pages a day over the last 14 days of logged reading for this book (calendar pace), with a finish date. */
function bookForecast(b,today){
  today=today||new Date();
  if(!b||!(b.totalPages>0))return null;
  const left=Math.max(0,b.totalPages-(+b.pagesRead||0));
  if(!left)return{left:0,rate:0,date:null,done:true};
  const from=dayKey(addDays(today,-13));
  const pages=S.focusSessions.filter(s=>s.bookId===b.id&&s.date>=from).reduce((a,s)=>a+(+s.pages||0),0);
  const rate=pages/14;
  if(!(rate>0))return{left,rate:0,date:null,done:false};
  const days=Math.ceil(left/rate);
  return{left,rate,days,date:dayKey(addDays(today,days)),done:false};
}
function bookForecastText(b){
  const f=bookForecast(b);if(!f)return "";
  if(f.done)return "Finished";
  if(!f.rate)return "Log pages in My Clock to see a finish date";
  return `At ${f.rate<10?f.rate.toFixed(1):Math.round(f.rate)} pages a day you finish around ${fmtD(f.date)}`;
}
function rdBookFor(title,create){
  const t=String(title||"").trim().slice(0,300);if(!t)return null;
  let b=S.books.find(x=>String(x.title||"").toLowerCase()===t.toLowerCase());
  if(!b&&create){b={id:uid(),title:t,author:"",status:"reading",progress:0,totalPages:0,pagesRead:0,startedOn:dayKey()};S.books.push(b);}
  return b||null;
}

/* ---------- the My Clock link ---------- */
function rdClockTitles(){
  const order={reading:0,queued:1,paused:2};
  return S.books.filter(b=>b.status!=="done").sort((a,b)=>(order[a.status]??3)-(order[b.status]??3)).slice(0,60).map(b=>({id:b.id,name:b.title}));
}
function rdSendClock(select){
  if(typeof fcClockCmd!=="function"||!document.querySelector(".fc-clock-frame"))return;
  const msg={list:rdClockTitles()};if(select!==undefined)msg.select=select;
  fcClockCmd("titles",msg);
  fcClockCmd("countdowns",{list:upcomingCountdowns().map(c=>({title:c.title,date:c.date}))});
  fcClockCmd("goal",{min:rdPrefs().goal});
}
function rdSessionFromClock(d,extra){
  const now=Date.now(),ms=Math.max(0,+d.durationMs||0),end=+d.endedAt||now,start=+d.startedAt||end-ms;
  const book=d.bookId?byId(S.books,String(d.bookId)):null,mins=Math.max(1,Math.round(ms/60000));
  return Object.assign({id:uid(),date:dayKey(new Date(end)),type:book?"Reading":((typeof fcTrack!=="undefined"&&fcTrack.type)||"Deep Work"),
    subject:book?book.title:(String(d.subject||"").slice(0,200)||(typeof fcTrack!=="undefined"&&fcTrack.subject)||"Clock session"),
    minutes:mins,distractions:0,quality:4,taskId:null,projectId:null,blockId:null,outcome:"",difficulty:3,energy:3,note:"From My Clock",
    startedAt:start,endedAt:end,status:d.done?"completed":"ended-early",completed:!!d.done,plannedMin:mins,overtimeMin:0,pausedMin:Math.max(0,Math.round((end-start-ms)/60000)),
    actualFocusedSeconds:Math.round(ms/1000),actualWallSeconds:Math.max(0,Math.round((end-start)/1000)),
    bookId:book?book.id:null,pages:Math.max(0,Math.min(100000,Math.round(+d.pages||0))),clockId:String(d.clockId||"").slice(0,40)||null},extra||{});
}
function rdRefresh(){
  try{Regions.sessions();Regions.exec();Regions.dashToday();Regions.dashStats();Regions.dashScore();updateMiniScore();}catch(e){hwarn("reading.refresh",e);}
  if(route==="reading")viewReading();
}
function rdLogClockSession(d){
  if(!(+d.durationMs>=30000))return null;
  if(d.clockId&&S.focusSessions.some(s=>s.clockId===String(d.clockId)))return null;
  const dist=(typeof fcTrack!=="undefined"&&fcTrack.distractions)||0;
  const sess=rdSessionFromClock(d,{distractions:dist});
  if(typeof fcTrack!=="undefined")fcTrack.distractions=0;
  commit("clock-session",()=>{S.focusSessions.push(sess);if(sess.bookId&&sess.pages)rdAddBookPages(sess.bookId,sess.pages);});
  rdRefresh();
  toast(`Session logged — ${sess.minutes} min${sess.bookId?" · "+sess.subject:""}`);
  return sess;
}
function rdClockPages(clockId,pages){
  const s=S.focusSessions.find(x=>x.clockId&&x.clockId===String(clockId||""));if(!s)return;
  const n=Math.max(0,Math.min(100000,Math.round(+pages||0))),delta=n-(+s.pages||0);if(!delta)return;
  commit("clock-pages",()=>{s.pages=n;if(s.bookId)rdAddBookPages(s.bookId,delta);});
  rdRefresh();
}
function rdClockAddTitle(title){
  let b=null;
  commit("clock-add-book",()=>{b=rdBookFor(title,true);if(b&&b.status==="queued")b.status="reading";});
  if(b){rdSendClock(b.id);toast(`Added “${b.title}” to your books`);try{Regions.books();}catch(e){hwarn("reading.addTitle",e);}}
}

/* ---------- importing My Clock logs (wallpaper or full page) ---------- */
function rdImportedIds(){try{const a=JSON.parse(localStorage.getItem(RD_IMPORTED_KEY)||"[]");return Array.isArray(a)?a:[];}catch(e){hwarn("reading.importedIds",e);return [];}}
function rdImportClockLog(log,quiet){
  if(!log||!Array.isArray(log.sessions)||!Array.isArray(log.subjects)){if(!quiet)toast("That file is not a My Clock backup");return 0;}
  const seen=new Set(rdImportedIds()),have=new Set(S.focusSessions.map(s=>s.clockId).filter(Boolean)),names=new Map();
  log.subjects.forEach(t=>{if(t&&typeof t.id==="string"&&typeof t.name==="string")names.set(t.id,t.name.slice(0,300));});
  const fresh=log.sessions.filter(x=>x&&typeof x.id==="string"&&!seen.has(x.id)&&!have.has(x.id)&&isFinite(+x.t0)&&isFinite(+x.t1)&&+x.ms>=30000&&+x.ms<86400000);
  if(fresh.length){
    commit("clock-import",()=>{
      for(const x of fresh){
        const title=names.get(x.sid)||"",book=title?rdBookFor(title,true):null;
        const s=rdSessionFromClock({durationMs:+x.ms,startedAt:+x.t0,endedAt:+x.t1,bookId:book?book.id:null,subject:title||"Clock session",pages:+x.pg||0,clockId:x.id,done:!!x.done},{note:"Imported from My Clock"});
        S.focusSessions.push(s);if(s.bookId&&s.pages)rdAddBookPages(s.bookId,s.pages);
      }
    });
  }
  log.sessions.forEach(x=>{if(x&&typeof x.id==="string")seen.add(x.id);});
  try{localStorage.setItem(RD_IMPORTED_KEY,JSON.stringify([...seen].slice(-5000)));}catch(e){hwarn("reading.importMark",e);}
  if(fresh.length||!quiet)toast(fresh.length?`Imported ${fresh.length} session${fresh.length>1?"s":""} from My Clock`:"Nothing new to import");
  return fresh.length;
}
/** Sessions run in the full-page clock in this same browser are picked up automatically. */
function rdAutoImport(){
  try{const raw=localStorage.getItem("fc.log");if(raw)return rdImportClockLog(JSON.parse(raw),true);}catch(e){hwarn("reading.autoImport",e);}
  return 0;
}

/* ---------- month and year in review ---------- */
function periodSummary(from,to){
  const fk=dayKey(from),tk=dayKey(to);
  const fs=S.focusSessions.filter(s=>s.date>=fk&&s.date<=tk&&isFocusSession(s));
  const byDay={},bySubj={};
  let mins=0,pages=0,read=0,q=0,qn=0;
  for(const s of fs){
    const m=+s.minutes||0;mins+=m;byDay[s.date]=(byDay[s.date]||0)+m;
    const name=s.subject||s.type||"Focus";bySubj[name]=(bySubj[name]||0)+m;
    if(rdIsReading(s)){read+=m;pages+=+s.pages||0;}
    if(+s.quality){q+=+s.quality;qn++;}
  }
  const best=Object.entries(byDay).sort((a,b)=>b[1]-a[1])[0]||null;
  let perfect=0,checks=0;
  for(let d=new Date(from);dayKey(d)<=tk;d=addDays(d,1)){
    const k=dayKey(d),n=S.habits.filter(h=>h.history&&h.history[k]).length;checks+=n;
    if(S.habits.length&&n===S.habits.length)perfect++;
  }
  return{from:fk,to:tk,mins,sessions:fs.length,activeDays:Object.values(byDay).filter(v=>v>0).length,
    best:best?{date:best[0],mins:best[1]}:null,top:Object.entries(bySubj).sort((a,b)=>b[1]-a[1]).slice(0,3),
    readMins:read,pages,booksDone:S.books.filter(b=>b.finishedOn&&b.finishedOn>=fk&&b.finishedOn<=tk).length,
    tasksDone:S.tasks.filter(t=>t.done&&t.doneDate&&t.doneDate>=fk&&t.doneDate<=tk).length,
    journal:S.journalEntries.filter(j=>j.date>=fk&&j.date<=tk).length,habitChecks:checks,perfect,
    restDays:(S.restDays||[]).filter(k=>k>=fk&&k<=tk).length,quality:qn?q/qn:null};
}
function rdHours(m){const h=m/60;return h<10?(Math.round(h*10)/10)+" h":Math.round(h)+" h";}
function reviewCardHTML(title,sub,P,prev){
  const delta=prev&&prev.mins?Math.round((P.mins-prev.mins)/prev.mins*100):null;
  const st=(k,v,note)=>`<div class="rd-rs"><div class="sub">${k}</div><b class="mono">${v}</b>${note?`<div class="sub rd-rs-n">${note}</div>`:""}</div>`;
  return `<div class="card rd-review"><div class="plan-col-head"><h3>${title}</h3><span class="sub">${sub}</span></div>
    <div class="rd-rgrid">
      ${st("Focus",rdHours(P.mins),delta==null?"":(delta>=0?"+":"")+delta+"% vs before")}
      ${st("Active days",P.activeDays,P.restDays?P.restDays+" rest day"+(P.restDays>1?"s":""):"")}
      ${st("Sessions",P.sessions,P.quality?"Quality "+P.quality.toFixed(1)+" / 5":"")}
      ${st("Reading",rdHours(P.readMins),P.pages?P.pages+" pages":"")}
      ${st("Books finished",P.booksDone)}
      ${st("Tasks done",P.tasksDone)}
      ${st("Habit check-ins",P.habitChecks,P.perfect?P.perfect+" perfect day"+(P.perfect>1?"s":""):"")}
      ${st("Journal entries",P.journal)}
    </div>
    ${P.best?`<p class="sub" style="margin-top:.7rem">Best day: <b>${esc(fmtDT(P.best.date))}</b>, ${rdHours(P.best.mins)} of focus.</p>`:`<p class="sub" style="margin-top:.7rem">No focus sessions in this period yet.</p>`}
    ${P.top.length?`<p class="sub">Most time on: ${P.top.map(([n,m])=>`<b>${esc(n)}</b> (${rdHours(m)})`).join(", ")}.</p>`:""}
  </div>`;
}
function reviewPeriodsHTML(){
  const now=new Date(),m0=new Date(now.getFullYear(),now.getMonth(),1),pm0=new Date(now.getFullYear(),now.getMonth()-1,1),pm1=addDays(m0,-1);
  const sameDay=new Date(pm0.getFullYear(),pm0.getMonth(),Math.min(now.getDate(),pm1.getDate()));
  const y0=new Date(now.getFullYear(),0,1);
  const mName=d=>d.toLocaleDateString(undefined,{month:"long",year:"numeric"});
  return `<div class="grid g3 rd-reviews" style="margin-bottom:1rem">
    ${reviewCardHTML("Month so far",mName(now),periodSummary(m0,now),periodSummary(pm0,sameDay))}
    ${reviewCardHTML("Last month",mName(pm0),periodSummary(pm0,pm1),null)}
    ${reviewCardHTML("Year in review",String(now.getFullYear())+" so far",periodSummary(y0,now),null)}
  </div>`;
}

/* ================================================================
   Reading & Focus page — six charts drawn as SVG, plus tables
================================================================ */
const RDV=(()=>{
  const pad=n=>String(n).padStart(2,"0");
  const midnight=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d;};
  const mins=ms=>{const m=Math.round(ms/60000);if(m<60)return m+" min";const h=Math.floor(m/60),r=m%60;return r?h+"h "+r+"m":h+"h";};
  const hrs=ms=>{const h=ms/3600000;return(h>=100?Math.round(h):Math.round(h*10)/10)+" h";};
  const axm=m=>m<60?Math.round(m)+"m":(m%60?(m/60).toFixed(1):m/60)+"h";
  const ddm=d=>d.toLocaleDateString(undefined,{month:"short",day:"numeric"});
  const dwd=d=>d.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
  const mode=()=>document.documentElement.dataset.theme==="zen"?"l":"d";
  let TIPS={},X=null,RO=null,W={};

  /* sessions → normalized pieces: start, end, focused ms, title key, pages */
  function keyOf(s){return s.bookId?"b:"+s.bookId:"s:"+String(s.subject||s.type||"Focus").toLowerCase();}
  function norm(s){
    const ms=(+s.actualFocusedSeconds>0?+s.actualFocusedSeconds*1000:(+s.minutes||0)*60000);if(!(ms>0))return null;
    const t1=+s.endedAt||(parseD(s.date).getTime()+12*3600000),t0=+s.startedAt||t1-ms;
    return{t0,t1,ms,k:keyOf(s),pg:+s.pages||0,done:s.completed!==false};
  }
  function build(){
    const r=rdPrefs(),all=S.focusSessions.filter(isFocusSession).slice().sort((a,b)=>(+a.startedAt||0)-(+b.startedAt||0));
    const names=new Map(),slots=new Map();
    for(const s of all){const k=keyOf(s);if(!names.has(k)){const b=s.bookId?byId(S.books,s.bookId):null;names.set(k,b?b.title:(s.subject||s.type||"Focus"));slots.set(k,slots.size);}}
    const ss=(r.filter==="reading"?all.filter(rdIsReading):all).map(norm).filter(Boolean);
    const day=new Map();let first=Infinity;
    const get=k=>{let o=day.get(k);if(!o){o={ms:0,n:0,pg:0,sub:new Map()};day.set(k,o);}return o;};
    for(const x of ss){
      let a=x.t1-x.ms;const b=x.t1;let guard=0;
      while(a<b&&guard++<2000){const d=new Date(a),nx=new Date(a);nx.setMinutes(60,0,0);const e=Math.min(b,nx.getTime());const o=get(dayKey(d));o.ms+=e-a;o.sub.set(x.k,(o.sub.get(x.k)||0)+e-a);if(+d<first)first=+d;a=e;}
      const o=get(dayKey(new Date(x.t0)));o.n++;o.pg+=x.pg;
    }
    return{ss,day,first,names,slots};
  }
  const col=k=>{const i=X.slots.get(k);return i!=null&&i<8?RD_PAL[mode()][i]:RD_GRAY[mode()];};
  const name=k=>X.names.get(k)||"Untitled";
  function pieces(x,cb){let a=x.t1-x.ms;const b=x.t1;let g=0;while(a<b&&g++<2000){const d=new Date(a),nx=new Date(a);nx.setMinutes(60,0,0);const e=Math.min(b,nx.getTime());cb(d,e-a);a=e;}}
  function streaks(){
    const th=rdPrefs().streakMin*60000,ok=d=>{const q=X.day.get(dayKey(d));return!!q&&q.ms>=th;},rest=d=>isRestDay(dayKey(d));
    let cur=0,d=midnight(Date.now());if(!ok(d))d=addDays(d,-1);let g=0;
    while(g++<4000){if(ok(d))cur++;else if(!rest(d))break;d=addDays(d,-1);}
    let best=cur,run=0;
    if(isFinite(X.first))for(let x=midnight(X.first),e=midnight(Date.now());x<=e;x=addDays(x,1)){if(ok(x)){run++;if(run>best)best=run;}else if(!rest(x))run=0;}
    return{cur,best};
  }
  function rangeDays(){
    const r=rdPrefs().range,t=midnight(Date.now());
    let a=r>0?addDays(t,-(r-1)):(isFinite(X.first)?midnight(X.first):t);
    if(a>addDays(t,-6))a=addDays(t,-6);
    const out=[];for(let d=a;d<=t;d=addDays(d,1))out.push(d);return out;
  }
  function niceMax(m){m=Math.max(m,1);const st=[5,10,15,20,30,45,60,90,120,180,240,300,360,480,600,720,900,1200,1800,2400,3000,3600,4800,6000,9000,12000].find(x=>x>=m/4)||Math.ceil(m/4/600)*600;return{st,max:Math.max(st,Math.ceil(m/st)*st)};}
  const svg=(w,h)=>`<svg class="rd-ch" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  function yAxis(P,w,H,mx){let o="";const ih=H-P.t-P.b;for(let v=0;v<=mx.max+1e-6;v+=mx.st){const y=+(P.t+ih*(1-v/mx.max)).toFixed(1);o+=`<line class="${v?"rd-gl":"rd-bl"}" x1="${P.l}" x2="${w-P.r}" y1="${y}" y2="${y}"/><text class="rd-ax" x="${P.l-8}" y="${y+4.5}" text-anchor="end">${axm(v)}</text>`;}return o;}
  function topR(x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h));return`M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h}Z`;}
  function rightR(x,y,w,h,r){r=Math.max(0,Math.min(r,h/2,w));return`M${x},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h-r}Q${x+w},${y+h} ${x+w-r},${y+h}H${x}Z`;}
  function empty(el,sub){el.innerHTML=`<div class="rd-empty">No sessions in this period</div>`;const s=$(sub);if(s)s.textContent="";}

  function heat(el){
    const w=el.clientWidth;if(!w)return;
    const s=Math.max(10,Math.min(17,Math.floor((w-38)/53)-3)),g=3,weeks=Math.max(4,Math.min(53,Math.floor((w-38)/(s+g))));
    const td=midnight(Date.now()),start=addDays(td,-td.getDay()-(weeks-1)*7),L=36,T0=22,H=T0+7*(s+g),G=rdPrefs().goal*60000,tips=TIPS.h=[];
    let o=svg(L+weeks*(s+g),H),act=0,met=0,dn=0;
    [1,3,5].forEach(r=>{o+=`<text class="rd-ax" x="0" y="${T0+r*(s+g)+s-1}">${esc(new Date(2024,0,7+r).toLocaleDateString(undefined,{weekday:"short"}))}</text>`;});
    for(let wk=0;wk<weeks;wk++)for(let r=0;r<7;r++){
      const d=addDays(start,wk*7+r);if(d>td)continue;
      if(d.getDate()===1)o+=`<text class="rd-ax" x="${L+wk*(s+g)}" y="14">${esc(d.toLocaleDateString(undefined,{month:"short"}))}</text>`;
      const q=X.day.get(dayKey(d)),ms=q?q.ms:0,f=ms/G,rest=isRestDay(dayKey(d)),lv=ms<=0?(rest?"r":0):f<.25?1:f<.5?2:f<1?3:4;
      dn++;if(ms>0)act++;if(f>=1)met++;
      const id=tips.push({h:ms?mins(ms):(rest?"Rest day":"No focus"),t:dwd(d),l:[q&&q.n?q.n+(q.n>1?" sessions":" session"):"",f>=1?"Daily goal reached":"",rest&&ms?"Rest day":""]})-1;
      o+=`<rect class="rd-hm${lv} rd-hc" data-t="h:${id}" x="${L+wk*(s+g)}" y="${T0+r*(s+g)}" width="${s}" height="${s}" rx="3"/>`;
    }
    el.innerHTML=o+"</svg>";
    $("#rdS1").textContent=act?`You focused on ${act} of the last ${dn} days and reached your goal on ${met} of them.`:"Each square is one day. Squares fill in as you finish sessions.";
  }
  function daily(el,days){
    const w=el.clientWidth;if(!w)return;
    let tot=0;days.forEach(d=>{const q=X.day.get(dayKey(d));if(q)tot+=q.ms;});
    if(!tot){empty(el,"#rdS2");$("#rdL2").innerHTML="";return;}
    const H=240,P={l:46,r:56,t:16,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,wk=days.length>31&&pw/days.length<7,B=[];
    days.forEach(d=>{const s0=wk?addDays(d,-d.getDay()):d,k=dayKey(s0);let b=B[B.length-1];if(!b||b.k!==k){b={k,d:s0,ks:[]};B.push(b);}b.ks.push(dayKey(d));});
    const st=new Map();B.forEach(b=>b.ks.forEach(k=>{const q=X.day.get(k);if(q)q.sub.forEach((ms,id)=>st.set(id,(st.get(id)||0)+ms));}));
    const top=[...st.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0]).sort((a,b)=>X.slots.get(a)-X.slots.get(b)),keys=[...top,"~"],seen=new Set();
    const c=k=>k==="~"?RD_GRAY[mode()]:col(k),nm=k=>k==="~"?"Everything else":name(k);
    B.forEach(b=>{b.v=new Map(keys.map(k=>[k,0]));b.ms=0;b.pg=0;b.n=0;b.ks.forEach(k=>{const q=X.day.get(k);if(!q)return;b.ms+=q.ms;b.pg+=q.pg;b.n+=q.n;q.sub.forEach((ms,id)=>{const kk=top.includes(id)?id:"~";b.v.set(kk,b.v.get(kk)+ms);if(ms>0)seen.add(kk);});});});
    const goal=rdPrefs().goal*(wk?7:1),mx=niceMax(Math.max(goal,...B.map(b=>b.ms/60000))),band=pw/B.length,bw=Math.max(2,Math.min(24,band*.66)),tips=TIPS.d=[];
    let o=svg(w,H)+yAxis(P,w,H,mx),hits="";
    B.forEach((b,i)=>{
      const x=+(P.l+i*band+(band-bw)/2).toFixed(1),segs=keys.filter(k=>b.v.get(k)>0);let y=P.t+ih;
      segs.forEach((k,j)=>{const h=b.v.get(k)/60000/mx.max*ih,hh=h-(j?2:0),yy=y-h;if(hh>.5)o+=j===segs.length-1?`<path d="${topR(x,+yy.toFixed(1),bw,+hh.toFixed(1),4)}" fill="${c(k)}"/>`:`<rect x="${x}" y="${yy.toFixed(1)}" width="${bw}" height="${hh.toFixed(1)}" fill="${c(k)}"/>`;y=yy;});
      const id=tips.push({h:b.ms?mins(b.ms):"No focus",t:wk?"Week of "+ddm(b.d):dwd(b.d),k:segs.slice().reverse().map(k=>[c(k),nm(k),mins(b.v.get(k))]),l:[b.n?b.n+(b.n>1?" sessions":" session"):"",b.pg?b.pg+" pages":""]})-1;
      hits+=`<rect class="rd-hit" data-t="d:${id}" x="${(P.l+i*band).toFixed(1)}" y="${P.t}" width="${band.toFixed(1)}" height="${ih}"/>`;
    });
    const gy=+(P.t+ih*(1-goal/mx.max)).toFixed(1);
    o+=`<line class="rd-ref" x1="${P.l}" x2="${w-P.r}" y1="${gy}" y2="${gy}"/><text class="rd-ax" x="${w-P.r+6}" y="${gy+4.5}">Goal ${axm(goal)}</text>`;
    const ev=Math.max(1,Math.ceil(B.length/Math.max(2,Math.floor(pw/78))));
    B.forEach((b,i)=>{if(i%ev)return;o+=`<text class="rd-ax" x="${(P.l+i*band+band/2).toFixed(1)}" y="${H-8}" text-anchor="middle">${esc(ddm(b.d))}</text>`;});
    el.innerHTML=o+hits+"</svg>";
    $("#rdL2").innerHTML=seen.size>1?keys.filter(k=>seen.has(k)).map(k=>`<span><i style="background:${c(k)}"></i>${esc(nm(k))}</span>`).join(""):"";
    let act=0,met=0;days.forEach(d=>{const q=X.day.get(dayKey(d));if(q&&q.ms>0){act++;if(q.ms>=rdPrefs().goal*60000)met++;}});
    $("#rdS2").textContent=`${mins(tot/Math.max(1,act))} a day on the days you focused. Goal reached on ${met} of ${days.length} days.`;
  }
  function titles(el,days){
    const w=el.clientWidth;if(!w)return;const ks=new Set(days.map(d=>dayKey(d))),m=new Map(),n=new Map(),pg=new Map();
    days.forEach(d=>{const q=X.day.get(dayKey(d));if(q)q.sub.forEach((ms,id)=>m.set(id,(m.get(id)||0)+ms));});
    X.ss.forEach(x=>{if(ks.has(dayKey(new Date(x.t0)))){n.set(x.k,(n.get(x.k)||0)+1);pg.set(x.k,(pg.get(x.k)||0)+x.pg);}});
    let rows=[...m.entries()].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);if(!rows.length){empty(el,"#rdS3");return;}
    const total=rows.reduce((a,r)=>a+r[1],0);
    if(rows.length>8){const rest=rows.slice(7);rows=rows.slice(0,7);rows.push(["~",rest.reduce((a,r)=>a+r[1],0),rest.length]);}
    const lw=Math.min(210,Math.max(110,w*.38)),x0=lw+10,vw=Math.max(40,w-x0-80),rh=36,H=rows.length*rh+4,mx=rows[0][1],tips=TIPS.t=[];
    let o=svg(w,H),hits="";
    rows.forEach(([id,ms,more],i)=>{
      const y=i*rh,nm=id==="~"?more+" more titles":name(id),c=id==="~"?RD_GRAY[mode()]:col(id),mc=Math.max(4,Math.floor((lw-18)/7.8)),short=nm.length>mc?nm.slice(0,mc-1)+"…":nm,bl=Math.max(3,ms/mx*vw);
      o+=`<rect x="0" y="${y+12}" width="10" height="10" rx="3" fill="${c}"/><text class="rd-lb" x="18" y="${y+21.5}">${esc(short)}</text><path d="${rightR(x0,y+10,+bl.toFixed(1),14,4)}" fill="var(--accent)"/><text class="rd-ax" x="${(x0+bl+8).toFixed(1)}" y="${y+21.5}">${mins(ms)}</text>`;
      const tid=tips.push({h:mins(ms),t:nm,l:[Math.round(ms/total*100)+"% of your focus in this period",id==="~"?"":(n.get(id)||0)+" sessions",id!=="~"&&pg.get(id)?pg.get(id)+" pages":""]})-1;
      hits+=`<rect class="rd-hit" data-t="t:${tid}" x="0" y="${y}" width="${w}" height="${rh}"/>`;
    });
    el.innerHTML=o+hits+"</svg>";
    $("#rdS3").textContent=`${name(rows[0][0])} leads with ${mins(rows[0][1])}, ${Math.round(rows[0][1]/total*100)}% of your focus in this period.`;
  }
  function hours(el,days){
    const w=el.clientWidth;if(!w)return;const a=days[0].getTime(),b=addDays(days[days.length-1],1).getTime(),hr=new Array(24).fill(0);
    X.ss.forEach(x=>{if(x.t1<a||x.t0>b)return;pieces(x,(d,ms)=>{const t=d.getTime();if(t>=a&&t<b)hr[d.getHours()]+=ms;});});
    const tot=hr.reduce((p,q)=>p+q,0);if(!tot){empty(el,"#rdS4");return;}
    const H=220,P={l:46,r:10,t:24,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,pk=hr.indexOf(Math.max(...hr)),mx=niceMax(hr[pk]/60000),band=pw/24,bw=Math.max(3,Math.min(24,band*.62)),tips=TIPS.o=[];
    const h24=!(S.clock&&S.clock.h12),hl=h=>h24?pad(h)+":00":((h%12||12)+(h<12?" AM":" PM"));
    let o=svg(w,H)+yAxis(P,w,H,mx),hits="";
    hr.forEach((ms,h)=>{const x=+(P.l+h*band+(band-bw)/2).toFixed(1),hh=ms/60000/mx.max*ih;if(hh>.5)o+=`<path d="${topR(x,+(P.t+ih-hh).toFixed(1),+bw.toFixed(1),+hh.toFixed(1),4)}" fill="var(--accent)"/>`;const id=tips.push({h:mins(ms),t:hl(h)+" to "+hl((h+1)%24),l:[Math.round(ms/tot*100)+"% of your focus in this period"]})-1;hits+=`<rect class="rd-hit" data-t="o:${id}" x="${(P.l+h*band).toFixed(1)}" y="${P.t}" width="${band.toFixed(1)}" height="${ih}"/>`;});
    o+=`<text class="rd-ax" x="${(P.l+pk*band+band/2).toFixed(1)}" y="${(P.t+ih-hr[pk]/60000/mx.max*ih-6).toFixed(1)}" text-anchor="middle">${mins(hr[pk])}</text>`;
    [0,6,12,18].forEach(h=>{o+=`<text class="rd-ax" x="${(P.l+h*band+band/2).toFixed(1)}" y="${H-8}" text-anchor="middle">${hl(h)}</text>`;});
    el.innerHTML=o+hits+"</svg>";
    $("#rdS4").textContent=`You focus most between ${hl(pk)} and ${hl((pk+1)%24)}.`;
  }
  function week(el,days){
    const w=el.clientWidth;if(!w)return;const tot=new Array(7).fill(0),cnt=new Array(7).fill(0);
    days.forEach(d=>{const i=d.getDay();cnt[i]++;const q=X.day.get(dayKey(d));if(q)tot[i]+=q.ms;});
    const avg=tot.map((t,i)=>cnt[i]?t/cnt[i]:0);if(!avg.some(x=>x>0)){empty(el,"#rdS5");return;}
    const goal=rdPrefs().goal,H=220,P={l:46,r:56,t:24,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,mx=niceMax(Math.max(goal,...avg.map(x=>x/60000))),band=pw/7,bw=Math.min(24,band*.5),tips=TIPS.w=[],best=avg.indexOf(Math.max(...avg));
    const nm=(i,l)=>new Date(2024,0,7+i).toLocaleDateString(undefined,{weekday:l?"long":"short"});
    let o=svg(w,H)+yAxis(P,w,H,mx),hits="";
    avg.forEach((v,i)=>{const x=+(P.l+i*band+(band-bw)/2).toFixed(1),hh=v/60000/mx.max*ih;if(hh>.5)o+=`<path d="${topR(x,+(P.t+ih-hh).toFixed(1),bw,+hh.toFixed(1),4)}" fill="var(--accent)"/>`;o+=`<text class="rd-ax" x="${(P.l+i*band+band/2).toFixed(1)}" y="${H-8}" text-anchor="middle">${esc(nm(i))}</text>`;const id=tips.push({h:mins(v)+" on average",t:nm(i,1),l:[cnt[i]+" "+nm(i,1)+(cnt[i]===1?"":"s")+" in this period","Total "+mins(tot[i])]})-1;hits+=`<rect class="rd-hit" data-t="w:${id}" x="${(P.l+i*band).toFixed(1)}" y="${P.t}" width="${band.toFixed(1)}" height="${ih}"/>`;});
    const gy=+(P.t+ih*(1-goal/mx.max)).toFixed(1);
    o+=`<line class="rd-ref" x1="${P.l}" x2="${w-P.r}" y1="${gy}" y2="${gy}"/><text class="rd-ax" x="${w-P.r+6}" y="${gy+4.5}">Goal ${axm(goal)}</text>`;
    o+=`<text class="rd-ax" x="${(P.l+best*band+band/2).toFixed(1)}" y="${(P.t+ih-avg[best]/60000/mx.max*ih-6).toFixed(1)}" text-anchor="middle">${mins(avg[best])}</text>`;
    el.innerHTML=o+hits+"</svg>";
    const low=avg.indexOf(Math.min(...avg));
    $("#rdS5").textContent=`${nm(best,1)} is your strongest day, ${mins(avg[best])} on average.`+(low!==best?` ${nm(low,1)} is your quietest.`:"");
  }
  function cum(el,days){
    const w=el.clientWidth;if(!w)return;el.onpointermove=null;el.onpointerleave=null;
    let acc=0;const n=days.length,c=days.map(d=>{const q=X.day.get(dayKey(d));acc+=q?q.ms:0;return acc/60000;});
    if(!acc){empty(el,"#rdS6");$("#rdL6").innerHTML="";return;}
    const goal=rdPrefs().goal,pace=days.map((d,i)=>(i+1)*goal),H=250,P={l:46,r:112,t:16,b:30},pw=w-P.l-P.r,ih=H-P.t-P.b,mx=niceMax(Math.max(c[n-1],pace[n-1]));
    const Xp=i=>+(P.l+(n===1?pw/2:i/(n-1)*pw)).toFixed(1),Y=v=>+(P.t+ih*(1-v/mx.max)).toFixed(1),line=c.map((v,i)=>(i?"L":"M")+Xp(i)+","+Y(v)).join("");
    let o=svg(w,H)+yAxis(P,w,H,mx);
    o+=`<path d="${line}L${Xp(n-1)},${P.t+ih}L${Xp(0)},${P.t+ih}Z" fill="var(--accent)" fill-opacity=".1"/>`;
    o+=`<path class="rd-ref" d="M${Xp(0)},${Y(pace[0])}L${Xp(n-1)},${Y(pace[n-1])}"/>`;
    o+=`<path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    let ya=Y(c[n-1]),yp=Y(pace[n-1]);if(Math.abs(ya-yp)<22){const m=(ya+yp)/2,up=ya<=yp;ya=m+(up?-11:11);yp=m+(up?11:-11);}
    o+=`<circle cx="${Xp(n-1)}" cy="${Y(c[n-1])}" r="4" fill="var(--accent)" stroke="var(--bg1,#0b0e17)" stroke-width="2"/>`;
    o+=`<text class="rd-lb" x="${Xp(n-1)+10}" y="${ya+5}">${hrs(c[n-1]*60000)} so far</text><text class="rd-ax" x="${Xp(n-1)+10}" y="${yp+5}">Pace ${hrs(pace[n-1]*60000)}</text>`;
    const xl=[...new Set([0,Math.floor((n-1)/2),n-1])];
    xl.forEach((i,j)=>{o+=`<text class="rd-ax" x="${Xp(i)}" y="${H-8}" text-anchor="${xl.length>1&&j===0?"start":xl.length>1&&j===xl.length-1?"end":"middle"}">${esc(ddm(days[i]))}</text>`;});
    o+=`<line class="rd-bl rd-xh" x1="0" x2="0" y1="${P.t}" y2="${P.t+ih}" visibility="hidden"/><circle class="rd-xd" r="4" fill="var(--accent)" stroke="var(--bg1,#0b0e17)" stroke-width="2" visibility="hidden"/>`;
    el.innerHTML=o+"</svg>";
    const sv=el.querySelector("svg"),xh=el.querySelector(".rd-xh"),xd=el.querySelector(".rd-xd");
    el.onpointerleave=()=>{xh.setAttribute("visibility","hidden");xd.setAttribute("visibility","hidden");hideTip();};
    el.onpointermove=e=>{
      const r=sv.getBoundingClientRect(),x=e.clientX-r.left;if(x<P.l-12||x>w-P.r+12){el.onpointerleave();return;}
      const i=Math.max(0,Math.min(n-1,Math.round((x-P.l)/(pw||1)*(n-1)))),cx=Xp(i);
      xh.setAttribute("x1",cx);xh.setAttribute("x2",cx);xh.setAttribute("visibility","visible");xd.setAttribute("cx",cx);xd.setAttribute("cy",Y(c[i]));xd.setAttribute("visibility","visible");
      const df=(c[i]-pace[i])*60000;showTip({h:mins(c[i]*60000)+" in total",t:dwd(days[i]),l:["Goal pace "+mins(pace[i]*60000),df>=0?mins(df)+" ahead":mins(-df)+" behind"]},e.clientX,e.clientY);
    };
    $("#rdL6").innerHTML=`<span><i class="rd-ln"></i>Your total</span><span><i class="rd-dash"></i>Goal pace, ${mins(goal*60000)} a day</span>`;
    const df=(c[n-1]-pace[n-1])*60000;
    $("#rdS6").textContent=df>=0?`You are ${mins(df)} ahead of your goal pace for this period.`:`You are ${mins(-df)} behind your goal pace for this period.`;
  }
  /* tooltip: values lead, labels follow, all text via textContent */
  function tipEl(){let t=document.getElementById("rdTip");if(!t){t=document.createElement("div");t.id="rdTip";t.setAttribute("role","tooltip");document.body.appendChild(t);}return t;}
  function showTip(o,x,y){
    const T=tipEl();T.textContent="";const b=document.createElement("b");b.textContent=o.h;T.appendChild(b);
    if(o.t){const t=document.createElement("div");t.className="tt";t.textContent=o.t;T.appendChild(t);}
    (o.k||[]).forEach(([c,n,v])=>{const r=document.createElement("div");r.className="tk";const i=document.createElement("i");i.style.background=c;const a=document.createElement("em");a.textContent=n;const sp=document.createElement("span");sp.textContent=v;r.append(i,a,sp);T.appendChild(r);});
    (o.l||[]).filter(Boolean).forEach(l=>{const t=document.createElement("div");t.className="tt";t.textContent=l;T.appendChild(t);});
    T.classList.add("on");const r=T.getBoundingClientRect();let X0=x+14,Y0=y+16;
    if(X0+r.width>innerWidth-8)X0=x-r.width-14;if(Y0+r.height>innerHeight-8)Y0=y-r.height-12;
    T.style.left=Math.max(8,X0)+"px";T.style.top=Math.max(8,Y0)+"px";
  }
  function hideTip(){const t=document.getElementById("rdTip");if(t)t.classList.remove("on");}
  function tipAt(e){
    const host=e.target.closest&&e.target.closest(".rd-page");if(!host||e.target.closest("#rdC6"))return;
    const m=e.target.closest("[data-t]");if(!m){hideTip();return;}
    const p=m.dataset.t.split(":"),o=TIPS[p[0]]&&TIPS[p[0]][+p[1]];o?showTip(o,e.clientX,e.clientY):hideTip();
  }
  function drawAll(){
    if(!X||!document.querySelector(".rd-page"))return;
    TIPS={};hideTip();const days=rangeDays();
    heat($("#rdC1"));daily($("#rdC2"),days);titles($("#rdC3"),days);hours($("#rdC4"),days);week($("#rdC5"),days);cum($("#rdC6"),days);
  }
  const tile=(k,v,d,meter)=>`<div class="card lift stat"><span class="k">${k}</span><span class="v mono">${v}</span>${d?`<span class="delta">${d}</span>`:""}${meter!=null?`<div class="bar" role="progressbar" aria-valuenow="${Math.round(Math.min(1,meter)*100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100,meter*100).toFixed(1)}%"></i></div>`:""}</div>`;
  function render(){
    rdAutoImport();
    const r=rdPrefs();X=build();const days=rangeDays(),G=r.goal*60000,sk=streaks(),now=new Date(),tq=X.day.get(dayKey(now)),tms=tq?tq.ms:0,w0=addDays(midnight(now),-now.getDay());
    let wms=0;for(let i=0;i<7;i++){const q=X.day.get(dayKey(addDays(w0,i)));if(q)wms+=q.ms;}
    let rms=0,rn=0,rpg=0,act=0,met=0;days.forEach(d=>{const q=X.day.get(dayKey(d));if(!q)return;rms+=q.ms;rn+=q.n;rpg+=q.pg;if(q.ms>0)act++;if(q.ms>=G)met++;});
    const restToday=isRestDay(dayKey());
    const books=S.books.filter(b=>b.status==="reading"||(b.totalPages>0&&b.status!=="done"));
    const seg=(items,cur,act0)=>`<div class="seg" role="group">${items.map(([v,l])=>`<button type="button" class="${cur===v?"sel":""}" aria-pressed="${cur===v}" data-action="${act0}" data-v="${v}">${l}</button>`).join("")}</div>`;
    const what=r.filter==="reading"?"reading":"focus";
    setHTML("#view",`<div class="rd-page">
    ${viewHead(`Reading <span class="grad">&amp; Focus</span>`,`Every session from My Clock and Focus Mode, with what you were reading. Showing ${what} sessions.`,
      seg([["reading","Reading"],["all","All focus"]],r.filter,"rd-filter")+`<button class="btn btn-sm" data-action="fc-open" data-v="countdown">${UI_I.clock} My Clock</button>`)}
    ${typeof insTabsHTML==="function"?insTabsHTML():""}
    <div class="grid g4" style="margin-bottom:1rem">
      ${tile("Current streak",sk.cur+(sk.cur===1?" day":" days"),`Days with ${r.streakMin} min or more${restToday?" · rest day today":""}`)}
      ${tile("Longest streak",sk.best+(sk.best===1?" day":" days"),"Rest days don't break a streak")}
      ${tile("Today",mins(tms),"Goal "+mins(G),tms/G)}
      ${tile("This week",hrs(wms),"Goal "+hrs(G*7),wms/(G*7))}
    </div>
    <div class="card" style="margin-bottom:1rem"><div class="plan-col-head"><h3>Consistency</h3><button class="btn btn-ghost btn-xs" data-action="rd-rest">${restToday?"Undo rest day":"Take today as a rest day"}</button></div>
      <p class="sub rd-sub" id="rdS1"></p>
      <div class="rd-legend"><span>Less</span>${[0,1,2,3,4].map(i=>`<svg width="12" height="12" aria-hidden="true"><rect class="rd-hm${i}" width="12" height="12" rx="3"/></svg>`).join("")}<span>More</span><svg width="12" height="12" aria-hidden="true"><rect class="rd-hmr" width="12" height="12" rx="3"/></svg><span>Rest day</span><span>Full colour: goal of ${mins(G)} reached</span></div>
      <div class="rd-cw rd-scroll" id="rdC1"></div></div>
    <div class="rd-filters"><b>Showing</b>${seg([[7,"7 days"],[30,"30 days"],[90,"90 days"],[365,"12 months"],[0,"All time"]],r.range,"rd-range")}</div>
    <div class="grid g4" style="margin:1rem 0">
      ${tile("Focused",hrs(rms),rn?`${rn} session${rn>1?"s":""}, ${mins(rms/rn)} on average`:"No sessions in this period")}
      ${tile("Active days",`${act} of ${days.length}`,Math.round(act/days.length*100)+"% of days")}
      ${tile("Goal reached",met+(met===1?" day":" days"),"Goal "+mins(G)+" a day")}
      ${tile("Pages read",String(rpg),rpg&&rms>=600000?Math.round(rpg/(rms/3600000))+" pages an hour":rpg?"In this period":"Add pages in My Clock")}
    </div>
    <div class="grid g2" style="margin-bottom:1rem">
      <div class="card"><h3>Daily focus, by what you read</h3><p class="sub rd-sub" id="rdS2"></p><div class="rd-legend" id="rdL2"></div><div class="rd-cw" id="rdC2"></div></div>
      <div class="card"><h3>What you read most</h3><p class="sub rd-sub" id="rdS3"></p><div class="rd-cw" id="rdC3"></div></div>
      <div class="card"><h3>Time of day</h3><p class="sub rd-sub" id="rdS4"></p><div class="rd-cw" id="rdC4"></div></div>
      <div class="card"><h3>Day of the week</h3><p class="sub rd-sub" id="rdS5"></p><div class="rd-cw" id="rdC5"></div></div>
    </div>
    <div class="card" style="margin-bottom:1rem"><h3>Progress against your goal pace</h3><p class="sub rd-sub" id="rdS6"></p><div class="rd-legend" id="rdL6"></div><div class="rd-cw" id="rdC6"></div></div>
    <div class="card" style="margin-bottom:1rem"><div class="plan-col-head"><h3>Books in progress</h3><button class="btn btn-ghost btn-xs" data-action="add-book">${UI_I.plus} Add book</button></div>
      ${books.length?`<div class="rd-scroll"><table class="rd-t stack"><thead><tr><th>Book</th><th>Pages</th><th>Pace</th><th>Finish</th><th><span class="rd-vh">Edit</span></th></tr></thead><tbody>${books.map(b=>{const f=bookForecast(b);return `<tr><td data-l="Book"><b>${esc(b.title)}</b>${b.author?`<div class="sub">${esc(b.author)}</div>`:""}</td><td class="mono" data-l="Pages">${b.totalPages>0?`${+b.pagesRead||0} / ${b.totalPages}`:`${+b.pagesRead||0} · <span class="sub">add total</span>`}</td><td data-l="Pace">${f&&f.rate?(f.rate<10?f.rate.toFixed(1):Math.round(f.rate))+" a day":"—"}</td><td data-l="Finish">${f?(f.done?"Finished":f.date?esc(fmtD(f.date)):"—"):"Add total pages"}</td><td><button class="icon-btn good" data-action="edit-book" data-id="${esc(b.id)}" aria-label="Edit ${esc(b.title)}">${UI_I.pen}</button></td></tr>`;}).join("")}</tbody></table></div>`
        :`<p class="sub">Mark a book as reading, or pick one in My Clock, and its pages and finish date show here.</p>`}</div>
    <details class="card" style="margin-bottom:1rem"><summary><b>Daily totals as a table</b></summary><div class="rd-scroll"><table class="rd-t stack"><thead><tr><th>Day</th><th>Focus</th><th>Sessions</th><th>Pages</th><th>Most time on</th></tr></thead><tbody>${days.slice().reverse().map(d=>{const q=X.day.get(dayKey(d));let tid=null,tm=0;if(q)q.sub.forEach((ms,id)=>{if(ms>tm){tm=ms;tid=id;}});return `<tr><td data-l="Day">${esc(dwd(d))}${isRestDay(dayKey(d))?' <span class="pill neutral">rest</span>':""}</td><td class="mono" data-l="Focus">${q?mins(q.ms):"0 min"}</td><td class="mono" data-l="Sessions">${q?q.n:0}</td><td class="mono" data-l="Pages">${q?q.pg:0}</td><td data-l="Most time on">${tid&&tm>0?esc(name(tid)):""}</td></tr>`;}).join("")}</tbody></table></div></details>
    <div class="card"><h3>Goals and My Clock data</h3>
      <div class="field-row" style="margin-top:.6rem;align-items:start"><label class="f">Daily goal (minutes)<input class="input" type="number" id="rdGoal" min="5" max="720" value="${r.goal}" style="margin-top:.32rem"></label><label class="f">Minutes that count a streak day<input class="input" type="number" id="rdStreak" min="1" max="240" value="${r.streakMin}" style="margin-top:.32rem"></label></div>
      <p class="sub" style="margin-top:.8rem">Sessions you run in My Clock inside Habitus are saved here and sync to your devices. Sessions from the full-page clock in this browser are added automatically. For the Lively wallpaper, open its Insights, choose Download backup, and import the file here.</p>
      <div class="head-actions" style="margin-top:.6rem"><label class="btn btn-sm" for="rdImport">${UI_I.download} Import a My Clock backup</label><input type="file" id="rdImport" accept=".json,application/json" hidden></div>
    </div></div>`);
    drawAll();
    if(RO)RO.disconnect();W={};
    RO=new ResizeObserver(es=>{let ch=false;es.forEach(e=>{const w=Math.round(e.contentRect.width);if(W[e.target.id]!==w){W[e.target.id]=w;ch=true;}});if(ch)requestAnimationFrame(drawAll);});
    ["rdC1","rdC2","rdC3","rdC4","rdC5","rdC6"].forEach(id=>{const el=document.getElementById(id);if(el)RO.observe(el);});
  }
  return{render,drawAll,tipAt,hideTip};
})();
function viewReading(){RDV.render();}

/* ---------- actions and wiring ---------- */
const READING_ACTIONS={
  "rd-filter":(el,ds)=>{commit("rd-filter",()=>{rdPrefs().filter=ds.v==="all"?"all":"reading";});viewReading();},
  "rd-range":(el,ds)=>{commit("rd-range",()=>{rdPrefs().range=+ds.v||0;});viewReading();},
  "rd-rest":()=>{const on=toggleRestDay();toast(on?"Today is a rest day. Your streaks are safe.":"Rest day removed");viewReading();},
  "rest-today":()=>{const on=toggleRestDay();toast(on?"Today is a rest day. Your streaks are safe.":"Rest day removed");if(route==="habits")viewHabits();},
  "cd-del":(el,ds)=>{commit("cd-del",()=>{S.countdowns=(S.countdowns||[]).filter(c=>c.id!==ds.id);});rdSendClock();const c=$(".rd-cd-card");if(c)c.outerHTML=countdownsTodayHTML();}
};
function readingInit(){
  document.addEventListener("submit",e=>{
    if(e.target&&e.target.id==="rdCdForm"){e.preventDefault();
      if(countdownAdd($("#rdCdTitle").value,$("#rdCdDate").value)){const c=$(".rd-cd-card");if(c)c.outerHTML=countdownsTodayHTML();toast("Countdown added");}}
  });
  document.addEventListener("change",e=>{
    const t=e.target;if(!t||!t.id)return;
    if(t.id==="rdGoal"||t.id==="rdStreak"){
      const k=t.id==="rdGoal"?"goal":"streakMin",lim=k==="goal"?[5,720]:[1,240],v=Math.round(+t.value);
      if(t.value!==""&&!isNaN(v)){commit("rd-goal",()=>{rdPrefs()[k]=clamp(lim[0],lim[1],v);});rdSendClock();viewReading();}
    }
    if(t.id==="rdImport"&&t.files&&t.files[0]){
      const f=t.files[0];t.value="";
      f.text().then(txt=>{let o=null;try{o=JSON.parse(txt);}catch(err){hwarn("reading.importParse",err);}rdImportClockLog(o,false);viewReading();},err=>{hwarn("reading.importRead",err);toast("Could not read that file");});
    }
  });
  document.addEventListener("pointermove",e=>RDV.tipAt(e),{passive:true});
  document.addEventListener("scroll",()=>RDV.hideTip(),{passive:true,capture:true});
}
