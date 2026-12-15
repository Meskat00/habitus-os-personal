"use strict";
/* The one-line promise: first-run screen, sign-in screen and the installed app. */
const HABITUS_PROMISE="Plan the day. Win the PhD. Teach what you learn.";
const BUILD="5.25.0"; /* bump every release; shown in Settings + DB dialog */
const uiIco=(paths,size)=>`<svg class="ui-ico" width="${size||16}" height="${size||16}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const iconLabel=(s)=>{s=String(s||"");const i=s.indexOf("</svg>");return s.startsWith("<svg")&&i>=0?s.slice(0,i+6)+esc(s.slice(i+6)):esc(s);};
const UI_I={
  drop:uiIco('<path d="M12 3c3.5 4.2 6 7.6 6 10.5a6 6 0 1 1-12 0C6 10.6 8.5 7.2 12 3z"/>'),
  moon:uiIco('<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>'),
  target:uiIco('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>'),
  zap:uiIco('<path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5z"/>'),
  brain:uiIco('<path d="M9.5 3A3.5 3.5 0 0 0 6 6.5c-1.7.5-3 2-3 3.9 0 1 .4 1.9 1 2.6A4 4 0 0 0 8 20.5c.8.3 1.5-.2 1.5-1.1V6A3 3 0 0 0 9.5 3z"/><path d="M14.5 3A3.5 3.5 0 0 1 18 6.5c1.7.5 3 2 3 3.9 0 1-.4 1.9-1 2.6a4 4 0 0 1-4 7.5c-.8.3-1.5-.2-1.5-1.1V6a3 3 0 0 1 0-3z"/>'),
  search:uiIco('<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.8-4.8"/>'),
  trash:uiIco('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
  user:uiIco('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'),
  cloud:uiIco('<path d="M7 18.5a4.5 4.5 0 1 1 .6-8.96A6 6 0 0 1 19.3 11 3.8 3.8 0 0 1 18.5 18.5z"/>'),
  phone:uiIco('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
  coffee:uiIco('<path d="M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3.5c0 1-1 1.4-1 2.5"/><path d="M12 3.5c0 1-1 1.4-1 2.5"/>'),
  shield:uiIco('<path d="M12 3l7 2.5v5.5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V5.5z"/><path d="m9 11.5 2.2 2.2L15.5 9.5"/>'),
  sunrise:uiIco('<path d="M12 3v3"/><path d="m5.6 5.6 2.2 2.2"/><path d="m18.4 5.6-2.2 2.2"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M3 18h18"/><path d="M2 22h20"/>'),
  clipboard:uiIco('<rect x="6" y="4.5" width="12" height="17" rx="2"/><path d="M9.5 4.5a2.5 2.5 0 0 1 5 0"/><path d="M9.5 11h5"/><path d="M9.5 15h5"/>'),
  atom:uiIco('<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="10" ry="4.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)"/>'),
  pen:uiIco('<path d="M17 3.5a2.8 2.8 0 1 1 4 4L8 20.5l-5 1.2 1.2-5z"/>'),
  quote:uiIco('<path d="M5 17c-1.2-1-2-2.6-2-4.5C3 8.5 6 5.5 10 5l.5 2C8 7.6 6.6 9 6.3 11H9v6z"/><path d="M15 17c-1.2-1-2-2.6-2-4.5 0-4 3-7 7-7.5l.5 2C18 7.6 16.6 9 16.3 11H19v6z"/>'),
  grad:uiIco('<path d="M2 9.5 12 4l10 5.5-10 5.5z"/><path d="M6 12v4.2c0 1.8 2.7 3.3 6 3.3s6-1.5 6-3.3V12"/><path d="M22 9.5V15"/>'),
  book:uiIco('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>'),
  file:uiIco('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6"/><path d="M9 17h6"/>'),
  code:uiIco('<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/>'),
  clapper:uiIco('<path d="M3.5 9.5h17V19a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="m3.5 9.5 1.6-5.2A2 2 0 0 1 7 3h11.4a2 2 0 0 1 1.9 2.5l.2 4"/><path d="m8.2 3.6-1.7 5.9"/><path d="m14.2 3.4-1.7 6.1"/>'),
  flask:uiIco('<path d="M10 2v6.2L4.6 18a2 2 0 0 0 1.8 3h11.2a2 2 0 0 0 1.8-3L14 8.2V2"/><path d="M8.5 2h7"/><path d="M7.2 15h9.6"/>'),
  chart:uiIco('<path d="M4 3v18h17"/><path d="M8 17v-5"/><path d="M12.5 17V7"/><path d="M17 17v-8"/>'),
  camera:uiIco('<path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V9.5A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  link:uiIco('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  lock:uiIco('<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.7" r="1.3"/>'),
  key:uiIco('<circle cx="8" cy="15.5" r="4.5"/><path d="m11.2 12.3 8.3-8.3"/><path d="m16 7.5 3 3"/>'),
  star:uiIco('<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7l-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/>'),
  repeat:uiIco('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>'),
  bookmark:uiIco('<path d="M6.5 3.5h11V21L12 16.8 6.5 21z"/>'),
  bulb:uiIco('<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4.1 12.7c.6.5 1.1 1.4 1.1 2.3h6c0-.9.5-1.8 1.1-2.3A7 7 0 0 0 12 2z"/>'),
  rocket:uiIco('<path d="M12 15c5-3.5 7-8.5 7-12-3.5 0-8.5 2-12 7l-3 6 6-3z"/><circle cx="14.5" cy="9.5" r="1.8"/><path d="M5 15c-1.5 1-2.5 3.5-2.5 6.5C5.5 21.5 8 20.5 9 19"/>'),
  inbox:uiIco('<path d="M3 13.5 5.5 5h13L21 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19z"/><path d="M3 13.5h6l1.2 2h3.6l1.2-2h6"/>'),
  flame:uiIco('<path d="M12 22c4.4 0 7.5-3 7.5-7.2 0-3.2-2.1-5.7-3.7-7.3C14.3 5.9 13.2 4 13.2 2c-3.1 2-5.2 4.7-5.2 7.3-.9-.5-1.7-1.4-2.1-2.6C5.3 8.2 4.8 10.2 4.8 12.6 4.8 18 7.9 22 12 22z"/>'),
  calendar:uiIco('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/>'),
  globe:uiIco('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>'),
  warn:uiIco('<path d="M12 3.5 22 20.5H2z"/><path d="M12 10v4.5"/><path d="M12 17.5h.01"/>'),
  check:uiIco('<path d="m4.5 12.5 5 5 10-11"/>'),
  x:uiIco('<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'),
  plus:uiIco('<path d="M12 5v14"/><path d="M5 12h14"/>'),
  play:uiIco('<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>'),
  clock:uiIco('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'),
  timer:uiIco('<path d="M10 2h4"/><path d="M12 14v-4"/><circle cx="12" cy="14" r="8"/>'),
  focus:uiIco('<circle cx="12" cy="12" r="8"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><circle cx="12" cy="12" r="1.6"/>'),
  download:uiIco('<path d="M12 3v12"/><path d="m6.5 10.5 5.5 5.5 5.5-5.5"/><path d="M4 21h16"/>'),
  save:uiIco('<path d="M5 3h11l5 5v13H5z"/><path d="M8 3v5h8V3"/><rect x="8" y="14" width="8" height="7"/>'),
  sparkle:uiIco('<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 16.5l.8 2.2 2.2.8-2.2.8L19 22.5l-.8-2.2-2.2-.8 2.2-.8z"/>'),
  arrow:uiIco('<path d="M4 12h15"/><path d="m13.5 5.5 6.5 6.5-6.5 6.5"/>'),
  puzzle:uiIco('<path d="M9 4a2.5 2.5 0 1 1 5 0h6v6a2.5 2.5 0 1 0 0 5v6h-6a2.5 2.5 0 1 1-5 0H3v-6a2.5 2.5 0 1 0 0-5V4z"/>'),
  film:uiIco('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.5 5v14"/><path d="M16.5 5v14"/><path d="M3 9.5h4.5"/><path d="M3 14.5h4.5"/><path d="M16.5 9.5H21"/><path d="M16.5 14.5H21"/>'),
  mic:uiIco('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/>'),
  party:uiIco('<path d="M5 21 8.5 10.5 15 17z"/><path d="M13 4.5c1.5-1 3.5-1 5 .5"/><path d="M17.5 8.5c1.5.3 2.7 1.4 3 3"/><circle cx="19" cy="4" r="1"/>'),
  muscle:uiIco('<path d="M7 11a4 4 0 0 1 4-4h1l2.5-3.5a2.4 2.4 0 0 1 4 2.6L17 9.5c2 .6 3.5 2.4 3.5 4.5A5.5 5.5 0 0 1 15 19.5H8.5A4.5 4.5 0 0 1 4 15c0-1.7 1.2-3.2 3-4z"/>'),
  scroll:uiIco('<path d="M8 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8"/><path d="M8 3a2 2 0 0 0-2 2v1h4"/><path d="M6 18a3 3 0 0 0 3 3"/><path d="M12 8h5"/><path d="M12 12h5"/>'),
  sliders:uiIco('<path d="M4 7h9"/><circle cx="16" cy="7" r="2.4"/><path d="M20.5 7H18.4"/><path d="M4 17h3"/><circle cx="10" cy="17" r="2.4"/><path d="M20.5 17h-8.1"/>'),
  list:uiIco('<path d="m3.5 6 1.6 1.6L8 4.7"/><path d="M11 6h9.5"/><path d="m3.5 12 1.6 1.6L8 10.7"/><path d="M11 12h9.5"/><path d="m3.5 18 1.6 1.6L8 16.7"/><path d="M11 18h9.5"/>'),
  notebook:uiIco('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8.5 3v18"/><path d="M12.5 8.5h4"/><path d="M12.5 12.5h4"/>'),
  maximize:uiIco('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>'),
  history:uiIco('<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3.2 2"/>'),
  swap:uiIco('<path d="m7 4-3.5 3.5L7 11"/><path d="M3.5 7.5H17"/><path d="m17 13 3.5 3.5L17 20"/><path d="M20.5 16.5H7"/>'),
  more:uiIco('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
  gear:uiIco('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  info:uiIco('<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>'),
  wrench:uiIco('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'),
  contrast:uiIco('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>'),
};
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
/* value for <input type="time">, which takes 24-hour HH:MM only */
const minHM=m=>String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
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
    reading:{goal:60,streakMin:15,filter:"reading",range:30},restDays:[],countdowns:[],
    workHours:{start:540,end:1020},dayEnd:1320,breakPrefs:{between:10,long:15,longAfter:90},highlights:{},insDismiss:{},portfolio:{me:{name:"",email:"",school:"",field:"",web:""},figures:[],outputs:[]},figImages:{},qpath:{stages:{}},manimScenes:[],showQuote:true,dayClosed:[],focusLen:50,deepWorkGoal:0,autoBuffer:false,focusDrip:true,focusDripSound:false,gre:{testDate:"",target:70,pace:103,lastSid:"",answers:[],mocks:[],cards:{},custom:[]},greSession:null,grad:{programs:[],profs:[],recs:[],sop:{base:"",versions:[],checks:{}}},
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
          `<div class="quota-banner" role="alert">Local storage is full — new changes may not persist. An emergency backup was downloaded; consider deleting old history or exporting & resetting.</div>`);
      }
      Toast.show("Storage full — emergency backup downloaded",4200);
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
/* Primary buttons carry white text, so their gradient is darkened until white
   reads at 4.5:1 or better on both ends, whatever the theme or accent. */
function hexRgb(h){
  h=String(h||"").trim().replace(/^#/,"");
  if(h.length===3)h=h.split("").map(c=>c+c).join("");
  if(!/^[0-9a-f]{6}$/i.test(h))return null;
  const n=parseInt(h,16);return [n>>16&255,n>>8&255,n&255];
}
function relLum(rgb){const f=c=>{c/=255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4);};return .2126*f(rgb[0])+.7152*f(rgb[1])+.0722*f(rgb[2]);}
function contrastOnWhite(rgb){return 1.05/(relLum(rgb)+.05);}
function readableForWhite(hex,min){
  const rgb=hexRgb(hex);if(!rgb)return null;
  min=min||4.5;let c=rgb;
  for(let k=0;k<1&&contrastOnWhite(c)<min;k+=.02)c=rgb.map(v=>Math.round(v*(1-k)));
  return "#"+c.map(v=>v.toString(16).padStart(2,"0")).join("");
}
function applyTheme(){
  const t=S.theme;
  document.documentElement.dataset.theme=t.preset;
  document.body.dataset.bgfx=t.bgfx;
  const r=document.documentElement.style;
  r.setProperty("--accent",t.accent);
  try{
    const a2=getComputedStyle(document.documentElement).getPropertyValue("--accent2").trim();
    const from=readableForWhite(t.accent),to=readableForWhite(a2);
    if(from)r.setProperty("--btn-from",from);else r.removeProperty("--btn-from");
    if(to)r.setProperty("--btn-to",to);else r.removeProperty("--btn-to");
  }catch(e){hwarn("core.btnColors",e);}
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
/* One toast for the whole app: info (default), success, warn and error.
   Errors stay until dismissed; the rest fade on their own. Messages that read
   as a failure are shown as errors even when the caller didn't say so. */
const TOAST_ERR_RE=/\b(fail(ed|s)?|error|couldn['’]t|could not|can['’]t|cannot|blocked|wrong passphrase|not valid|didn['’]t work)\b/i;
const Toast={
  kindOf(msg){return TOAST_ERR_RE.test(String(msg||""))?"error":"info";},
  make(msg,kind){
    const d=document.createElement("div");d.className="toast toast-"+kind;
    d.setAttribute("role",kind==="error"?"alert":"status");
    const ic={success:UI_I.check,warn:UI_I.warn,error:UI_I.warn}[kind]||UI_I.sparkle;
    d.innerHTML=`<span class="toast-ic" aria-hidden="true">${ic}</span><span class="toast-msg"></span>`;
    d.querySelector(".toast-msg").textContent=msg;
    return d;
  },
  fade(d,ms){setTimeout(()=>{if(!d.isConnected)return;d.style.transition="opacity .4s";d.style.opacity="0";setTimeout(()=>d.remove(),400);},ms);},
  addClose(d){
    const x=document.createElement("button");x.type="button";x.className="icon-btn toast-x";
    x.setAttribute("aria-label","Dismiss");x.innerHTML=UI_I.x;x.onclick=()=>d.remove();d.appendChild(x);
  },
  show(msg,ms,kind){
    kind=kind||Toast.kindOf(msg);
    const d=Toast.make(msg,kind);
    const root=$("#toastRoot");if(!root)return d;
    root.appendChild(d);
    if(kind==="error")Toast.addClose(d);
    else Toast.fade(d,ms||(kind==="warn"?4200:2600));
    return d;
  },
  /* A toast with one action button, e.g. Undo. */
  action(msg,btnLabel,fn,ms){
    const d=Toast.make(msg,"info");
    const b=document.createElement("button");b.type="button";b.className="btn btn-sm";b.textContent=btnLabel;
    b.onclick=()=>{try{fn();}finally{d.remove();}};d.appendChild(b);
    const root=$("#toastRoot");if(!root)return d;
    root.appendChild(d);Toast.fade(d,ms||6500);return d;
  }
};
const toast=(m,ms)=>Toast.show(m,ms);
const toastOk=(m,ms)=>Toast.show(m,ms,"success");
const toastWarn=(m,ms)=>Toast.show(m,ms,"warn");
const toastError=m=>Toast.show(m,0,"error");
const Modal={
  onSubmit:null,opener:null,onClose:null,
  open({icon,title,sub,body,onSubmit,submitLabel,closeLabel,danger,onClose}){
    if(this.onClose){const f=this.onClose;this.onClose=null;try{f();}catch(e){hwarn("core.modalOnClose",e);}}
    this.opener=document.activeElement;this.onSubmit=onSubmit;this.onClose=onClose||null;
    const root=$("#modalRoot");
    root.innerHTML=
    `<div class="modal-back"><div class="modal${danger?" modal-danger":""}" role="${danger?"alertdialog":"dialog"}" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><div class="modal-icon" aria-hidden="true">${icon&&String(icon).startsWith("<svg")?icon:esc(icon||"")||UI_I.sparkle}</div>
        <div><h2 class="font-display">${esc(title)}</h2>${sub?`<div class="m-sub">${esc(sub)}</div>`:""}</div>
        <button type="button" class="icon-btn" data-action="m-close" title="Close (Esc)" aria-label="Close dialog">${UI_I.x}</button></div>
      <form id="mForm"><div class="modal-body">${body}</div>
        <div class="modal-foot">${onSubmit
          ?(danger
            ?`<button type="button" class="btn btn-ghost" data-action="m-close" id="mCancel">Cancel</button>
          <button type="submit" class="btn btn-danger-solid">${esc(submitLabel||"Delete")}</button>`
            :`<button type="button" class="btn btn-ghost" data-action="m-close">Cancel</button>
          <button type="submit" class="btn btn-primary">${esc(submitLabel||"Save")} →</button>`)
          /* no submit handler: the choices live in the body, so offer only a way out */
          :`<button type="button" class="btn btn-ghost" data-action="m-close">${esc(closeLabel||"Close")}</button>`}
        </div>
      </form></div></div>`;
    const back=$(".modal-back",root);
    back.addEventListener("click",e=>{if(e.target===back)this.close();});
    document.addEventListener("keydown",this.onKey);
    const f=danger?$("#mCancel",root):$("#mForm .input",root);if(f)f.focus();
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
    const cb=this.onClose;this.onClose=null;
    const done=()=>{$("#modalRoot").innerHTML="";this.onSubmit=null;if(this.opener&&this.opener.focus)this.opener.focus();if(cb)cb();};
    if(m&&document.documentElement.dataset.motionEffective!=="reduced"){m.classList.add("closing");setTimeout(done,160);}
    else done();
  },
  submit(){
    const fd=new FormData($("#mForm"));const v={};fd.forEach((val,k)=>{v[k]=val;});
    const fn=this.onSubmit,cb=this.onClose;this.onClose=null;this.close();if(fn)fn(v);if(cb)cb();
  }
};
function openModal(title,sub,bodyHTML,onSubmit,submitLabel,icon,closeLabel){
  Modal.open({icon,title,sub,body:bodyHTML,onSubmit,submitLabel,closeLabel});
}
/* ---------- Menus: one small dropdown used by Tools, Plan ▾ and the row "⋯" buttons.
   The button has data-menu; the menu is the element its aria-controls names, or the
   button's next sibling. Items keep their own data-action / data-route, so the
   global click handler still runs them. */
const Menu={
  el:null,btn:null,home:null,
  menuFor(btn){const id=btn.getAttribute("aria-controls");return (id&&document.getElementById(id))||btn.nextElementSibling;},
  items(){return this.el?[...this.el.querySelectorAll('[role="menuitem"]')].filter(x=>!x.disabled):[];},
  /* The open menu moves to <body> so no card, table or scroll box can clip or cover it. */
  open(btn){
    const m=this.menuFor(btn);if(!m||!m.classList.contains("menu"))return;
    this.close();
    this.home={parent:m.parentNode,next:m.nextSibling};
    document.body.appendChild(m);
    m.hidden=false;m.classList.add("menu-floating");btn.setAttribute("aria-expanded","true");
    this.el=m;this.btn=btn;this.place();this.openedAt=performance.now();
    const f=this.items()[0];if(f)f.focus({preventScroll:true});
  },
  place(){
    const m=this.el,b=this.btn;if(!m||!b)return;
    const r=b.getBoundingClientRect(),mw=m.offsetWidth,mh=m.offsetHeight;
    let left=Math.min(r.right-mw,innerWidth-mw-8);left=Math.max(8,left);
    let top=r.bottom+4;if(top+mh>innerHeight-8&&r.top-mh-4>8)top=r.top-mh-4;
    m.style.left=left+"px";m.style.top=top+"px";
  },
  close(refocus){
    const m=this.el;if(!m)return;
    m.hidden=true;m.classList.remove("menu-floating");m.style.left=m.style.top="";
    const h=this.home;
    if(h&&h.parent&&h.parent.isConnected)h.parent.insertBefore(m,h.next&&h.next.parentNode===h.parent?h.next:null);
    else m.remove();
    if(this.btn){this.btn.setAttribute("aria-expanded","false");if(refocus&&this.btn.isConnected)this.btn.focus();}
    this.el=null;this.btn=null;this.home=null;
  },
  toggle(btn){if(this.btn===btn&&this.el)this.close();else this.open(btn);}
};
addEventListener("resize",()=>Menu.close());
/* a scroll you make closes the menu; the page settling just after it opened does not */
addEventListener("scroll",e=>{if(Menu.el&&!Menu.el.contains(e.target)&&performance.now()-(Menu.openedAt||0)>400)Menu.close();},true);
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("[data-menu]");
  if(b){e.preventDefault();Menu.toggle(b);return;}
  if(!Menu.el)return;
  /* a picked item still runs (the app's own click handler comes after this one) */
  if(!Menu.el.contains(e.target)||e.target.closest('[role="menuitem"]'))Menu.close();
});
document.addEventListener("keydown",e=>{
  if(!Menu.el)return;
  if(e.key==="Escape"){e.stopPropagation();Menu.close(true);return;}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault();const it=Menu.items();if(!it.length)return;
    const i=it.indexOf(document.activeElement);
    it[(i+(e.key==="ArrowDown"?1:-1)+it.length)%it.length].focus();
  }
  if(e.key==="Tab")Menu.close();
},true);
/* Row menu markup: a "⋯" button and its items. Each item is [label, attrs, danger?].
   Delete goes last and is the only red item. */
function rowMenuHTML(label,items){
  return `<span class="menu-wrap"><button type="button" class="icon-btn" data-menu aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(label)}" title="More">${UI_I.more}</button>
    <div class="menu" role="menu" hidden>${items.map(([l,attrs,danger])=>`<button type="button" class="menu-item${danger?" danger":""}" role="menuitem" ${attrs}>${l}</button>`).join("")}</div></span>`;
}
/* Danger confirm: names the action on its button, Cancel has focus.
   Resolves true only when the person presses the named button. */
function confirmDanger({title,body,verb}){
  return new Promise(resolve=>{
    let ok=false;
    Modal.open({icon:UI_I.warn,title,body:`<p class="danger-body">${esc(body||"")}</p>`,
      onSubmit:()=>{ok=true;},submitLabel:verb||"Delete",danger:true,onClose:()=>resolve(ok)});
  });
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
Charts.register("adherence",cv=>{const vals=[],labels=[];for(let i=13;i>=0;i--){const dk=dayKey(addDays(new Date(),-i));const bl=S.timelineBlocks.filter(b=>b.date===dk&&!b.logged);vals.push(bl.length?bl.filter(b=>b.done).length/bl.length:0);labels.push(i%3?"":String(addDays(new Date(),-i).getDate()));}paintBars(cv,vals,labels);});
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
