"use strict";
/* ================================================================
   LAYER 18 — Habitus Flip Clock
   Original split-flap clock: clock / focus-countdown / stopwatch /
   presentation modes. Timestamp-driven; animation never affects
   accuracy. All audio is synthesized locally with WebAudio.
================================================================ */
/* moved before seedState */
/* ---------- original WebAudio synth (no external assets) ---------- */
const FC_Audio={
  ctx:null,
  ensure(){
    if(this.ctx)return this.ctx;
    try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return null;}
    return this.ctx;
  },
  now(){return this.ensure()?this.ctx.currentTime:0;},
  env(g,t0,a,peak,d){
    g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(peak,t0+a);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+a+d);
  },
  /** mechanical flap: short filtered noise snap, original synthesis */
  flip(vol){
    const ctx=this.ensure();if(!ctx||!S.clock.flipSound)return;
    const t=ctx.currentTime,dur=0.07;
    const buf=ctx.createBuffer(1,ctx.sampleRate*dur,ctx.sampleRate);
    const d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.2);
    const src=ctx.createBufferSource();src.buffer=buf;
    const f=ctx.createBiquadFilter();f.type="bandpass";f.frequency.value=2600;f.Q.value=1.1;
    const g=ctx.createGain();g.gain.value=0.5*vol;
    src.connect(f);f.connect(g);g.connect(ctx.destination);src.start(t);
  },
  tick(vol){
    const ctx=this.ensure();if(!ctx||!S.clock.tickSound)return;
    if(document.hidden&&!S.clock.tickHidden)return;
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type="square";o.frequency.value=1900;
    this.env(g,t,0.002,0.06*vol,0.03);
    o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+0.06);
  },
  bell(vol,freq,dur){
    const ctx=this.ensure();if(!ctx)return;
    const t=ctx.currentTime;
    [1,2.01,2.74].forEach((m,i)=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type="sine";o.frequency.value=(freq||880)*m;
      this.env(g,t,0.005,(0.22/(i+1))*vol,(dur||1.6)/(i+1));
      o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+(dur||1.6)+0.1);
    });
  },
  chimeHour(vol){this.bell(vol,660,1.2);},
  focusDone(vol){this.bell(vol,880,2.0);setTimeout(()=>this.bell(vol,1174,2.2),320);},
  breakStart(vol){ /* short single chime: a break is beginning */
    const ctx=this.ensure();if(!ctx||!vol)return;
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type="sine";o.frequency.value=784;
    this.env(g,t,0.008,0.25*vol,0.5);
    o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+0.7);
  },
  breakDone(vol){this.bell(vol,1046,1.4);} /* reserved: break finished */
};
/* ---------- split-flap renderer ---------- */
function flipDigitHTML(ch){
  return `<div class="flip" data-ch="${esc(ch)}" aria-hidden="true">
    <div class="half top"><span>${esc(ch)}</span></div>
    <div class="half bottom"><span>${esc(ch)}</span></div>
    <div class="leaf leaf-top hidden"><span></span></div>
    <div class="leaf leaf-bottom hidden"><span></span></div>
    <div class="hinge"></div><div class="edge"></div></div>`;
}
/* FlipClock instance: owns one digit row. Only changed digits animate. */
function FlipClock(mount,opts){
  this.mount=mount;this.opts=opts||{};
  this.digits=[];this.last="";this.sepOn=true;
  this.anim=S.clock.anim;
}
FlipClock.prototype.build=function(str){
  this.last=str;
  const groups=this.opts.groups||[str.length];
  let html="",idx=0,gi=0,left=groups[0];
  const parts=[];
  for(const ch of str){
    if(ch===":"){parts.push({sep:true});continue;}
    parts.push({ch});
  }
  html=parts.map(p=>{
    if(p.sep)return `<div class="fc-sep${this.opts.blinkSep===false?"":" blink"}" aria-hidden="true"><i></i><i></i></div>`;
    return flipDigitHTML(p.ch);
  }).join("");
  this.mount.innerHTML=`<div class="fc-digits">${html}</div>`;
  this.digits=[...this.mount.querySelectorAll(".flip")];
  if(str.split(":").length<=2)this.mount.querySelectorAll(".fc-sep.blink").forEach(s=>s.classList.remove("blink"));
  this.__layout=this._layoutKey(str);
};
FlipClock.prototype._setStatic=function(d,ch){
  d.dataset.ch=ch;
  d.querySelector(".top span").textContent=ch;
  d.querySelector(".bottom span").textContent=ch;
};
FlipClock.prototype._flipTo=function(d,from,to){
  let mode=S.clock.anim;
  try{if(document.documentElement.dataset.motionEffective==="reduced"&&(mode==="real"||mode==="gentle"))mode="crossfade";}catch(e){hwarn("flipclock._flipTo",e);}
  /* overlap protection: cancel any in-flight animation on this digit and reset to a clean slate */
  try{if(d._a1){d._a1.cancel();d._a1=null;}if(d._a2){d._a2.cancel();d._a2=null;}}catch(e){hwarn("flipclock._flipTo",e);}
  d.classList.remove("landing");
  if(mode==="none"||from===to){this._setStatic(d,to);return;}
  if(mode==="crossfade"){
    const top=d.querySelector(".top"),bot=d.querySelector(".bottom");
    this._setStatic(d,from);
    top.style.opacity="0";bot.style.opacity="0";
    setTimeout(()=>{this._setStatic(d,to);top.style.opacity="1";bot.style.opacity="1";d.dataset.ch=to;},110);
    return;
  }
  const gentle=mode==="gentle";
  const t1=gentle?260:170,t2=gentle?340:210;
  const topEl=d.querySelector(".top"),botEl=d.querySelector(".bottom");
  const lt=d.querySelector(".leaf-top"),lb=d.querySelector(".leaf-bottom");
  this._setStatic(d,from); /* clean slate: static halves show the true current digit */
  lt.querySelector("span").textContent=from;
  lb.querySelector("span").textContent=to;
  /* correct split-flap choreography:
     - the falling top leaf (old digit) reveals the NEW top behind it
     - the old bottom stays visible until the new bottom leaf lands on it */
  topEl.querySelector("span").textContent=to;
  botEl.querySelector("span").textContent=from;
  lt.classList.remove("hidden");lb.classList.remove("hidden");
  lb.style.transform="rotateX(90deg)"; /* park edge-on: invisible until its turn */
  const easeIn=gentle?"ease-in-out":"cubic-bezier(.55,.06,.68,.19)"; /* accelerating fall */
  const easeOut=gentle?"ease-in-out":"cubic-bezier(.16,.84,.3,1)";   /* soft landing */
  try{
    const a1=lt.animate([{transform:"rotateX(0deg)"},{transform:"rotateX(-90deg)"}],{duration:t1,easing:easeIn,fill:"forwards"});
    d._a1=a1;
    const done1=()=>{
      d._a1=null;
      botEl.querySelector("span").textContent=to;
      lt.classList.add("hidden");
      lb.style.transform="";
      d.classList.add("landing"); /* subtle landing shadow during the second half */
      let a2=null;
      try{a2=lb.animate([{transform:"rotateX(90deg)"},{transform:"rotateX(0deg)"}],{duration:t2,easing:easeOut,fill:"forwards"});}catch(e){hwarn("flipclock.done1",e);}
      d._a2=a2;
      const done2=()=>{d._a2=null;d.classList.remove("landing");lb.classList.add("hidden");this._setStatic(d,to);d.dataset.ch=to;};
      if(a2&&a2.finished)a2.finished.then(done2).catch(done2);else setTimeout(done2,t2+30);
    };
    if(a1&&a1.finished)a1.finished.then(done1).catch(done1);else setTimeout(done1,t1+30);
  }catch(e){lt.classList.add("hidden");lb.classList.add("hidden");this._setStatic(d,to);d.dataset.ch=to;}
};
FlipClock.prototype.set=function(str){
  if(!this.digits.length||this._layoutKey(str)!==this._layout){this.build(str);return;}
  const old=this.last;
  if(old===str)return;
  let di=0,changed=false;
  for(let i=0;i<str.length;i++){
    if(str[i]===":")continue;
    if(old[i]!==str[i]){this._flipTo(this.digits[di],old[i]||" ",str[i]);changed=true;}
    di++;
  }
  if(changed)FC_Audio.flip(S.clock.volume); /* one mechanical sound per update, not per digit */
  this.last=str;
};
FlipClock.prototype._layoutKey=function(str){return str.replace(/[^:]/g,"#");};
Object.defineProperty(FlipClock.prototype,"_layout",{get:function(){return this.__layout;},set:function(v){this.__layout=v;}});
/* ---------- FC engine: one timestamp-driven ticker, many flip instances ---------- */
const FC={
  instances:[],timer:null,lastChimeHour:-1,
  add(inst){this.instances.push(inst);this.kick();return inst;},
  remove(inst){this.instances=this.instances.filter(i=>i!==inst);if(!this.instances.length)this.stop();},
  kick(){
    if(this.timer)return;
    this.timer=setInterval(()=>this.tick(),this.wantedInterval());
  },
  /* Adaptive cadence: stopwatch ms needs 50–100ms; everything else is
     timestamp-derived so 1s is exact. Change-gating keeps DOM writes minimal. */
  wantedInterval(){return FC_SW.running?100:1000;},
  rekick(){ /* call when timing requirements change (stopwatch start/stop, mode switch) */
    if(this.timer){clearInterval(this.timer);this.timer=null;}
    if(TE.needsTick())this.kick();
  },
  stop(){if(this.timer){clearInterval(this.timer);this.timer=null;}},
  tick(){
    const now=Date.now();
    for(const inst of [...this.instances]){
      if(!inst.mount.isConnected){this.instances=this.instances.filter(i=>i!==inst);continue;}
      try{
        const str=inst.getString(now);
        if(str!==inst._lastStr){inst.clock.set(str);inst._lastStr=str;}
        if(inst.onTick)inst.onTick(now,str);
      }catch(e){/* a dead instance must never kill the ticker */}
    }
    TE.housekeep(now);
    if(!TE.needsTick())this.stop();
  }
};
/* ================= TimerEngine: ONE scheduler for every timer =================
   Single 250ms timestamp-driven ticker. Derives all values from timestamps,
   detects completions centrally, stops when nothing needs updates. */
const TE={
  _persistT:0,_fUi:0,_psT:0,
  kick(){FC.kick();},
  needsTick(){return FC.instances.length>0||!!FOCUS||FC_BREAK.active||FC_PRES.running||FC_SW.running;},
  housekeep(now){
    try{this.checkFocus(now);}catch(e){hwarn("flipclock.housekeep",e);}
    try{this.checkBreak(now);}catch(e){hwarn("flipclock.housekeep",e);}
    try{this.checkPres(now);}catch(e){hwarn("flipclock.housekeep",e);}
    if(FOCUS&&(!this._fUi||now-this._fUi>500)){this._fUi=now;try{tickFocus();}catch(e){hwarn("flipclock.housekeep",e);}}
    if(now-this._persistT>5000){this._persistT=now;this.persist();}
    /* accessible current value — silent (aria-live=off), refreshed at most every 5s */
    if(!this._a11yT||now-this._a11yT>5000){this._a11yT=now;
      try{
        let v="";
        if(FOCUS)v="Focus session: "+a11yDur(Math.max(0,FOCUS.overtime?(Date.now()-FOCUS.overtimeStart)/1000:FOCUS.left))+(FOCUS.overtime?" overtime":" remaining");
        else if(FC_BREAK.active)v="Break: "+a11yDur(Math.max(0,(FC_BREAK.endsAt-now)/1000))+" remaining";
        else if(FC_PRES.running)v="Presentation: "+a11yDur(Math.max(0,(FC_PRES.pausedAcc+(FC_PRES.paused?0:now-FC_PRES.startedAt))/1000))+" elapsed";
        else if(FC_SW.running)v="Stopwatch: "+a11yDur(fcSwMs(now)/1000)+" elapsed";
        if(v)a11ySetValue(v);
      }catch(e){hwarn("flipclock.housekeep",e);}
    }
  },
  checkFocus(now){
    const f=FOCUS;if(!f||f.paused)return;
    f.left=Math.max(0,(f.endsAt+f.pausedTotal-now)/1000);
    if(f.total>300&&!f._ann5&&f.left<=300){f._ann5=true;a11yAnnounce("Five minutes remaining.");}
    if(f.total>60&&!f._ann1&&f.left<=60&&f.left>0){f._ann1=true;a11yAnnounce("One minute remaining.");}
    if(f.left>0)return;
    if(S.clock.overtime&&!f.overtime){
      f.overtime=true;f.overtimeStart=Date.now();
      FC_Audio.focusDone(S.clock.volume);
      notifyUser("Focus session complete",(f.subject||"Session")+" is complete. Overtime counting.","habitus-focus-complete");
      a11yAnnounce("Focus session complete. Overtime counting.");
      toast("⏰ Time! Overtime counting — finish when ready.");
      return;
    }
    if(!f.overtime)endFocusSession(true);
  },
  checkBreak(now){
    const b=FC_BREAK;if(!b.active)return;
    if(now<b.endsAt)return;
    b.active=false;
    const rec=S.breaks.find(x=>x.id===b.recId);
    if(rec)commit("break-done",()=>{rec.actualSeconds=Math.max(0,Math.round((Date.now()-(b.startedAt||Date.now()))/1000));
      rec.endedAt=Date.now();rec.status="completed";rec.updatedAt=Date.now();});
    FC_Audio.breakDone(S.clock.volume);
    notifyUser("Break over","Ready for the next session?","habitus-break-done");
    a11yAnnounce("Break over. Ready for the next session.");
    toast("Break over — ready?");
    this.persist();
    try{if(document.getElementById("fcOverlay"))renderFcPanel();}catch(e){hwarn("flipclock.checkBreak",e);}
  },
  checkPres(now){
    const p=FC_PRES,c=S.clock;
    if(!p.running||p.paused||p.dir!=="down")return;
    const el=(p.pausedAcc+(now-p.startedAt))/1000,rem=p.total-el;
    const{w1,w2}=fcPresWarnSecs();
    if(rem<=w1&&rem>0&&!p._w1&&w1>0){p._w1=true;fcPresWarn("first",rem);}
    if(rem<=w2&&rem>0&&!p._w2&&w2>0){p._w2=true;fcPresWarn("final",rem);}
    if(rem<=0&&!p.finished){
      p.finished=true;
      /* canonical presentation practice record */
      try{
        const elSecs=Math.round((p.pausedAcc+(Date.now()-p.startedAt))/1000);
        const{w1,w2}=fcPresWarnSecs();
        const rec=meta51({id:uid(),title:p.title||"Presentation",
          linkedProjectId:p.linkedProjectId||null,linkedStudioItemId:p.linkedStudioItemId||null,
          direction:p.dir,plannedSeconds:p.total,actualSeconds:elSecs,
          overtimeSeconds:c.presOvertime?Math.max(0,elSecs-p.total):0,
          warningConfiguration:{mode:c.presWarnMode,warn1:c.presWarn1,warn2:c.presWarn2},
          warningsTriggered:{first:!!p._w1,final:!!p._w2},
          startedAt:p.startedAt,endedAt:Date.now(),
          confidence:null,pacingQuality:null,sectionsRunningLong:[],notes:"",status:"completed"});
        commit("pres-complete",()=>{S.presentations.push(rec);});
      }catch(e){Diag.log("timer","presentation record save failed",e.message);}
      if(!c.presSilent)FC_Audio.bell(c.volume,880,1.5);
      notifyUser("Presentation time","Time is up.","habitus-pres-done");
      a11yAnnounce("Presentation time is up.");
      try{if(navigator.vibrate&&c.presVibrate)navigator.vibrate([120,60,120]);}catch(e){hwarn("flipclock.checkPres",e);}
      if(!c.presOvertime){fcPresStop();toast("⏰ Time!");}
      this.persist();
      try{if(document.getElementById("fcOverlay"))renderFcPanel();}catch(e){hwarn("flipclock.checkPres",e);}
    }
  },
  _lastSnap:"",
  persist(){
    try{persistFocusSoon();}catch(e){hwarn("flipclock.persist",e);}
    if(!DB.available)return;
    const now=Date.now();
    let snap;
    try{
      snap={
        sw:(FC_SW.running||FC_SW.elapsed>0)?{running:FC_SW.running,elapsed:Math.round(fcSwMs(now)),laps:(FC_SW.laps||[]).slice(-60),link:FC_SW.link||null,label:FC_SW.label||"",savedAt:now}:null,
        brk:FC_BREAK.active?{endsAt:FC_BREAK.endsAt,total:FC_BREAK.total,startedAt:FC_BREAK.startedAt||now,label:FC_BREAK.label||"Break",savedAt:now}:null,
        pres:(FC_PRES.running||FC_PRES.pausedAcc>0)?{running:FC_PRES.running,paused:FC_PRES.paused,elapsed:Math.round(FC_PRES.paused?FC_PRES.pausedAcc:FC_PRES.pausedAcc+(FC_PRES.running?(now-FC_PRES.startedAt):0)),total:FC_PRES.total,dir:FC_PRES.dir,finished:!!FC_PRES.finished,savedAt:now}:null,
        fs:document.getElementById("fcFull")?{mode:fcFullMode||"clock",savedAt:now}:null
      };
    }catch(e){return;}
    const key=JSON.stringify(snap,(k,v)=>k==="savedAt"?0:v);
    if(key===this._lastSnap)return; /* unchanged — skip the write */
    this._lastSnap=key;
    try{
      DB.putMeta("timer.sw",snap.sw).catch(e=>hwarn("flipclock.persist",e));
      DB.putMeta("timer.break",snap.brk).catch(e=>hwarn("flipclock.persist",e));
      DB.putMeta("timer.pres",snap.pres).catch(e=>hwarn("flipclock.persist",e));
      DB.putMeta("timer.fs",snap.fs).catch(e=>hwarn("flipclock.persist",e));
    }catch(e){hwarn("flipclock.persist",e);}
  },
  persistSoon(){clearTimeout(this._psT);this._psT=setTimeout(()=>this.persist(),800);}
};
function fcMountFlip(mountId,opts,getString,onTick){
  const mount=document.getElementById(mountId);
  if(!mount)return null;
  const fc=new FlipClock(mount,opts||{});
  const inst={mount,clock:fc,getString,onTick,_lastStr:null};
  const first=getString(Date.now());
  fc.build(first);inst._lastStr=first;
  return FC.add(inst);
}
/* ---------- clock mode strings ---------- */
function fcClockParts(date,tz){
  try{
    const fmt=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:S.clock.h12,timeZone:tz||undefined});
    const p={};fmt.formatToParts(date).forEach(x=>p[x.type]=x.value);
    return{h:p.hour,m:p.minute,s:p.second,ap:(p.dayPeriod||"").toUpperCase()};
  }catch(e){
    const d=date;let h=d.getHours();
    const ap=S.clock.h12?(h>=12?"PM":"AM"):"";
    if(S.clock.h12){h=h%12||12;}
    return{h:String(h).padStart(2,"0"),m:String(d.getMinutes()).padStart(2,"0"),s:String(d.getSeconds()).padStart(2,"0"),ap};
  }
}
function fcClockString(now,tz){
  const p=fcClockParts(new Date(now),tz);
  return S.clock.seconds?`${p.h}:${p.m}:${p.s}`:`${p.h}:${p.m}`;
}
function fcDateLine(now,tz){
  try{
    return new Intl.DateTimeFormat(undefined,{weekday:"long",month:"long",day:"numeric",timeZone:tz||undefined}).format(new Date(now));
  }catch(e){return new Date(now).toDateString();}
}
function fcTzLabel(){
  try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"";}catch(e){return "";}
}
/* ---------- countdown helpers (focus) ---------- */
function fcFocusLeft(now){
  const f=FOCUS;if(!f)return null;
  if(f.paused)return Math.max(0,f.left);
  return Math.max(0,(f.endsAt+f.pausedTotal-now)/1000);
}
function fcCountdownString(now){
  const left=fcFocusLeft(now);
  if(left==null)return S.clock.seconds?"00:00:00":"00:00";
  const f=FOCUS;
  if(f.overtime){
    const ot=Math.floor((now-f.overtimeStart)/1000);
    return "+"+fmtDur(ot);
  }
  return fmtDur(Math.ceil(left));
}
function fmtDur(totalSec){
  totalSec=Math.max(0,Math.floor(totalSec));
  const h=Math.floor(totalSec/3600),m=Math.floor(totalSec%3600/60),s=totalSec%60;
  if(h>0)return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
  return S.clock.seconds?`00:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`:`${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}
/* extend / shrink a running focus countdown */
function fcAdjustFocus(minutes){
  const f=FOCUS;if(!f||f.overtime)return;
  const leftMin=f.left/60;
  if(minutes<0&&-minutes>=leftMin-0.02){
    if(!confirm(`Subtract ${-minutes} min? Only ${Math.max(1,Math.ceil(leftMin))} min remain — this will end the session.`))return;
  }
  const beforeMin=Math.round(f.left/60);
  f.endsAt+=minutes*60000;
  f.total=Math.max(60,f.total+minutes*60);
  f.left=Math.max(0,(f.endsAt+f.pausedTotal-Date.now())/1000);
  f.adjustedMin=Math.round(f.total/60);
  (f.adjustments=f.adjustments||[]).push({at:Date.now(),deltaMin:minutes,leftBeforeMin:beforeMin});
  TE.persistSoon();
  a11yAnnounce(minutes>0?`Added ${minutes} minutes. ${a11yDur(f.left)} remaining.`:`Subtracted ${-minutes} minutes. ${a11yDur(f.left)} remaining.`);
  toast((minutes>0?"+":"")+minutes+" min");
  if(f.left<=0){endFocusSession(true);return;}
  if(document.getElementById("fcOverlay"))renderFcPanel();
}
/* ---------- stopwatch state ---------- */
const FC_SW={running:false,elapsed:0,startedAt:0,laps:[],link:null,label:"",finished:false};
/* ---------- presentation state ---------- */
const FC_PRES={running:false,paused:false,total:0,startedAt:0,pausedAcc:0,pauseStart:0,dir:"down",finished:false};
/* ---------- break state ---------- */
const FC_BREAK={active:false,endsAt:0,total:0};

/* ---------- clock panel + overlay ---------- */

const fcIco=(paths)=>`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0">${paths}</svg>`;
const FC_I={
  clock:fcIco('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'),
  focus:fcIco('<circle cx="12" cy="12" r="8"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><circle cx="12" cy="12" r="1.6"/>'),
  timer:fcIco('<path d="M10 2h4"/><path d="M12 14v-4"/><circle cx="12" cy="14" r="8"/>'),
  mic:fcIco('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/>'),
  play:fcIco('<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>'),
  pause:fcIco('<rect x="6" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/>'),
  stop:fcIco('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>'),
  bell:fcIco('<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>'),
  bellOff:fcIco('<path d="M8.7 3A6 6 0 0 1 18 8c0 2 .5 3.6 1.1 4.8"/><path d="M6.3 6.3C6.1 6.9 6 7.4 6 8c0 7-3 8-3 8h14"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/><path d="m2 2 20 20"/>'),
  zap:fcIco('<path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5z"/>'),
  flag:fcIco('<path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/>'),
  reset:fcIco('<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/>'),
  star:fcIco('<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7l-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/>'),
  download:fcIco('<path d="M12 3v12"/><path d="m6.5 10.5 5.5 5.5 5.5-5.5"/><path d="M4 21h16"/>'),
  maximize:fcIco('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>'),
  x:fcIco('<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'),
  vibrate:fcIco('<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M3 8v8"/><path d="M21 8v8"/>')
};
const FC_MODES=[["clock",FC_I.clock+" Clock"],["countdown",FC_I.focus+" Focus"],["stopwatch",FC_I.timer+" Stopwatch"],["presentation",FC_I.mic+" Present"]];
let fcPanelInst=null,fcPanelMode=null;
function fcThemeAttrs(){
  const c=S.clock;
  return `data-fctheme="${c.theme}" data-anim="${c.anim}" data-fcsize="${c.cardSize||"md"}"${c.theme==="custom"?` style="--fc-card:${esc(c.customCard)};--fc-card2:${esc(c.customCard)};--fc-digit:${esc(c.customDigit)};--fc-bg:${esc(c.customBg)};--fc-accent:${esc(c.customAccent)};--fc-accent2:${esc(c.customAccent)}"`:""}`;
}
function fcModeSeg(cur){
  return `<div class="fc-modes seg" role="group" aria-label="Clock mode">${FC_MODES.map(m=>`<button data-action="fc-mode" data-v="${m[0]}" class="${cur===m[0]?"sel":""}" aria-pressed="${cur===m[0]}">${m[1]}</button>`).join("")}</div>`;
}
/* ---------- Meskat's clock, embedded + linked to activity tracking ---------- */
const FC_MODE_MAP={clock:"clock",countdown:"focus",focus:"focus",timer:"timer",stopwatch:"stopwatch",presentation:"timer"};
let fcTrack={subject:"",type:"Deep Work",distractions:0,bookId:null};
/* the clock window (if open) wins over a clock embedded in the page */
function fcClockFrame(){return document.getElementById("fcMyClock")||document.querySelector(".fc-clock-frame");}
let fcPendingCmds=[];
function fcClockCmdSoon(cmd,data){fcPendingCmds.push([cmd,data]);}
function fcClockCmd(cmd,data,frame){
  const f=frame||fcClockFrame();
  if(f&&f.contentWindow)f.contentWindow.postMessage(Object.assign({type:"habitus-clock-cmd",cmd},data||{}),location.origin==="null"?"*":location.origin);
}
function fcLogClockSession({type,subject,minutes,note}){
  const mins=Math.max(1,Math.round(minutes));
  const now=Date.now();
  const sess={id:uid(),date:dayKey(new Date(now-mins*60000)),type:type||fcTrack.type||"Deep Work",
    subject:subject||fcTrack.subject||"Clock session",minutes:mins,distractions:FOCUS?FOCUS.distractions||0:0,
    quality:4,taskId:null,projectId:null,blockId:null,outcome:"",difficulty:3,energy:3,
    note:note||"Logged from My Clock",startedAt:now-mins*60000,endedAt:now,status:"completed",
    plannedMin:mins,completed:true,overtimeMin:0,pausedMin:0,
    actualFocusedSeconds:mins*60,actualWallSeconds:mins*60};
  commit("clock-session",()=>{S.focusSessions.push(sess);});
  Regions.sessions();Regions.exec();Regions.dashToday();Regions.dashStats();Regions.dashScore();updateMiniScore();
  toast(`Session logged — ${mins} min`);
  return sess;
}
window.addEventListener("message",e=>{
  const fr=[...document.querySelectorAll(".fc-clock-frame")].find(f=>f.contentWindow===e.source);
  if(!fr||(location.origin!=="null"&&e.origin!==location.origin))return;
  const d=e.data||{};if(d.type!=="habitus-clock")return;
  if(d.event==="ready"){
    if(FOCUS&&!FOCUS.paused)fcClockCmd("start-focus",{minutes:Math.max(1,Math.round(FOCUS.left/60))},fr);
    const q=fcPendingCmds;fcPendingCmds=[];q.forEach(([c,data])=>fcClockCmd(c,data,fr));
    try{const p=pdPrefs();fcClockCmd("workday",{from:minHM(p.workStart),to:minHM(p.workEnd)},fr);}catch(e){hwarn("flipclock.workday",e);}
    rdSendClock(fcTrack.bookId||undefined);
  }
  else if(d.event==="pick-title"){fcTrack.bookId=d.bookId?String(d.bookId):null;}
  else if(d.event==="add-title"){rdClockAddTitle(d.title);}
  else if(d.event==="session-pages"){rdClockPages(d.clockId,d.pages);}
  else if(d.event==="open-insights"){closeClock();go("reading");}
  else if(d.event==="close"){closeClock();}
  else if(d.event==="focus-stopped"){if(!FOCUS)rdLogClockSession(d);}
  else if(d.event==="focus-paused"){
    /* the Focus page drives its own embedded clock: a late echo from it must not undo a resume */
    if(fr.classList.contains("fx-clock"))return;
    if(FOCUS&&!FOCUS.paused&&d.phase==="focus"){FOCUS.paused=true;FOCUS.pauseStart=Date.now();FOCUS.status="paused";a11yAnnounce("Session paused.");}
  }
  else if(d.event==="focus-resumed"){
    if(fr.classList.contains("fx-clock"))return;
    if(FOCUS&&FOCUS.paused&&d.phase==="focus"){(FOCUS.pauses=FOCUS.pauses||[]).push({s:FOCUS.pauseMark||FOCUS.pauseStart,e:Date.now()});FOCUS.pauseMark=null;FOCUS.pausedTotal+=Date.now()-FOCUS.pauseStart;FOCUS.paused=false;FOCUS.status="running";FOCUS.endsAt=Date.now()+FOCUS.left*1000;a11yAnnounce("Session resumed.");}
  }
  else if(d.event==="focus-complete"){
    if(FOCUS){
      if(d.bookId&&byId(S.books,String(d.bookId)))FOCUS.bookId=String(d.bookId);
      FOCUS.pages=Math.max(0,Math.round(+d.pages||0));FOCUS.clockId=d.clockId?String(d.clockId).slice(0,40):null;
      endFocusSession(true);
    }
    else if(d.startedAt)rdLogClockSession(d);
    else fcLogClockSession({minutes:(d.durationMs||25*60000)/60000,note:"Focus session from My Clock"});
  }
  else if(d.event==="timer-complete"){
    if(d.startedAt)rdLogClockSession(d); /* exact start, end and time; Done counts the time so far */
    else fcLogClockSession({minutes:(d.durationMs||0)/60000,note:"Timer session from My Clock"});
  }
  else if(d.event==="stopwatch-finished"){
    const laps=(d.laps||[]).length;
    fcLogClockSession({type:"Stopwatch",subject:fcTrack.subject||"Stopwatch session",
      minutes:(d.elapsedMs||0)/60000,note:`Stopwatch from My Clock${laps?` · ${laps} lap(s)`:""}`});
  }
});
function openClock(mode){
  closeClock();
  const m=FC_MODE_MAP[mode||S.clock.mode||"clock"]||"clock";
  S.clock.mode=mode||S.clock.mode||"clock";fcPanelMode=S.clock.mode;
  const root=document.createElement("div");
  root.className="fc-overlay";root.id="fcOverlay";
  root.innerHTML=`<div class="fc-panel fc-panel-clock fc-panel-tool" role="dialog" aria-modal="true" aria-label="Habitus Clock">
    <div class="fc-tool-head">
      <div style="display:flex;align-items:center;gap:.55rem;flex-wrap:wrap">
        <input class="input" id="fcTrackSubject" placeholder="What are you working on?" aria-label="Session subject" style="max-width:230px" value="${esc(fcTrack.subject)}">
        <select class="input" id="fcTrackType" aria-label="Session type" style="max-width:150px">${FOCUS_TYPES.map(t=>`<option${t===fcTrack.type?" selected":""}>${t}</option>`).join("")}</select>
        <button class="fc-btn" id="fcTrackDist" title="Log a distraction">${UI_I.zap} Distraction</button>
      </div>
      <span><a class="fc-btn" href="./clock.html" target="_blank" rel="noopener" title="Open clock full page">${FC_I.maximize} Full page</a>
      <button class="fc-btn fc-close" data-action="fc-close" title="Close (Esc)" aria-label="Close clock">${FC_I.x}</button></span>
    </div>
    <iframe id="fcMyClock" class="fc-clock-frame fc-tool-frame" title="My flip clock timer" src="./clock.html?embed=1&overlay=1&mode=${m}"></iframe>
    <div class="fc-sub" style="margin-top:.7rem">Linked to Habitus tracking — finished Focus and Timer sessions, and stopwatch runs over 30s, are logged automatically. Press <b>Done</b> to stop early and keep the time so far. Pick the book you are reading in the clock’s Focus mode and its time and pages go to Reading &amp; Focus.</div>
  </div>`;
  root.addEventListener("click",e=>{if(e.target===root)closeClock();});
  document.body.appendChild(root);
  const subj=document.getElementById("fcTrackSubject"),type=document.getElementById("fcTrackType");
  if(subj)subj.addEventListener("input",()=>{fcTrack.subject=subj.value;});
  if(type)type.addEventListener("change",()=>{fcTrack.type=type.value;});
  const dist=document.getElementById("fcTrackDist");
  if(dist)dist.addEventListener("click",()=>{
    if(FOCUS){FOCUS.distractions=(FOCUS.distractions||0)+1;toast(`Distraction logged (${FOCUS.distractions})`);}
    else{fcTrack.distractions=(fcTrack.distractions||0)+1;toast(`Distraction noted (${fcTrack.distractions}) — it is saved with this clock session`);}
  });
  if(S.clock.wakeLock)fcWakeLock(true);
}
function openCalculator(){
  closeClock();
  const root=document.createElement("div");
  root.className="fc-overlay";root.id="fcOverlay";
  root.innerHTML=`<div class="fc-panel fc-panel-calc fc-panel-tool" role="dialog" aria-modal="true" aria-label="Scientific calculator">
    <div class="fc-tool-head">
      <b>Scientific Calculator</b>
      <span><a class="fc-btn" href="./calculator/index.html" target="_blank" rel="noopener" title="Open calculator full page">${FC_I.maximize} Full page</a>
      <button class="fc-btn fc-close" data-action="fc-close" title="Close (Esc)" aria-label="Close calculator">${FC_I.x}</button></span>
    </div>
    <iframe class="fc-tool-frame fc-calc-frame" title="Scientific calculator" src="./calculator/index.html"></iframe>
  </div>`;
  root.addEventListener("click",e=>{if(e.target===root)closeClock();});
  document.body.appendChild(root);
}
function closeClock(){
  if(fcPanelInst){FC.remove(fcPanelInst);fcPanelInst=null;}
  const o=document.getElementById("fcOverlay");if(o)o.remove();
  fcFullClose();fcWakeLock(false);
}
function renderFcPanel(){ /* his clock renders itself; kept for legacy callers */ }
/* ---------- CLOCK mode UI ---------- */
function fcClockUI(label,sub,ui){
  label.textContent="Local time";
  const c=S.clock;
  fcPanelInst=fcMountFlip("fcFlipMount",{blinkSep:c.seconds},now=>fcClockString(now));
  const upd=()=>{
    const now=Date.now(),p=fcClockParts(new Date(now));
    const mer=document.getElementById("fcMeridiem");
    if(mer)mer.textContent=(c.h12&&p.ap)?p.ap:"";
    const tz=fcTzLabel();
    sub.innerHTML=`${c.showDate?`<div><b>${esc(fcDateLine(now))}</b></div>`:""}${c.tzLabel&&tz?`<div class="mono" style="font-size:.8rem">${esc(tz)} · ${fcTzOffset(tz)}</div>`:""}`;
  };
  upd();const iv=setInterval(()=>{if(!document.getElementById("fcOverlay")){clearInterval(iv);return;}upd();},5000);
  /* (sub stack set below) */
  fcPanelInst.onTick=(now)=>{
    if(c.chime){const h=new Date(now).getHours(),m=new Date(now).getMinutes(),s=new Date(now).getSeconds();
      if(m===0&&s<2&&h!==FC.lastChimeHour){FC.lastChimeHour=h;FC_Audio.chimeHour(c.volume);toast(""+h+":00");}}
  };
  let world="";
  const wcList=fcWcList();
  if(wcList.length){
    world=`<details class="fc-world-drawer"><summary class="sub" style="cursor:pointer">${UI_I.globe} World clocks (${wcList.length})</summary>
      <div class="fc-world">${wcList.map((w,i)=>{
      return `<div class="fc-wc"><b class="mono">${fcWcTime(w.tz)}</b><small>${esc(w.label)} · ${fcTzOffset(w.tz)}</small>
        <span style="display:flex;gap:.15rem">
        <button class="icon-btn" data-action="fc-wc-up" data-i="${i}" aria-label="Move up" style="font-size:.7rem" ${i===0?"disabled":""}>↑</button>
        <button class="icon-btn" data-action="fc-wc-dn" data-i="${i}" aria-label="Move down" style="font-size:.7rem" ${i===wcList.length-1?"disabled":""}>↓</button>
        <button class="icon-btn" data-action="fc-wc-rename" data-i="${i}" aria-label="Rename" style="font-size:.7rem">${UI_I.pen}</button>
        <button class="icon-btn" data-action="fc-wc-del" data-i="${i}" aria-label="Remove" style="font-size:.7rem">${FC_I.x}</button></span></div>`;}).join("")}</div></details>`;
  }
  ui.innerHTML=`${world}
    <div class="fc-chips">
      <button class="fc-btn" data-action="fc-clock-opt" data-k="h12">${c.h12?"24-hour":"12-hour"}</button>
      <button class="fc-btn" data-action="fc-clock-opt" data-k="seconds">${c.seconds?"Hide seconds":"Show seconds"}</button>
      <button class="fc-btn" data-action="fc-clock-opt" data-k="showDate">${c.showDate?"Hide date":"Show date"}</button>
      <button class="fc-btn" data-action="fc-clock-opt" data-k="chime">${c.chime?FC_I.bell+" Chime on":FC_I.bellOff+" Chime off"}</button>
      <button class="fc-btn" data-action="fc-wc-add">+ World clock</button>
    </div>
    <p class="sub" style="font-size:.78rem;color:var(--faint)">Device clock · not server-synchronized</p>`;
}
/* ---------- COUNTDOWN (focus) mode UI ---------- */
function fcCountdownUI(label,sub,ui){
  const c=S.clock;
  if(FOCUS){
    const f=FOCUS;
    label.textContent=f.overtime?"Overtime":"Focusing on";
    fcPanelInst=fcMountFlip("fcFlipMount",{},now=>fcCountdownString(now));
    const upd=()=>{
      const lk=f.link||{};
      const t=lk.taskId?byId(S.tasks,lk.taskId):null;
      const prj=lk.projectId?byId(S.projects,lk.projectId):null;
      sub.innerHTML=`<b style="font-size:1.05rem;color:var(--fc-digit)">${esc(f.subject||f.type)}</b>`
        +(prj?`<div>Linked to: ${UI_I.atom} ${esc(prj.title)}</div>`:"")
        +(t?`<div>${UI_I.target} ${esc(t.title)}</div>`:"")
        +(f.paused?`<div><b style="color:var(--warn)">paused</b></div>`:"")
        +(f.adjustedMin&&f.plannedMin&&f.adjustedMin!==f.plannedMin?`<div class="mono" style="font-size:.72rem">planned ${f.plannedMin}m → adjusted ${f.adjustedMin}m</div>`:"");
    };
    upd();fcPanelInst.onTick=()=>{upd();};
    ui.innerHTML=`
      <div class="fc-progress" role="progressbar" aria-label="Session progress"><i id="fcProg"></i></div>
      <div class="fc-controls">
        <button class="fc-btn" data-action="f-pause">${f.paused?FC_I.play+" Resume":FC_I.pause+" Pause"}</button>
        <button class="fc-btn primary" data-action="f-end">${FC_I.stop} Finish</button>
        <button class="fc-btn" data-action="f-dist">${FC_I.zap} Distraction</button>
      </div>
      <div class="fc-controls">
        ${[["-15","−15"],["-5","−5"],["-1","−1"],["+1","+1"],["+5","+5"],["+15","+15"]].map(x=>`<button class="fc-btn" data-action="fc-adj" data-v="${x[0]}" title="Adjust time">${x[1]}</button>`).join("")}
        <button class="fc-btn danger" data-action="fc-cancel-focus">Cancel</button>
      </div>
      <p class="sub" style="font-size:.78rem;color:var(--faint)">Space pauses · +/− adjusts · Esc closes panel (timer keeps running)</p>`;
    const piv=setInterval(()=>{
      if(!document.getElementById("fcOverlay")||!FOCUS){clearInterval(piv);return;}
      const p=document.getElementById("fcProg");
      if(p&&FOCUS)p.style.width=Math.min(100,100*(1-fcFocusLeft(Date.now())/FOCUS.total))+"%";
    },500);
  }else{
    label.textContent="Start a focus countdown";
    if(c.focusSecs==null)c.focusSecs=(c.focusPreset*60)||1500; /* migrate minutes→seconds */
    const secs=c.focusSecs;
    fcPanelInst=fcMountFlip("fcFlipMount",{},()=>fmtDur(S.clock.focusSecs));
    const presets=[15,25,45,50,60,90,120];
    const fmtP=s=>s>=3600?`${Math.floor(s/3600)}h${String(Math.floor(s%3600/60)).padStart(2,"0")}`:`${Math.round(s/60)}m`;
    ui.innerHTML=`
      <div class="fc-chips" role="group" aria-label="Duration presets">${presets.map(m=>`<button class="chip ${secs===m*60?"sel":""}" data-action="fc-preset" data-v="${m*60}">${m}m</button>`).join("")}${(c.customPresets||[]).map(p=>`<button class="chip ${secs===p.secs?"sel":""}" data-action="fc-preset" data-v="${p.secs}" title="Custom preset — save with the same name to replace">${UI_I.star} ${esc(p.name)}</button>`).join("")}${(c.recentDurations||[]).filter(s=>!presets.includes(s/60)&&!(c.customPresets||[]).some(p=>p.secs===s)).map(s=>`<button class="chip ${secs===s?"sel":""}" data-action="fc-preset" data-v="${s}" title="Recently used">↻ ${fmtP(s)}</button>`).join("")}</div>
      <div class="fc-controls">
        <label class="f" style="margin:0">H <input class="input mono" id="fcCustomH" type="number" min="0" max="23" value="${Math.floor(secs/3600)}" style="width:3.4rem" aria-label="Hours"/></label>
        <label class="f" style="margin:0">M <input class="input mono" id="fcCustomM" type="number" min="0" max="59" value="${Math.floor(secs%3600/60)}" style="width:3.4rem" aria-label="Minutes"/></label>
        <label class="f" style="margin:0">S <input class="input mono" id="fcCustomS" type="number" min="0" max="59" value="${secs%60}" style="width:3.4rem" aria-label="Seconds"/></label>
        <label class="f" style="margin:0" title="Counts down to a clock time — overrides H/M/S">End at <input class="input mono" id="fcEndTime" type="time" style="width:6.2rem" aria-label="End time"/></label>
      </div>
      <div class="fc-controls">
        <input class="input" id="fcPresetName" placeholder="Name this preset…" style="max-width:11rem" aria-label="Preset name"/>
        <button class="fc-btn" data-action="fc-preset-save">${FC_I.star} Save preset</button>
      </div>
      <div class="fc-controls">
        <input class="input" id="fcSubject" placeholder="Session label…" value="${esc(S.focusAreas[0]||"")}" style="max-width:16rem" aria-label="Session label"/>
      </div>
      <div class="fc-controls">
        <select class="input" id="fcTaskLink" aria-label="Link task" style="max-width:14rem"><option value="">— Link task —</option>${S.tasks.filter(t=>!t.done).map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join("")}</select>
        <select class="input" id="fcBlockLink" aria-label="Link planner block" style="max-width:14rem"><option value="">— Link block —</option>${S.timelineBlocks.filter(b=>b.date===dayKey()&&!b.done).map(b=>`<option value="${b.id}">${minFmt(b.start)} · ${esc(b.title)}</option>`).join("")}</select>
      </div>
      <button class="fc-btn primary" data-action="fc-start" style="font-size:1.05rem;padding:.8rem 2.2rem">${FC_I.play} Start countdown</button>
      <p class="sub" style="font-size:.78rem;color:var(--faint)">Creates a Habitus focus session · links block & task · survives reload</p>`;
  }
}

/* ---------- STOPWATCH mode UI ---------- */
function fcSwMs(now){return FC_SW.running?FC_SW.elapsed+(now-FC_SW.startedAt):FC_SW.elapsed;}
/* stopwatch link: {kind,id} — task, block, project, calc, topic, gre, studio */
const FC_SW_KINDS=[["task","Tasks",()=>S.tasks.filter(t=>!t.done)],["block","Planner blocks",()=>S.timelineBlocks.filter(b=>b.date===dayKey())],
  ["project","Research projects",()=>S.projects],["calc","Calculation runs",()=>S.calcRuns.slice(-30)],
  ["topic","Learning topics",()=>S.topics],["gre","GRE problems",()=>S.problems.slice(-30)],
  ["studio","Studio stages",()=>S.studioItems]];
const FC_SW_KIND_ICON={task:UI_I.target,block:UI_I.calendar,project:UI_I.atom,calc:UI_I.flask,topic:UI_I.grad,gre:UI_I.notebook,studio:UI_I.clapper};
function fcSwLinkInfo(){
  const lk=FC_SW.link;if(!lk||!lk.id)return null;
  const k=FC_SW_KINDS.find(x=>x[0]===lk.kind);
  const it=k?byId(k[2](),lk.id):null;
  if(!it)return null;
  return{icon:FC_SW_KIND_ICON[lk.kind]||UI_I.link,title:it.title||it.name||it.code||"Linked item",kind:lk.kind,id:lk.id};
}
function fcSwLinkOptions(){
  const cur=FC_SW.link?FC_SW.link.kind+":"+FC_SW.link.id:"";
  return `<option value="">— Link —</option>`+FC_SW_KINDS.map(([kind,label,fn])=>{
    const items=fn();if(!items.length)return "";
    return `<optgroup label="${label}">${items.map(x=>`<option value="${kind}:${x.id}"${cur===kind+":"+x.id?" selected":""}>${esc(x.title||x.name||x.code||"Untitled")}</option>`).join("")}</optgroup>`;
  }).join("");
}
function fcStopwatchUI(label,sub,ui){
  label.textContent="Stopwatch";
  const li=fcSwLinkInfo();
  sub.innerHTML=`<b>${esc(FC_SW.label||"Untitled activity")}</b>${li?` · ${li.icon} ${esc(li.title)}`:""}`;
  fcPanelInst=fcMountFlip("fcFlipMount",{blinkSep:false},now=>{
    const ms=fcSwMs(now),t=Math.floor(ms/1000),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;
    return h>0?`${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`:`${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
  });
  const msLine=document.createElement("div");msLine.className="mono";msLine.id="fcSwMs";
  msLine.style.cssText="font-size:1.1rem;color:var(--fc-dim)";msLine.setAttribute("aria-live","off");
  document.getElementById("fcFlipMount").after(msLine);
  if(FC_SW.running){const cl=document.createElement("div");cl.className="mono";cl.id="fcCurLap";
    cl.style.cssText="font-size:.95rem;color:var(--fc-dim)";cl.setAttribute("aria-live","off");
    document.getElementById("fcSwMs").after(cl);}
  fcPanelInst.onTick=now=>{const e=document.getElementById("fcSwMs");if(e)e.textContent="."+String(Math.floor(fcSwMs(now)%1000)).padStart(3,"0");
    const cl=document.getElementById("fcCurLap");
    if(cl){const ms=fcSwMs(now),prev=FC_SW.laps.length?FC_SW.laps[FC_SW.laps.length-1].at:0,lap=ms-prev,t=Math.floor(lap/1000);
      cl.textContent=`Lap ${FC_SW.laps.length+1} · ${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}.${String(Math.floor(lap%1000/100))}`;}};
  const lapStats=()=>{
    if(!FC_SW.laps.length)return "";
    const ls=FC_SW.laps.map(l=>l.ms);
    const best=Math.min(...ls),slow=Math.max(...ls),avg=ls.reduce((a,b)=>a+b,0)/ls.length;
    const f=ms=>{const t=Math.floor(ms/1000);return `${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}.${String(Math.floor(ms%1000/100))}`;};
    return `<div class="sub">${UI_I.target} best <b class="mono">${f(best)}</b> · slowest <b class="mono">${f(slow)}</b> · avg <b class="mono">${f(avg)}</b></div>`;
  };
  const lapsHTML=FC_SW.laps.map((l,i)=>{
    const ls=FC_SW.laps.map(x=>x.ms),best=Math.min(...ls),slow=Math.max(...ls);
    const t=Math.floor(l.ms/1000);
    return `<div class="fc-lap${l.ms===best?" best":""}${l.ms===slow&&ls.length>1?" slow":""}"><span><b class="mono">Lap ${i+1}</b> · ${esc(l.title||"—")}</span><span class="mono">${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}.${String(Math.floor(l.ms%1000/100))}</span></div>`;
  }).join("");
  ui.innerHTML=`
    <div class="fc-controls">
      ${!FC_SW.running&&FC_SW.elapsed===0?`<input class="input" id="fcSwLabel" placeholder="Activity label…" value="${esc(FC_SW.label)}" style="max-width:14rem" aria-label="Activity label"/>
      <select class="input" id="fcSwLink" aria-label="Link activity" style="max-width:13rem">${fcSwLinkOptions()}</select>`:""}
      ${!FC_SW.running?`<button class="fc-btn primary" data-action="fc-sw-start">${FC_SW.elapsed>0?FC_I.play+" Resume":FC_I.play+" Start"}</button>`:`<button class="fc-btn" data-action="fc-sw-pause">${FC_I.pause} Pause</button>`}
      ${FC_SW.running||FC_SW.elapsed>0?`<button class="fc-btn" data-action="fc-sw-lap">${FC_I.flag} Lap (L)</button>`:""}
      ${FC_SW.elapsed>0?`<button class="fc-btn" data-action="fc-sw-reset">${FC_I.reset} Reset</button>`:""}
      ${FC_SW.elapsed>0&&!FC_SW.running?`<button class="fc-btn primary" data-action="fc-sw-save">${FC_I.stop} Save as session</button>`:""}
    </div>
    ${FC_SW.running?`<div class="fc-controls"><input class="input" id="fcLapTitle" placeholder="Lap note (e.g. input prep, analysis)…" style="max-width:20rem" aria-label="Lap note"/></div>`:""}
    ${lapStats()}
    ${FC_SW.laps.length?`<div class="fc-laps" role="table" aria-label="Laps">${lapsHTML}</div><button class="fc-btn" data-action="fc-sw-csv">${FC_I.download} Export laps CSV</button>`:""}`;
}
/* ---------- PRESENTATION mode UI ---------- */
function fcPresString(now){
  const p=FC_PRES;
  const el=p.paused?p.pausedAcc:(p.running?p.pausedAcc+(now-p.startedAt):p.pausedAcc);
  const s=Math.floor(el/1000);
  if(p.dir==="down"){
    const rem=Math.max(0,p.total-s);
    const ot=p.finished||s>p.total?(s-p.total):0;
    if(ot>0&&S.clock.presOvertime)return "+"+fmtDur(ot);
    return fmtDur(rem);
  }
  return fmtDur(s);
}
/* warning thresholds in seconds — by time remaining or by percentage of total */
function fcPresWarnSecs(){
  const c=S.clock,total=Math.max(1,FC_PRES.total||1);
  const conv=v=>c.presWarnMode==="pct"?Math.round(total*clamp(0,100,+v||0)/100):clamp(0,1440,+v||0)*60;
  let w1=conv(c.presWarn1),w2=conv(c.presWarn2);
  if(w2>w1)[w1,w2]=[w2,w1]; /* warn1 is the earlier (larger remaining) threshold */
  return{w1,w2};
}
function fcPresWarn(which,remSecs){
  const c=S.clock;
  if(!c.presSilent)FC_Audio.bell(c.volume,which==="final"?660:880,0.9);
  try{if(navigator.vibrate&&c.presVibrate)navigator.vibrate(which==="final"?[200,100,200]:[140]);}catch(e){hwarn("flipclock.fcPresWarn",e);}
  a11yAnnounce(which==="final"?`Final warning. ${a11yDur(remSecs)} remaining.`:`Warning. ${a11yDur(remSecs)} remaining.`);
  toast(which==="final"?"Final warning":"Warning");
}
function fcPresState(now){
  const p=FC_PRES;if(p.dir!=="down")return "ok";
  const el=(p.paused?p.pausedAcc:(p.running?p.pausedAcc+(now-p.startedAt):p.pausedAcc))/1000;
  const rem=p.total-el;
  const{w1,w2}=fcPresWarnSecs();
  if(p.finished||rem<=0)return "over";
  if(rem<=w2)return "danger";
  if(rem<=w1)return "warn";
  return "ok";
}
function fcPresentationUI(label,sub,ui){
  const c=S.clock,p=FC_PRES;
  label.textContent="Presentation timer";
  sub.innerHTML=`<b>${p.dir==="down"?"Count down":"Count up"}</b> · warn at ${c.presWarn1}m / ${c.presWarn2}m`;
  fcPanelInst=fcMountFlip("fcFlipMount",{},now=>fcPresString(now));
  fcPanelInst.onTick=now=>{
    const st=fcPresState(now);
    const fc=document.getElementById("fcPanelClock");
    if(fc)fc.dataset.pstate=st==="ok"?"":st;
  };
  ui.innerHTML=`
    <div class="fc-controls">
      <label class="f" style="margin:0">Length <input class="input mono" id="fcPresMin" type="number" min="1" max="180" value="${Math.round(p.total/60)||20}" style="width:4.5rem" aria-label="Minutes" ${p.running?"disabled":""}/></label>
      <button class="fc-btn" data-action="fc-pres-dir">${p.dir==="down"?"↓ Count down":"↑ Count up"}</button>
      ${!p.running?`<button class="fc-btn primary" data-action="fc-pres-start">${FC_I.play} Start</button>`:`<button class="fc-btn" data-action="fc-pres-pause">${p.paused?FC_I.play+" Resume":FC_I.pause+" Pause"}</button>`}
      ${p.running||p.pausedAcc>0?`<button class="fc-btn" data-action="fc-pres-reset">${FC_I.reset} Reset</button>`:""}
    </div>
    <div class="fc-controls">
      <button class="fc-btn" data-action="fc-pres-warnmode" title="Warning thresholds by time remaining or percent of total">${c.presWarnMode==="pct"?"% By percent":FC_I.timer+" By time left"}</button>
      <label class="f" style="margin:0">Warn 1 <input class="input mono" data-pres="presWarn1" type="number" min="0" max="${c.presWarnMode==="pct"?100:1440}" value="${c.presWarn1}" style="width:4rem" aria-label="First warning ${c.presWarnMode==="pct"?"percent":"minutes"}"/></label>
      <label class="f" style="margin:0">Warn 2 <input class="input mono" data-pres="presWarn2" type="number" min="0" max="${c.presWarnMode==="pct"?100:1440}" value="${c.presWarn2}" style="width:4rem" aria-label="Final warning ${c.presWarnMode==="pct"?"percent":"minutes"}"/></label>
      <button class="fc-btn" data-action="fc-pres-silent">${S.clock.presSilent?FC_I.bell+" Sound on":FC_I.bellOff+" Silent"}</button>
      <button class="fc-btn" data-action="fc-pres-vib" title="Vibrate on warnings (mobile)">${S.clock.presVibrate?FC_I.vibrate+" Vibrate on":FC_I.vibrate+" Vibrate off"}</button>
    </div>
    <p class="sub" style="font-size:.78rem;color:var(--faint)">Space start/pause · F fullscreen · green → amber → red as time runs out</p>
    ${S.presentations.length?`<details style="margin-top:.6rem"><summary class="sub" style="cursor:pointer">${UI_I.scroll} Practice history (${S.presentations.length})</summary>
      <div style="display:flex;flex-direction:column;gap:.3rem;margin-top:.4rem;max-height:180px;overflow:auto">
      ${S.presentations.slice(-8).reverse().map(r=>`<div class="kv"><span class="k">${esc(r.title)} · ${new Date(r.startedAt).toLocaleDateString()}</span><span class="mono">${fmtP(r.actualSeconds||0)} / ${fmtP(r.plannedSeconds||0)}${r.overtimeSeconds?` +${fmtP(r.overtimeSeconds)} over`:""}</span></div>`).join("")}
      </div></details>`:""}`;
}
function fcPresStop(){FC_PRES.running=false;FC_PRES.paused=false;}
function fcAnalyticsHTML(){
  const from=dayKey(addDays(new Date(),-29));
  const ss=S.focusSessions.filter(s=>s.date>=from&&isFocusSession(s));
  if(!ss.length)return `<p class="sub">No focus sessions in the last 30 days yet.</p>`;
  /* exact status filters — never lump non-completed together */
  const byStatus={};for(const s of ss){const st=s.status||(s.completed?"completed":"ended-early");byStatus[st]=(byStatus[st]||0)+1;}
  const doneN=(byStatus["completed"]||0)+(byStatus["completed-with-overtime"]||0)+(byStatus["recovered-and-completed"]||0);
  const comp=Math.round(100*doneN/ss.length);
  const sec=s=>s.actualFocusedSeconds??Math.round((s.minutes||0)*60);
  const totSec=ss.reduce((a,s)=>a+sec(s),0);
  const avgOT=ss.reduce((a,s)=>a+(s.overtimeSeconds??Math.round((s.overtimeMin||0)*60)),0)/ss.length;
  const avgPaused=ss.reduce((a,s)=>a+(s.pausedSeconds??Math.round((s.pausedMin||0)*60)),0)/ss.length;
  const hrs=ss.reduce((a,s)=>a+(+s.distractions||0),0);
  const intPerHr=totSec>0?(hrs/(totSec/3600)).toFixed(1):"0";
  const avgQ=(ss.reduce((a,s)=>a+(+s.quality||0),0)/ss.length).toFixed(1);
  const byHour={};ss.forEach(s=>{if(s.startedAt){const h=new Date(s.startedAt).getHours();byHour[h]=(byHour[h]||0)+sec(s);}});
  const bestH=Object.entries(byHour).sort((a,b)=>b[1]-a[1])[0];
  const byDur={};ss.forEach(s=>{const d=Math.round((s.originalPlannedSeconds??(s.plannedMin||s.minutes||0)*60)/60);byDur[d]=(byDur[d]||0)+1;});
  const bestD=Object.entries(byDur).sort((a,b)=>b[1]-a[1])[0];
  /* break compliance */
  const brks=S.breaks.filter(b=>(b.startedAt||0)>=Date.now()-30*86400000);
  const brkDone=brks.filter(b=>b.status==="completed").length;
  const rows=[
    ["Completion rate",comp+"%",`completed ÷ all focus sessions (30d, n=${ss.length})`],
    ["Completed",byStatus["completed"]||0,"status = completed"],
    ["Completed with overtime",byStatus["completed-with-overtime"]||0,"status = completed-with-overtime"],
    ["Ended early",byStatus["ended-early"]||0,"status = ended-early"],
    ["Cancelled",byStatus["cancelled"]||0,"status = cancelled"],
    ["Interrupted",byStatus["interrupted"]||0,"status = interrupted"],
    ["Avg overtime",(avgOT/60).toFixed(1)+" min","Σ overtimeSeconds ÷ sessions"],
    ["Avg paused",(avgPaused/60).toFixed(1)+" min","Σ pausedSeconds ÷ sessions"],
    ["Focused time",fmtP(totSec),"Σ actualFocusedSeconds (30d)"],
    ["Interruptions / hour",intPerHr,"distractions ÷ focused hours"],
    ["Avg quality",avgQ+" / 5","mean self-rating"],
    ["Most productive",bestH?bestH[0]+":00":"—","hour with most focused seconds"],
    ["Most-used duration",bestD?bestD[0]+" min":"—","mode of originalPlannedSeconds"],
    ["Breaks completed",brks.length?`${brkDone}/${brks.length}`:"No data","break records, 30d"],
  ];
  return `<div class="grid g2">${rows.map(r=>`<div class="kv" title="${esc(r[2]||"")}"><span class="k">${r[0]}</span><span class="mono"><b>${r[1]}</b></span></div>`).join("")}</div>
  <p class="sub" style="color:var(--faint);margin-top:.5rem">Every metric shows its formula on hover. Included: focus sessions (Stopwatch/Calculation/Practice excluded), last 30 days. Excluded: none hidden.</p>`;
}
/* ---------- break timer ---------- */
function fcStartBreak(long,linkedSessionId){
  const mins=long?S.clock.longBreakMin:S.clock.breakMin;
  FC_BREAK.active=true;FC_BREAK.total=mins*60;FC_BREAK.endsAt=Date.now()+mins*60000;
  FC_BREAK.startedAt=Date.now();FC_BREAK.label=long?"Long break":"Break";
  /* break-compliance record: one canonical record per break */
  const rec=meta51({id:uid(),linkedFocusSessionId:linkedSessionId||FC_BREAK.lastSessionId||null,
    type:long?"long":"short",plannedSeconds:mins*60,actualSeconds:0,
    startedAt:Date.now(),endedAt:null,status:"running"});
  FC_BREAK.recId=rec.id;
  commit("break-start",()=>{S.breaks.push(rec);});
  FC_Audio.breakStart(S.clock.volume);
  notifyUser("Break started",`${mins} minute ${FC_BREAK.label.toLowerCase()} — rest well.`,"habitus-break-start");
  a11yAnnounce(`${FC_BREAK.label} started. ${mins} minutes.`);
  toast(`Break time — ${mins} min.`);
  TE.persistSoon();
  fcClockCmdSoon("start-break",{minutes:mins,long:!!long});openClock("countdown");
}
function fcBreakUI(){
  const body=document.getElementById("fcPanelBody");if(!body)return;
  if(fcPanelInst){FC.remove(fcPanelInst);fcPanelInst=null;}
  body.innerHTML=`<div class="flip-clock" id="fcPanelClock" data-fcmode="${fcPanelMode}" ${fcThemeAttrs()}>
    <div id="fcFlipMount"></div>
    <div class="fc-label">Break</div>
    <div class="fc-sub">Rest your eyes. The next session will be better for it.</div>
    <div class="fc-controls"><button class="fc-btn" data-action="fc-break-skip">Skip break →</button></div>
  </div>`;
  fcPanelInst=fcMountFlip("fcFlipMount",{},now=>{
    const s=Math.max(0,Math.ceil((FC_BREAK.endsAt-now)/1000));return fmtDur(s);
  });
}
/* ---------- notifications (explicit opt-in, hidden-page only) ---------- */
function notifyUser(title,body,tag){
  try{
    if(!("Notification" in window))return false;
    if(Notification.permission!=="granted")return false;
    if(!S.clock.notifications)return false;               /* user explicitly enabled */
    if(!document.hidden&&document.hasFocus())return false; /* only when away */
    new Notification(title,{body,tag:tag||"habitus"});
    return true;
  }catch(e){return false;}
}
/* ---------- accessible timer output (sr-only live region) ---------- */
function a11yEnsure(){
  let val=document.getElementById("timerReadableValue");
  if(!val){
    val=document.createElement("div");
    val.id="timerReadableValue";val.className="sr-only";
    val.setAttribute("role","timer");val.setAttribute("aria-live","off");val.setAttribute("aria-atomic","true");
    document.body.appendChild(val);
  }
  let ann=document.getElementById("timerAnnouncements");
  if(!ann){
    ann=document.createElement("div");
    ann.id="timerAnnouncements";ann.className="sr-only";
    ann.setAttribute("role","status");ann.setAttribute("aria-live","polite");ann.setAttribute("aria-atomic","true");
    document.body.appendChild(ann);
  }
  return{val,ann};
}
/* Current accessible value — updated silently (aria-live=off), never announced per second. */
function a11ySetValue(text){
  try{const{val}=a11yEnsure();if(val.textContent!==text)val.textContent=text;}catch(e){hwarn("flipclock.a11ySetValue",e);}
}
/* Announce only key transitions (start/pause/resume/warnings/completion/laps) — never every second. */
function a11yAnnounce(msg){
  try{
    const{ann}=a11yEnsure();
    if(ann.dataset.last===msg)return;
    ann.dataset.last=msg;ann.textContent="";
    const set=()=>{ann.textContent=msg;};
    if(typeof requestAnimationFrame==="function")requestAnimationFrame(set);else set();
  }catch(e){hwarn("flipclock.set",e);}
}
function a11yDur(sec){
  sec=Math.max(0,Math.round(sec));
  const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60,parts=[];
  if(h)parts.push(h+(h===1?" hour":" hours"));
  if(m)parts.push(m+(m===1?" minute":" minutes"));
  if(s||!parts.length)parts.push(s+(s===1?" second":" seconds"));
  return parts.join(" ");
}
/* ---------- wake lock ---------- */
let fcWake=null;
async function fcWakeLock(on){
  try{
    if(on&&S.clock.wakeLock&&"wakeLock" in navigator&&!fcWake){fcWake=await navigator.wakeLock.request("screen");}
    if(!on&&fcWake){await fcWake.release();fcWake=null;}
  }catch(e){fcWake=null;}
}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)return;
  if(S.clock.wakeLock&&(document.getElementById("fcOverlay")||document.getElementById("fcFull")))fcWakeLock(true);
  /* after suspension, animations may have died mid-flight — rebuild every flip instance to the true value */
  try{for(const inst of [...FC.instances]){
    if(!inst.mount.isConnected)continue;
    const str=inst.getString(Date.now());
    inst.clock.build(str);inst._lastStr=str;
  }}catch(e){hwarn("flipclock.fcWakeLock",e);}
  /* day may have changed while the app was in the background — refresh if so */
  try{
    const dk=dayKey();
    if(typeof _lastDayKey!=="undefined"&&dk!==_lastDayKey){
      _lastDayKey=dk;planOnNewDay();render();toast("New day — workspace refreshed");
    }
  }catch(e){hwarn("flipclock.fcWakeLock",e);}
});

/* ---------- fullscreen experience ---------- */
let fcFullInst=null,fcFullIdleT=null,fcFullMode=null,fcBurnT=null,fcFullOpener=null;
function fcFullOpen(mode){
  fcFullClose();
  fcFullOpener=(document.activeElement&&document.activeElement.focus)?document.activeElement:null;
  fcFullMode=mode||fcPanelMode||S.clock.mode||"clock";
  const root=document.createElement("div");
  root.className="fc-full";root.id="fcFull";
  root.innerHTML=`<div class="fc-ambient" aria-hidden="true"></div>
    <div class="fc-top">
      <button class="fc-btn" data-action="fc-full-exit" aria-label="Exit fullscreen">${UI_I.x} Exit</button>
      <button class="fc-btn" data-action="fc-full-mode" aria-label="Switch mode">⇄ Mode</button>
    </div>
    <div class="flip-clock" id="fcFullClock" ${fcThemeAttrs()}>
      <div style="display:flex;align-items:center;justify-content:center">
        <div id="fcFullMount"></div>
        <div class="fc-meridiem" id="fcFullMeridiem" aria-hidden="true"></div>
      </div>
      <div class="fc-title" id="fcFullTitle"></div>
      <div class="fc-link" id="fcFullLink"></div>
    </div>
    <div class="fc-bottom" id="fcFullBottom"></div>`;
  document.body.appendChild(root);
  const el=root;
  if(el.requestFullscreen)el.requestFullscreen().catch(e=>hwarn("flipclock.fcFullOpen",e));
  renderFcFull();
  // burn-in protection: tiny drift, only after 5 idle minutes; any interaction restarts the wait
  let bx=0;
  const doBurn=()=>{bx=(bx+1)%4;const fc=document.getElementById("fcFullClock");
    if(fc)fc.style.transform=`translate(${(bx%2?4:-4)}px,${(bx<2?4:-4)}px)`;};
  const resetBurn=()=>{clearInterval(fcBurnT);fcBurnT=setInterval(doBurn,300000);
    const fc=document.getElementById("fcFullClock");if(fc)fc.style.transform="";};
  const idle=()=>{el.classList.remove("idle");clearTimeout(fcFullIdleT);
    fcFullIdleT=setTimeout(()=>el.classList.add("idle"),3000);resetBurn();};
  ["pointermove","pointerdown","keydown","touchstart"].forEach(ev=>el.addEventListener(ev,idle,{passive:true}));
  idle();
  if(S.clock.wakeLock)fcWakeLock(true);
}
function fcFullClose(){
  if(fcFullInst){FC.remove(fcFullInst);fcFullInst=null;}
  clearTimeout(fcFullIdleT);clearInterval(fcBurnT);fcFullIdleT=fcBurnT=null;
  fcWakeLock(false); /* release immediately */
  const el=document.getElementById("fcFull");if(el)el.remove();
  if(document.fullscreenElement&&document.fullscreenElement.id==="fcFull")document.exitFullscreen().catch(e=>hwarn("flipclock.fcFullClose",e));
  if(fcFullOpener){try{fcFullOpener.focus();}catch(e){hwarn("flipclock.fcFullClose",e);}fcFullOpener=null;} /* keyboard focus back */
}
function fcFullTitle(){
  const m=fcFullMode;
  if(m==="countdown"&&FOCUS){const lk=FOCUS.link||{};const t=lk.taskId?byId(S.tasks,lk.taskId):null;
    return{title:(FOCUS.subject||"Focus")+(FOCUS.overtime?" · overtime":""),link:t?(UI_I.target+" "+t.title):(FOCUS.type||"")};}
  if(m==="clock")return{title:fcDateLine(Date.now()),link:fcTzLabel()};
  if(m==="stopwatch")return{title:FC_SW.label||"Stopwatch",link:""};
  return{title:"Presentation",link:S.clock.presDir==="down"?"count down":"count up"};
}
function renderFcFull(){
  const mount=document.getElementById("fcFullMount");if(!mount)return;
  if(fcFullInst){FC.remove(fcFullInst);fcFullInst=null;}
  const m=fcFullMode,t=fcFullTitle();
  document.getElementById("fcFullTitle").textContent=t.title;
  document.getElementById("fcFullLink").textContent=t.link;
  let getStr,ui="";
  const bottom=document.getElementById("fcFullBottom");
  if(m==="clock"){getStr=now=>fcClockString(now);}
  else if(m==="countdown"){
    if(!FOCUS){fcFullClose();openClock("countdown");return;}
    getStr=now=>fcCountdownString(now);
    ui=`<div class="fc-controls">
      <button class="fc-btn" data-action="f-pause">${FOCUS.paused?FC_I.play+" Resume":FC_I.pause+" Pause"}</button>
      <button class="fc-btn primary" data-action="f-end">${FC_I.stop} Finish</button>
      <button class="fc-btn" data-action="f-dist">${FC_I.zap} Distraction</button></div>`;
  }
  else if(m==="stopwatch"){getStr=now=>{const ms=fcSwMs(now),tt=Math.floor(ms/1000);return `${String(Math.floor(tt/60)).padStart(2,"0")}:${String(tt%60).padStart(2,"0")}`;};
    ui=`<div class="fc-controls">${FC_SW.running?`<button class="fc-btn" data-action="fc-sw-pause">${FC_I.pause} Pause</button>`:`<button class="fc-btn primary" data-action="fc-sw-start">${FC_I.play} Start</button>`}${FC_SW.running?`<button class="fc-btn" data-action="fc-sw-lap">${FC_I.flag} Lap</button>`:""}</div>`;}
  else{getStr=now=>fcPresString(now);
    ui=`<div class="fc-controls">${FC_PRES.running?`<button class="fc-btn" data-action="fc-pres-pause">${FC_PRES.paused?FC_I.play+" Resume":FC_I.pause+" Pause"}</button>`:`<button class="fc-btn primary" data-action="fc-pres-start">${FC_I.play} Start</button>`}</div>`;}
  bottom.innerHTML=ui;
  const fc=new FlipClock(mount,{});
  fcFullInst={mount,clock:fc,getString:getStr,onTick:now=>{const tt=fcFullTitle();
    const te=document.getElementById("fcFullTitle"),le=document.getElementById("fcFullLink");
    if(te&&te.textContent!==tt.title)te.textContent=tt.title;
    if(le&&le.textContent!==tt.link)le.textContent=tt.link;
    if(m==="clock"){const fm=document.getElementById("fcFullMeridiem");
      if(fm){const ap=(S.clock.h12&&fcClockParts(new Date(now)).ap)||"";if(fm.textContent!==ap)fm.textContent=ap;}}},_lastStr:null};
  const first=getStr(Date.now());fc.build(first);fcFullInst._lastStr=first;
  FC.add(fcFullInst);
}
document.addEventListener("fullscreenchange",()=>{
  if(document.fullscreenElement)return;
  fcWakeLock(false); /* release immediately on native exit */
  if(document.getElementById("fcFull")&&!S.clock.keepImmersive)fcFullClose();
});

/* ---------- custom countdown helpers ---------- */
function fcSyncCustom(secs){
  secs=clamp(60,86400,Math.round(secs));
  const h=document.getElementById("fcCustomH"),m=document.getElementById("fcCustomM"),s=document.getElementById("fcCustomS");
  if(h)h.value=Math.floor(secs/3600);
  if(m)m.value=Math.floor(secs%3600/60);
  if(s)s.value=secs%60;
  if(fcPanelInst){try{const str=fmtDur(secs);fcPanelInst.clock.set(str);fcPanelInst._lastStr=str;}catch(e){hwarn("flipclock.fcSyncCustom",e);}}
}
function fcReadCustomSecs(){
  const g=id=>+((document.getElementById(id)||{}).value)||0;
  const h=clamp(0,23,g("fcCustomH")),m=clamp(0,59,g("fcCustomM")),s=clamp(0,59,g("fcCustomS"));
  return h*3600+m*60+s;
}
/* Save stopwatch as one of four distinct record types — never double-counted. */
function fcSwSaveAs(type){
  if(!FC_SW.elapsed&&!FC_SW.laps.length)return;
  const lk=FC_SW.link||{},mins=Math.max(1,Math.round(FC_SW.elapsed/60000));
  const now=Date.now(),startWall=FC_SW.wallStart||(now-FC_SW.elapsed);
  const task=lk.kind==="task"?byId(S.tasks,lk.id):null;
  const linkIds={taskId:lk.kind==="task"?lk.id:null,blockId:lk.kind==="block"?lk.id:null,
    projectId:lk.kind==="project"?lk.id:(task?task.projectId:null),
    calcRunId:lk.kind==="calc"?lk.id:null,topicId:lk.kind==="topic"?lk.id:null,
    problemId:lk.kind==="gre"?lk.id:null,studioId:lk.kind==="studio"?lk.id:null};
  const base={id:uid(),date:dayKey(),subject:FC_SW.label||"Timed activity",minutes:mins,
    distractions:0,quality:3,difficulty:3,energy:3,link:FC_SW.link,...linkIds,
    outcome:`${FC_SW.laps.length} lap(s)`,startedAt:startWall,endedAt:now,
    note:"Saved from stopwatch",status:"completed"};
  Modal.close();
  if(type==="actual"){
    /* Actual Work → write actuals onto the linked block, or an unplanned-work block */
    const d0=new Date(startWall),aS=d0.getHours()*60+d0.getMinutes();
    const d1=new Date(now),aE=d1.getHours()*60+d1.getMinutes();
    let blk=lk.kind==="block"?byId(S.timelineBlocks,lk.id):null;
    commit("sw-actual",()=>{
      if(blk){
        blk.actualStart=aS;blk.actualEnd=aE;blk.status="done";blk.done=true;
        blk.sessionIds=[...(blk.sessionIds||[]),base.id];
        blk.outcome=[blk.outcome||"",`${FC_SW.laps.length} lap(s) via stopwatch`].filter(Boolean).join(" · ");
      }else{
        blk={id:uid(),date:dayKey(),title:base.subject,start:aS,dur:Math.max(5,Math.round((now-startWall)/60000)),
          done:true,status:"done",domain:"Unplanned",taskId:linkIds.taskId,projectId:linkIds.projectId,
          intention:"",buffer:false,actualStart:aS,actualEnd:aE,varianceReason:"unplanned",
          outcome:`${FC_SW.laps.length} lap(s)`,sessionIds:[base.id]};
        S.timelineBlocks.push(blk);
      }
      /* canonical record is the block's actuals alone — no session copy, so nothing double-counts */
    });
    Regions.plannerBlocks();updateMiniScore();
    toast("Recorded as actual work");
  }else{
    const types={focus:"Stopwatch",calc:"Calculation",practice:"Practice"};
    commit("sw-save",()=>{S.focusSessions.push({...base,type:types[type]||"Stopwatch"});});
    Regions.sessions();updateMiniScore();
    toast({focus:"Saved as focus session",calc:"Saved as calculation activity",practice:"Saved as practice session"}[type]||"Saved");
  }
  FC_SW.running=false;FC_SW.elapsed=0;FC_SW.laps=[];FC_SW.label="";FC_SW.link=null;FC_SW.wallStart=0;
  TE.persistSoon();renderFcPanel();
}
/* ---------- world clock selector ---------- */
const FC_CITIES=[["Dhaka","Bangladesh","Asia/Dhaka"],["Kolkata","India","Asia/Kolkata"],["Karachi","Pakistan","Asia/Karachi"],
["Kathmandu","Nepal","Asia/Kathmandu"],["Colombo","Sri Lanka","Asia/Colombo"],["Bangkok","Thailand","Asia/Bangkok"],
["Jakarta","Indonesia","Asia/Jakarta"],["Singapore","Singapore","Asia/Singapore"],["Kuala Lumpur","Malaysia","Asia/Kuala_Lumpur"],
["Manila","Philippines","Asia/Manila"],["Hong Kong","China","Asia/Hong_Kong"],["Shanghai","China","Asia/Shanghai"],
["Taipei","Taiwan","Asia/Taipei"],["Seoul","South Korea","Asia/Seoul"],["Tokyo","Japan","Asia/Tokyo"],
["Dubai","UAE","Asia/Dubai"],["Riyadh","Saudi Arabia","Asia/Riyadh"],["Istanbul","Turkey","Europe/Istanbul"],
["Moscow","Russia","Europe/Moscow"],["Kyiv","Ukraine","Europe/Kyiv"],["Berlin","Germany","Europe/Berlin"],
["Paris","France","Europe/Paris"],["London","UK","Europe/London"],["Madrid","Spain","Europe/Madrid"],
["Rome","Italy","Europe/Rome"],["Amsterdam","Netherlands","Europe/Amsterdam"],["Zurich","Switzerland","Europe/Zurich"],
["Stockholm","Sweden","Europe/Stockholm"],["Athens","Greece","Europe/Athens"],["Cairo","Egypt","Africa/Cairo"],
["Lagos","Nigeria","Africa/Lagos"],["Nairobi","Kenya","Africa/Nairobi"],["Johannesburg","South Africa","Africa/Johannesburg"],
["New York","USA","America/New_York"],["Chicago","USA","America/Chicago"],["Denver","USA","America/Denver"],
["Los Angeles","USA","America/Los_Angeles"],["Toronto","Canada","America/Toronto"],["Vancouver","Canada","America/Vancouver"],
["Mexico City","Mexico","America/Mexico_City"],["São Paulo","Brazil","America/Sao_Paulo"],
["Buenos Aires","Argentina","America/Argentina/Buenos_Aires"],["Lima","Peru","America/Lima"],
["Sydney","Australia","Australia/Sydney"],["Melbourne","Australia","Australia/Melbourne"],
["Auckland","New Zealand","Pacific/Auckland"],["Honolulu","USA","Pacific/Honolulu"],["Anchorage","USA","America/Anchorage"]];
function fcWcList(){
  return (S.clock.worldClocks||[]).map(w=>
    typeof w==="string"?{tz:w,label:w.split("/").pop().replace(/_/g," ")}:{tz:w.tz,label:w.label||w.tz}
  ).filter(w=>w&&w.tz);
}
function fcTzOffset(tz){
  try{
    const now=new Date();
    const mins=Math.round((new Date(now.toLocaleString("en-US",{timeZone:tz}))-new Date(now.toLocaleString("en-US",{timeZone:"UTC"})))/60000);
    const a=Math.abs(mins);
    return `UTC${mins<0?"−":"+"}${String(Math.floor(a/60)).padStart(2,"0")}:${String(a%60).padStart(2,"0")}`;
  }catch(e){return "";}
}
function fcWcTime(tz){
  try{return new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hour12:S.clock.h12,timeZone:tz}).format(new Date());}
  catch(e){return "--:--";}
}
function fcWcRender(q){
  const host=document.getElementById("fcWcResults");if(!host)return;
  const needle=String(q||"").trim().toLowerCase();
  const added=new Set(fcWcList().map(w=>w.tz));
  const hits=FC_CITIES.filter(([city,country,tz])=>!needle||city.toLowerCase().includes(needle)||country.toLowerCase().includes(needle)||tz.toLowerCase().includes(needle)).slice(0,40);
  host.innerHTML=hits.length?hits.map(([city,country,tz])=>{
    const has=added.has(tz);
    return `<div class="row-item"><div class="t"><b>${esc(city)}</b><small>${esc(country)} · ${esc(tz)} · ${fcTzOffset(tz)} · ${fcWcTime(tz)} now</small></div>
      <button class="btn btn-xs ${has?"btn-ghost":"btn-primary"}" data-action="fc-wc-pick" data-v="${esc(tz)}" data-city="${esc(city)}" ${has?"disabled":""}>${has?"✓ Added":"Add"}</button></div>`;
  }).join(""):`<p class="sub">No matches. Try a city, country, or region name.</p>`;
}
function fcWcAdd(){
  openModal("Add world clock","Search by city, country, or timezone.",
    `<input class="input" id="fcWcSearch" placeholder="Search — e.g. Dhaka, Japan, Pacific…" style="width:100%;margin-bottom:.5rem" aria-label="Search cities"/>
     <div id="fcWcResults" style="max-height:44vh;overflow:auto;display:flex;flex-direction:column;gap:.35rem"></div>`,
    null,"","");
  fcWcRender("");
  setTimeout(()=>{const s=document.getElementById("fcWcSearch");if(s)s.focus();},60);
}
/* ---------- flip clock actions ---------- */
function fcRefreshPanel(){renderFcPanel();}
const FC_ACTIONS={
  "fc-open":(el,ds)=>openClock(ds.v||"clock"),
  "calc-open":()=>openCalculator(),
  "fc-close":()=>closeClock(),
  "fc-mode":(el,ds)=>{S.clock.mode=ds.v;fcPanelMode=ds.v;Persist.soon();renderFcPanel();},
  "fc-full":()=>fcFullOpen(),
  "fc-full-exit":()=>{fcFullClose();},
  "fc-full-mode":()=>{const order=["clock","countdown","stopwatch","presentation"];fcFullMode=order[(order.indexOf(fcFullMode)+1)%order.length];renderFcFull();},
  "fc-clock-opt":(el,ds)=>{const k=ds.k;commit("fc-opt",()=>{S.clock[k]=!S.clock[k];});renderFcPanel();},
  "fc-wc-add":()=>fcWcAdd(),
  "fc-wc-pick":(el,ds)=>{
    const tz=ds.v,city=ds.city||tz;
    try{new Intl.DateTimeFormat("en-GB",{timeZone:tz}).format(new Date());}
    catch(e){toast("Unknown timezone");return;}
    commit("fc-wc",()=>{
      S.clock.worldClocks=fcWcList();
      if(!S.clock.worldClocks.some(w=>w.tz===tz))S.clock.worldClocks.push({tz,label:city});
    });
    const q=(document.getElementById("fcWcSearch")||{}).value||"";
    fcWcRender(q);renderFcPanel();
  },
  "fc-wc-del":(el,ds)=>{const i=+ds.i;commit("fc-wc",()=>{const a=fcWcList();a.splice(i,1);S.clock.worldClocks=a;});renderFcPanel();},
  "fc-wc-up":(el,ds)=>{const i=+ds.i;if(i<=0)return;commit("fc-wc",()=>{const a=fcWcList();[a[i-1],a[i]]=[a[i],a[i-1]];S.clock.worldClocks=a;});renderFcPanel();},
  "fc-wc-dn":(el,ds)=>{const i=+ds.i;commit("fc-wc",()=>{const a=fcWcList();if(i<a.length-1)[a[i+1],a[i]]=[a[i],a[i+1]];S.clock.worldClocks=a;});renderFcPanel();},
  "fc-wc-rename":(el,ds)=>{const i=+ds.i,a=fcWcList(),w=a[i];if(!w)return;
    const name=prompt("Label for this clock:",w.label||"");
    if(name===null)return;
    commit("fc-wc",()=>{a[i].label=name.trim()||w.label;S.clock.worldClocks=a;});renderFcPanel();},
  "fc-preset":(el,ds)=>{const secs=clamp(60,86400,+ds.v||1500);
    commit("fc-preset",()=>{S.clock.focusSecs=secs;});fcSyncCustom(secs);},
  "fc-preset-save":()=>{
    const secs=fcReadCustomSecs();
    if(secs<60){toast("Preset needs at least 1 minute.");return;}
    const name=String((document.getElementById("fcPresetName")||{}).value||"").trim()||("Custom "+(S.clock.customPresets.length+1));
    commit("fc-preset-save",()=>{
      S.clock.customPresets=[{name,secs},...S.clock.customPresets.filter(p=>p.name!==name)].slice(0,8);
      S.clock.focusSecs=secs;
    });
    renderFcPanel();toast(`Preset “${name}” saved`);
  },
  "fc-start":()=>{
    let secs=fcReadCustomSecs();
    const et=String((document.getElementById("fcEndTime")||{}).value||"");
    if(et){
      const [eh,em]=et.split(":").map(Number);
      if(Number.isFinite(eh)&&Number.isFinite(em)){
        const end=new Date();end.setHours(eh,em,0,0);
        let diff=Math.round((end.getTime()-Date.now())/1000);
        if(diff<=0)diff+=86400; /* past time → tomorrow */
        secs=diff;
      }
    }
    if(secs<=0){toast("Pick a duration greater than zero.");return;}
    if(secs>86400&&!confirm("That's longer than 24 hours. Start anyway?"))return;
    const subject=String(((document.getElementById("fcSubject")||{}).value)||"").trim()||"Deep work";
    const taskId=((document.getElementById("fcTaskLink")||{}).value)||null;
    const blockId=((document.getElementById("fcBlockLink")||{}).value)||null;
    commit("fc-start",()=>{
      S.clock.focusSecs=secs;
      S.clock.recentDurations=[secs,...(S.clock.recentDurations||[]).filter(x=>x!==secs)].slice(0,6);
    });
    const task=taskId?byId(S.tasks,taskId):null;
    startFocusSession("Focus",subject,secs/60,{taskId,blockId,projectId:task?task.projectId:null});
    closeClock();go("focus");
  },
  "fc-adj":(el,ds)=>fcAdjustFocus(+ds.v),
  "fc-cancel-focus":()=>{if(!FOCUS)return;if(!confirm("Cancel this focus session? It will be recorded as cancelled."))return;
    const f=FOCUS;if(f.timer)clearInterval(f.timer);FOCUS=null;
    try{document.documentElement.classList.remove("focusing");}catch(e){hwarn("flipclock.fcRefreshPanel",e);}
    const rec=buildSessionRecord(f,{status:"cancelled",finished:false});
    commit("cancel-session",()=>{S.focusSessions.push(rec);});
    if(DB.available)DB.putMeta("focus",null).catch(e=>hwarn("flipclock",e));
    document.title="Habitus OS — Research Command Center";
    Regions.sessions();updateMiniScore();
    TE.persistSoon();closeClock();viewFocus();toast("Session recorded as cancelled");},
  "fc-sw-start":()=>{
    const l=document.getElementById("fcSwLabel");if(l&&!FC_SW.label)FC_SW.label=String(l.value||"").trim()||"Untitled activity";
    const s=document.getElementById("fcSwLink");
    if(s&&!FC_SW.link&&s.value){const [kind,...rest]=String(s.value).split(":");FC_SW.link={kind,id:rest.join(":")};}
    FC_SW.running=true;FC_SW.startedAt=Date.now();FC_SW.wallStart=FC_SW.wallStart||Date.now();FC_SW.finished=false;
    FC.rekick();TE.persistSoon();renderFcPanel();
  },
  "fc-sw-pause":()=>{if(!FC_SW.running)return;FC_SW.elapsed+=(Date.now()-FC_SW.startedAt);FC_SW.running=false;FC.rekick();renderFcPanel();},
  "fc-sw-reset":()=>{FC_SW.running=false;FC_SW.elapsed=0;FC_SW.laps=[];FC_SW.label="";FC_SW.link=null;FC_SW.wallStart=0;FC.rekick();TE.persistSoon();renderFcPanel();},
  "fc-sw-lap":()=>{
    const now=Date.now(),ms=fcSwMs(now);
    const prev=FC_SW.laps.length?FC_SW.laps[FC_SW.laps.length-1].at:0;
    const titleEl=document.getElementById("fcLapTitle");
    const title=titleEl?String(titleEl.value||"").trim():"";
    FC_SW.laps.push({ms:ms-prev,at:ms,title,atWall:now});
    a11yAnnounce(`Lap ${FC_SW.laps.length}: ${a11yDur((ms-prev)/1000)}${title?". "+title:""}.`);
    TE.persistSoon();renderFcPanel();
  },
  "fc-sw-csv":()=>{
    const rows=["lap,title,split_ms,total_ms",...FC_SW.laps.map((l,i)=>`${i+1},"${String(l.title||"").replace(/"/g,'""')}",${l.ms},${l.at}`)];
    const blob=new Blob([rows.join("\n")],{type:"text/csv"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="habitus-laps-"+dayKey()+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast("Laps exported");
  },
  "fc-sw-save":()=>{
    if(!FC_SW.elapsed&&!FC_SW.laps.length)return;
    const li=fcSwLinkInfo(),mins=Math.max(1,Math.round(FC_SW.elapsed/60000));
    openModal("Save stopwatch",`${a11yDur(FC_SW.elapsed/1000)} · “${esc(FC_SW.label||"Untitled activity")}”${li?` · ${li.icon} ${esc(li.title)}`:""} · ${FC_SW.laps.length} lap(s)`,
      `<p class="ob-sub2">How should this activity be recorded? It will only be counted once, under the type you choose.</p>
       <div class="grid g2" style="margin-top:.6rem">
         <button class="btn" data-action="fc-sw-save-type" data-v="focus">${UI_I.focus} Focus Session</button>
         <button class="btn" data-action="fc-sw-save-type" data-v="actual">${UI_I.calendar} Actual Work</button>
         <button class="btn" data-action="fc-sw-save-type" data-v="calc">${UI_I.flask} Calculation Activity</button>
         <button class="btn" data-action="fc-sw-save-type" data-v="practice">${UI_I.notebook} Practice Session</button>
       </div>`,null,"","");
  },
  "fc-sw-save-type":(el,ds)=>fcSwSaveAs(ds.v),
  "fc-pres-start":()=>{
    const p=FC_PRES;
    const minEl=document.getElementById("fcPresMin");
    if(!p.running&&p.pausedAcc===0){p.total=Math.max(1,(+((minEl||{}).value)||20))*60;p.dir=S.clock.presDir;}
    p.running=true;p.paused=false;p.startedAt=Date.now();p.finished=false;p._w1=false;p._w2=false;
    TE.kick();TE.persistSoon();renderFcPanel();
  },
  "fc-pres-pause":()=>{const p=FC_PRES;if(!p.running)return;
    if(p.paused){p.paused=false;p.startedAt=Date.now();}else{p.pausedAcc+=(Date.now()-p.startedAt);p.paused=true;}
    renderFcPanel();},
  "fc-pres-reset":()=>{FC_PRES.running=false;FC_PRES.paused=false;FC_PRES.pausedAcc=0;FC_PRES.finished=false;FC_PRES._w1=false;FC_PRES._w2=false;TE.persistSoon();renderFcPanel();},
  "fc-pres-dir":()=>{commit("fc-pres",()=>{S.clock.presDir=S.clock.presDir==="down"?"up":"down";});FC_PRES.dir=S.clock.presDir;renderFcPanel();},
  "fc-pres-silent":()=>{commit("fc-pres",()=>{S.clock.presSilent=!S.clock.presSilent;});renderFcPanel();},
  "fc-pres-vib":()=>{commit("fc-pres",()=>{S.clock.presVibrate=!S.clock.presVibrate;});renderFcPanel();},
  "fc-pres-warnmode":()=>{commit("fc-pres",()=>{S.clock.presWarnMode=S.clock.presWarnMode==="pct"?"time":"pct";});renderFcPanel();},
  "fc-set":(el,ds)=>{const k=ds.k;commit("fc-set",()=>{S.clock[k]=ds.v!==undefined?ds.v:!S.clock[k];});
    const host=document.getElementById("clockSettings");if(host)host.innerHTML=fcSettingsHTML();},
  "fc-set-size":(el,ds)=>{commit("fc-set",()=>{S.clock.cardSize=ds.v;});segSelect(el);},
  "fc-break-skip":()=>{const rec=S.breaks.find(x=>x.id===FC_BREAK.recId);
    if(rec)commit("break-skip",()=>{rec.actualSeconds=Math.max(0,Math.round((Date.now()-(FC_BREAK.startedAt||Date.now()))/1000));
      rec.endedAt=Date.now();rec.status="skipped";rec.updatedAt=Date.now();});
    FC_BREAK.active=false;TE.persistSoon();renderFcPanel();},
  "fc-keep-immersive":()=>{commit("fc-keep",()=>{S.clock.keepImmersive=!S.clock.keepImmersive;});
    const host=document.getElementById("clockSettings");if(host)host.innerHTML=fcSettingsHTML();},
  "fc-notif":async()=>{
    if(!("Notification" in window)){toast("Notifications not supported here");return;}
    if(Notification.permission==="granted"){
      commit("fc-notif",()=>{S.clock.notifications=!S.clock.notifications;});
    }else if(Notification.permission==="denied"){
      toast("Notifications are blocked for this page — allow them in the browser's site settings first.");
      return;
    }else{
      const res=await Notification.requestPermission().catch(()=> "denied");
      commit("fc-notif",()=>{S.clock.notifications=(res==="granted");});
      if(res!=="granted"){toast("Notification permission not granted.");}
    }
    const host=document.getElementById("clockSettings");if(host)host.innerHTML=fcSettingsHTML();
  },
};
/* keyboard shortcuts */
document.addEventListener("keydown",e=>{
  const t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const overlay=document.getElementById("fcOverlay"),full=document.getElementById("fcFull");
  const inClock=!!(overlay||full);
  if(!inClock)return;
  const mode=full?fcFullMode:fcPanelMode;
  const k=e.key;
  const prevent=()=>e.preventDefault();
  if(k===" "){prevent();if(mode==="countdown"&&FOCUS)Actions["f-pause"]();else if(mode==="stopwatch")(FC_SW.running?FC_ACTIONS["fc-sw-pause"]:FC_ACTIONS["fc-sw-start"])();else if(mode==="presentation")(FC_PRES.running?FC_ACTIONS["fc-pres-pause"]:FC_ACTIONS["fc-pres-start"])();}
  else if(k==="f"||k==="F"){prevent();full?fcFullClose():fcFullOpen();}
  else if(k==="r"||k==="R"){if(mode==="stopwatch"&&confirm("Reset the stopwatch?")){prevent();FC_ACTIONS["fc-sw-reset"]();}}
  else if(k==="s"||k==="S"){if(mode==="clock"){prevent();FC_ACTIONS["fc-clock-opt"](null,{k:"seconds"});}}
  else if(k==="d"||k==="D"){if(mode==="clock"){prevent();FC_ACTIONS["fc-clock-opt"](null,{k:"showDate"});}}
  else if(k==="t"||k==="T"){prevent();closeClock();go("settings");setTimeout(()=>{const el=document.getElementById("setAnchor-clock");if(el&&el.scrollIntoView)el.scrollIntoView();},200);}
  else if(k==="m"||k==="M"){prevent();if(full)FC_ACTIONS["fc-full-mode"]();else{const order=["clock","countdown","stopwatch","presentation"];const nx=order[(order.indexOf(fcPanelMode)+1)%order.length];FC_ACTIONS["fc-mode"](null,{v:nx});}}
  else if(k==="l"||k==="L"){if(mode==="stopwatch"){prevent();FC_ACTIONS["fc-sw-lap"]();}}
  else if(k==="+"){if(mode==="countdown"&&FOCUS){prevent();fcAdjustFocus(5);}}
  else if(k==="-"){if(mode==="countdown"&&FOCUS){prevent();fcAdjustFocus(-5);}}
  else if(k==="?"){prevent();fcShortcutHelp();}
  else if(k==="Escape"){if(full)fcFullClose();else closeClock();}
});
function fcShortcutHelp(){
  openModal("Keyboard shortcuts","Flip Clock",
    `<div class="kv"><span class="k mono">Space</span><span>Start / pause / resume</span></div>
     <div class="kv"><span class="k mono">F</span><span>Enter / exit fullscreen</span></div>
     <div class="kv"><span class="k mono">R</span><span>Reset stopwatch (asks first)</span></div>
     <div class="kv"><span class="k mono">S / D</span><span>Toggle seconds / date (clock mode)</span></div>
     <div class="kv"><span class="k mono">T</span><span>Clock settings</span></div>
     <div class="kv"><span class="k mono">M</span><span>Switch clock mode</span></div>
     <div class="kv"><span class="k mono">L</span><span>Record stopwatch lap</span></div>
     <div class="kv"><span class="k mono">+ / −</span><span>Adjust countdown by 5 min</span></div>
     <div class="kv"><span class="k mono">Esc</span><span>Close panel / exit fullscreen</span></div>`,
    ()=>{}, "Done", "⌨");
}
/* focus zero-crossing/overtime now handled centrally by TE.checkFocus */
function fcSettingsHTML(){
  const c=S.clock;
  const myClockNote=`<div class="fc-sub" style="text-align:left;margin-bottom:.9rem">Your flip clock timer is now the Habitus clock. Its theme, card, digits and sound live in the clock's own Settings (gear icon inside the clock). The options below control Habitus session behaviour (breaks, sounds, wake lock).</div>`;
  const themeNames={cockpit:"Research Cockpit",quantum:"Quantum Lab",deepfocus:"Deep Focus",paper:"Paper White",terminal:"Terminal",present:"Presentation",custom:"Custom"};
  const animNames={real:"Realistic Flip",gentle:"Gentle Flip",crossfade:"Crossfade",none:"No Animation"};
  return myClockNote+`
  <div class="grid g2">
    <div>
      <label class="f">Theme</label><div class="chips" role="group" aria-label="Clock theme">${FC_THEMES.map(t=>`<button class="chip ${c.theme===t?"sel":""}" data-action="fc-set" data-k="theme" data-v="${t}" aria-pressed="${c.theme===t}">${themeNames[t]}</button>`).join("")}</div>
      ${c.theme==="custom"?`<div class="field-row" style="margin-top:.5rem">
        <div><label class="f">Card <input type="color" data-fccol="customCard" value="${esc(c.customCard)}" aria-label="Card color"/></label></div>
        <div><label class="f">Digits <input type="color" data-fccol="customDigit" value="${esc(c.customDigit)}" aria-label="Digit color"/></label></div>
        <div><label class="f">Background <input type="color" data-fccol="customBg" value="${esc(c.customBg)}" aria-label="Background color"/></label></div>
        <div><label class="f">Accent <input type="color" data-fccol="customAccent" value="${esc(c.customAccent)}" aria-label="Accent color"/></label></div></div>`:""}
      <div style="margin-top:.8rem"><label class="f">Animation</label><div class="chips" role="group" aria-label="Flip animation">${FC_ANIMS.map(a=>`<button class="chip ${c.anim===a?"sel":""}" data-action="fc-set" data-k="anim" data-v="${a}" aria-pressed="${c.anim===a}">${animNames[a]}</button>`).join("")}</div></div>
      <div style="margin-top:.8rem"><label class="f">Card size</label><div class="seg" role="group" aria-label="Card size">${[["sm","Compact"],["md","Standard"],["lg","Large"]].map(o=>`<button data-action="fc-set-size" data-v="${o[0]}" class="${c.cardSize===o[0]?"sel":""}" aria-pressed="${c.cardSize===o[0]}">${o[1]}</button>`).join("")}</div></div>
    </div>
    <div>
      <label class="f">Format</label><div class="chips" role="group" aria-label="Clock format">
        <button class="chip ${c.h12?"sel":""}" data-action="fc-set" data-k="h12" aria-pressed="${c.h12}">12-hour</button>
        <button class="chip ${c.seconds?"sel":""}" data-action="fc-set" data-k="seconds" aria-pressed="${c.seconds}">Seconds</button>
        <button class="chip ${c.showDate?"sel":""}" data-action="fc-set" data-k="showDate" aria-pressed="${c.showDate}">Date</button>
        <button class="chip ${c.tzLabel?"sel":""}" data-action="fc-set" data-k="tzLabel" aria-pressed="${c.tzLabel}">Timezone</button>
      </div>
      <div style="margin-top:.8rem"><label class="f">Sound</label><div class="chips" role="group" aria-label="Clock sounds">
        <button class="chip ${c.flipSound?"sel":""}" data-action="fc-set" data-k="flipSound" aria-pressed="${c.flipSound}">Flip</button>
        <button class="chip ${c.tickSound?"sel":""}" data-action="fc-set" data-k="tickSound" aria-pressed="${c.tickSound}">Tick</button>
        <button class="chip ${c.chime?"sel":""}" data-action="fc-set" data-k="chime" aria-pressed="${c.chime}">Hourly chime</button>
      </div>
      <label class="f" for="fcVol" style="margin-top:.5rem">Volume</label><div class="slider-row"><input type="range" id="fcVol" data-fcvol min="0" max="100" value="${Math.round(c.volume*100)}"/><output class="mono" id="fcVolOut">${Math.round(c.volume*100)}%</output></div>
      <p class="hint">Sounds are off by default and never autoplay.</p>
      <div style="margin-top:.8rem"><label class="f">Notifications</label>
        <p class="hint" style="margin:.2rem 0 .5rem">Get a system notification when a focus session, break or presentation timer finishes — only when this tab is hidden or inactive, so it never interrupts you.</p>
        <div class="chips" role="group" aria-label="Notifications">
          <button class="chip ${c.notifications?"sel":""}" data-action="fc-notif" aria-pressed="${c.notifications}">${c.notifications?"Enabled":"Enable notifications"}</button>
        </div>
        <p class="hint" id="fcNotifState" style="margin-top:.3rem">${("Notification" in window)?("Permission: "+Notification.permission):"Notifications not supported in this browser."}</p>
      </div>
      <div style="margin-top:.8rem"><label class="f">Immersive view</label>
        <p class="hint" style="margin:.2rem 0 .5rem">Pressing Esc exits native fullscreen and closes the immersive overlay. Enable this to keep the overlay open instead.</p>
        <div class="chips" role="group" aria-label="Keep immersive view">
          <button class="chip ${c.keepImmersive?"sel":""}" data-action="fc-keep-immersive" aria-pressed="${c.keepImmersive}">${c.keepImmersive?"Keep immersive view on Esc":"Close overlay on Esc"}</button>
        </div>
      </div></div>
      <label class="checkline"><input type="checkbox" data-fcchk="wakeLock" ${c.wakeLock?"checked":""}/> Keep screen awake in clock (where supported)</label>
    </div>
  </div>
  <div class="grid g2" style="margin-top:.8rem">
    <div>
      <h3 style="font-size:.85rem;margin-bottom:.4rem">Focus countdown</h3>
      <div class="field-row">
        <div><label class="f">Default (min) <input class="input mono" data-fcnum="focusPreset" type="number" min="5" max="480" value="${c.focusPreset}"/></label></div>
        <div><label class="f">Break (min) <input class="input mono" data-fcnum="breakMin" type="number" min="1" max="60" value="${c.breakMin}"/></label></div>
      </div>
      <div class="field-row">
        <div><label class="f">Long break (min) <input class="input mono" data-fcnum="longBreakMin" type="number" min="5" max="90" value="${c.longBreakMin}"/></label></div>
        <div><label class="f">Sessions → long break <input class="input mono" data-fcnum="sessionsBeforeLong" type="number" min="2" max="12" value="${c.sessionsBeforeLong}"/></label></div>
      </div>
      <label class="checkline"><input type="checkbox" data-fcchk="overtime" ${c.overtime?"checked":""}/> Count up overtime after zero</label>
      <label class="checkline"><input type="checkbox" data-fcchk="breakAfter" ${c.breakAfter?"checked":""}/> Offer a break after each session</label>
    </div>
    <div>
      <h3 style="font-size:.85rem;margin-bottom:.4rem">Presentation</h3>
      <div class="field-row">
        <div><label class="f">Warn at (min) <input class="input mono" data-fcnum="presWarn1" type="number" min="1" max="60" value="${c.presWarn1}"/></label></div>
        <div><label class="f">Final warn (min) <input class="input mono" data-fcnum="presWarn2" type="number" min="0" max="60" value="${c.presWarn2}"/></label></div>
      </div>
      <label class="checkline"><input type="checkbox" data-fcchk="presOvertime" ${c.presOvertime?"checked":""}/> Show overtime</label>
      <label class="checkline"><input type="checkbox" data-fcchk="presSilent" ${c.presSilent?"checked":""}/> Silent mode</label>
    </div>
  </div>`;
}
