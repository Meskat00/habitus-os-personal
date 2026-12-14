/* ================================================================
   Insights — patterns in your focus, focus quality, weekly summary
   (v5.8.0, Features 4-5). Plain-language patterns, never causes.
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
function insSeries(days){
  const n=days||90,today=dayKey(),sleep=insSleepMin(S.timelineBlocks),rows=[];
  for(let i=n-1;i>=0;i--){
    const k=dayKey(addDays(new Date(),-i));if(k>today)continue;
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
  const cur=mins(days),before=mins(prev);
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
    const key=b.domain||"General";slipped[key]=(slipped[key]||0)+1;
  }
  const slipTop=Object.entries(slipped).sort((a,b)=>b[1]-a[1])[0]||null;
  return {weekStart,days,focusMin:cur,prevMin:before,
    changePct:before?Math.round((cur-before)/before*100):null,
    domains:top,
    mits:S.tasks.filter(t=>t.mustWin&&t.done&&days.includes(t.doneDate)).length,
    highlights:days.filter(k=>S.highlights&&S.highlights[k]&&S.highlights[k].done).length,
    avgQuality:qs.length?Math.round(insAvg(qs)):null,
    bestDay:perDay.sort((a,b)=>b.min-a.min)[0],
    slipped:slipTop?{domain:slipTop[0],count:slipTop[1]}:null};
}
function wkText(w){
  const lines=[`My week in review (${fmtD(w.days[0])} – ${fmtD(w.days[6])})`,
    `Focus: ${(w.focusMin/60).toFixed(1)} hours`+(w.changePct==null?"":` (${w.changePct>=0?"+":""}${w.changePct}% vs last week)`)];
  if(w.domains.length)lines.push("By area: "+w.domains.map(d=>`${d[0]} ${(d[1]/60).toFixed(1)}h`).join(", "));
  lines.push(`Must-win tasks done: ${w.mits}/3 · Highlights done: ${w.highlights}/7`);
  if(w.avgQuality!=null)lines.push(`Average focus quality: ${w.avgQuality} (${fqLabel(w.avgQuality)})`);
  if(w.bestDay&&w.bestDay.min)lines.push(`Best day: ${fmtD(w.bestDay.date)} (${(w.bestDay.min/60).toFixed(1)}h)`);
  if(w.slipped)lines.push(`Most slipped: ${w.slipped.domain} (${w.slipped.count} blocks)`);
  return lines.join("\n");
}
let insShowTable=false;
function insBars(p){
  const max=Math.max(p.a,p.b,1);
  const bar=(v,lab)=>`<div class="ins-bar-row"><span>${lab}</span><span class="ins-bar"><i style="width:${Math.round(v/max*100)}%"></i></span><b>${Math.round(v)} min</b></div>`;
  return bar(p.a,"with")+bar(p.b,"without");
}
function insQualityChart(){
  const rows=insSeries(30),pts=rows.map((r,i)=>({i,q:r.quality,date:r.date}));
  const W=640,H=180,pad=28;
  const x=i=>pad+i*(W-2*pad)/29,y=q=>H-pad-(q/100)*(H-2*pad);
  const line=pts.filter(p=>p.q!=null).map(p=>`${x(p.i).toFixed(1)},${y(p.q).toFixed(1)}`).join(" ");
  const avg=pts.map((p,i)=>{const w=pts.slice(Math.max(0,i-6),i+1).filter(z=>z.q!=null);
    return w.length?{i,q:insAvg(w.map(z=>z.q))}:null;}).filter(Boolean)
    .map(p=>`${x(p.i).toFixed(1)},${y(p.q).toFixed(1)}`).join(" ");
  const dots=pts.filter(p=>p.q!=null).map(p=>
    `<circle cx="${x(p.i)}" cy="${y(p.q)}" r="3"><title>${fmtD(p.date)}: ${p.q} (${fqLabel(p.q)})</title></circle>`).join("");
  return `<svg class="ins-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Focus quality, last 30 days">
    <line x1="${pad}" y1="${y(70)}" x2="${W-pad}" y2="${y(70)}" class="ins-ref"/>
    <text x="${W-pad}" y="${y(70)-4}" text-anchor="end" class="ins-ref-t">70 · Good</text>
    ${avg?`<polyline points="${avg}" class="ins-avg"/>`:""}
    ${line?`<polyline points="${line}" class="ins-line"/>`:""}${dots}</svg>
    <div class="sub">Daily quality (thin) and 7-day average (thick). Hover a dot for the day.</div>`;
}
function wkCardHTML(compact){
  const w=wkSummary(wkMonday(dayKey()));
  const pat=insPatterns(insSeries(90))[0];
  return `<div class="card ins-week"><div class="plan-col-head"><h3>Your week in review</h3>
    <span class="sub">${fmtD(w.days[0])} – ${fmtD(w.days[6])}</span></div>
    <div class="pva-stats">
      <span class="pva-chip"><b>${(w.focusMin/60).toFixed(1)}h</b> focus${w.changePct==null?"":` (${w.changePct>=0?"+":""}${w.changePct}% vs last week)`}</span>
      <span class="pva-chip">Must-wins <b>${w.mits}/3</b></span>
      <span class="pva-chip">Highlights <b>${w.highlights}/7</b></span>
      ${w.avgQuality!=null?`<span class="pva-chip">Quality <b>${w.avgQuality} · ${fqLabel(w.avgQuality)}</b></span>`:""}
      ${w.bestDay&&w.bestDay.min?`<span class="pva-chip">Best day <b>${fmtD(w.bestDay.date)}</b></span>`:""}
    </div>
    ${w.domains.length?`<div class="ins-doms">${w.domains.map(d=>`<div class="ins-bar-row"><span>${esc(d[0])}</span><span class="ins-bar"><i style="width:${Math.round(d[1]/Math.max(1,w.domains[0][1])*100)}%"></i></span><b>${(d[1]/60).toFixed(1)}h</b></div>`).join("")}</div>`:""}
    ${w.slipped?`<p class="sub">Most slipped: ${esc(w.slipped.domain)} (${w.slipped.count} planned blocks not done).</p>`:""}
    ${pat&&!compact?`<p class="sub">Pattern to notice: you focus about ${Math.abs(Math.round(pat.rel*100))}% ${pat.rel>0?"more":"less"} ${esc(pat.label)}.</p>`:""}
    <div style="margin-top:.6rem"><button class="btn btn-ghost btn-sm" data-action="wk-copy">Copy as text</button></div></div>`;
}
function insOverworkHTML(){
  const until=S.insDismiss&&S.insDismiss.overwork;
  if(until&&until>=dayKey())return "";
  const rows=insSeries(7),last6=rows.slice(0,6);
  const noRest=last6.every(r=>!r.restDay);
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
  const q=fqScore(dayKey());
  const now=new Date(),showWeek=(now.getDay()===0&&now.getHours()>=17)||(now.getDay()===1&&now.getHours()<12);
  return `<div class="card ins-today"><div class="plan-col-head"><h3>Focus quality</h3>
    <span class="sub">${q==null?"needs 30+ focus minutes":q+" · "+fqLabel(q)}</span></div>
    ${q==null?`<p class="sub">Log a focus session of 30 minutes or more and today's quality appears here.</p>`
      :`<div class="ins-meter" role="img" aria-label="Focus quality ${q} of 100, ${fqLabel(q)}"><i style="width:${q}%"></i></div>`}
    <button class="btn btn-ghost btn-sm" data-action="ins-go" data-route="insights" style="margin-top:.5rem">See patterns</button></div>`
    +insOverworkHTML()+(showWeek?wkCardHTML(true):"");
}
function viewInsights(){
  const rows=insSeries(90);
  const withFocus=rows.filter(r=>r.focusMin>0).length;
  const pats=withFocus>=21?insPatterns(rows):[];
  const missing=[];
  if(rows.filter(r=>r.sleepH!=null).length<14)missing.push(["Log sleep on the Planner (Actual side) so sleep patterns can show.","planner"]);
  if(rows.filter(r=>r.mood!=null).length<14)missing.push(["Add a mood in your Journal a few times a week.","journal"]);
  let body;
  if(withFocus<21)body=`<div class="card"><p>Patterns need a little more history — ${withFocus} of 21 days with focus logged so far. Keep going; this page fills in on its own.</p></div>`;
  else if(!pats.length)body=`<div class="card"><p>Nothing stands out yet. That's normal — steady days look like this. Patterns appear here when one kind of day clearly beats another.</p></div>`;
  else body=pats.map(p=>`<div class="card ins-pat"><p><b>You focus about ${Math.abs(Math.round(p.rel*100))}% ${p.rel>0?"more":"less"} ${esc(p.label)}</b> than ${esc(p.other)}.</p>
    ${insBars(p)}<p class="sub">${p.na} days vs ${p.nb} days, last 90 days. A pattern, not a cause.</p></div>`).join("");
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
  "wk-copy":async()=>{
    const text=wkText(wkSummary(wkMonday(dayKey())));
    try{await navigator.clipboard.writeText(text);toast("Weekly summary copied");}
    catch(e){void e;toast("Copy didn't work here — your browser blocked it.");}
  }
};
