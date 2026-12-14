/* ================================================================
   Connections — how the parts of your work relate (v5.10.0).
   A tab of Insights. Everything here is a pattern in your own history,
   never a cause and never a grade. Sources behind each card:
   - Connections map: personal correlations as in Exist; monitoring progress
     helps goals (Harkin et al. 2016, Psychological Bulletin).
   - Best hours: time-of-day / chronotype "synchrony" effects (2023 review),
     energy schedules (RISE).
   - Weekday rhythm: day-of-week averages (Exist, RescueTime).
   - Estimate check: planning fallacy (Buehler, Griffin & Ross 1994);
     reference-class forecasting from your own past tasks.
   - Habit bounce-back: one missed day did not hurt habit forming
     (Lally et al. 2010); "never miss twice" (Atomic Habits).
   - Progress and mood: the progress principle (Amabile & Kramer).
   - Interruptions: interrupted work is faster but more stressful
     (Mark, Gudith & Klocke 2008).
   - Deep-work scoreboard: lead measures (Deep Work, 4DX).
   - Time vs goals: track the behaviour and the outcome (Harkin et al.).
   Rules: links need 14+ paired days, |rho| >= .3 and a shuffle test p < .05.
================================================================ */
const CN_MIN_PAIRS=14;
function cnMean(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:null;}
function cnMedian(a){
  if(!a.length)return null;
  const s=a.slice().sort((x,y)=>x-y),m=Math.floor(s.length/2);
  return s.length%2?s[m]:(s[m-1]+s[m])/2;
}
function cnRanks(a){
  /* average ranks, so ties share a rank */
  const idx=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=new Array(a.length);
  for(let i=0;i<idx.length;){
    let j=i;while(j+1<idx.length&&idx[j+1][0]===idx[i][0])j++;
    const avg=(i+j)/2+1;for(let k=i;k<=j;k++)r[idx[k][1]]=avg;i=j+1;
  }
  return r;
}
function cnPearson(x,y){
  const n=x.length;if(n<3)return null;
  const mx=cnMean(x),my=cnMean(y);let sxy=0,sxx=0,syy=0;
  for(let i=0;i<n;i++){const dx=x[i]-mx,dy=y[i]-my;sxy+=dx*dy;sxx+=dx*dx;syy+=dy*dy;}
  if(!sxx||!syy)return null;
  return sxy/Math.sqrt(sxx*syy);
}
function cnSpearman(x,y){return cnPearson(cnRanks(x),cnRanks(y));}
function cnCorrP(x,y,iters,seed){
  /* seeded shuffle test on the rank correlation (two-sided) */
  const rx=cnRanks(x),ry=cnRanks(y),obs=Math.abs(cnPearson(rx,ry)||0);
  let s=(seed||24681357)>>>0;
  const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  const n=iters||1000;let hits=0;
  for(let i=0;i<n;i++){
    const c=ry.slice();
    for(let j=c.length-1;j>0;j--){const m=Math.floor(rnd()*(j+1));const t=c[j];c[j]=c[m];c[m]=t;}
    if(Math.abs(cnPearson(rx,c)||0)>=obs)hits++;
  }
  return (hits+1)/(n+1);
}
/* ---------- daily rows ---------- */
function cnRows(days){
  /* today is still under way, so it would read as a light day: leave it out */
  const today=dayKey(),rows=insSeries(days||90).filter(r=>r.date<today);
  for(const r of rows){
    const sess=S.focusSessions.filter(s=>s.date===r.date&&isFocusSession(s));
    const dist=sess.reduce((a,s)=>a+(+s.distractions||0),0);
    r.distPerHour=r.focusMin>=30?dist/(r.focusMin/60):null;
    const rated=sess.filter(s=>+s.quality>0),en=sess.filter(s=>+s.energy>0);
    r.sessQuality=rated.length?cnMean(rated.map(s=>+s.quality)):null;
    r.energy=en.length?cnMean(en.map(s=>+s.energy)):null;
    const planned=S.timelineBlocks.filter(b=>b.date===r.date&&!b.logged&&!b.buffer);
    r.planDone=planned.length?planned.filter(b=>b.done).length/planned.length:null;
    r.deepMin=sess.filter(s=>(+s.minutes||0)>=50).reduce((a,s)=>a+(+s.minutes||0),0);
    const hl=S.highlights&&S.highlights[r.date];
    r.progress=!!(S.tasks.some(t=>t.mustWin&&t.done&&t.doneDate===r.date)||(hl&&hl.done));
  }
  return rows;
}
const CN_METRICS=[
  {id:"focusMin",label:"focus time",more:"more focus time"},
  {id:"quality",label:"focus quality score",more:"a higher focus quality score"},
  {id:"sessQuality",label:"session ratings",more:"better-rated sessions"},
  {id:"energy",label:"session energy",more:"more energy in sessions"},
  {id:"distPerHour",label:"distractions per hour",more:"more distractions per hour"},
  {id:"habitsDone",label:"habits done",more:"more habits done"},
  {id:"tasksDone",label:"tasks finished",more:"more tasks finished"},
  {id:"planDone",label:"share of planned blocks done",more:"more of your plan done"},
  {id:"mood",label:"mood",more:"a better mood"},
  {id:"sleepH",label:"sleep",more:"more sleep"}];
/* pairs that are linked by how they are counted, not by how your days go */
const CN_SKIP=new Set(["focusMin|quality","quality|distPerHour","quality|planDone"]);
function cnLinks(rows,opts){
  const o=opts||{},out=[];
  const minPairs=o.minPairs||CN_MIN_PAIRS,minRho=o.minRho||0.3,alpha=o.alpha||0.05;
  for(let i=0;i<CN_METRICS.length;i++)for(let j=i+1;j<CN_METRICS.length;j++){
    const A=CN_METRICS[i],B=CN_METRICS[j];
    if(CN_SKIP.has(A.id+"|"+B.id)||CN_SKIP.has(B.id+"|"+A.id))continue;
    const x=[],y=[];
    for(const r of rows){const a=r[A.id],b=r[B.id];if(a==null||b==null||Number.isNaN(+a)||Number.isNaN(+b))continue;x.push(+a);y.push(+b);}
    if(x.length<minPairs)continue;
    const rho=cnSpearman(x,y);
    if(rho==null||Math.abs(rho)<minRho)continue;
    const p=cnCorrP(x,y,o.iters||1000,97531+i*31+j);
    if(p>=alpha)continue;
    out.push({a:A,b:B,rho,p,n:x.length});
  }
  return out.sort((u,v)=>Math.abs(v.rho)-Math.abs(u.rho));
}
function cnStrength(rho){const a=Math.abs(rho);return a>=0.5?"strong":"moderate";}
function cnLinkText(l){
  return `On days with ${l.a.more}, your ${l.b.label} tends to be ${l.rho>0?"higher":"lower"}.`;
}
/* ---------- progress and mood ---------- */
function cnProgressMood(rows){
  const withP=rows.filter(r=>r.mood!=null&&r.progress).map(r=>r.mood);
  const without=rows.filter(r=>r.mood!=null&&!r.progress).map(r=>r.mood);
  if(withP.length<5||without.length<5)return {ready:false,nWith:withP.length,nWithout:without.length};
  return {ready:true,with:cnMean(withP),without:cnMean(without),nWith:withP.length,nWithout:without.length};
}
/* ---------- interruptions ---------- */
function cnInterruptions(days){
  const from=dayKey(addDays(new Date(),-((days||90)-1)));
  const sess=S.focusSessions.filter(s=>s.date>=from&&isFocusSession(s)&&(+s.minutes||0)>=10);
  const groups=[["None",s=>!(+s.distractions)],["1–2",s=>+s.distractions>=1&&+s.distractions<=2],["3 or more",s=>+s.distractions>=3]];
  return groups.map(([label,f])=>{
    const g=sess.filter(f),q=g.filter(s=>+s.quality>0).map(s=>+s.quality),e=g.filter(s=>+s.energy>0).map(s=>+s.energy);
    return {label,n:g.length,quality:q.length>=3?cnMean(q):null,energy:e.length>=3?cnMean(e):null,
      avgMin:g.length?cnMean(g.map(s=>+s.minutes||0)):null};
  });
}
/* ---------- best hours ---------- */
const CN_SLOTS=[["Early morning",5,8],["Morning",8,11],["Midday",11,14],["Afternoon",14,17],["Evening",17,20],["Night",20,24],["Late night",0,5]];
function cnSlotOf(h){return CN_SLOTS.findIndex(([,a,b])=>h>=a&&h<b);}
function cnHours(days){
  const from=dayKey(addDays(new Date(),-((days||60)-1)));
  const slots=CN_SLOTS.map(([label,a,b])=>({label,from:a,to:b,min:0,n:0,q:[],e:[],dist:0}));
  for(const s of S.focusSessions){
    if(s.date<from||!isFocusSession(s)||!(+s.startedAt>0))continue;
    const i=cnSlotOf(new Date(+s.startedAt).getHours());if(i<0)continue;
    const sl=slots[i];sl.min+=+s.minutes||0;sl.n++;sl.dist+=+s.distractions||0;
    if(+s.quality>0)sl.q.push(+s.quality);if(+s.energy>0)sl.e.push(+s.energy);
  }
  for(const sl of slots){sl.quality=sl.q.length?cnMean(sl.q):null;sl.energy=sl.e.length?cnMean(sl.e):null;
    sl.distPerHour=sl.min?sl.dist/(sl.min/60):null;}
  const eligible=slots.filter(sl=>sl.n>=5);
  let peak=null;
  if(eligible.length>=2){
    /* best average session rating; minutes break ties. With no ratings, most minutes. */
    const rated=eligible.filter(sl=>sl.quality!=null);
    peak=(rated.length>=2?rated:eligible).slice().sort((a,b)=>
      ((b.quality||0)-(a.quality||0))||(b.min-a.min))[0];
  }
  return {slots,peak,total:slots.reduce((a,s)=>a+s.n,0)};
}
function cnHourLabel(h){const x=h%12||12;return x+(h<12||h===24?" AM":" PM");}
/* ---------- weekday rhythm ---------- */
const CN_DOW=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function cnWeekdays(rows){
  const by=CN_DOW.map(d=>({day:d,n:0,focus:[],tasks:[],habits:[],mood:[]}));
  for(const r of rows){
    if(r.restDay)continue;
    const w=by[(parseD(r.date).getDay()+6)%7];w.n++;
    w.focus.push(r.focusMin);w.tasks.push(r.tasksDone);w.habits.push(r.habitsDone);if(r.mood!=null)w.mood.push(r.mood);
  }
  return by.map(w=>({day:w.day,n:w.n,focus:w.n?cnMean(w.focus):null,tasks:w.n?cnMean(w.tasks):null,
    habits:w.n?cnMean(w.habits):null,mood:w.mood.length>=2?cnMean(w.mood):null}));
}
/* ---------- estimate check ---------- */
function cnTaskActual(t){
  if(t.actualMin!=null&&+t.actualMin>0)return +t.actualMin;
  const m=S.focusSessions.filter(s=>s.taskId===t.id&&isFocusSession(s)).reduce((a,s)=>a+(+s.minutes||0),0);
  return m>0?m:null;
}
function cnEstimates(days){
  const from=dayKey(addDays(new Date(),-((days||90)-1)));
  const tasks=[];
  for(const t of S.tasks){
    if(!t.done||!t.doneDate||t.doneDate<from)continue;
    const est=parseFloat(t.estimated);if(!(est>0))continue;
    const act=cnTaskActual(t);if(!act)continue;
    tasks.push({est,act,ratio:act/est});
  }
  const byDom={};
  for(const b of S.timelineBlocks){
    if(b.date<from||!b.done||b.logged||b.buffer||b.actualStart==null||b.actualEnd==null||!(+b.dur>0))continue;
    const act=(+b.actualEnd)-(+b.actualStart);if(!(act>0))continue;
    const k=b.domain||"General";(byDom[k]=byDom[k]||[]).push(act/(+b.dur));
  }
  const areas=Object.entries(byDom).filter(([,v])=>v.length>=3)
    .map(([k,v])=>({area:k,n:v.length,ratio:cnMedian(v)})).sort((a,b)=>b.ratio-a.ratio);
  const taskRatio=tasks.length>=5?cnMedian(tasks.map(t=>t.ratio)):null;
  return {nTasks:tasks.length,taskRatio,onTime:tasks.length?tasks.filter(t=>t.ratio<=1.1).length/tasks.length:null,areas};
}
function cnRatioText(r){
  if(r==null)return "—";
  if(r>=0.9&&r<=1.1)return "about right";
  return `${r.toFixed(1)}× your estimate`;
}
/* ---------- habit bounce-back ---------- */
function cnHabits(days){
  const n=days||60,today=dayKey(),out=[];
  for(const h of S.habits){
    const hist=h.history||{},keys=Object.keys(hist).filter(k=>hist[k]).sort();
    if(!keys.length)continue;
    const start=keys[0];let eligible=0,done=0,misses=0,bounced=0,run=0,longestGap=0;
    for(let i=n;i>=1;i--){
      const k=dayKey(addDays(new Date(),-i));
      if(k<start||k>=today||isRestDay(k))continue;
      eligible++;
      if(hist[k]){done++;run=0;continue;}
      run++;longestGap=Math.max(longestGap,run);
      /* the next day that is not a rest day decides if you came back */
      let nk=dayKey(addDays(parseD(k),1)),guard=0;
      while(isRestDay(nk)&&guard++<14)nk=dayKey(addDays(parseD(nk),1));
      if(nk>=today)continue; /* too early to tell */
      misses++;if(hist[nk])bounced++;
    }
    if(eligible<7)continue;
    out.push({name:h.name||h.title||"Habit",icon:h.icon||"",consistency:done/eligible,eligible,done,
      misses,bounced,bounceRate:misses?bounced/misses:null,longestGap});
  }
  return out.sort((a,b)=>b.consistency-a.consistency);
}
/* ---------- deep-work scoreboard ---------- */
function cnScoreboard(weeks){
  const w=weeks||12,today=dayKey(),mon=wkMonday(today),target=Math.max(0,+S.deepWorkTarget||0),out=[];
  for(let i=w-1;i>=0;i--){
    const start=dayKey(addDays(parseD(mon),-7*i));
    const days=Array.from({length:7},(_,j)=>dayKey(addDays(parseD(start),j))).filter(k=>k<=today);
    const deep=S.focusSessions.filter(s=>days.includes(s.date)&&isFocusSession(s)&&(+s.minutes||0)>=50)
      .reduce((a,s)=>a+(+s.minutes||0),0);
    const workDays=days.filter(k=>!isRestDay(k)).length;
    out.push({start,deepMin:deep,targetMin:target*workDays,partial:days.length<7});
  }
  return out;
}
/* ---------- time vs goals ---------- */
function cnGoalTime(days){
  const from=dayKey(addDays(new Date(),-((days||90)-1)));
  const projGoal=id=>{const p=id?byId(S.projects,id):null;return p&&p.goalId?p.goalId:null;};
  const mins={},projMins={};let linked=0,total=0;
  for(const s of S.focusSessions){
    if(s.date<from||!isFocusSession(s))continue;
    const m=+s.minutes||0;total+=m;
    const t=s.taskId?byId(S.tasks,s.taskId):null,b=s.blockId?byId(S.timelineBlocks,s.blockId):null;
    const pid=s.projectId||(t&&t.projectId)||(b&&b.projectId)||null;
    const gid=s.goalId||(t&&t.goalId)||projGoal(pid);
    if(gid&&byId(S.goals,gid)){mins[gid]=(mins[gid]||0)+m;linked+=m;}
    else if(pid&&byId(S.projects,pid)){projMins[pid]=(projMins[pid]||0)+m;linked+=m;}
  }
  const rows=[];
  for(const g of S.goals){if(g.done||g.status==="done")continue;
    rows.push({kind:"goal",title:g.title,min:mins[g.id]||0,progress:+g.progress||0});}
  for(const [pid,m] of Object.entries(projMins)){const p=byId(S.projects,pid);
    rows.push({kind:"project",title:p.title,min:m,progress:+p.progress||0});}
  rows.sort((a,b)=>b.min-a.min);
  return {rows:rows.slice(0,8),linked,total,share:total?linked/total:null};
}
/* ---------- view ----------
   Design: one colour language across the tab.
   - amounts: the accent gradient used by every Insights bar
   - "move together" links: --accent2 with an up arrow; "move apart": --warn
     with a down arrow (a blue/amber pair that stays apart for colour-blind
     eyes, and every link also says it in words)
   - your best slot, day or week: --good plus a "Best" or check label
   - targets and 1x reference lines: dashed --text at low opacity
   Motion: bars and columns grow with transform only (cheap to draw),
   staggered by --i; numbers count up; cards rise in. All of it is switched
   off by the app's Reduced/None motion setting and the OS setting. */
const CN_ICON={map:UI_I.sparkle,mood:UI_I.star,interrupt:UI_I.zap,hours:UI_I.clock,week:UI_I.calendar,
  estimate:UI_I.timer,habit:UI_I.repeat,board:UI_I.target,goals:UI_I.rocket};
const CN_ARROW={up:uiIco('<path d="M12 19V5"/><path d="m5.5 11.5 6.5-6.5 6.5 6.5"/>',14),
  down:uiIco('<path d="M12 5v14"/><path d="m5.5 12.5 6.5 6.5 6.5-6.5"/>',14)};
function cnFmtH(min){const h=min/60;return h>=10?Math.round(h)+"h":h.toFixed(1)+"h";}
function cnPct(x){return x==null?"—":Math.round(x*100)+"%";}
function cnBar(label,v,max,right,opt){
  const o=opt||{},w=max?Math.round(Math.max(0,Math.min(1,v/max))*100):0;
  return `<div class="cn-row${o.tone?" "+o.tone:""}" style="--i:${o.i||0}"><span class="cn-lab">${label}</span>
    <span class="cn-track">${o.ref!=null?`<em class="cn-ref" style="left:${o.ref}%" aria-hidden="true"></em>`:""}<i class="cn-fill" style="width:${w}%"></i></span>
    <b class="mono">${right}</b></div>`;
}
function cnEmpty(text){return `<div class="cn-empty"><span aria-hidden="true">${UI_I.info}</span><p>${text}</p></div>`;}
function cnBadge(text,tone){return `<span class="cn-badge ${tone||""}">${text}</span>`;}
function cnMapHTML(rows,links){
  if(rows.length<CN_MIN_PAIRS)return cnEmpty(`Links need at least ${CN_MIN_PAIRS} tracked days; you have ${rows.length} so far. This fills in on its own.`);
  if(!links.length)return cnEmpty("No steady links yet. That's normal: a link shows only when two parts of your days move together again and again.");
  return `<ul class="cn-links">${links.slice(0,8).map((l,i)=>{const dir=l.rho>0?"up":"down";
    return `<li class="cn-link ${dir}" style="--i:${i}"><span class="cn-arrow" aria-hidden="true">${CN_ARROW[dir]}</span>
    <div class="cn-link-body"><b>${esc(cnLinkText(l))}</b>
      <span class="cn-link-meta"><span class="cn-meter" role="img" aria-label="${cnStrength(l.rho)} link"><i style="width:${Math.round(Math.abs(l.rho)*100)}%"></i></span>
      ${cnStrength(l.rho)} · ${l.n} days · ρ ${l.rho.toFixed(2)}</span></div></li>`;}).join("")}</ul>
    <div class="cn-key"><span class="up">${CN_ARROW.up} move together</span><span class="down">${CN_ARROW.down} move apart</span></div>`;
}
function cnProgressHTML(rows){
  const p=cnProgressMood(rows);
  if(!p.ready)return cnEmpty(`Needs a mood on 5+ days when you finished a must-win or highlight, and 5+ days when you didn't (now ${p.nWith} and ${p.nWithout}).`);
  const diff=p.with-p.without;
  return `<div class="cn-big"><b class="mono" data-count="${Math.abs(diff).toFixed(1)}" data-dec="1">${Math.abs(diff).toFixed(1)}</b>
      <span>${Math.abs(diff)<0.2?"points: about the same mood either way":`mood points ${diff>0?"higher":"lower"} on progress days`}</span></div>
    ${cnBar("Progress days",p.with,5,p.with.toFixed(1)+" / 5",{i:0,tone:diff>=0.2?"best":""})}
    ${cnBar("Other days",p.without,5,p.without.toFixed(1)+" / 5",{i:1,tone:"muted"})}
    <p class="cn-note">A progress day is one where you finished a must-win task or your daily highlight. ${p.nWith} vs ${p.nWithout} days.</p>`;
}
function cnInterruptHTML(){
  const g=cnInterruptions(90);
  if(g.filter(x=>x.quality!=null).length<2)return cnEmpty("Needs 3+ rated sessions in at least two groups: no distractions, 1–2, and 3 or more.");
  const a=g[0],c=g[2],best=g.filter(x=>x.quality!=null).reduce((m,x)=>x.quality>m.quality?x:m);
  const note=a.quality!=null&&c.quality!=null&&a.quality-c.quality>=0.3
    ?`Sessions with no distractions rate ${(a.quality-c.quality).toFixed(1)} points higher than those with 3 or more.`
    :"Distractions don't seem to change how you rate your sessions much.";
  return `<p class="cn-cap">Average session rating, by distractions in the session</p>
    ${g.filter(x=>x.n).map((x,i)=>cnBar(x.label+`<small>${x.n} sessions</small>`,x.quality||0,5,x.quality==null?"—":x.quality.toFixed(1)+" / 5",{i,tone:x===best?"best":""})).join("")}
    <p class="cn-note">${note}${a.energy!=null&&c.energy!=null?` Energy after them: ${a.energy.toFixed(1)} vs ${c.energy.toFixed(1)} out of 5.`:""}</p>`;
}
const CN_SHORT=["Early","Morning","Midday","Afternoon","Evening","Night","Late"];
function cnHoursHTML(h){
  if(h.total<10)return cnEmpty(`Needs 10+ timed focus sessions in the last 60 days (now ${h.total}).`);
  const order=[6,0,1,2,3,4,5],max=Math.max(1,...h.slots.map(s=>s.min));
  const cols=order.map((i,k)=>{const s=h.slots[i],peak=s===h.peak,pct=Math.round(s.min/max*100);
    return `<div class="cn-col${peak?" best":""}${s.n?"":" none"}" style="--i:${k}" title="${s.label} ${cnHourLabel(s.from)}–${cnHourLabel(s.to)}: ${cnFmtH(s.min)}, ${s.n} sessions${s.quality!=null?`, rated ${s.quality.toFixed(1)} of 5`:""}">
      <span class="cn-colv mono">${s.n?cnFmtH(s.min):""}</span>
      <span class="cn-colbar"><i style="height:${Math.max(s.n?4:0,pct)}%"></i></span>
      <small>${CN_SHORT[i]}</small><small class="cn-star">${s.quality!=null?"★ "+s.quality.toFixed(1):"&nbsp;"}</small></div>`;}).join("");
  return `<div class="cn-cols cn-cols-7" role="img" aria-label="Focus time by part of the day${h.peak?`; best window ${h.peak.label}`:""}">${cols}</div>
    <p class="cn-note">${h.peak?`Your best-rated window is <b>${esc(h.peak.label.toLowerCase())}</b>, ${cnHourLabel(h.peak.from)} to ${cnHourLabel(h.peak.to)}. It may suit your hardest work.`
      :"Once two parts of the day have 5+ sessions each, your best window shows here."} ★ is the average session rating.</p>`;
}
function cnWeekdayHTML(rows){
  const w=cnWeekdays(rows);
  if(w.filter(x=>x.n>=2).length<5)return cnEmpty("Needs about two weeks of tracked days.");
  const cols=[["focus","Focus",v=>cnFmtH(v)],["tasks","Tasks",v=>v.toFixed(1)],["habits","Habits",v=>v.toFixed(1)],["mood","Mood",v=>v.toFixed(1)]];
  const stats={};
  for(const [k] of cols){const v=w.filter(x=>x[k]!=null&&x.n>=2).map(x=>x[k]);
    stats[k]={max:v.length?Math.max(...v):0,min:v.length?Math.min(...v):0};}
  const cell=(x,k,f,i)=>{const v=x[k];if(v==null||x.n<2)return `<span class="cn-cell empty">—</span>`;
    const st=stats[k],t=st.max>st.min?(v-st.min)/(st.max-st.min):1,best=v===st.max&&st.max>st.min;
    return `<span class="cn-cell${best?" best":""}" style="--v:${(0.12+t*0.88).toFixed(2)};--i:${i}" title="${x.day} ${k}: ${f(v)}${best?" (your strongest)":""}">${f(v)}</span>`;};
  return `<div class="cn-heat" role="table" aria-label="Average by weekday">
    <span class="cn-hh" role="columnheader"></span>${cols.map(c=>`<span class="cn-hh" role="columnheader">${c[1]}</span>`).join("")}
    ${w.map((x,r)=>`<span class="cn-hd" role="rowheader">${x.day}</span>${cols.map((c,j)=>cell(x,c[0],c[2],r+j)).join("")}`).join("")}</div>
    <p class="cn-note">Daily averages with rest days left out. Deeper colour means a higher value for that column; the outlined cell is your strongest day.</p>`;
}
function cnEstimateHTML(e){
  if(e.taskRatio==null&&!e.areas.length)return cnEmpty("Add a time estimate to tasks, or finish planned blocks with their actual times, and this shows how long things really take you.");
  const max=Math.max(2,...e.areas.map(a=>a.ratio)),ref=Math.round(1/max*100);
  const head=e.taskRatio!=null?`<div class="cn-big"><b class="mono"><span data-count="${e.taskRatio.toFixed(1)}" data-dec="1">${e.taskRatio.toFixed(1)}</span>×</b>
    <span>${e.taskRatio>=0.9&&e.taskRatio<=1.1?"your tasks take about what you estimate":"how long tasks take, against your estimate"} · middle of ${e.nTasks} tasks, ${cnPct(e.onTime)} on time</span></div>`:"";
  return `${head}
    ${e.areas.length?`<p class="cn-cap">Planned blocks: actual ÷ planned time, by area</p>${e.areas.slice(0,6).map((a,i)=>cnBar(esc(a.area)+`<small>${a.n} blocks</small>`,a.ratio,max,a.ratio.toFixed(1)+"×",{i,ref,tone:a.ratio>1.25?"warn":""})).join("")}
      <div class="cn-key"><span class="ref">1× = as planned</span></div>`:""}
    <p class="cn-note">${e.taskRatio!=null&&e.taskRatio>1.1?`When you plan, try multiplying your first guess by ${e.taskRatio.toFixed(1)}.`:"Most people guess short; your own history is the best guide."}</p>`;
}
function cnHabitHTML(hs){
  if(!hs.length)return cnEmpty("Shows once a habit has a week of history.");
  return `<ul class="cn-habits">${hs.slice(0,8).map((h,i)=>`<li style="--i:${i}" class="${h.consistency>=0.8?"best":""}">
    <span class="cn-hname">${esc(h.icon)} ${esc(h.name)}</span>
    <span class="cn-track"><i class="cn-fill" style="width:${Math.round(h.consistency*100)}%"></i></span>
    <b class="mono">${cnPct(h.consistency)}</b>
    <span class="cn-bounce">${h.misses?`back next day <b>${h.bounced}/${h.misses}</b>`:"no misses"}</span></li>`).join("")}</ul>
    <p class="cn-note">Consistency over the last 60 days, rest days left out. Missing one day doesn't undo a habit; coming back the next day is what counts.</p>`;
}
function cnScoreboardHTML(wk){
  const max=Math.max(60,...wk.map(w=>Math.max(w.deepMin,w.targetMin)));
  const hit=w=>w.targetMin&&w.deepMin>=w.targetMin;
  const full=wk.filter(w=>!w.partial),hits=full.filter(hit).length;
  const cols=wk.map((w,i)=>{const h=Math.round(w.deepMin/max*100),t=w.targetMin?Math.round(w.targetMin/max*100):null;
    return `<div class="cn-col${hit(w)?" best":""}${w.partial?" partial":""}" style="--i:${i}" title="Week of ${fmtD(w.start)}: ${cnFmtH(w.deepMin)} deep work${w.targetMin?`, target ${cnFmtH(w.targetMin)}`:""}${w.partial?" (this week so far)":""}">
      <span class="cn-colv mono">${hit(w)?"✓":w.deepMin?cnFmtH(w.deepMin):""}</span>
      <span class="cn-colbar"><i style="height:${Math.max(w.deepMin?3:0,h)}%"></i>${t!=null?`<em style="bottom:${t}%"></em>`:""}</span>
      <small>${i===wk.length-1?"Now":fmtD(w.start)}</small></div>`;}).join("");
  return `<div class="cn-cols cn-cols-12" role="img" aria-label="Deep work hours for the last 12 weeks; target met in ${hits} of ${full.length} full weeks">${cols}</div>
    <div class="cn-key"><span class="amt">Deep work (sessions of 50+ min)</span>${S.deepWorkTarget?`<span class="ref">Target: ${S.deepWorkTarget} min a working day</span><span class="good">✓ target met</span>`:""}</div>
    <p class="cn-note">${full.length&&S.deepWorkTarget?`You reached the target in ${hits} of the last ${full.length} full weeks. `:""}Deep hours are a lead measure: something you control today that moves your bigger results.</p>`;
}
function cnGoalsHTML(g){
  if(!g.rows.length)return cnEmpty("Link focus sessions to a task, project or goal, and this shows where your hours go next to each goal's progress.");
  const max=Math.max(60,...g.rows.map(r=>r.min));
  return `${g.rows.map((r,i)=>cnBar(`${esc(r.title)}<small>${r.kind} · ${Math.round(r.progress)}% done</small>`,r.min,max,cnFmtH(r.min),{i})).join("")}
    <p class="cn-note">Focus hours in the last 90 days.${g.share==null?"":` ${cnPct(g.share)} of your focus time is linked to a goal or project.`} A goal with progress but few hours, or many hours and little progress, may be worth a look in your weekly review.</p>`;
}
function cnHeroHTML(links,hours,wk,est){
  const now=wk[wk.length-1],dh=now?now.deepMin/60:0;
  const tile=(k,v,sub,i)=>`<div class="stat-tile cn-tile" style="--i:${i}"><span class="k">${k}</span><b>${v}</b><small>${sub}</small></div>`;
  return `<div class="stat-tiles cn-hero">
    ${tile("Steady links",`<span data-count="${links.length}">${links.length}</span>`,links.length?"between parts of your days":"none clear yet",0)}
    ${tile("Best window",hours.peak?esc(hours.peak.label):"—",hours.peak?`${cnHourLabel(hours.peak.from)}–${cnHourLabel(hours.peak.to)}`:"needs more timed sessions",1)}
    ${tile("Deep work",`<span data-count="${dh.toFixed(1)}" data-dec="1">${dh.toFixed(1)}</span>h`,now&&now.targetMin?`this week · target ${cnFmtH(now.targetMin)}`:"this week",2)}
    ${tile("Tasks take",est.taskRatio!=null?`<span data-count="${est.taskRatio.toFixed(1)}" data-dec="1">${est.taskRatio.toFixed(1)}</span>×`:"—",est.taskRatio!=null?"your estimate":"add estimates to tasks",3)}
  </div>`;
}
function viewConnections(){
  const rows=cnRows(90),links=cnLinks(rows),hours=cnHours(60),wk=cnScoreboard(12),est=cnEstimates(90);
  let n=0;
  const card=(icon,title,sub,body,cls)=>`<section class="card cn-card${cls?" "+cls:""}" style="--c:${n++}" aria-label="${title}">
    <div class="cn-head"><span class="cn-ico" aria-hidden="true">${icon}</span><h3>${title}</h3>${sub?`<span class="sub">${sub}</span>`:""}</div>${body}</section>`;
  setHTML("#view",`${viewHead(`Connec<span class="grad">tions</span>`,"How the parts of your work relate, from your own days. Best read once a week.")}
    ${typeof insTabsHTML==="function"?insTabsHTML():""}
    <div class="cn-page">
    ${cnHeroHTML(links,hours,wk,est)}
    ${card(CN_ICON.map,"What moves together","last 90 days",cnMapHTML(rows,links),"cn-wide")}
    <div class="cn-grid">
      ${card(CN_ICON.hours,"Your best hours","by session start · 60 days",cnHoursHTML(hours))}
      ${card(CN_ICON.week,"Weekday rhythm","last 90 days",cnWeekdayHTML(rows))}
      ${card(CN_ICON.mood,"Progress and mood","last 90 days",cnProgressHTML(rows))}
      ${card(CN_ICON.interrupt,"Interruptions","last 90 days",cnInterruptHTML())}
      ${card(CN_ICON.estimate,"Estimate check","last 90 days",cnEstimateHTML(est))}
      ${card(CN_ICON.habit,"Habit bounce-back","last 60 days",cnHabitHTML(cnHabits(60)))}
    </div>
    ${card(CN_ICON.board,"Deep-work scoreboard","last 12 weeks",cnScoreboardHTML(wk),"cn-wide")}
    ${card(CN_ICON.goals,"Time and goals","last 90 days",cnGoalsHTML(cnGoalTime(90)),"cn-wide")}
    <details class="card ins-how cn-card" style="--c:${n++}"><summary>How this is worked out</summary>
      <p class="sub">A link is shown only when two measures were both logged on ${CN_MIN_PAIRS}+ days, they move together clearly (rank correlation of 0.3 or more), and shuffling the days rarely gives a link that strong (under 5% of shuffles). Pairs that share a formula, like focus time and the focus quality score, are left out. Estimates use the middle value, so one odd task doesn't skew it.</p>
      <p class="sub">These are patterns in your own history, not causes and not a grade. A slow week is information, not a failure: people who treat setbacks kindly tend to come back more motivated.</p></details>
    </div>`);
}
VIEWS.connections=()=>viewConnections();
