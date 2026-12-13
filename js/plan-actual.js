"use strict";
/* ================================================================
   LAYER 17 — P1: true Plan vs Actual + entity-linking backbone
================================================================ */
const VAR_REASONS=["underestimated","interruption","low energy","technical problem","urgent work","dependency","intentional change"];
const EXEC_STATES=["completed","partial","cancelled","replaced","interrupted"];
function fmtVar(m){return (m>0?"+":"")+m+"m";}
function execRowHTML(b){
  const hasA=b.actualStart!=null&&b.actualEnd!=null;
  const sv=hasA?b.actualStart-b.start:0;
  const dv=hasA?(b.actualEnd-b.actualStart)-b.dur:0;
  const linkedTask=b.taskId?byId(S.tasks,b.taskId):null;
  const sessN=(b.sessionIds||[]).length;
  let varPills="";
  if(hasA){
    if(sv===0&&dv===0)varPills=`<span class="pill low">on plan</span>`;
    else{
      if(sv!==0)varPills+=`<span class="pill ${sv>0?"high":"med"}" title="Start variance">${fmtVar(sv)} start</span>`;
      if(dv!==0)varPills+=`<span class="pill ${dv>0?"high":"med"}" title="Duration variance">${fmtVar(dv)} dur</span>`;
    }
    if(b.varianceReason)varPills+=`<span class="tag">${esc(b.varianceReason)}</span>`;
  }
  return `<div class="row-item ${b.done?"done":""}">
    <button class="check ${b.done?"on":""}" role="checkbox" aria-checked="${!!b.done}" aria-label="Complete block: ${esc(b.title)}" data-action="bl-done" data-id="${b.id}">${b.done?UI_I.check:""}</button>
    <div class="t"><b>${b.buffer?UI_I.coffee+" ":""}${esc(b.title)}</b>
      <small class="mono">${UI_I.clock} ${minFmt(b.start)}–${minFmt(b.start+b.dur)}${hasA?` &nbsp;▶ ${minFmt(b.actualStart)}–${minFmt(b.actualEnd)}`:""}</small>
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
  const defStart=b.actualStart??b.start;
  const defEnd=b.actualEnd??defStart+b.dur;
  openModal("Complete block",b.title+" — record what actually happened.",
    `<div class="kv"><span class="k">Planned</span><span class="mono">${minFmt(b.start)} – ${minFmt(b.start+b.dur)} (${b.dur}m)</span></div>
     ${linked.length?`<div class="kv"><span class="k">Linked sessions</span><span class="mono">${linked.length} · ${autoMin} min focused</span></div>`:""}
     <div class="field-row"><div>${field("Actual start","actualStart",minFmt(defStart),"","time")}</div><div>${field("Actual end","actualEnd",minFmt(defEnd),"","time")}</div></div>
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
