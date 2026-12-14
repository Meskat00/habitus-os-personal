/* ================================================================
   Insights — patterns in your focus, focus quality, weekly summary
   (v5.8.0, Features 4-5; v5.8.1 fixes). Plain-language patterns, never causes.
   Focus quality formula (0-100, only when >=30 focus minutes):
     deep share 40  (minutes in sessions >=50 min / total)
     distractions 25 (fewer per focus hour is better; 0/hr=full, 4+/hr=0)
     fragmentation 15 (avg session length; 50+ min=full, <=10=0)
     plan adherence 20 (planned blocks done / planned; points are
       redistributed over the other three when nothing was planned)
================================================================ */
function insSleepMin(blocks){
  /* logged sleep blocks -> minutes per wake-up day; a block crossing
     midnight adds both halves to the wake day */
  const out={};
  for(const b of blocks||[]){
    if(!b||!b.logged||!/sleep|slept|nap/i.test(b.title||""))continue;
    const s=+b.start||0,d=+b.dur||0;if(!d)continue;
    const end=s+d;
    const wake=end>1440?dayKey(addDays(parseD(b.date),1)):b.date;
    out[wake]=(out[wake]||0)+d;
  }
  return out;
}
function insFirstDay(){
  /* the first day with anything tracked; days before it are not "zero" days */
  let first=null;
  const see=k=>{if(typeof k==="string"&&k&&(!first||k<first))first=k;};
  for(const s of S.focusSessions)see(s.date);
  for(const b of S.timelineBlocks)see(b.date);
  for(const j of S.journalEntries)see(j.date);
  for(const t of S.tasks)if(t.done)see(t.doneDate);
  for(const h of S.habits)for(const k in (h.history||{}))if(h.history[k])see(k);
  return first;
}
function insSeries(days,keepEmpty){
  /* one row per day, oldest first; unless keepEmpty, it starts at the
     first tracked day so untracked days don't count as zero-focus days */
  const n=days||90,today=dayKey(),sleep=insSleepMin(S.timelineBlocks),rows=[];
  const from=keepEmpty?null:insFirstDay();
  if(!keepEmpty&&!from)return rows;
  for(let i=n-1;i>=0;i--){
    const k=dayKey(addDays(new Date(),-i));if(k>today||(from&&k<from))continue;
    const sess=S.focusSessions.filter(s=>s.date===k&&isFocusSession(s));
    const focusMin=sess.reduce((a,s)=>a+(+s.minutes||0),0);
    const first=sess.filter(s=>+s.startedAt>0).sort((a,b)=>a.startedAt-b.startedAt)[0];
    const j=S.journalEntries.find(x=>x.date===k);
    rows.push({date:k,focusMin,quality:fqScore(k),
      tasksDone:S.tasks.filter(t=>t.done&&t.doneDate===k).length,
      habitsDone:S.habits.filter(h=>h.history&&h.history[k]).length,
      mood:j&&j.mood?+j.mood:null,
      sleepH:sleep[k]!=null?sleep[k]/60:null,
      exercised:S.habits.some(h=>/exercise|gym|run|walk|workout/i.test(h.title||h.name||"")&&h.history&&h.history[k])||
        S.timelineBlocks.some(b=>b.date===k&&b.logged&&/exercise|gym|run|walk|workout/i.test(b.title||"")),
      earlyStart:first?new Date(first.startedAt).getHours()<9:null,
      restDay:isRestDay(k)});
  }
  return rows;
}
function insAvg(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:0;}
function insCompare(a,b){
  if(a.length<7||b.length<7)return null;
  const ma=insAvg(a),mb=insAvg(b);
  if(!mb)return null;
  return {a:ma,b:mb,na:a.length,nb:b.length,rel:(ma-mb)/mb};
}
function insPermTest(a,b,iters,seed){
  /* seeded shuffle test: how often random splits beat the real gap */
  let s=(seed||123456789)>>>0;
  const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  const all=a.concat(b),obs=Math.abs(insAvg(a)-insAvg(b));
  let hits=0;const n=iters||2000;
  for(let i=0;i<n;i++){
    const c=all.slice();
    for(let j=c.length-1;j>0;j--){const m=Math.floor(rnd()*(j+1));const t=c[j];c[j]=c[m];c[m]=t;}
    if(Math.abs(insAvg(c.slice(0,a.length))-insAvg(c.slice(a.length)))>=obs)hits++;
  }
  return (hits+1)/(n+1);
}
function insPatterns(rows){
  const defs=[
    {id:"sleep",label:"after 7+ hours of sleep",other:"after less sleep",
     pick:r=>r.sleepH==null?null:r.sleepH>=7},
    {id:"exercise",label:"on days you exercise",other:"on days you don't",
     pick:r=>r.exercised},
    {id:"mood",label:"on good-mood days",other:"on low-mood days",
     pick:r=>r.mood==null?null:r.mood>=4?true:r.mood<=2?false:null},
    {id:"early",label:"when you start before 9",other:"when you start later",
     pick:r=>r.earlyStart},
    {id:"prev",label:"the day after a big focus day (6+ hours)",other:"after lighter days",
     pick:(r,i)=>i===0?null:rows[i-1].focusMin>=360}];
  const out=[];
  for(const d of defs){
    const A=[],B=[];
    rows.forEach((r,i)=>{const p=d.pick(r,i);if(p===true)A.push(r.focusMin);else if(p===false)B.push(r.focusMin);});
    const c=insCompare(A,B);
    if(!c||Math.abs(c.rel)<0.15)continue;
    if(insPermTest(A,B,2000,987654321)>=0.1)continue;
    out.push({...d,...c});
  }
  return out.sort((x,y)=>Math.abs(y.rel)-Math.abs(x.rel)).slice(0,5);
}
function fqScore(date){
  const sess=S.focusSessions.filter(s=>s.date===date&&isFocusSession(s));
  const total=sess.reduce((a,s)=>a+(+s.minutes||0),0);
  if(total<30)return null;
  const deep=sess.filter(s=>(+s.minutes||0)>=50).reduce((a,s)=>a+(+s.minutes||0),0);
  const dist=sess.reduce((a,s)=>a+(+s.distractions||0),0);
  const perHour=dist/(total/60);
  const avgLen=total/Math.max(1,sess.length);
  const planned=S.timelineBlocks.filter(b=>b.date===date&&!b.logged&&!b.buffer);
  const parts=[
    [40,deep/total],
    [25,Math.max(0,1-perHour/4)],
    [15,Math.max(0,Math.min(1,(avgLen-10)/40))]];
  if(planned.length)parts.push([20,planned.filter(b=>b.done).length/planned.length]);
  const max=parts.reduce((a,p)=>a+p[0],0);
  return Math.round(parts.reduce((a,p)=>a+p[0]*p[1],0)/max*100);
}
function fqLabel(q){return q==null?"—":q<40?"Scattered":q<70?"Fair":q<85?"Good":"Deep";}
function wkMonday(k){
  const d=parseD(k),dow=(d.getDay()+6)%7;
  return dayKey(addDays(d,-dow));
}
function wkSummary(weekStart){
  const days=Array.from({length:7},(_,i)=>dayKey(addDays(parseD(weekStart),i)));
  const prev=Array.from({length:7},(_,i)=>dayKey(addDays(parseD(weekStart),i-7)));
  const mins=ds=>S.focusSessions.filter(s=>ds.includes(s.date)&&isFocusSession(s))
    .reduce((a,s)=>a+(+s.minutes||0),0);
  const today=dayKey();
  const elapsed=Math.max(1,days.filter(k=>k<=today).length),partial=elapsed<7;
  /* a week in progress is compared with the same days of last week */
  const cur=mins(days),before=mins(prev.slice(0,elapsed));
  const byDom={};
  for(const s of S.focusSessions){
    if(!days.includes(s.date)||!isFocusSession(s))continue;
    const b=s.blockId?byId(S.timelineBlocks,s.blockId):null;
    const dom=(b&&b.domain)||s.subject||"General";
    byDom[dom]=(byDom[dom]||0)+(+s.minutes||0);
  }
  const doms=Object.entries(byDom).sort((a,b)=>b[1]-a[1]);
  const top=doms.slice(0,6),rest=doms.slice(6).reduce((a,d)=>a+d[1],0);
  if(rest)top.push(["Other",rest]);
  const qs=days.map(fqScore).filter(q=>q!=null);
  const perDay=days.map(k=>({date:k,min:mins([k])}));
  const slipped={};
  for(const b of S.timelineBlocks){
    if(!days.includes(b.date)||b.logged||b.buffer||b.done)continue;
    if(b.date>today||(b.date===today&&(+b.start||0)+(+b.dur||0)>nowMinutes()))continue; /* not over yet */
    const key=b.domain||"General";slipped[key]=(slipped[key]||0)+1;
  }
  const slipTop=Object.entries(slipped).sort((a,b)=>b[1]-a[1])[0]||null;
  const wp=S.weeklyPlan||{};
  const mitList=wp.weekKey===weekStart?(wp.mits||[]).filter(m=>m&&m.text):[];
  return {weekStart,days,elapsed,partial,focusMin:cur,prevMin:before,
    changePct:before?Math.round((cur-before)/before*100):null,
    domains:top,
    mits:mitList.filter(m=>m.done).length,mitsSet:mitList.length,
    mustWins:S.tasks.filter(t=>t.mustWin&&t.done&&days.includes(t.doneDate)).length,
    highlights:days.filter(k=>S.highlights&&S.highlights[k]&&S.highlights[k].done).length,
    avgQuality:qs.length?Math.round(insAvg(qs)):null,
    bestDay:perDay.sort((a,b)=>b.min-a.min)[0],
    slipped:slipTop?{domain:slipTop[0],count:slipTop[1]}:null};
}
function wkVs(w){return w.partial?"the same point last week":"last week";}
function wkPlural(n,word){return `${n} ${word}${n===1?"":"s"}`;}
function wkText(w){
  const lines=[`My week in review (${fmtD(w.days[0])} – ${fmtD(w.days[6])}${w.partial?", so far":""})`,
    `Focus: ${(w.focusMin/60).toFixed(1)} hours`+(w.changePct==null?"":` (${w.changePct>=0?"+":""}${w.changePct}% vs ${wkVs(w)})`)];
  if(w.domains.length)lines.push("By area: "+w.domains.map(d=>`${d[0]} ${(d[1]/60).toFixed(1)}h`).join(", "));
  lines.push((w.mitsSet?`Weekly MITs done: ${w.mits} of ${w.mitsSet}`:`Must-win tasks done: ${w.mustWins}`)+
    ` · Highlights done: ${w.highlights} of ${wkPlural(w.elapsed,"day")}`);
  if(w.avgQuality!=null)lines.push(`Average focus quality: ${w.avgQuality} (${fqLabel(w.avgQuality)})`);
  if(w.bestDay&&w.bestDay.min)lines.push(`Best day: ${fmtD(w.bestDay.date)} (${(w.bestDay.min/60).toFixed(1)}h)`);
  if(w.slipped)lines.push(`Most slipped: ${w.slipped.domain} (${wkPlural(w.slipped.count,"planned block")} not done)`);
  return lines.join("\n");
}
let insShowTable=false;
function insBars(p){
  const max=Math.max(p.a,p.b,1);
  const bar=(v,lab)=>`<div class="ins-bar-row"><span>${lab}</span><span class="ins-bar"><i style="width:${Math.round(v/max*100)}%"></i></span><b>${Math.round(v)} min</b></div>`;
  return bar(p.a,"with")+bar(p.b,"without");
}
function insQualityChart(){
  const rows=insSeries(30,true),n=rows.length;
  const qs=rows.map(r=>r.quality).filter(q=>q!=null);
  if(!qs.length)return `<p class="sub">No day in the last 30 had 30+ focus minutes yet, so there is nothing to chart.</p>`;
  /* draw at the card's real width so labels stay readable on a phone */
  const vw=(document.querySelector("#view")||{}).clientWidth||700;
  const W=Math.round(Math.min(900,Math.max(300,vw-64))),H=W<480?200:230,L=34,R=W<480?42:52,T=12,B=30;
  /* quality is a 0-100 score; the axis starts a little under the lowest day so the line uses the space */
  const lo=Math.max(0,Math.min(40,Math.floor((Math.min(...qs)-10)/10)*10)),hi=100;
  const x=i=>L+(n<2?0:i*(W-L-R)/(n-1)),y=q=>T+(hi-q)/(hi-lo)*(H-T-B);
  const segs=[];let cur=[];
  rows.forEach((r,i)=>{if(r.quality==null){if(cur.length)segs.push(cur);cur=[];}else cur.push([x(i),y(r.quality)]);});
  if(cur.length)segs.push(cur);
  const pl=(pts,cls)=>pts.length>1?`<polyline points="${pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")}" class="${cls}"/>`:"";
  const avgPts=rows.map((r,i)=>{const w=rows.slice(Math.max(0,i-6),i+1).map(z=>z.quality).filter(q=>q!=null);
    return w.length&&r.quality!=null?[x(i),y(insAvg(w))]:null;});
  const avgSegs=[];let a=[];
  avgPts.forEach(p=>{if(!p){if(a.length)avgSegs.push(a);a=[];}else a.push(p);});
  if(a.length)avgSegs.push(a);
  const bands=[[40,"Fair"],[70,"Good"],[85,"Deep"]].filter(b=>b[0]>lo);
  const ticks=[lo,...bands.map(b=>b[0]),hi];
  const grid=ticks.map(t=>`<line x1="${L}" y1="${y(t).toFixed(1)}" x2="${W-R}" y2="${y(t).toFixed(1)}" class="${t===lo?"ins-axis":"ins-grid"}"/>
    <text x="${L-6}" y="${(y(t)+4).toFixed(1)}" text-anchor="end" class="ins-tick">${t}</text>`).join("");
  const bandLabels=bands.map(b=>`<text x="${W-R+6}" y="${(y(b[0])+4).toFixed(1)}" class="ins-band">${b[1]}</text>`).join("");
  const xl=[];for(let i=n-1;i>=0;i-=W<480?14:7)xl.unshift(i);
  const dates=xl.map(i=>`<text x="${x(i).toFixed(1)}" y="${H-8}" text-anchor="${i===n-1?"end":i===xl[0]&&x(i)-L<24?"start":"middle"}" class="ins-tick">${i===n-1?"Today":fmtD(rows[i].date)}</text>`).join("");
  const dots=rows.map((r,i)=>r.quality==null?"":`<g class="ins-dot"><circle cx="${x(i).toFixed(1)}" cy="${y(r.quality).toFixed(1)}" r="9" class="ins-hit"/>
    <circle cx="${x(i).toFixed(1)}" cy="${y(r.quality).toFixed(1)}" r="4"/><title>${fmtD(r.date)}: ${r.quality} · ${fqLabel(r.quality)} (${r.focusMin} min focus)</title></g>`).join("");
  return `<svg class="ins-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Focus quality for the last 30 days, between ${Math.min(...qs)} and ${Math.max(...qs)}">
    ${grid}${bandLabels}${dates}
    ${segs.map(sg=>pl(sg,"ins-line")).join("")}${avgSegs.map(sg=>pl(sg,"ins-avg")).join("")}${dots}</svg>
    <div class="ins-legend"><span><i class="ins-k-line"></i>Daily score</span><span><i class="ins-k-avg"></i>7-day average</span><span class="sub">Gaps are days under 30 focus minutes. Hover a dot for the day.</span></div>`;
}
function wkCardHTML(compact,weekStart){
  const w=wkSummary(weekStart||wkMonday(dayKey()));
  const pat=compact?null:insPatterns(insSeries(90))[0];
  const tile=(k,v,sub,c)=>`<div class="pva-stat${c?" "+c:""}"><span class="k">${k}</span><b class="mono">${v}</b><span class="s">${sub}</span></div>`;
  const ch=w.changePct;
  const focusSub=ch==null?(w.partial?"Nothing logged by now last week":"Nothing logged last week")
    :`${ch>=0?"↑":"↓"} ${Math.abs(ch)}% vs ${w.partial?"same point last week":"last week"}`;
  const best=w.bestDay&&w.bestDay.min?w.bestDay:null;
  return `<div class="card ins-week"><div class="plan-col-head"><h3>Your week in review</h3>
    <span class="sub">${fmtD(w.days[0])} – ${fmtD(w.days[6])}${w.partial?` · ${wkPlural(w.elapsed,"day")} so far`:""}</span></div>
    <div class="pva-stats ins-stats">
      ${tile("Focus",`${(w.focusMin/60).toFixed(1)}h`,focusSub)}
      ${w.mitsSet?tile("Weekly MITs",`${w.mits} of ${w.mitsSet}`,"most important things")
        :tile("Must-wins done",String(w.mustWins),w.partial?"this week so far":"this week")}
      ${tile("Highlights",`${w.highlights} of ${w.elapsed}`,w.partial?"days so far":"days")}
      ${tile("Focus quality",w.avgQuality==null?"—":String(w.avgQuality),w.avgQuality==null?"needs a 30+ min day":fqLabel(w.avgQuality)+" on average")}
      ${tile("Best day",best?fmtD(best.date):"—",best?`${(best.min/60).toFixed(1)}h focus`:"no focus yet")}
    </div>
    ${w.domains.length?`<div class="ins-doms">${w.domains.map(d=>`<div class="ins-bar-row"><span>${esc(d[0])}</span><span class="ins-bar"><i style="width:${Math.round(d[1]/Math.max(1,w.domains[0][1])*100)}%;background:${d[0]==="Other"?"var(--faint)":dColor(d[0])[1]}"></i></span><b>${(d[1]/60).toFixed(1)}h</b></div>`).join("")}</div>`:""}
    ${w.slipped?`<p class="sub">Most slipped: ${esc(w.slipped.domain)} (${wkPlural(w.slipped.count,"planned block")} not done).</p>`:""}
    ${pat?`<p class="sub">Pattern to notice: you focus about ${Math.abs(Math.round(pat.rel*100))}% ${pat.rel>0?"more":"less"} ${esc(pat.label)}.</p>`:""}
    <div style="margin-top:.6rem"><button class="btn btn-ghost btn-sm" data-action="wk-copy" data-week="${w.weekStart}">Copy as text</button></div></div>`;
}
function insOverworkHTML(){
  const until=S.insDismiss&&S.insDismiss.overwork;
  if(until&&until>=dayKey())return "";
  const rows=insSeries(7),last6=rows.slice(0,6);
  const noRest=last6.length===6&&last6.every(r=>!r.restDay);
  const qs=rows.map(r=>r.quality).filter(q=>q!=null);
  const falling=qs.length>=3&&qs[qs.length-1]<qs[qs.length-2]&&qs[qs.length-2]<qs[qs.length-3];
  const huge=rows.some(r=>r.focusMin>=600);
  if(!((noRest&&falling)||huge))return "";
  const tomorrow=dayKey(addDays(new Date(),1));
  return `<div class="card ins-warn" role="note"><div class="plan-col-head"><h3>A gentle note</h3></div>
    <p class="sub">${huge?"You had a 10+ hour focus day this week.":"Six days without a rest day, and focus quality is slipping."} Rest is part of the work — consider making tomorrow a rest day.</p>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.5rem">
      <button class="btn btn-sm" data-action="ins-rest" data-v="${tomorrow}">${isRestDay(tomorrow)?"Tomorrow is a rest day ✓":"Make tomorrow a rest day"}</button>
      <button class="btn btn-ghost btn-sm" data-action="ins-dismiss">Not now</button></div></div>`;
}
function fqTodayHTML(){
  /* small tile for the Today side column */
  const q=fqScore(dayKey());
  return `<div class="card ins-today"><div class="plan-col-head"><h3>Focus quality</h3>
    <button class="btn btn-ghost btn-xs" data-action="ins-go" data-route="insights">Patterns →</button></div>
    ${q==null?`<p class="sub">Appears after 30+ focus minutes today.</p>`
      :`<div class="ins-today-v"><b class="mono">${q}</b><span>${fqLabel(q)}</span></div>
      <div class="ins-meter" role="img" aria-label="Focus quality ${q} of 100, ${fqLabel(q)}"><i style="width:${q}%"></i></div>`}</div>`;
}
function fqTodayNotesHTML(){
  /* full-width notes above the Today grid: overwork, and the week just ending or ended */
  const now=new Date(),dow=now.getDay(),h=now.getHours();
  const showWeek=(dow===0&&h>=17)||(dow===1&&h<12);
  const lastWeek=dow===1?dayKey(addDays(parseD(wkMonday(dayKey())),-7)):wkMonday(dayKey());
  return insOverworkHTML()+(showWeek?wkCardHTML(true,lastWeek):"");
}
function viewInsights(){
  const rows=insSeries(90);
  const span=rows.length<90?`since you started tracking (${rows.length} days)`:"last 90 days";
  const withFocus=rows.filter(r=>r.focusMin>0).length;
  const pats=withFocus>=21?insPatterns(rows):[];
  const missing=[];
  if(rows.filter(r=>r.sleepH!=null).length<14)missing.push(["Log sleep on the Planner (Actual side) so sleep patterns can show.","planner"]);
  if(rows.filter(r=>r.mood!=null).length<14)missing.push(["Add a mood in your Journal a few times a week.","journal"]);
  let body;
  if(withFocus<21)body=`<div class="card"><p>Patterns need a little more history — ${withFocus} of 21 days with focus logged so far. Keep going; this page fills in on its own.</p></div>`;
  else if(!pats.length)body=`<div class="card"><p>Nothing stands out yet. That's normal — steady days look like this. Patterns appear here when one kind of day clearly beats another.</p></div>`;
  else body=pats.map(p=>`<div class="card ins-pat"><p><b>You focus about ${Math.abs(Math.round(p.rel*100))}% ${p.rel>0?"more":"less"} ${esc(p.label)}</b> than ${esc(p.other)}.</p>
    ${insBars(p)}<p class="sub">${p.na} days vs ${p.nb} days, ${span}. A pattern, not a cause.</p></div>`).join("");
  setHTML("#view",`${viewHead("Insights","What seems to help your focus — patterns from your own days.")}
    ${typeof insTabsHTML==="function"?insTabsHTML():""}
    ${wkCardHTML(false)}
    <h3 class="ins-h">What affects your focus</h3>${body}
    ${missing.map(m=>`<p class="sub">${esc(m[0])} <button class="btn btn-ghost btn-xs" data-action="ins-go" data-route="${m[1]}">Open</button></p>`).join("")}
    <details class="card ins-how"><summary>How this is worked out</summary>
      <p class="sub">For each pattern, days are split into two groups (for example, sleep of 7+ hours vs less) and average focus minutes compared. A pattern is shown only with at least 7 days in each group, a difference of 15% or more, and when shuffling the days randomly rarely produces a gap that big. These are patterns in your history, not proof of cause.</p></details>
    <div class="card"><div class="plan-col-head"><h3>Focus quality</h3><span class="sub">last 30 days</span></div>
      ${insQualityChart()}
      <div style="margin-top:.5rem"><button class="btn btn-ghost btn-sm" data-action="ins-table" aria-pressed="${insShowTable}">${insShowTable?"Hide table":"Table view"}</button></div>
      ${insShowTable?`<table class="pd-table"><thead><tr><th>Day</th><th>Focus</th><th>Quality</th></tr></thead><tbody>
        ${insSeries(30).map(r=>`<tr><td>${fmtD(r.date)}</td><td>${r.focusMin} min</td><td>${r.quality==null?"—":r.quality+" · "+fqLabel(r.quality)}</td></tr>`).join("")}</tbody></table>`:""}
      <details class="ins-how"><summary>How quality is scored</summary>
      <p class="sub">Out of 100, on days with 30+ focus minutes: deep sessions (50+ minutes) count 40, few distractions 25, longer unbroken sessions 15, and doing what you planned 20. With nothing planned, those 20 points spread over the rest.</p></details>
    </div>`);
}
const INS_ACTIONS={
  "ins-table":()=>{insShowTable=!insShowTable;viewInsights();},
  "ins-dismiss":()=>{commit("ins-dismiss",()=>{S.insDismiss={...(S.insDismiss||{}),
    overwork:dayKey(addDays(new Date(),7))};});render();},
  "ins-rest":(el,ds)=>{toggleRestDay(ds.v);render();},
  "ins-go":(el,ds)=>go(ds.route),
  "wk-copy":async(el,ds)=>{
    const text=wkText(wkSummary(ds&&ds.week||wkMonday(dayKey())));
    try{await navigator.clipboard.writeText(text);toast("Weekly summary copied");}
    catch(e){void e;toast("Copy didn't work here — your browser blocked it.");}
  }
};
