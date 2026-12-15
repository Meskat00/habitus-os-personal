"use strict";
/* ═══════════════════════════════════════════════════════════════
   LAYER: PREMIUM
   Smart quick add, habit year map, calendar (.ics) export,
   keyboard shortcuts and planner reminders.
   The pure helpers at the top have no DOM access and are unit-tested
   (tests/unit/premium.test.js); the UI below uses them.
   ═══════════════════════════════════════════════════════════════ */

/* ---------- smart quick add ----------
   "Call lab tomorrow !high" -> {title:"Call lab", due:<tomorrow>, priority:"high"}
   Understands: today, tonight, tomorrow (tmr, tmrw), weekday names (mon … sunday,
   optionally "next" or "on"), "next week", "in N days|weeks", YYYY-MM-DD,
   "someday" / "no date", !high !med !low (or !1 !2 !3) and * or !top for a top task. */
const QA_DAYS={sunday:0,monday:1,tuesday:2,wednesday:3,thursday:4,friday:5,saturday:6};
const QA_SHORT={sun:0,mon:1,tue:2,tues:2,wed:3,weds:3,thu:4,thur:4,thurs:4,fri:5,sat:6};
/* Full weekday names count anywhere; short ones ("fri", "sat") only after
   on/by/due/next or at the very end, so "sun salutation" stays a title. */
function qaWeekday(word,anchored){
  const w=String(word||"").toLowerCase();
  if(w in QA_DAYS)return QA_DAYS[w];
  if(anchored&&w in QA_SHORT)return QA_SHORT[w];
  return -1;
}
/* opts.inbox: with no date phrase the task has no date (it goes to the Inbox). */
function parseQuickAdd(text,today,opts){
  const base=today instanceof Date?new Date(today.getFullYear(),today.getMonth(),today.getDate()):new Date(new Date().setHours(0,0,0,0));
  let s=" "+String(text||"").replace(/\s+/g," ").trim()+" ";
  let priority="med",top=false,evening=false,due=opts&&opts.inbox?"":dayKey(base),dateLabel="";
  const cut=(re,fn)=>{const m=s.match(re);if(!m)return false;fn(m);s=s.replace(re," ").replace(/ {2,}/g," ");return true;};
  /* priority */
  cut(/ !(high|hi|h|1)(?= )/i,()=>{priority="high";})||
  cut(/ !(low|lo|l|3)(?= )/i,()=>{priority="low";})||
  cut(/ !(medium|med|m|2)(?= )/i,()=>{priority="med";});
  cut(/ (\*|!top)(?= )/i,()=>{priority="high";}); /* "top priority" is now just high priority */
  /* dates: the first phrase found wins */
  const pre="(?:(?:on|by|due) )?";
  const done=
    cut(new RegExp(" "+pre+"(\\d{4})-(\\d{2})-(\\d{2})(?= )"),m=>{
      const d=new Date(+m[1],+m[2]-1,+m[3]);
      if(d.getFullYear()===+m[1]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[3]){due=dayKey(d);dateLabel="date";}
    })||
    cut(/ (someday|no date)(?= )/i,()=>{due="";dateLabel="none";})||
    cut(/ (tonight|this evening)(?= )/i,()=>{due=dayKey(base);evening=true;dateLabel="tonight";})||
    cut(new RegExp(" "+pre+"(today|tod)(?= )","i"),()=>{due=dayKey(base);dateLabel="today";})||
    cut(new RegExp(" "+pre+"(tomorrow|tmrw|tmr)(?= )","i"),()=>{due=dayKey(addDays(base,1));dateLabel="tomorrow";})||
    cut(/ in (\d{1,3}) (day|days|week|weeks)(?= )/i,m=>{
      const n=+m[1]*(/^week/i.test(m[2])?7:1);due=dayKey(addDays(base,n));dateLabel="in";})||
    cut(/ next week(?= )/i,()=>{
      const toMon=((8-base.getDay())%7)||7;due=dayKey(addDays(base,toMon));dateLabel="next week";});
  if(!done){
    const m=s.match(/ (?:(?:next|on|by|due) )?[a-z]{3,9}(?= )/gi)||[];
    for(const chunk of m){
      const parts=chunk.trim().split(" ");const word=parts[parts.length-1];
      const atEnd=s.endsWith(chunk+" ");
      const wd=qaWeekday(word,parts.length>1||atEnd);
      if(wd<0)continue;
      let diff=(wd-base.getDay()+7)%7;if(diff===0)diff=7;
      due=dayKey(addDays(base,diff));dateLabel="weekday";
      s=s.replace(chunk," ");
      break;
    }
  }
  const title=s.replace(/\s+/g," ").trim();
  return{title,priority,due,top,evening,parsed:!!dateLabel||priority!=="med"||top};
}
function quickAddSummary(r){
  const bits=[];
  if(r.due===""){bits.push("no date");}
  else if(r.evening&&r.due===dayKey())bits.push("this evening");
  else if(r.due===dayKey())bits.push("due today");
  else bits.push("due "+fmtDT(r.due));
  if(r.priority!=="med")bits.push(r.priority+" priority");
  if(r.top)bits.push("top task");
  return bits.join(" · ");
}

/* ---------- habit year map ---------- */
function habitBestStreak(h){
  const keys=Object.keys((h&&h.history)||{}).filter(k=>h.history[k]).sort();
  let best=0,run=0,prev=null;
  const restBetween=(a,b)=>{if(typeof isRestDay!=="function")return false;for(let x=addDays(a,1);dayKey(x)<b;x=addDays(x,1))if(!isRestDay(dayKey(x)))return false;return true;};
  for(const k of keys){
    const d=parseD(k);
    run=(prev&&(dayKey(addDays(prev,1))===k||restBetween(prev,k)))?run+1:1;
    if(run>best)best=run;prev=d;
  }
  return best;
}
/* 53 week columns ending with the current week; each cell {key, n, of, future}. */
function habitYearCells(habits,today){
  const end=today instanceof Date?today:new Date();
  const todayKey=dayKey(end);
  const start=addDays(parseD(mondayOf(end)),-52*7);
  const cells=[];
  for(let i=0;i<53*7;i++){
    const d=addDays(start,i),key=dayKey(d);
    let n=0;for(const h of habits)if(h&&h.history&&h.history[key])n++;
    cells.push({key,n,of:habits.length,future:key>todayKey});
  }
  return cells;
}
function habitLevel(c){
  if(c.future||!c.of||!c.n)return 0;
  const r=c.n/c.of;
  return r>=1?4:r>=0.66?3:r>=0.33?2:1;
}
let heatHabit="all";
function habitYearHTML(){
  if(!S.habits.length)return "";
  const sel=heatHabit==="all"?null:S.habits.find(h=>h.id===heatHabit);
  if(!sel&&heatHabit!=="all")heatHabit="all";
  const list=sel?[sel]:S.habits;
  const cells=habitYearCells(list);
  const past=cells.filter(c=>!c.future);
  const last365=past.slice(-365);
  const active=last365.filter(c=>c.n>0).length;
  let stats;
  if(sel){
    const rate=Math.round(last365.filter(c=>c.n>0).length/Math.max(1,last365.length)*100);
    stats=[["Current streak",habitStreak(sel)+" d"],["Best streak",habitBestStreak(sel)+" d"],["Done in the last year",active+" days"],["Year rate",rate+"%"]];
  }else{
    const perfect=last365.filter(c=>c.of&&c.n===c.of).length;
    let best=0,run=0;for(const c of past){run=(c.of&&c.n===c.of)?run+1:0;if(run>best)best=run;}
    stats=[["Active days",active],["Perfect days",perfect],["Best perfect run",best+" d"],["Habits",S.habits.length]];
  }
  const months=[];let lastM=-1;
  for(let w=0;w<53;w++){const d=parseD(cells[w*7].key);const m=d.getMonth();
    months.push(m!==lastM&&d.getDate()<=7?d.toLocaleDateString(undefined,{month:"short"}):"");if(d.getDate()<=7)lastM=m;}
  const label=sel?`${esc(sel.name)}: ${active} days in the last year`:`All habits: ${active} active days in the last year`;
  return `<div class="card hy-card">
    <div class="plan-col-head"><h3>Year in habits</h3>
      <label class="sub" for="hySel">Show <select class="input" id="hySel" data-hy-sel style="width:auto;display:inline-block;padding:.3rem .6rem">
        <option value="all"${heatHabit==="all"?" selected":""}>All habits</option>
        ${S.habits.map(h=>`<option value="${esc(h.id)}"${heatHabit===h.id?" selected":""}>${esc((h.icon?h.icon+" ":"")+h.name)}</option>`).join("")}
      </select></label></div>
    <div class="hy-stats">${stats.map(([k,v])=>`<div class="hy-stat"><div class="hy-v">${esc(String(v))}</div><div class="sub">${esc(k)}</div></div>`).join("")}</div>
    <div class="hy-scroll"><div class="hy-wrap">
      <div class="hy-months" aria-hidden="true">${months.map(m=>`<span>${m}</span>`).join("")}</div>
      <div class="hy-grid" role="img" aria-label="${label}">${cells.map(c=>{
        const t=c.future?"":`${fmtDT(c.key)}: ${c.n}/${c.of}`;
        return `<i class="hy-c l${habitLevel(c)}${c.future?" fut":""}"${t?` title="${esc(t)}"`:""}></i>`;}).join("")}</div>
    </div></div>
    <div class="hy-legend sub" aria-hidden="true">Less <i class="hy-c l0"></i><i class="hy-c l1"></i><i class="hy-c l2"></i><i class="hy-c l3"></i><i class="hy-c l4"></i> More</div>
  </div>`;
}

/* ---------- calendar export (.ics, RFC 5545) ---------- */
function icsEscape(s){return String(s==null?"":s).replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");}
function icsFold(line){
  /* fold at 75 octets; continuation lines start with one space */
  const enc=new TextEncoder();
  if(enc.encode(line).length<=75)return line;
  const out=[];let cur="",len=0,limit=75;
  for(const ch of line){
    const n=enc.encode(ch).length;
    if(len+n>limit){out.push(cur);cur=" "+ch;len=1+n;limit=75;}
    else{cur+=ch;len+=n;}
  }
  out.push(cur);
  return out.join("\r\n");
}
const icsDate=d=>`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}`;
const icsLocal=d=>`${icsDate(d)}T${String(d.getHours()).padStart(2,"0")}${String(d.getMinutes()).padStart(2,"0")}00`;
const icsUtc=d=>d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
function buildICS(state,opts){
  opts=opts||{};
  const now=opts.now instanceof Date?opts.now:new Date();
  const from=opts.from||dayKey(now);
  const stamp=icsUtc(now);
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Habitus OS//Personal 5.2//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Habitus OS"];
  let events=0;
  for(const b of (state.timelineBlocks||[])){
    if(!b||!b.date||b.date<from||typeof b.start!=="number")continue;
    if(b.status==="skipped"||b.status==="cancelled")continue;
    const st=parseD(b.date);st.setMinutes(b.start);
    const en=new Date(st.getTime()+Math.max(5,Number(b.dur)||30)*60000);
    L.push("BEGIN:VEVENT",`UID:block-${b.id}@habitus-os`,`DTSTAMP:${stamp}`,`DTSTART:${icsLocal(st)}`,`DTEND:${icsLocal(en)}`,
      `SUMMARY:${icsEscape(b.title||"Planner block")}`);
    const desc=[b.domain?`Domain: ${b.domain}`:"",b.intention?`Intention: ${b.intention}`:""].filter(Boolean).join("\n");
    if(desc)L.push(`DESCRIPTION:${icsEscape(desc)}`);
    L.push("END:VEVENT");events++;
  }
  for(const t of (state.tasks||[])){
    if(!t||t.done||!t.due||!/^\d{4}-\d{2}-\d{2}$/.test(t.due))continue;
    const d=parseD(t.due);
    L.push("BEGIN:VEVENT",`UID:task-${t.id}@habitus-os`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${icsDate(d)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(d,1))}`,`SUMMARY:${icsEscape("Task: "+(t.title||"Untitled"))}`,
      `PRIORITY:${t.priority==="high"?1:t.priority==="low"?9:5}`,"TRANSP:TRANSPARENT","END:VEVENT");
    events++;
  }
  L.push("END:VCALENDAR");
  return{text:L.map(icsFold).join("\r\n")+"\r\n",events};
}
function exportCalendar(){
  const r=buildICS(S);
  if(!r.events){toast("Nothing to export: no open tasks with a due date and no planner blocks from today on");return;}
  const blob=new Blob([r.text],{type:"text/calendar"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="habitus-calendar-"+dayKey()+".ics";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast(`Calendar file downloaded: ${r.events} event${r.events===1?"":"s"}`);
}

/* ---------- planner reminders (while the app is open) ---------- */
const REMIND_KEY="habitus-reminders";
function reminderLead(){const v=Number(localStorage.getItem(REMIND_KEY));return [5,10,15,30].includes(v)?v:0;}
/* Blocks that should be announced now: today, not done/skipped, start within the lead time. */
function dueReminders(blocks,now,lead,seen){
  if(!lead)return[];
  const key=dayKey(now),mins=now.getHours()*60+now.getMinutes();
  return (blocks||[]).filter(b=>b&&b.date===key&&typeof b.start==="number"&&
    !["done","skipped","cancelled"].includes(b.status)&&
    b.start-mins<=lead&&b.start-mins>=0&&!(seen&&seen[key+":"+b.id]));
}
const Reminders={
  seen:{},timer:null,
  start(){
    try{this.seen=JSON.parse(localStorage.getItem(REMIND_KEY+"-seen")||"{}")||{};}catch(e){hwarn("premium.Reminders.start",e);this.seen={};}
    if(this.timer)clearInterval(this.timer);
    this.timer=setInterval(()=>this.tick(),30000);
    this.tick();
  },
  tick(){
    const lead=reminderLead();if(!lead)return;
    const now=new Date();
    for(const b of dueReminders(S.timelineBlocks,now,lead,this.seen)){
      const k=dayKey(now)+":"+b.id;this.seen[k]=1;
      const inMin=b.start-(now.getHours()*60+now.getMinutes());
      const msg=`${b.title||"Planner block"} ${inMin<=0?"starts now":"starts in "+inMin+" min"} (${minFmt(b.start)})`;
      let shown=false;
      try{
        if(document.hidden&&"Notification" in window&&Notification.permission==="granted"){new Notification("Habitus OS",{body:msg,tag:"habitus-block-"+b.id});shown=true;}
      }catch(e){hwarn("premium.Reminders.notify",e);}
      if(!shown)toast("⏰ "+msg);
    }
    if(now.getDay()===0&&now.getHours()===20&&!this.seen["wk:"+dayKey(now)]){
      this.seen["wk:"+dayKey(now)]=1;
      const msg="Your week in review is ready on the Insights page.";
      let shown=false;
      try{if(document.hidden&&"Notification" in window&&Notification.permission==="granted"){
        new Notification("Habitus OS",{body:msg,tag:"habitus-weekly"});shown=true;}}catch(e){hwarn("premium.Reminders.weekly",e);}
      if(!shown)toast(msg);
    }
    const today=dayKey(now);
    for(const k of Object.keys(this.seen))if(!k.startsWith(today))delete this.seen[k];
    try{localStorage.setItem(REMIND_KEY+"-seen",JSON.stringify(this.seen));}catch(e){hwarn("premium.Reminders.save",e);}
  }
};
function premiumSettingsHTML(){
  const lead=reminderLead();
  const perm=("Notification" in window)?Notification.permission:"unsupported";
  const permText={granted:"Allowed",denied:"Blocked in browser settings",default:"Not asked yet",unsupported:"Not supported here"}[perm];
  return `<div class="card" id="setAnchor-premium" style="margin-top:1rem"><h3>⏰ Reminders &amp; calendar</h3>
    <div class="sub" style="margin-bottom:.6rem">Reminders for planner blocks while Habitus is open on this device. When the tab is in the background they show as notifications if allowed.</div>
    <div class="kv"><label class="k" for="remLead">Remind me</label>
      <select class="input" id="remLead" data-rem-lead style="width:auto;padding:.3rem .6rem">
        ${[[0,"Off"],[5,"5 min before"],[10,"10 min before"],[15,"15 min before"],[30,"30 min before"]].map(([v,t])=>`<option value="${v}"${lead===v?" selected":""}>${t}</option>`).join("")}
      </select></div>
    <div class="kv"><span class="k">Notifications</span><span>${permText}${perm==="default"?` <button class="btn btn-ghost btn-xs" data-action="prem-notif">Allow</button>`:""}</span></div>
    <div class="kv"><span class="k">Calendar</span><span><button class="btn btn-sm" data-action="prem-ics">Export calendar (.ics)</button></span></div>
    <p class="hint" style="margin-top:.4rem">The calendar file holds open tasks with a due date and planner blocks from today on. Import it into Google Calendar, Outlook or Apple Calendar.</p>
  </div>`;
}

/* ---------- keyboard shortcuts ---------- */
const SHORTCUTS=[
  ["g then t","Today"],["g then p","Plan (Planner)"],["g then s","Study (Quantum Computing)"],["g then a","Applications"],["g then c","Create (Content Studio)"],["g then r","Reflect (Journal)"],
  ["f","Start focus on today's one thing"],["n","New item on this page"],["q","Quick add a task"],["m","Plan my day"],["d","Done, in the clock and focus screens"],
  ["Ctrl/⌘ K","Command palette"],["/","Command palette"],["?","Show this list"],
  ["g then e","GRE trainer"],["g then v","Visual Lab"],["g then x","Inbox"],["g then k","Tasks"],["g then h","Habits"],["g then n","Concept notes"],["g then j","Journal"],["g then w","Weekly review"],["g then i","Insights"],["g then o","Analytics"],["g then b","Reading & Focus"],["g then f","Focus"],["g then ,","Settings"]
];
/* G then a place's letter opens that place's first page (js/views.js NAV). */
const GO_KEYS={t:"today",p:"planner",s:"learn/quantum",a:"apps",c:"studio",r:"journal",
  e:"gre",v:"visual",x:"inbox",f:"focus",k:"tasks",h:"habits",n:"notes",j:"journal",w:"review",o:"analytics",b:"reading",i:"insights",",":"settings"};
function shortcutsModal(){
  openModal("Keyboard shortcuts","Work without the mouse.",
    `<div class="kbd-list">${SHORTCUTS.map(([k,v])=>`<div class="kv"><span class="k">${k.split(" then ").map(x=>`<kbd>${esc(x)}</kbd>`).join(" then ")}</span><span>${esc(v)}</span></div>`).join("")}</div>`,
    ()=>{},"Close","⌨");
}
let goPending=0;
function onPremiumKey(e){
  const t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(document.getElementById("fcOverlay")||document.getElementById("fcFull"))return;
  if($("#modalRoot")&&$("#modalRoot").firstChild)return;
  if($("#obBack")||$("#cmdk.open")||!window.__habitusStarted)return;
  if(document.querySelector(".gre-session"))return; /* the GRE question screen has its own keys */
  const k=e.key;
  if(goPending&&Date.now()-goPending<1500){
    goPending=0;const r=GO_KEYS[k.toLowerCase()];
    if(k.toLowerCase()==="m"&&typeof pdOpen==="function"){e.preventDefault();pdOpen(dayKey());}
    else if(r){e.preventDefault();go(r);}
    return;
  }
  goPending=0;
  if(k==="?"){e.preventDefault();shortcutsModal();}
  else if(k==="/"){e.preventDefault();Cmdk.open();}
  else if(k==="g"){goPending=Date.now();}
  else if(k==="n"){e.preventDefault();newOnThisPage();}
  else if(k==="q"){e.preventDefault();quickAddModal();}
  else if(k==="f"){e.preventDefault();focusOneThing();}
  else if(k==="m"&&typeof pdOpen==="function"){e.preventDefault();pdOpen(dayKey());}
}

/* ---------- wiring (called once from js/boot.js) ---------- */
const PREMIUM_ACTIONS={
  "prem-ics":()=>exportCalendar(),
  "prem-shortcuts":()=>shortcutsModal(),
  "prem-notif":async()=>{
    if(!("Notification" in window)){toast("Notifications not supported here");return;}
    const res=await Notification.requestPermission().catch(e=>{hwarn("premium.notif",e);return "denied";});
    toast(res==="granted"?"Notifications allowed":"Notifications not allowed");
    const host=$("#setAnchor-premium");if(host)host.outerHTML=premiumSettingsHTML();
  }
};
function premiumInit(){
  Cmdk.cmds.push(
    {t:"Export calendar (.ics)",s:"Data",i:UI_I.calendar,run:()=>exportCalendar()},
    {t:"Keyboard shortcuts",s:"Help",i:"⌨",run:()=>shortcutsModal()},
    {t:"Reading & Focus insights",s:"Go to",i:UI_I.book,run:()=>go("reading")},
    {t:"Take today as a rest day",s:"Habits",i:UI_I.flame,run:()=>{const on=toggleRestDay();toast(on?"Today is a rest day. Your streaks are safe.":"Rest day removed");}},
    {t:"Reminders",s:"Go to",i:"⏰",run:()=>{go("settings");setTimeout(()=>{const el=$("#setAnchor-premium");if(el&&el.scrollIntoView)el.scrollIntoView();},200);}}
  );
  document.addEventListener("keydown",onPremiumKey);
  document.addEventListener("input",e=>{
    if(!e.target||!e.target.closest)return;
    if(e.target.closest("#quickAdd")){
      const hint=$("#quickAddHint");if(!hint)return;
      const v=e.target.value.trim();
      if(!v){hint.textContent="Try: “Call lab tomorrow !high” or “Read paper fri”";return;}
      const r=parseQuickAdd(v);
      hint.textContent=r.title?"→ "+quickAddSummary(r):"";
    }
  });
  document.addEventListener("change",e=>{
    const t=e.target;if(!t)return;
    if(t.matches&&t.matches("[data-hy-sel]")){heatHabit=t.value;const c=$(".hy-card");if(c)c.outerHTML=habitYearHTML();if(typeof hyScrollToNewest==="function")hyScrollToNewest();}
    if(t.matches&&t.matches("[data-rem-lead]")){
      try{localStorage.setItem(REMIND_KEY,String(Number(t.value)||0));}catch(err){hwarn("premium.remLead",err);}
      toast(Number(t.value)?`Reminders on: ${t.value} min before each block`:"Reminders off");
      Reminders.tick();
    }
  });
  Reminders.start();
}
