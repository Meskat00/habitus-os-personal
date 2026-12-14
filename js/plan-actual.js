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
  const date=planDate();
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
  const done=S.timelineBlocks.filter(b=>b.date>=dayKey(addDays(new Date(),-30))&&b.done&&!b.logged&&b.actualStart!=null&&b.actualEnd!=null);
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
  for(const b of loggedBlocks(date))
    out.push({kind:"logged",b,start:b.actualStart??b.start,end:Math.max((b.actualStart??b.start)+1,b.actualEnd??b.start+b.dur),mins:+b.dur||0,title:b.title});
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
  const onPlan=acts.filter(x=>x.b&&!x.b.buffer&&!x.b.logged&&x.kind!=="live").reduce((a,x)=>a+x.mins,0);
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
  if(!all.length&&!P.acts.length)return emptyHTML(UI_I.clock,"Nothing planned or tracked on this day yet.");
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
  P.acts.filter(x=>x.kind==="logged").forEach(x=>rows.push({at:x.start,html:`<tr class="is-logged"><td data-l="Block"><button type="button" class="pva-link" data-action="bl-edit" data-id="${esc(x.b.id)}">${esc(x.title)}</button><div class="sub">Logged${x.b.domain&&x.b.domain!=="General"?" · "+esc(x.b.domain):""}</div></td>
    <td class="mono" data-l="Planned">—</td><td class="mono" data-l="Actual">${rng(x.start,x.end)}</td><td data-l="Start">—</td><td data-l="Length">${pvaDur(x.mins)}</td>
    <td data-l="Status"><span class="pva-chip good">Logged</span></td></tr>`}));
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
  const what={plan:"Focus session",manual:"Recorded time",unplanned:"Unplanned focus",live:"Running now",logged:"Logged, select to edit"}[x.kind];
  const tag=x.kind==="logged"?"button":"div";
  return `<${tag} ${tag==="button"?`type="button" data-action="bl-edit" data-id="${esc(x.b.id)}"`:'role="listitem"'} class="tl-actual k-${x.kind}${compact?" compact":""}" aria-label="${esc(`${what}: ${x.title}, ${minFmt(x.start)} to ${minFmt(x.end)}, ${pvaDur(x.mins)}`)}" style="left:${mob?"66%":"58%"};right:${mob?"6px":"10px"};top:${top}px;height:${h}px;${x.b?`background:${bg};border-color:${bd}99;`:""}--d:${(i||0)*60+120}ms">
    <span class="tt">${x.kind==="live"?"● ":x.kind==="unplanned"?"Unplanned · ":x.kind==="logged"?"✓ ":""}${esc(x.title)}</span><span class="tm mono">${pvaRange(x.start,x.end)} · ${pvaDur(x.mins)}</span></${tag}>`;
}
function tlInnerHTML(date){
  const bl=plannerBlocks(date),acts=pvaActuals(date);
  return tlConnectorsHTML(bl,acts)+bl.map((b,i)=>blockHTML(b,i,date,acts)).join("")+acts.map(actualItemHTML).join("");
}

/* ================================================================
   Add / edit a block. Plan something, or log what already happened
   ("Slept 12:35-9:12"). Times typed in the title are read out of it,
   domains are one tap, and links to a task or project sit tucked away.
   A logged block is actual time, not plan: it shows on the Actual side.
================================================================ */
const BF_STARTERS=[
  {title:"Sleep",domain:"Health",dur:480},{title:"Deep work",domain:null,dur:90},{title:"Study",domain:null,dur:60},
  {title:"Exercise",domain:"Health",dur:45},{title:"Meal",domain:"Personal",dur:30,buffer:true},{title:"Commute",domain:"Personal",dur:30,buffer:true}];
/* words that say it already happened */
const BF_PAST=/\b(slept|napped|did|done|went|had|was|were|finished|attended|watched|studied|worked|ate|walked|ran|played|spent|completed|woke)\b/i;
const BF_RANGE=/(?:\b(?:from|at)\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a|p)?\.?\s*(?:-|–|—|\bto\b|\btill\b|\buntil\b)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a|p)?\b\.?/i;
let BF_RECENT=[];
const hmToMin=v=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(v||""));return m&&+m[1]<24&&+m[2]<60?+m[1]*60+ +m[2]:null;};
const nowMinutes=()=>{const n=new Date();return n.getHours()*60+n.getMinutes();};

/** Reads a time range like 12:35-9:12, 11-1, 2pm-4:30pm or 14:00 to 15:30 out of text.
    Without am/pm it picks the reading that fits: a range that already ended when logging,
    one still ahead when planning, the night for sleep, and the same day when it can.
    start may be negative (began the day before) and end may pass 1440 (ends the next day). */
function bfParse(text,mode,date){
  const m=BF_RANGE.exec(String(text||""));if(!m)return null;
  const h1=+m[1],m1=+(m[2]||0),h2=+m[4],m2=+(m[5]||0);
  if(h1>24||h2>24||m1>59||m2>59)return null;
  const opts=(h,mi,ap)=>{ap=String(ap||"").toLowerCase()[0];
    if(ap==="a")return h>12||h===0?[]:[(h%12)*60+mi];
    if(ap==="p")return h>12||h===0?[]:[(h%12+12)*60+mi];
    if(h===0||h>12)return [(h%24)*60+mi];
    return [(h%12)*60+mi,(h%12+12)*60+mi];};
  const today=dayKey(),now=nowMinutes(),sleepy=/\b(sleep|slept|nap|napped|bed)\b/i.test(text);
  let best=null;
  for(const s0 of opts(h1,m1,m[3]||(m[6]&&h1<=h2&&h1<12?m[6]:"")))for(const e0 of opts(h2,m2,m[6]))
    for(const[s,e]of[[s0,e0],[s0,e0+1440],[s0-1440,e0]]){
      const d=e-s;if(d<5||d>960)continue;
      let sc=d/1000;
      if(s<0||e>1440)sc+=300;
      if(date===today){if(mode==="done"&&e>now)sc+=1000;if(mode==="plan"&&s<now-30)sc+=200;}
      if(sleepy&&[180-1440,180,180+1440].some(t=>s<=t&&e>=t))sc-=400;
      if(!best||sc<best.sc)best={start:s,end:e,sc};
    }
  return best?{start:best.start,end:best.end,match:m[0],index:m.index}:null;
}
/** The title without the times and lead-ins: "i wanted to study 11:00-1:00 WKB" → "Study WKB". */
function bfCleanTitle(t,p){
  let x=String(t||"");
  if(p)x=x.slice(0,p.index)+" "+x.slice(p.index+p.match.length);
  x=x.replace(/^\s*i\s+(?=\w)/i,"").replace(/^\s*((want(ed)?|need(ed)?|plan(ned)?|have|going|hope)\s+to|will|gonna|wanna)\s+/i,"")
    .replace(/\s{2,}/g," ").replace(/\s+([,.;:!?])/g,"$1").replace(/[\s,;:\-–—]+$/,"").trim();
  return x?x[0].toUpperCase()+x.slice(1):"";
}
function loggedBlocks(date){return S.timelineBlocks.filter(b=>b.date===date&&b.logged).sort((a,b)=>a.start-b.start);}
/** Domains worth a chip: your focus areas, then what you used most in the last 60 days. */
function bfDomains(){
  const since=dayKey(addDays(new Date(),-60)),mins={};
  for(const b of S.timelineBlocks)if(b.date>=since&&b.domain)mins[b.domain]=(mins[b.domain]||0)+(+b.dur||0);
  const used=Object.keys(mins).sort((a,b)=>mins[b]-mins[a]);
  return [...new Set([...(S.focusAreas||[]),...used,"Health","Personal","General"].map(d=>String(d||"").trim()).filter(Boolean))].slice(0,10);
}
/** Quick picks: what you add most often, topped up with everyday starters. */
function bfRecents(){
  const since=dayKey(addDays(new Date(),-60)),g=new Map();
  for(const b of S.timelineBlocks){
    if(b.date<since||!b.title)continue;
    const k=b.title.trim().toLowerCase(),o=g.get(k)||{n:0,durs:[],last:""};
    o.n++;o.durs.push(+b.dur||60);
    if(b.date>=o.last)Object.assign(o,{last:b.date,title:b.title.trim(),domain:b.domain,buffer:!!b.buffer});
    g.set(k,o);
  }
  const list=[...g.values()].sort((a,b)=>b.n-a.n||(a.last<b.last?1:-1)).slice(0,6)
    .map(o=>({title:o.title,domain:o.domain,dur:o.durs.sort((a,b)=>a-b)[Math.floor(o.durs.length/2)],buffer:o.buffer}));
  for(const s of BF_STARTERS){if(list.length>=6)break;if(!list.some(x=>x.title.toLowerCase()===s.title.toLowerCase()))list.push(s);}
  return list;
}
const bfF=name=>document.querySelector(`#mForm [name="${name}"]`);
function bfSetMode(mode,touched){
  const bf=$("#bf");if(!bf)return;
  bf.dataset.mode=mode;if(touched)bf.dataset.modeTouched="1";
  bfF("mode").value=mode;
  $$("#bf [data-action=bf-mode]").forEach(b=>{const on=b.dataset.v===mode;b.classList.toggle("sel",on);b.setAttribute("aria-checked",String(on));});
  const sb=$("#mForm button[type=submit]");if(sb&&bf.dataset.isNew)sb.textContent=mode==="done"?"Log as done →":"Add to plan →";
  bfRefresh();
}
function bfSetDomain(d,touched){
  const bf=$("#bf");if(!bf)return;
  if(touched)bf.dataset.domTouched="1";
  bfF("domain").value=d;
  let known=false;
  $$("#bf [data-action=bf-dom]").forEach(c=>{const on=c.dataset.v===d;known=known||on;c.classList.toggle("sel",on);c.setAttribute("aria-pressed",String(on));});
  const other=$("#bfDomOther"),oc=$("#bf [data-action=bf-other]");
  if(other){other.hidden=known;if(!known)other.value=d;}
  if(oc){oc.classList.toggle("sel",!known);oc.setAttribute("aria-pressed",String(!known));}
}
function bfRefresh(){
  const bf=$("#bf");if(!bf)return;
  const s=hmToMin(bfF("start").value),e0=hmToMin(bfF("end").value),dur=$("#bfDur"),warn=$("#bfWarn");
  if(s==null||e0==null){dur.textContent="";warn.textContent="";return;}
  const cross=e0<=s,e=cross?e0+1440:e0;
  dur.innerHTML=`<b class="mono">${pvaDur(e-s)}</b>${cross?`<span>ends the next day</span>`:""}`;
  $$("#bf [data-action=bf-dur]").forEach(c=>{const on=+c.dataset.v===e-s;c.classList.toggle("sel",on);c.setAttribute("aria-pressed",String(on));});
  const date=bfF("date").value,self=bf.dataset.id||"",logging=bf.dataset.mode==="done";
  const hit=S.timelineBlocks.filter(b=>b.date===date&&b.id!==self&&!b.buffer&&!!b.logged===logging&&b.start<Math.min(e,1440)&&b.start+b.dur>s);
  const calEl=$("#bfCal");
  if(calEl){
    const cal=bf.dataset.mode==="plan"&&typeof calFor==="function"
      ?calFor({title:bfF("title").value,domain:bfF("domain").value}):null;
    const cur=e-s;
    if(cal&&Math.abs(cal.ratio-1)>=0.15){
      const sug=Math.max(5,Math.round(cur*cal.ratio/5)*5);
      calEl.innerHTML=`Your ${esc(cal.name)} blocks usually ${calWording(cal.ratio)} (${cal.n} blocks). Plan ${sug} min instead? <button type="button" class="chip sm" data-action="bf-cal-use" data-v="${sug}">Use ${sug} min</button>`;
    }else calEl.innerHTML="";
  }
  warn.innerHTML=hit.length?`${UI_I.clock} Overlaps ${hit.slice(0,2).map(b=>`<b>${esc(b.title)}</b> (${pvaRange(b.start,b.start+b.dur)})`).join(", ")}${hit.length>2?` and ${hit.length-2} more`:""}. You can still save it.`:"";
}
function bfOnTitle(){
  const bf=$("#bf");if(!bf)return;
  const t=bfF("title").value,base=bf.dataset.baseDate;
  if(!bf.dataset.modeTouched&&bf.dataset.isNew)bfSetMode(BF_PAST.test(t)?"done":"plan");
  let p=bfParse(t,bf.dataset.mode,base);
  const out=$("#bfParsed");
  if(p&&bf.dataset.isNew&&!bf.dataset.modeTouched&&!BF_PAST.test(t)){
    // a range that is already over is something you did, not a plan
    const t0=parseD(base).getTime(),endTs=t0+p.end*60000,startTs=t0+p.start*60000;
    const want=endTs<=Date.now()?"done":startTs>=Date.now()-30*60000?"plan":bf.dataset.mode;
    if(want!==bf.dataset.mode){bfSetMode(want);p=bfParse(t,want,base);}
  }
  if(p&&!bf.dataset.timesTouched){
    let s=p.start,d=base;
    if(s<0){s+=1440;d=dayKey(addDays(parseD(base),-1));}
    bfF("date").value=d;bfF("start").value=minHM(s);bfF("end").value=minHM(p.end%1440);
    out.innerHTML=`${UI_I.check} Times read from what you typed: <b>${pvaRange(s,s+(p.end-p.start))}</b>${d!==base?", starting the day before":""}${s+(p.end-p.start)>1440?", ending the next day":""}`;
  }else if(!p)out.textContent="";
  if(!bf.dataset.domTouched){
    const words=t.toLowerCase();
    const dom=bfDomains().find(dm=>dm.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!["and","the","for","with","general"].includes(w)).some(w=>new RegExp(`\\b${w}\\b`).test(words)));
    if(dom)bfSetDomain(dom,false);
  }
  bfRefresh();
}
let bfReady=false;
function bfInit(){
  if(bfReady)return;bfReady=true;
  document.addEventListener("input",e=>{
    const t=e.target;if(!t||!t.closest||!t.closest("#bf"))return;
    const bf=$("#bf");
    if(t.name==="title")bfOnTitle();
    else if(t.name==="start"||t.name==="end"){bf.dataset.timesTouched="1";bfRefresh();}
    else if(t.name==="date"){bf.dataset.baseDate=t.value||bf.dataset.baseDate;bfRefresh();}
    else if(t.id==="bfDomOther"){bfF("domain").value=t.value;bf.dataset.domTouched="1";}
  });
}
Object.assign(Actions,{
  "bl-edit":(el,ds)=>{const b=byId(S.timelineBlocks,ds.id);if(b)blockModal(b);},
  "bf-mode":(el,ds)=>bfSetMode(ds.v==="done"?"done":"plan",true),
  "bf-dom":(el,ds)=>bfSetDomain(ds.v,true),
  "bf-other":()=>{const o=$("#bfDomOther");if(!o)return;o.hidden=false;o.focus();$$("#bf [data-action=bf-dom]").forEach(c=>{c.classList.remove("sel");c.setAttribute("aria-pressed","false");});const oc=$("#bf [data-action=bf-other]");if(oc){oc.classList.add("sel");oc.setAttribute("aria-pressed","true");}bfF("domain").value=o.value;},
  "bf-dur":(el,ds)=>{const s=hmToMin(bfF("start").value);if(s==null)return;bfF("end").value=minHM((s+ +ds.v)%1440);$("#bf").dataset.timesTouched="1";bfRefresh();},
  "bf-recent":(el,ds)=>{const r=BF_RECENT[+ds.i];if(!r)return;const bf=$("#bf");
    bfF("title").value=r.title;if(r.domain)bfSetDomain(r.domain,true);
    const s=hmToMin(bfF("start").value);if(s!=null){bfF("end").value=minHM((s+(r.dur||60))%1440);bf.dataset.timesTouched="1";}
    const bu=bfF("buffer");if(bu)bu.checked=!!r.buffer;
    $("#bfParsed").textContent="";bfRefresh();bfF("title").focus();},
  "bf-del":(el,ds)=>{Modal.close();setTimeout(()=>Actions["bl-del"](el,ds),180);},
  "bf-cal-use":(el,ds)=>{const s=hmToMin(bfF("start").value);if(s==null)return;
    bfF("end").value=minHM((s+ +ds.v)%1440);$("#bf").dataset.timesTouched="1";bfRefresh();}
});

function blockModal(b){
  bfInit();
  const isNew=!b,date=b?b.date:planDate(),logged=!!(b&&b.logged);
  const locked=!isNew&&!logged&&b.actualStart!=null;
  const now=nowMinutes(),slot=Math.min(23*60,Math.ceil((now+5)/15)*15);
  const start=b?b.start:(date===dayKey()?slot:9*60),dur=b?b.dur:60,mode=logged?"done":"plan";
  const doms=bfDomains(),dom=b?(b.domain||"General"):"";
  if(dom&&!doms.includes(dom))doms.push(dom);
  BF_RECENT=isNew?bfRecents():[];
  const tasks=S.tasks.filter(t=>!t.done||(b&&t.id===b.taskId)),linked=!!(b&&(b.taskId||b.projectId));
  const durs=[[15,"15m"],[30,"30m"],[45,"45m"],[60,"1h"],[90,"1½h"],[120,"2h"],[180,"3h"]];
  const body=`<div class="bf" id="bf" data-mode="${mode}" data-base-date="${date}" ${isNew?'data-is-new="1"':`data-id="${esc(b.id)}" data-times-touched="1" data-dom-touched="1" data-mode-touched="1"`}>
    <input type="hidden" name="mode" value="${mode}"><input type="hidden" name="domain" value="${esc(dom)}">
    ${isNew?`<div class="seg bf-mode" role="radiogroup" aria-label="Kind of block">
      <button type="button" role="radio" aria-checked="true" class="sel" data-action="bf-mode" data-v="plan">${UI_I.calendar} Plan it</button>
      <button type="button" role="radio" aria-checked="false" data-action="bf-mode" data-v="done">${UI_I.check} Already done</button></div>
    <p class="bf-hint bf-plan-only">Something you intend to do. Close it later, or let your focus sessions show what happened.</p>
    <p class="bf-hint bf-done-only">Something that already happened, like sleep or a class. It goes straight onto the Actual side.</p>`
    :`<p class="bf-hint"><span class="pva-chip ${logged?"good":"muted"}" style="margin-left:0">${logged?"Logged as done":"Planned block"}</span></p>`}
    <label class="f">What${isNew?` <span class="bf-opt">you can type the time too, like “Slept 12:35-9:12” or “Study WKB 11-1”</span>`:""}
      <input class="input" name="title" autocomplete="off" maxlength="300" value="${esc(b?b.title:"")}" placeholder="${isNew?"e.g. Study WKB 11-1":"Title"}" style="margin-top:.32rem"></label>
    <div class="bf-parsed" id="bfParsed" aria-live="polite"></div>
    ${BF_RECENT.length?`<div class="bf-row" role="group" aria-label="Quick picks">${BF_RECENT.map((r,i)=>`<button type="button" class="chip sm" data-action="bf-recent" data-i="${i}">${esc(r.title)}<span class="bf-chip-sub">${pvaDur(r.dur||60)}</span></button>`).join("")}</div>`:""}
    ${locked?`<p class="hint bf-lock">${UI_I.lock} Planned ${pvaRange(b.start,b.start+b.dur)} on ${esc(fmtD(b.date))}. The plan is kept as it was because actual times are recorded; change those with Close block.</p>
      <input type="hidden" name="date" value="${b.date}"><input type="hidden" name="start" value="${minHM(b.start)}"><input type="hidden" name="end" value="${minHM((b.start+b.dur)%1440)}">`
    :`<div class="bf-time">
      <label class="f bf-day">Day<input class="input" type="date" name="date" value="${date}" style="margin-top:.32rem"></label>
      <label class="f">${logged||mode==="done"?"From":"Start"}<input class="input" type="time" name="start" value="${minHM(start)}" style="margin-top:.32rem"></label>
      <label class="f">${logged?"To":"End"}<input class="input" type="time" name="end" value="${minHM((start+dur)%1440)}" style="margin-top:.32rem"></label>
      <div class="bf-dur" id="bfDur" aria-live="polite"></div></div>
    <div class="bf-row" role="group" aria-label="Length">${durs.map(([v,l])=>`<button type="button" class="chip sm" data-action="bf-dur" data-v="${v}" aria-pressed="false">${l}</button>`).join("")}</div>`}
    <div class="bf-warn" id="bfWarn" aria-live="polite"></div>
    <div class="bf-cal" id="bfCal" aria-live="polite"></div>
    <span class="bf-label">Domain</span>
    <div class="bf-row" role="group" aria-label="Domain">${doms.map(d=>`<button type="button" class="chip sm bf-dom${d===dom?" sel":""}" data-action="bf-dom" data-v="${esc(d)}" aria-pressed="${d===dom}"><i style="background:${dColor(d)[1]}"></i>${esc(d)}</button>`).join("")}
      <button type="button" class="chip sm" data-action="bf-other" aria-pressed="false">${UI_I.plus} Other</button></div>
    <input class="input" id="bfDomOther" list="bfDomList" maxlength="120" placeholder="Type a domain" hidden style="margin-top:.45rem"><datalist id="bfDomList">${[...new Set(S.timelineBlocks.map(x=>x.domain).filter(Boolean))].map(d=>`<option value="${esc(d)}"></option>`).join("")}</datalist>
    <div class="bf-plan-only">
      <label class="f" style="margin-top:.9rem">What does done look like? <span class="bf-opt">optional</span><input class="input" name="intention" maxlength="500" value="${esc(b&&b.intention||"")}" placeholder="e.g. Finish problem set 4" style="margin-top:.32rem"></label>
      <div class="bf-two">
        <label class="checkline"><input type="checkbox" name="buffer" ${b&&b.buffer?"checked":""}> It’s a break <span class="bf-opt">not counted as planned work</span></label>
        <label class="checkline"><input type="checkbox" name="fixed" ${b&&b.fixed?"checked":""}> Fixed time <span class="bf-opt">a class or meeting; replan won't move it</span></label>
        ${isNew?`<label class="f bf-repeat">Repeat<select class="input" name="repeat" style="margin-top:.32rem"><option value="once">Just this day</option><option value="daily">Every day for a week</option><option value="weekdays">Weekdays for a week</option><option value="weekly">Same day for 4 weeks</option></select></label>`:""}
      </div></div>
    <div class="bf-done-only">
      <label class="f" style="margin-top:.9rem">Note <span class="bf-opt">optional</span><input class="input" name="note" maxlength="2000" value="${esc(b&&b.outcome||"")}" placeholder="How did it go?" style="margin-top:.32rem"></label></div>
    <details class="bf-more"${linked?" open":""}><summary>Link to a task or project <span class="bf-opt">optional</span></summary>
      <p class="bf-hint">Linking puts this block’s time on that task or project.</p>
      <div class="field-row"><div><label class="f">Task<select class="input" name="taskId" style="margin-top:.32rem"><option value="">None</option>${tasks.map(t=>`<option value="${esc(t.id)}"${b&&b.taskId===t.id?" selected":""}>${esc(t.title)}</option>`).join("")}</select></label></div>
      <div><label class="f">Project<select class="input" name="projectId" style="margin-top:.32rem"><option value="">None</option>${S.projects.map(pr=>`<option value="${esc(pr.id)}"${b&&b.projectId===pr.id?" selected":""}>${esc(pr.title)}</option>`).join("")}</select></label></div></div></details>
    ${isNew?"":`<button type="button" class="btn btn-ghost btn-xs bf-del" data-action="bf-del" data-id="${esc(b.id)}">${UI_I.trash} Delete block</button>`}
  </div>`;
  openModal(isNew?"Add block":logged?"Edit logged time":"Edit block",isNew?"Plan ahead, or log what you already did.":"Change it and save.",body,v=>bfSubmit(v,b),isNew?"Add to plan":"Save",UI_I.calendar);
  if(!dom)bfSetDomain(isNew?(S.focusAreas&&S.focusAreas[0])||"General":"General",false);else bfSetDomain(dom,false);
  if(isNew)bfSetMode("plan");
  bfRefresh();
}

function bfNewBlock(date,start,end,common,mode,v){
  const dur=Math.max(5,end-start);
  const o=Object.assign({id:uid(),date,start,dur,done:false,status:"planned",actualStart:null,actualEnd:null,varianceReason:"",outcome:"",sessionIds:[],execState:null,intention:"",buffer:false},common);
  if(mode==="done")Object.assign(o,{done:true,status:"done",execState:"completed",logged:true,actualStart:start,actualEnd:start+dur,outcome:String(v.note||"").trim().slice(0,2000)});
  else Object.assign(o,{intention:String(v.intention||"").trim().slice(0,500),buffer:!!v.buffer,fixed:!!v.fixed});
  return o;
}
/** Days a new planned block goes on. */
function bfRepeatDates(date,repeat){
  const d0=parseD(date),out=[];
  if(repeat==="daily")for(let i=0;i<7;i++)out.push(dayKey(addDays(d0,i)));
  else if(repeat==="weekdays")for(let i=0;i<7;i++){const d=addDays(d0,i),w=d.getDay();if(w>0&&w<6)out.push(dayKey(d));}
  else if(repeat==="weekly")for(let i=0;i<4;i++)out.push(dayKey(addDays(d0,i*7)));
  return out.length?out:[date];
}
function bfSubmit(v,b){
  const mode=b?(b.logged?"done":"plan"):(v.mode==="done"?"done":"plan");
  const date=/^\d{4}-\d\d-\d\d$/.test(v.date||"")?v.date:(b?b.date:planDate());
  const p=bfParse(v.title,mode,date);
  const title=(bfCleanTitle(v.title,p)||(b&&b.title)||"Untitled block").slice(0,300);
  let s=hmToMin(v.start),e=hmToMin(v.end);
  if(s==null)s=b?b.start:9*60;
  if(e==null)e=s+60;
  if(e<=s)e+=1440;
  const common={title,domain:String(v.domain||"").trim().slice(0,120)||"General",taskId:v.taskId||null,projectId:v.projectId||null};
  const made=[];
  if(b){
    commit(b.logged?"edit-logged":"edit-block",()=>{
      Object.assign(b,common);
      if(b.logged){b.date=date;b.start=s;b.dur=Math.max(5,Math.min(1440,e)-s);b.actualStart=b.start;b.actualEnd=b.start+b.dur;b.outcome=String(v.note||"").trim().slice(0,2000);}
      else{b.intention=String(v.intention||"").trim().slice(0,500);b.buffer=!!v.buffer;b.fixed=!!v.fixed;
        if(b.actualStart==null){b.date=date;b.start=s;b.dur=Math.max(5,Math.min(1440,e)-s);}}
    });
    made.push(b);
  }else{
    const days=mode==="plan"?bfRepeatDates(date,v.repeat):[date];
    commit(mode==="done"?"log-block":"add-block",()=>{
      for(const d of days){
        // a block that runs past midnight is saved as two, one on each day
        made.push(bfNewBlock(d,s,Math.min(e,1440),common,mode,v));
        if(e>1440)made.push(bfNewBlock(dayKey(addDays(parseD(d),1)),0,e-1440,common,mode,v));
      }
      S.timelineBlocks.push(...made.filter(x=>!S.timelineBlocks.includes(x)));
    });
  }
  const view=planDate();
  if(!made.some(x=>x.date===view))setPlanDate(made[0].date);
  if(route==="planner")viewPlanner();else{try{Regions.plannerBlocks();Regions.exec();}catch(err){hwarn("bf.refresh",err);}}
  const where=made[0].date===dayKey()?"today":fmtD(made[0].date);
  toast(b?"Block updated":mode==="done"?`Logged ${title}, ${pvaDur(e-s)}`:made.length>1&&v.repeat&&v.repeat!=="once"?`Planned ${title} on ${new Set(made.map(x=>x.date)).size} days`:`Added ${title} to ${where}`);
  return made;
}
