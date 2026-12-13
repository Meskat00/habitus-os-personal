"use strict";
/* ================================================================
   LAYER 17 — P1: true Plan vs Actual + entity-linking backbone
================================================================ */
const VAR_REASONS=["underestimated","interruption","low energy","technical problem","urgent work","dependency","intentional change"];
const EXEC_STATES=["completed","partial","cancelled","replaced","interrupted"];
function fmtVar(m){return (m>0?"+":"")+m+"m";}
function execRowHTML(b,acts){
  const w=pvaWindow(b,acts),hasA=!!w;
  const sv=hasA?w.start-b.start:0;
  const dv=hasA?(w.end-w.start)-b.dur:0;
  const linkedTask=b.taskId?byId(S.tasks,b.taskId):null;
  const sessN=(b.sessionIds||[]).length;
  let varPills="";
  if(hasA){
    if(Math.abs(sv)<=5&&Math.abs(dv)<=5)varPills=`<span class="pill low">on plan</span>`;
    else{
      varPills+=`<span class="pill ${sv>10?"high":sv>5?"med":"low"}" title="Start compared with the plan">${pvaStartText(sv)}</span>`;
      varPills+=`<span class="pill ${dv>15?"high":Math.abs(dv)>5?"med":"low"}" title="Length compared with the plan">${pvaLenText(dv)}</span>`;
    }
    if(b.varianceReason)varPills+=`<span class="tag">${esc(b.varianceReason)}</span>`;
  }
  return `<div class="row-item ${b.done?"done":""}">
    <button class="check ${b.done?"on":""}" role="checkbox" aria-checked="${!!b.done}" aria-label="Complete block: ${esc(b.title)}" data-action="bl-done" data-id="${b.id}">${b.done?UI_I.check:""}</button>
    <div class="t"><b>${b.buffer?UI_I.coffee+" ":""}${esc(b.title)}</b>
      <small class="mono">${UI_I.clock} ${minFmt(b.start)}–${minFmt(b.start+b.dur)}${hasA?` &nbsp;▶ ${minFmt(w.start)}–${minFmt(w.end)}`:""}</small>
      ${varPills?`<div style="margin-top:.3rem;display:flex;gap:.35rem;flex-wrap:wrap">${varPills}</div>`:""}
      <small>${linkedTask?`${UI_I.link} ${esc(linkedTask.title)}`:""}${sessN?` · ${sessN} session${sessN>1?"s":""}`:""}${b.outcome?` · “${esc(b.outcome)}”`:""}</small>
    </div>
    ${!b.done?`<button class="icon-btn good" data-action="f-start-block" data-id="${b.id}" title="Start focus on this block" aria-label="Start focus on block">${UI_I.play}</button>`:""}
    <button class="icon-btn" data-action="record-open" data-kind="timelineBlocks" data-id="${b.id}" title="Linked records" aria-label="Linked records">${UI_I.link}</button>
  </div>`;
}
function completeBlockModal(b){
  const linked=S.focusSessions.filter(s=>s.blockId===b.id);
  const autoMin=linked.reduce((a,s)=>a+(+s.minutes||0),0);
  const w=pvaWindow(b);
  const defStart=b.actualStart??(w?w.start:b.start);
  const defEnd=b.actualEnd??(w?w.end:defStart+b.dur);
  openModal("Complete block",b.title+" — record what actually happened.",
    `<div class="kv"><span class="k">Planned</span><span class="mono">${minFmt(b.start)} – ${minFmt(b.start+b.dur)} (${b.dur}m)</span></div>
     ${linked.length?`<div class="kv"><span class="k">Linked sessions</span><span class="mono">${linked.length} · ${autoMin} min focused</span></div>`:""}
     <div class="field-row"><div>${field("Actual start","actualStart",minHM(defStart),"","time")}</div><div>${field("Actual end","actualEnd",minHM(defEnd),"","time")}</div></div>
     <div class="field-row"><div><label class="f" for="mExecState">Execution state</label><select class="input" id="mExecState" name="execState" style="margin-top:.32rem">${EXEC_STATES.map(s=>`<option${(b.execState||"completed")===s?" selected":""}>${s}</option>`).join("")}</select></div>
     <div><label class="f" for="mVar">Variance reason</label><select class="input" id="mVar" name="varianceReason" style="margin-top:.32rem"><option value="">— No variance / n/a —</option>${VAR_REASONS.map(r=>`<option${b.varianceReason===r?" selected":""}>${r}</option>`).join("")}</select></div></div>
     ${field("Outcome note","outcome",b.outcome,"What actually got done?")}`,
    v=>{
      const pa=String(v.actualStart||"9:00").split(":"),qa=String(v.actualEnd||"9:00").split(":");
      const as=clamp(0,1439,(+pa[0])*60+(+pa[1]||0));
      let ae=clamp(0,1440,(+qa[0])*60+(+qa[1]||0));if(ae<as)ae=as;
      commit("complete-block",()=>{b.done=true;b.status="done";b.execState=v.execState;b.actualStart=as;b.actualEnd=ae;b.varianceReason=v.varianceReason||"";b.outcome=String(v.outcome||"").trim();});
      Regions.plannerBlocks();Regions.exec();toast("Block completed");
    },"Complete block",UI_I.check);
}
function planFromTasksModal(){
  const date=S.blocksDate||dayKey();
  const open=S.tasks.filter(t=>!t.done&&!t.blockId);
  if(!open.length){toast("No open unplanned tasks");return;}
  openModal("Plan from tasks","Create time blocks for "+fmtD(date)+".",
    `<p class="hint">Blocks are appended after your last planned block, in 15-minute steps. Each block links back to its task.</p>`+
    open.map(t=>`<label class="checkline"><input type="checkbox" name="tk_${t.id}" checked/> <span style="flex:1">${esc(t.title)} <small style="color:var(--faint)">~${t.estimated||30}m${t.projectId&&byId(S.projects,t.projectId)?" · "+esc(byId(S.projects,t.projectId).title):""}</small></span></label>`).join(""),
    v=>{
      const ids=Object.keys(v).filter(k=>k.startsWith("tk_")).map(k=>k.slice(3));
      if(!ids.length){toast("Nothing selected");return;}
      let made=0;
      commit("plan-from-tasks",()=>{
        let cursor=9*60;
        const bl=plannerBlocks(date);
        if(bl.length)cursor=Math.max(...bl.map(b=>b.start+b.dur))+15;
        for(const id of ids){
          const t=byId(S.tasks,id);if(!t)continue;
          const dur=clamp(15,240,+t.estimated||30);
          if(cursor+dur>24*60)break;
          const pr=t.projectId?byId(S.projects,t.projectId):null;
          const nb={id:uid(),date,title:t.title,start:cursor,dur,done:false,
            domain:pr?pr.title:"General",taskId:t.id,projectId:t.projectId||null,
            intention:"",buffer:false,status:"planned",actualStart:null,actualEnd:null,
            varianceReason:"",outcome:"",sessionIds:[]};
          S.timelineBlocks.push(nb);t.blockId=nb.id;made++;
          cursor+=dur+15;
        }
      });
      Regions.plannerBlocks();Regions.exec();toast(made?`Planned ${made} block(s)`:"Nothing fit in the day");
    },"Create blocks",UI_I.calendar);
}
function varianceInsightsHTML(){
  const done=S.timelineBlocks.filter(b=>b.date>=dayKey(addDays(new Date(),-30))&&b.done&&b.actualStart!=null&&b.actualEnd!=null);
  if(!done.length)return `<p class="sub">Complete blocks with actual times to see variance insights.</p>`;
  const svs=done.map(b=>b.actualStart-b.start);
  const avgSv=Math.round(svs.reduce((a,x)=>a+x,0)/svs.length);
  const devs=done.map(b=>Math.abs((b.actualEnd-b.actualStart)-b.dur)/b.dur);
  const avgErr=Math.round(100*devs.reduce((a,x)=>a+x,0)/devs.length);
  const reasons={};done.forEach(b=>{if(b.varianceReason)reasons[b.varianceReason]=(reasons[b.varianceReason]||0)+1;});
  const topR=Object.entries(reasons).sort((a,b)=>b[1]-a[1])[0];
  const wkSess=S.focusSessions.filter(s=>s.date>=dayKey(addDays(new Date(),-7)));
  const wkMin=wkSess.reduce((a,s)=>a+(+s.minutes||0),0);
  const unlinked=wkSess.filter(s=>!s.blockId).reduce((a,s)=>a+(+s.minutes||0),0);
  const unplanned=wkMin?Math.round(100*unlinked/wkMin):0;
  return `<div class="kv"><span class="k">Blocks measured</span><span class="mono">${done.length}</span></div>
  <div class="kv"><span class="k">Avg start variance</span><span class="mono" style="color:${avgSv>10?"var(--bad)":"var(--good)"}">${fmtVar(avgSv)}</span></div>
  <div class="kv"><span class="k">Avg estimation error</span><span class="mono">${avgErr}%</span></div>
  <div class="kv"><span class="k">Top variance reason</span><span>${topR?esc(topR[0])+" ("+topR[1]+")":"—"}</span></div>
  <div class="kv"><span class="k">Unplanned work share · 7d</span><span class="mono">${unplanned}%</span></div>
  <p class="hint">Positive start variance = starting late. Estimation error = |actual − planned| ÷ planned duration.</p>`;
}
function paintGrouped(cv,labels,pa,aa){
  const[c,W,H]=setupCanvas(cv,170);
  const nums=[...pa,...aa].filter(v=>v!=null);
  if(!nums.length){c.fillStyle=cssVar("--faint")||"#888";c.font="13px Inter";c.textAlign="center";c.fillText("No data yet.",W/2,H/2);return;}
  const max=Math.max(...nums,1),n=labels.length,gap=10,gw=(W-gap*(n-1))/n,bw=Math.max(6,Math.min(24,(gw-8)/2));
  const cx=(gw-bw*2-4)/2;
  pa.forEach((v,i)=>{
    const x=i*(gw+gap)+cx;
    const draw=(val,color)=>{if(val==null)return;const bh=Math.max(3,(H-30)*val/max),y=H-20-bh;
      c.fillStyle=color;c.beginPath();if(c.roundRect)c.roundRect(x+(color===paC?0:bw+4),y,bw,bh,3);else c.rect(x,y,bw,bh);c.fill();};
    const paC=cssVar("--accent")||"#8b5cf6",aaC=cssVar("--accent2")||"#22d3ee";
    draw(v,paC);draw(aa[i],aaC);
    c.fillStyle=cssVar("--faint")||"#888";c.font="9px Inter";c.textAlign="center";c.fillText(labels[i],i*(gw+gap)+gw/2,H-5);
  });
  c.font="10px Inter";c.textAlign="left";
  c.fillStyle=cssVar("--accent")||"#8b5cf6";c.fillText("■ planned",8,12);
  c.fillStyle=cssVar("--accent2")||"#22d3ee";c.fillText("■ actual",80,12);
}
Charts.register("planactual",cv=>{
  const labels=[],pa=[],aa=[];
  for(let i=6;i>=0;i--){const dk=dayKey(addDays(new Date(),-i));
    labels.push(String(addDays(new Date(),-i).getDate()));
    pa.push(S.timelineBlocks.filter(x=>x.date===dk).reduce((s,x)=>s+(+x.dur||0),0));
    aa.push(S.timelineBlocks.filter(x=>x.date===dk&&x.actualStart!=null&&x.actualEnd!=null).reduce((s,x)=>s+(x.actualEnd-x.actualStart),0));
  }
  paintGrouped(cv,labels,pa,aa);
});

/* ================================================================
   Plan vs Actual, day view. "Actual" is what really happened: focus
   sessions placed at the times they ran (linked to a block or not),
   times recorded when a block was closed, and a session running now.
================================================================ */
const PVA_ST={done:["Done","good"],partial:["Partly done","warn"],cancelled:["Cancelled","muted"],replaced:["Replaced","muted"],interrupted:["Interrupted","warn"],
  now:["Now","accent"],missed:["Missed","bad"],open:["Worked, not closed","warn"],upcoming:["Upcoming","muted"],"break":["Break","muted"]};
const pvaMin=(t,d0)=>clamp(0,1440,Math.round((t-d0)/60000));
function pvaDur(m){m=Math.max(0,Math.round(m));if(m<60)return m+"m";const h=Math.floor(m/60),r=m%60;return r?`${h}h ${r}m`:`${h}h`;}
const pvaStartText=d=>Math.abs(d)<=5?"on time":d>0?`${d} min late`:`${-d} min early`;
const pvaLenText=d=>Math.abs(d)<=5?"as planned":d>0?`${d} min over`:`${-d} min short`;
/** 8:00–9:30 AM rather than 8:00 AM–9:30 AM when both ends share AM or PM. */
function pvaRange(a,b){const x=minFmt(a),y=minFmt(b);return /[AP]M$/.test(x)&&x.slice(-2)===y.slice(-2)?x.slice(0,-3)+"–"+y:x+"–"+y;}
function pvaActuals(date){
  const d0=parseD(date).getTime(),bl=plannerBlocks(date),ids=new Set(bl.map(b=>b.id)),out=[];
  for(const s of S.focusSessions){
    if(s.date!==date||!isFocusSession(s)||!(+s.startedAt>0))continue;
    const st=pvaMin(+s.startedAt,d0);
    let en=+s.endedAt>0?pvaMin(+s.endedAt,d0):st+Math.round(+s.minutes||0);
    if(en<=st)en=Math.min(1440,st+Math.max(1,Math.round(+s.minutes||1)));
    const b=s.blockId&&ids.has(s.blockId)?byId(S.timelineBlocks,s.blockId):null;
    out.push({kind:b?"plan":"unplanned",b,s,start:st,end:en,mins:Math.round(+s.minutes||0)||en-st,title:b?b.title:(s.subject||s.type||"Focus")});
  }
  for(const b of bl)if(b.actualStart!=null&&b.actualEnd!=null&&!out.some(x=>x.b===b))
    out.push({kind:"manual",b,start:b.actualStart,end:Math.max(b.actualStart+1,b.actualEnd),mins:Math.max(0,b.actualEnd-b.actualStart),title:b.title});
  if(typeof FOCUS!=="undefined"&&FOCUS&&FOCUS.startedAt&&date===dayKey()){
    const st=pvaMin(FOCUS.startedAt,d0),en=Math.max(st+1,pvaMin(Date.now(),d0));
    const lb=FOCUS.link&&FOCUS.link.blockId&&ids.has(FOCUS.link.blockId)?byId(S.timelineBlocks,FOCUS.link.blockId):null;
    out.push({kind:"live",b:lb,start:st,end:en,mins:en-st,title:lb?lb.title:(FOCUS.subject||FOCUS.type||"Focus")});
  }
  return out.sort((a,b)=>a.start-b.start);
}
/** When a block really ran: the times recorded when it was closed, else its focus sessions. */
function pvaWindow(b,acts){
  if(b.actualStart!=null&&b.actualEnd!=null)return{start:b.actualStart,end:b.actualEnd};
  const mine=(acts||pvaActuals(b.date)).filter(x=>x.b===b&&x.kind==="plan");
  return mine.length?{start:Math.min(...mine.map(x=>x.start)),end:Math.max(...mine.map(x=>x.end))}:null;
}
function pvaStatus(b,date,acts){
  if(b.done)return b.execState&&b.execState!=="completed"&&PVA_ST[b.execState]?b.execState:"done";
  if(b.buffer)return "break";
  const today=dayKey(),n=new Date(),now=n.getHours()*60+n.getMinutes();
  if(date===today&&now>=b.start&&now<b.start+b.dur)return "now";
  if(date>today||(date===today&&now<b.start))return "upcoming";
  return acts.some(x=>x.b===b)?"open":"missed";
}
function pvaSummary(date){
  const bl=plannerBlocks(date).filter(b=>!b.buffer),acts=pvaActuals(date);
  const planned=bl.reduce((a,b)=>a+(+b.dur||0),0);
  const onPlan=acts.filter(x=>x.b&&!x.b.buffer&&x.kind!=="live").reduce((a,x)=>a+x.mins,0);
  const ids=new Set(plannerBlocks(date).map(b=>b.id));
  const untimed=S.focusSessions.filter(s=>s.date===date&&isFocusSession(s)&&!(+s.startedAt>0)&&!(s.blockId&&ids.has(s.blockId))).reduce((a,s)=>a+(+s.minutes||0),0);
  const unplanned=acts.filter(x=>x.kind==="unplanned").reduce((a,x)=>a+x.mins,0)+untimed;
  const measured=bl.map(b=>({b,w:pvaWindow(b,acts)})).filter(x=>x.w);
  return{bl,acts,planned,onPlan,unplanned,total:bl.length,done:bl.filter(b=>b.done).length,
    missed:bl.filter(b=>pvaStatus(b,date,acts)==="missed").length,measured,
    onTime:measured.filter(x=>Math.abs(x.w.start-x.b.start)<=10).length};
}
function pvaSummaryHTML(date){
  const P=pvaSummary(date),tracked=P.onPlan+P.unplanned;
  const tile=(k,v,s,c)=>`<div class="pva-stat${c?" "+c:""}"><span class="k">${k}</span><b class="mono">${v}</b><span class="s">${s}</span></div>`;
  const scale=Math.max(P.planned,tracked,1),pct=m=>(m/scale*100).toFixed(2)+"%";
  return `<div class="pva-stats">
    ${tile("Planned",pvaDur(P.planned),`${P.total} block${P.total===1?"":"s"}, without breaks`)}
    ${tile("Done on plan",pvaDur(P.onPlan),P.planned?`${Math.round(P.onPlan/P.planned*100)}% of the plan`:"No plan yet")}
    ${tile("Unplanned",pvaDur(P.unplanned),tracked?`${Math.round(P.unplanned/tracked*100)}% of tracked time`:"Nothing tracked yet",P.unplanned>0&&P.unplanned>=P.onPlan?"warn":"")}
    ${tile("On-time starts",P.measured.length?`${P.onTime} of ${P.measured.length}`:"—","Within 10 min of the plan")}
    ${tile("Blocks done",`${P.done} of ${P.total}`,P.missed?`${P.missed} missed`:"None missed",P.missed?"bad":"")}
  </div>
  <div class="pva-meter" role="img" aria-label="${pvaDur(P.onPlan)} done on plan and ${pvaDur(P.unplanned)} unplanned, against ${pvaDur(P.planned)} planned">
    <i class="on" style="width:${pct(P.onPlan)}"></i><i class="un" style="left:${pct(P.onPlan)};width:${pct(P.unplanned)}"></i>${P.planned?`<i class="mk" style="left:calc(${pct(P.planned)} - 1px)"></i>`:""}</div>
  <div class="pva-legend"><span><i class="on"></i>Done on plan</span><span><i class="un"></i>Unplanned</span>${P.planned?`<span><i class="mk"></i>Plan, ${pvaDur(P.planned)}</span>`:""}</div>`;
}
function pvaReviewHTML(date){
  const P=pvaSummary(date),all=plannerBlocks(date);
  const rng=pvaRange;
  const chip=st=>`<span class="pva-chip ${PVA_ST[st][1]}">${PVA_ST[st][0]}</span>`;
  const rows=all.map(b=>{
    const w=pvaWindow(b,P.acts),st=pvaStatus(b,date,P.acts);
    const ds=w?w.start-b.start:null,dl=w?(w.end-w.start)-b.dur:null;
    const fix=["missed","open"].includes(st)||(b.done&&!w)?`<button class="btn btn-ghost btn-xs" data-action="bl-done" data-id="${esc(b.id)}">${b.done?"Add times":"Record"}</button>`:"";
    return {at:b.start,html:`<tr class="${st==="missed"?"is-missed":""}"><td data-l="Block"><b>${b.buffer?UI_I.coffee+" ":""}${esc(b.title)}</b>${b.varianceReason?`<div class="sub">${esc(b.varianceReason)}</div>`:""}</td>
      <td class="mono" data-l="Planned">${rng(b.start,b.start+b.dur)}</td><td class="mono" data-l="Actual">${w?rng(w.start,w.end):"—"}</td>
      <td data-l="Start" class="${ds>10?"is-warn":""}">${ds==null?"—":pvaStartText(ds)}</td><td data-l="Length" class="${dl>15?"is-warn":""}">${dl==null?"—":pvaLenText(dl)}</td>
      <td data-l="Status">${chip(st)} ${fix}</td></tr>`};
  });
  P.acts.filter(x=>x.kind==="unplanned").forEach(x=>rows.push({at:x.start,html:`<tr class="is-unplanned"><td data-l="Block"><b>${esc(x.title)}</b><div class="sub">Not on the plan</div></td>
    <td class="mono" data-l="Planned">—</td><td class="mono" data-l="Actual">${rng(x.start,x.end)}</td><td data-l="Start">—</td><td data-l="Length">${pvaDur(x.mins)}</td>
    <td data-l="Status"><span class="pva-chip warn">Unplanned</span></td></tr>`}));
  if(!rows.length)return emptyHTML(UI_I.clock,"Nothing planned or tracked on this day yet.");
  rows.sort((a,b)=>a.at-b.at);
  const late=P.measured.map(x=>({b:x.b,d:x.w.start-x.b.start})).filter(x=>x.d>10).sort((a,b)=>b.d-a.d)[0];
  const over=P.measured.map(x=>({b:x.b,d:(x.w.end-x.w.start)-x.b.dur})).filter(x=>x.d>15).sort((a,b)=>b.d-a.d)[0];
  const notes=[];
  if(late)notes.push(`Biggest slip: <b>${esc(late.b.title)}</b> started ${late.d} min late.`);
  if(over)notes.push(`<b>${esc(over.b.title)}</b> ran ${over.d} min over; plan it longer next time.`);
  if(P.missed)notes.push(`${P.missed} block${P.missed>1?"s were":" was"} missed. “Move unfinished” carries them to tomorrow.`);
  return `<div class="rd-scroll"><table class="pva-t"><thead><tr><th>Block</th><th>Planned</th><th>Actual</th><th>Start</th><th>Length</th><th>Status</th></tr></thead><tbody>${rows.map(r=>r.html).join("")}</tbody></table></div>
  ${notes.length?`<p class="sub pva-notes">${notes.join(" ")}</p>`:""}`;
}
function actualItemHTML(x,i){
  const mob=isMobileTl(),[bg,bd]=x.b?dColor(x.b.domain):["",""];
  const top=x.start/60*HOUR_H,h=Math.max(22,(x.end-x.start)/60*HOUR_H-3),compact=h<38;
  const what={plan:"Focus session",manual:"Recorded time",unplanned:"Unplanned focus",live:"Running now"}[x.kind];
  return `<div class="tl-actual k-${x.kind}${compact?" compact":""}" role="listitem" aria-label="${esc(`${what}: ${x.title}, ${minFmt(x.start)} to ${minFmt(x.end)}, ${pvaDur(x.mins)}`)}" style="left:${mob?"66%":"58%"};right:${mob?"6px":"10px"};top:${top}px;height:${h}px;${x.b?`background:${bg};border-color:${bd}99;`:""}--d:${(i||0)*60+120}ms">
    <span class="tt">${x.kind==="live"?"● ":x.kind==="unplanned"?"Unplanned · ":""}${esc(x.title)}</span><span class="tm mono">${pvaRange(x.start,x.end)} · ${pvaDur(x.mins)}</span></div>`;
}
function tlInnerHTML(date){
  const bl=plannerBlocks(date),acts=pvaActuals(date);
  return tlConnectorsHTML(bl,acts)+bl.map((b,i)=>blockHTML(b,i,date,acts)).join("")+acts.map(actualItemHTML).join("");
}
