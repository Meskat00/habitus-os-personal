"use strict";
/* ================================================================
   Plan my day, smart replan and estimate calibration (v5.7)
   Pure helpers (rpPlan, pdPlace, calFor) are unit-tested; the UI
   is one guided modal plus cards on Today / Planner / Analytics.
================================================================ */
function pdPrefs(){
  const wh=S.workHours&&typeof S.workHours==="object"?S.workHours:{};
  const br=S.breakPrefs&&typeof S.breakPrefs==="object"?S.breakPrefs:{};
  return{
    workStart:clamp(0,1439,Math.round(+wh.start)||540),
    workEnd:clamp(1,1440,Math.round(+wh.end)||1020),
    dayEnd:clamp(60,1440,Math.round(+S.dayEnd)||1320),
    brBetween:clamp(0,60,Math.round(br.between==null?10:+br.between)),
    brLong:clamp(0,90,Math.round(br.long==null?15:+br.long)),
    brLongAfter:clamp(30,480,Math.round(+br.longAfter)||90)
  };
}
function pdHighlight(date){return (S.highlights&&S.highlights[date])||null;}
function pdRound5(m){return Math.ceil(m/5)*5;}

/* ---------- Feature 3: estimate calibration ---------- */
function calTitleKey(title){
  return String(title||"").toLowerCase().replace(/[0-9]+/g," ").replace(/[^a-z\s]/g," ")
    .split(/\s+/).filter(Boolean).slice(0,3).join(" ");
}
function calMedian(a){
  const s=[...a].sort((x,y)=>x-y),n=s.length;
  return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2;
}
function calSamples(){
  const since=dayKey(addDays(new Date(),-60)),out=[];
  for(const b of S.timelineBlocks){
    if(!b||b.logged||b.buffer||b.date<since||!(+b.dur>0))continue;
    const w=pvaWindow(b);
    if(!w||!(w.end>w.start))continue;
    out.push({domain:(b.domain||"General").trim()||"General",key:calTitleKey(b.title),ratio:(w.end-w.start)/b.dur});
  }
  return out;
}
function calGroups(samples){
  const byTitle={},byDomain={};
  for(const s of samples||calSamples()){
    if(s.key)(byTitle[s.key]=byTitle[s.key]||[]).push(s.ratio);
    (byDomain[s.domain]=byDomain[s.domain]||[]).push(s.ratio);
  }
  const pack=(m,basis)=>Object.entries(m).filter(([,v])=>v.length>=3)
    .map(([name,v])=>({name,basis,n:v.length,ratio:clamp(0.5,2.5,calMedian(v))}));
  return{title:pack(byTitle,"title"),domain:pack(byDomain,"domain")};
}
/* Typical over/under-run for work like this, or null without enough history. */
function calFor(q){
  const g=calGroups();
  const key=calTitleKey(q&&q.title);
  const t=key&&g.title.find(x=>x.name===key);
  if(t)return{ratio:t.ratio,n:t.n,basis:"title",name:t.name};
  const d=g.domain.find(x=>x.name===((q&&q.domain)||"").trim());
  return d?{ratio:d.ratio,n:d.n,basis:"domain",name:d.name}:null;
}
function calWording(ratio){
  const pct=Math.round(Math.abs(ratio-1)*100);
  if(pct<10)return "about right";
  return ratio>1?`run ${pct}% long`:`finish ${pct}% early`;
}
function calAnalyticsHTML(){
  const g=calGroups(),rows=[...g.domain,...g.title].sort((a,b)=>b.n-a.n).slice(0,12);
  if(!rows.length)return `<div class="card" style="margin-top:1rem"><h3>How long things really take</h3>
    <p class="sub" style="margin-top:.4rem">Close a few blocks to see this. Once a kind of work has 3 finished blocks, Habitus learns whether it usually runs long or finishes early.</p></div>`;
  return `<div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>How long things really take</h3><span class="sub">last 60 days</span></div>
    <div style="overflow-x:auto"><table class="pd-table"><thead><tr><th>Work</th><th>Blocks</th><th>Typical result</th><th>Plan for a 60 min job</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><td>${esc(r.name)}${r.basis==="title"?' <span class="sub">(similar titles)</span>':""}</td><td class="mono">${r.n}</td>
      <td>${calWording(r.ratio)}</td><td class="mono">${Math.round(60*r.ratio/5)*5} min</td></tr>`).join("")}</tbody></table></div></div>`;
}

/* ---------- shared placement engine ---------- */
/* Place items into free gaps. occupied: [{start,end}] that must be respected.
   Returns {placed:[{...item,start,end}], unfit:[item]}. Breaks are inserted
   between placed items (longer after a long stretch). */
function pdPlaceInto(items,occupied,from,until,prefs){
  const occ=[...occupied].sort((a,b)=>a.start-b.start);
  const placed=[],unfit=[];
  let cursor=from,stretch=0;
  const gapStart=(dur,after)=>{
    let c=Math.max(after,from);
    for(const o of occ){
      if(o.end<=c)continue;
      if(c+dur<=o.start)break;
      c=Math.max(c,o.end);
    }
    return c;
  };
  for(const it of items){
    const dur=Math.max(5,Math.round(it.dur));
    const start=gapStart(dur,cursor);
    if(start+dur>until){unfit.push(it);continue;}
    const end=start+dur;
    placed.push(Object.assign({},it,{start,end,dur}));
    occ.push({start,end});occ.sort((a,b)=>a.start-b.start);
    stretch+=dur;
    const br=stretch>=prefs.brLongAfter?prefs.brLong:prefs.brBetween;
    if(stretch>=prefs.brLongAfter)stretch=0;
    cursor=end+br;
  }
  return{placed,unfit};
}
/* Plan-my-day placement: highlight + high-energy first (best hours = the
   first free slots), low-energy last, inside working hours. */
function pdPlace(items,date,nowMin,prefs,existing){
  const p=prefs||pdPrefs();
  const blocks=existing||S.timelineBlocks.filter(b=>b.date===date);
  const occupied=blocks.map(b=>({start:b.start,end:b.start+b.dur}));
  const from=date===dayKey()?Math.max(p.workStart,pdRound5(nowMin)):p.workStart;
  const rank=it=>it.highlight?0:it.energy==="high"?1:it.energy==="low"?3:2;
  const ordered=[...items].sort((a,b)=>rank(a)-rank(b));
  return pdPlaceInto(ordered,occupied,from,p.workEnd,p);
}

/* ---------- Feature 2: smart replan ---------- */
/* Pure: which of today's remaining blocks move where. Never moves done,
   logged, started, fixed or break blocks. */
function rpPlan(date,nowMin,prefs,blocksOpt){
  const p=prefs||pdPrefs();
  const blocks=blocksOpt||S.timelineBlocks.filter(b=>b.date===date);
  const hl=pdHighlight(date);
  const isMovable=b=>!b.done&&!b.logged&&!b.buffer&&!b.fixed&&b.actualStart==null&&b.date===date;
  const movable=blocks.filter(isMovable);
  const occupied=blocks.filter(b=>!movable.includes(b)).map(b=>({start:b.start,end:b.start+b.dur}));
  const isHl=b=>!!(hl&&((hl.taskId&&b.taskId===hl.taskId)||b.title===hl.title));
  const ordered=[...movable].sort((a,b)=>(isHl(b)-isHl(a))||a.start-b.start);
  const from=Math.max(pdRound5(nowMin),p.workStart);
  const items=ordered.map(b=>({id:b.id,title:b.title,dur:b.dur,from:b.start}));
  const {placed,unfit}=pdPlaceInto(items,occupied,from,p.dayEnd,p);
  return{
    moves:placed.filter(x=>x.start!==x.from).map(x=>({id:x.id,title:x.title,from:x.from,to:x.start,dur:x.dur})),
    kept:placed.filter(x=>x.start===x.from).map(x=>x.id),
    unfit:unfit.map(x=>x.id)
  };
}
function rpSlippedBlock(){
  const t=dayKey(),acts=pvaActuals(t),now=nowMinutes();
  return plannerBlocks(t).find(b=>!b.buffer&&!b.fixed&&
    (pvaStatus(b,t,acts)==="missed"||(b.start+15<now&&!b.done&&b.actualStart==null&&b.start+b.dur>now)))||null;
}
function rpNudgeHTML(){
  const b=rpSlippedBlock();
  if(!b)return "";
  return `<div class="card pd-nudge" style="margin-bottom:1rem"><div class="plan-col-head">
    <h3>${UI_I.clock} Your ${minFmt(b.start)} block slipped</h3>
    <span class="sub">${esc(b.title)}</span></div>
    <p class="sub" style="margin:.35rem 0 .7rem">Replan the rest of today around what is fixed?</p>
    <button class="btn btn-primary btn-sm" data-action="rp-open">Replan rest of today</button></div>`;
}
let rpState=null;
function rpOpen(){
  const date=dayKey(),plan=rpPlan(date,nowMinutes());
  rpState={date,plan,unfitChoice:{}};
  if(!plan.moves.length&&!plan.unfit.length){toast("Your plan still works — nothing to move.");return;}
  const unfitBlocks=plan.unfit.map(id=>byId(S.timelineBlocks,id)).filter(Boolean);
  openModal("Replan rest of today","Fixed blocks, breaks and finished work stay where they are.",
    `${plan.moves.length?`<div class="pd-list">${plan.moves.map(m=>`<div class="kv"><span class="k">${esc(m.title)}</span>
      <span class="mono">${minFmt(m.from)} → ${minFmt(m.to)}</span></div>`).join("")}</div>`
      :`<p class="sub">Nothing needs to move.</p>`}
     ${unfitBlocks.length?`<h3 style="margin:.9rem 0 .4rem">Doesn't fit today</h3>${unfitBlocks.map(b=>`
      <div class="kv"><span class="k">${esc(b.title)} <span class="sub">(${pvaDur(b.dur)})</span></span>
      <span class="seg" role="group" aria-label="What to do with ${esc(b.title)}">
        <button type="button" data-action="rp-unfit" data-id="${b.id}" data-v="tomorrow" class="sel" aria-pressed="true">Tomorrow</button>
        <button type="button" data-action="rp-unfit" data-id="${b.id}" data-v="drop" aria-pressed="false">Drop</button></span></div>`).join("")}`:""}`,
    ()=>rpApply(),"Apply replan",UI_I.clock);
}
function rpApply(){
  if(!rpState)return;
  const {date,plan,unfitChoice}=rpState;rpState=null;
  const before=new Map();
  const remember=b=>{if(!before.has(b.id))before.set(b.id,{date:b.date,start:b.start});};
  commit("replan",()=>{
    for(const m of plan.moves){const b=byId(S.timelineBlocks,m.id);if(b){remember(b);b.start=m.to;}}
    for(const id of plan.unfit){
      const b=byId(S.timelineBlocks,id);if(!b)continue;remember(b);
      if((unfitChoice[id]||"tomorrow")==="drop"){b.date="";continue;}
      const tm=dayKey(addDays(parseD(date),1));
      const occ=S.timelineBlocks.filter(x=>x.date===tm&&x.id!==id).map(x=>({start:x.start,end:x.start+x.dur}));
      const fits=!occ.some(o=>b.start<o.end&&b.start+b.dur>o.start);
      b.date=tm;
      if(!fits){const r=pdPlaceInto([{dur:b.dur}],occ,pdPrefs().workStart,pdPrefs().dayEnd,pdPrefs());
        if(r.placed.length)b.start=r.placed[0].start;}
    }
  });
  Undo.push("replan",()=>{for(const[id,old]of before){const b=byId(S.timelineBlocks,id);if(b){b.date=old.date;b.start=old.start;}}});
  render();toastUndo("Rest of today replanned");
}

/* ---------- Feature 1: plan my day ---------- */
let pdState=null;
function pdCandidates(date){
  const open=S.tasks.filter(t=>!t.done);
  const seen=new Set(),out=[];
  const add=(t,why)=>{if(t&&!seen.has(t.id)){seen.add(t.id);out.push({task:t,why});}};
  open.filter(t=>t.mustWin).forEach(t=>add(t,"must-win"));
  open.filter(t=>t.due===date).forEach(t=>add(t,"due today"));
  open.filter(t=>t.due&&t.due<date).forEach(t=>add(t,"overdue"));
  open.filter(t=>t.priority==="high").forEach(t=>add(t,"high priority"));
  return out;
}
function pdEstimate(task){
  const base=clamp(5,480,+task.estimated||30);
  const pr=task.projectId?byId(S.projects,task.projectId):null;
  const cal=calFor({title:task.title,domain:pr?pr.title:""});
  if(cal&&Math.abs(cal.ratio-1)>=0.1)
    return{mins:Math.max(5,Math.round(base*cal.ratio/5)*5),adjusted:true,cal};
  return{mins:base,adjusted:false,cal:null};
}
function pdFreeMinutes(date){
  const p=pdPrefs();
  const used=S.timelineBlocks.filter(b=>b.date===date&&!b.buffer)
    .reduce((a,b)=>a+Math.max(0,Math.min(b.start+b.dur,p.workEnd)-Math.max(b.start,p.workStart)),0);
  return Math.max(0,(p.workEnd-p.workStart)-used);
}
function pdOpen(date){
  date=date||dayKey();
  if(!pdState||pdState.date!==date){
    const y=dayKey(addDays(parseD(date),-1));
    const review=[
      ...plannerBlocks(y).filter(b=>!b.done&&!b.buffer).map(b=>({kind:"block",id:b.id,title:b.title,choice:"today"})),
      ...S.tasks.filter(t=>!t.done&&t.due&&t.due<date).map(t=>({kind:"task",id:t.id,title:t.title,choice:"today"}))
    ];
    const cands=pdCandidates(date).map(({task,why})=>{
      const est=pdEstimate(task);
      const already=task.blockId&&S.timelineBlocks.some(b=>b.id===task.blockId&&b.date===date);
      return{id:task.id,title:task.title,why,mins:est.mins,adjusted:est.adjusted,cal:est.cal,
        energy:task.energy||"med",checked:!!(task.mustWin||task.due===date)&&!already,already:!!already};
    });
    pdState={date,step:review.length?1:2,review,items:cands,highlightId:null,highlightTitle:"",placed:null,unfit:[]};
  }
  pdRender();
}
function pdClose(){const el=$("#pdBack");if(el)el.remove();}
function pdChosen(){return pdState.items.filter(i=>i.checked&&!i.already);}
function pdStepHTML(){
  const st=pdState,p=pdPrefs();
  if(st.step===1){
    const y=dayKey(addDays(parseD(st.date),-1));
    const yBlocks=plannerBlocks(y).filter(b=>!b.buffer);
    const focus=S.focusSessions.filter(s=>s.date===y&&isFocusSession(s)).reduce((a,s)=>a+(+s.minutes||0),0);
    return `<p class="sub">Yesterday: ${yBlocks.filter(b=>b.done).length} of ${yBlocks.length} blocks done · ${pvaDur(focus)} focus.</p>
    <div class="pd-list">${st.review.map((r,i)=>`<div class="pd-row"><span class="pd-row-t">${esc(r.title)}</span>
      <span class="seg" role="group" aria-label="What to do with ${esc(r.title)}">
      ${[["today","Today"],["later","Later this week"],["drop","Drop"]].map(([v,l])=>
        `<button type="button" data-action="pd-review" data-i="${i}" data-v="${v}" class="${r.choice===v?"sel":""}" aria-pressed="${r.choice===v}">${l}</button>`).join("")}
      </span></div>`).join("")}</div>`;
  }
  if(st.step===2){
    const chosen=pdChosen(),total=chosen.reduce((a,i)=>a+i.mins,0),free=pdFreeMinutes(st.date);
    const pct=free?Math.round(total/free*100):(total?999:0);
    const dropHint=pct>100?[...chosen].sort((a,b)=>{
      const pr=t=>({high:0,med:1,low:2}[(byId(S.tasks,t.id)||{}).priority||"med"]);
      return pr(b)-pr(a);})[0]:null;
    const mits=(S.weeklyPlan&&S.weeklyPlan.mits||[]).filter(m=>m.text&&!m.done);
    return `${mits.length?`<p class="sub" style="margin-bottom:.6rem">This week's most important: ${mits.map(m=>esc(m.text)).join(" · ")}</p>`:""}
    <div class="pd-cap ${pct>100?"bad":pct>85?"warn":""}"><b class="mono">${pvaDur(total)} chosen</b> of ${pvaDur(free)} free
      <div class="bar" role="progressbar" aria-valuenow="${Math.min(100,pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="Chosen work against free time"><i style="width:${Math.min(100,pct)}%"></i></div>
      ${pct>100&&dropHint?`<span>That is more than the day holds. Consider dropping <b>${esc(dropHint.title)}</b>. <button class="btn btn-ghost btn-xs" data-action="pd-drop-item" data-id="${dropHint.id}">Drop it</button></span>`:""}</div>
    <div class="pd-list">${st.items.map(i=>`<div class="pd-row">
      <label class="checkline" style="flex:1;min-width:0"><input type="checkbox" data-pd-check="${i.id}" ${i.checked?"checked":""} ${i.already?"disabled":""}>
      <span class="pd-row-t">${esc(i.title)} <small class="sub">${i.already?"already on the planner":esc(i.why)}</small>
      ${i.adjusted?`<span class="pva-chip accent" title="Adjusted from your history: ${esc(i.cal.name)} ${calWording(i.cal.ratio)} (${i.cal.n} blocks)">adjusted</span>`:""}</span></label>
      <label class="sub"><input class="input pd-mins" type="number" min="5" max="480" step="5" value="${i.mins}" data-pd-mins="${i.id}" aria-label="Estimate in minutes for ${esc(i.title)}"> min</label>
    </div>`).join("")||`<p class="sub">No tasks waiting. Add one below, or <button class="btn btn-ghost btn-xs" data-action="pd-scratch">plan from scratch</button> with the block form.</p>`}</div>
    <div class="pd-row" style="margin-top:.7rem"><input class="input" id="pdNewTitle" placeholder="+ Add a task" aria-label="New task title" style="flex:1;min-width:0">
      <input class="input pd-mins" id="pdNewMins" type="number" min="5" max="480" step="5" value="30" aria-label="New task estimate in minutes">
      <button class="btn btn-sm" data-action="pd-add-task">Add</button></div>
    <p class="hint">Working hours ${minFmt(p.workStart)}–${minFmt(p.workEnd)} · change them in Settings → Planner.</p>`;
  }
  if(st.step===3){
    const chosen=pdChosen();
    return `<p class="sub" style="margin-bottom:.7rem">One highlight makes the day a win, even if the rest slips.</p>
    <div class="pd-list" role="radiogroup" aria-label="Today's highlight">${chosen.map(i=>`
      <button type="button" role="radio" aria-checked="${st.highlightId===i.id}" class="pd-radio ${st.highlightId===i.id?"sel":""}" data-action="pd-highlight" data-id="${i.id}">${esc(i.title)} <small class="sub">${pvaDur(i.mins)}</small></button>`).join("")}</div>
    <label class="f" style="margin-top:.8rem">Or type your own<input class="input" id="pdHlTitle" value="${esc(st.highlightTitle)}" placeholder="e.g. Finish the WKB problem set" style="margin-top:.32rem"></label>`;
  }
  const placed=st.placed||[],unfit=st.unfit||[];
  return `<div class="pd-list">${placed.map((x,i)=>`<div class="pd-row pd-slot">
      <span class="pd-slot-main"><span class="mono pd-slot-time">${pvaRange(x.start,x.end)}</span><span class="pd-row-t">${esc(x.title)}${x.highlight?' <span class="pva-chip accent">highlight</span>':""}</span></span>
      <span class="pd-slot-act"><button class="btn btn-ghost btn-xs" data-action="pd-nudge" data-i="${i}" data-v="-15" aria-label="Move ${esc(x.title)} 15 minutes earlier">−15</button>
      <button class="btn btn-ghost btn-xs" data-action="pd-nudge" data-i="${i}" data-v="15" aria-label="Move ${esc(x.title)} 15 minutes later">+15</button>
      <button class="icon-btn" data-action="pd-remove" data-i="${i}" aria-label="Remove ${esc(x.title)}">${UI_I.x}</button></span></div>`).join("")
      ||`<p class="sub">Nothing placed yet.</p>`}</div>
    ${unfit.length?`<h3 style="margin:.9rem 0 .4rem">Doesn't fit today</h3>${unfit.map(x=>`<div class="kv"><span class="k">${esc(x.title)}</span>
      <span><button class="btn btn-ghost btn-xs" data-action="pd-unfit" data-id="${x.id}" data-v="tomorrow">Tomorrow</button>
      <button class="btn btn-ghost btn-xs" data-action="pd-unfit" data-id="${x.id}" data-v="drop">Drop</button></span></div>`).join("")}`:""}`;
}
function pdRender(){
  pdClose();
  const st=pdState;
  const titles={1:"Yesterday, briefly",2:"Pick today's work",3:"Choose your highlight",4:"Your day, time-boxed"};
  document.body.insertAdjacentHTML("beforeend",`<div class="ob-back" id="pdBack">
    <div class="ob-card pd-card" role="dialog" aria-modal="true" aria-label="Plan my day">
      <div class="plan-col-head"><h3 class="font-display">${titles[st.step]}</h3><span class="sub">Step ${st.step} of 4</span></div>
      <div class="pd-body">${pdStepHTML()}</div>
      <div class="ob-foot">
        <button class="btn btn-ghost" data-action="pd-back" ${st.step===1||(st.step===2&&!st.review.length)?"disabled style='opacity:0'":""}>← Back</button>
        <button class="btn btn-ghost" data-action="pd-close">Close</button>
        ${st.step<4?`<button class="btn btn-primary" data-action="pd-next">Next →</button>`
          :`<button class="btn btn-primary" data-action="pd-commit">Add to planner</button>`}
      </div></div></div>`);
  const first=$("#pdBack input:not([disabled]), #pdBack button:not([disabled])");
  if(first)first.focus();
}
function pdPreparePlacement(){
  const st=pdState,chosen=pdChosen().map(i=>Object.assign({},i,{dur:i.mins,highlight:i.id===st.highlightId}));
  const r=pdPlace(chosen,st.date,nowMinutes());
  st.placed=r.placed;st.unfit=r.unfit;
}
function pdCommit(){
  const st=pdState,date=st.date;
  const createdIds=[],taskPrev=new Map(),hlPrev=S.highlights?S.highlights[date]:undefined;
  commit("plan-day",()=>{
    for(const r of st.review){
      if(r.choice==="today")continue;
      const later=dayKey(addDays(parseD(date),2));
      if(r.kind==="task"){const t=byId(S.tasks,r.id);if(t&&r.choice==="later")t.due=later;}
      else{const b=byId(S.timelineBlocks,r.id);if(b)b.date=r.choice==="later"?later:"";}
    }
    for(const x of st.placed||[]){
      const t=byId(S.tasks,x.id);
      if(t&&t.blockId&&S.timelineBlocks.some(b=>b.id===t.blockId&&b.date===date))continue;
      const pr=t&&t.projectId?byId(S.projects,t.projectId):null;
      const nb={id:uid(),date,title:x.title,start:x.start,dur:x.dur,done:false,
        domain:pr?pr.title:"General",taskId:t?t.id:null,projectId:t?t.projectId||null:null,
        intention:"",buffer:false,fixed:false,status:"planned",actualStart:null,actualEnd:null,
        varianceReason:"",outcome:"",sessionIds:[]};
      S.timelineBlocks.push(nb);createdIds.push(nb.id);
      if(t){taskPrev.set(t.id,{blockId:t.blockId,mustWin:t.mustWin,estimated:t.estimated});
        t.blockId=nb.id;t.estimated=String(x.dur);}
    }
    for(const x of st.unfit||[]){
      if(x.choice!=="tomorrow")continue;
      const t=byId(S.tasks,x.id);if(t)t.due=dayKey(addDays(parseD(date),1));
    }
    if(!S.highlights)S.highlights={};
    const hlTask=st.highlightId?byId(S.tasks,st.highlightId):null;
    S.highlights[date]={title:st.highlightTitle.trim()||(hlTask?hlTask.title:""),
      taskId:hlTask?hlTask.id:null,done:false,planned:true};
    if(hlTask)hlTask.mustWin=true;
  });
  Undo.push("plan my day",()=>{
    S.timelineBlocks=S.timelineBlocks.filter(b=>!createdIds.includes(b.id));
    for(const[id,old]of taskPrev){const t=byId(S.tasks,id);if(t)Object.assign(t,old);}
    if(hlPrev===undefined)delete S.highlights[date];else S.highlights[date]=hlPrev;
  });
  pdState=null;pdClose();render();toastUndo("Day planned");
}
function pdTodayCardHTML(){
  const t=dayKey(),hl=pdHighlight(t),hour=new Date().getHours();
  if(hl&&hl.planned){
    return `<div class="card pd-today" style="margin-bottom:1rem"><div class="plan-col-head">
      <h3>${UI_I.target} Today's highlight</h3>
      <button class="btn btn-ghost btn-sm" data-action="rp-open">Replan</button></div>
      <label class="checkline" style="margin-top:.4rem"><input type="checkbox" data-action-change="pd-hl-done" ${hl.done?"checked":""}>
      <span style="${hl.done?"text-decoration:line-through;opacity:.65":""}">${esc(hl.title||"Your highlight")}</span></label></div>
      ${rpNudgeHTML()}`;
  }
  if(hour>=14)return rpNudgeHTML();
  return `<div class="card pd-today" style="margin-bottom:1rem"><div class="plan-col-head">
    <h3>${UI_I.sunrise} Plan your day</h3><span class="sub">about 3 minutes</span></div>
    <p class="sub" style="margin:.35rem 0 .7rem">Yesterday, today's work, one highlight, then a realistic time-boxed plan.</p>
    <button class="btn btn-primary btn-sm" data-action="pd-open">Plan my day</button></div>${rpNudgeHTML()}`;
}
function pdSettingsHTML(){
  const p=pdPrefs();
  const chips=(name,cur)=>`<span class="seg" role="group" aria-label="${name}">${[0,5,10,15].map(v=>
    `<button type="button" data-action="pd-break" data-k="${name}" data-v="${v}" class="${cur===v?"sel":""}" aria-pressed="${cur===v}">${v} min</button>`).join("")}</span>`;
  return `<div class="card" id="setAnchor-planner" style="margin-top:1rem"><h3>${UI_I.calendar} Planner</h3>
    <div class="sub" style="margin-bottom:.6rem">Working hours shape Plan my day, replan and the capacity card.</div>
    <div class="kv"><span class="k">Working hours</span><span>
      <input class="input pd-time" type="time" id="pdWorkStart" value="${minHM(p.workStart)}" aria-label="Working hours start"> –
      <input class="input pd-time" type="time" id="pdWorkEnd" value="${minHM(p.workEnd)}" aria-label="Working hours end"></span></div>
    <div class="kv"><span class="k">Latest replan may use</span>
      <input class="input pd-time" type="time" id="pdDayEnd" value="${minHM(p.dayEnd)}" aria-label="Latest time replan may use"></div>
    <div class="kv"><span class="k">Break between blocks</span>${chips("between",p.brBetween)}</div>
    <div class="kv"><span class="k">Longer break after ${p.brLongAfter} min of focus</span>${chips("long",p.brLong)}</div>
  </div>`;
}
const PD_ACTIONS={
  "pd-open":()=>pdOpen(dayKey()),
  "pd-open-plan":()=>pdOpen(planDate()),
  "pd-close":()=>pdClose(),
  "pd-back":()=>{if(pdState.step>1){pdState.step--;if(pdState.step===1&&!pdState.review.length)pdState.step=2;pdRender();}},
  "pd-next":()=>{
    const st=pdState;
    if(st.step===2&&!pdChosen().length){toast("Pick at least one thing, or add a task.");return;}
    if(st.step===3){
      const inp=$("#pdHlTitle");if(inp)st.highlightTitle=inp.value;
      if(!st.highlightId&&!st.highlightTitle.trim()){
        const first=pdChosen()[0];if(first)st.highlightId=first.id;
      }
      pdPreparePlacement();
    }
    st.step=Math.min(4,st.step+1);pdRender();
  },
  "pd-commit":()=>pdCommit(),
  "pd-review":(el,ds)=>{pdState.review[+ds.i].choice=ds.v;pdRender();},
  "pd-drop-item":(el,ds)=>{const i=pdState.items.find(x=>x.id===ds.id);if(i)i.checked=false;pdRender();},
  "pd-add-task":()=>{
    const title=($("#pdNewTitle")||{}).value||"",mins=clamp(5,480,+($("#pdNewMins")||{}).value||30);
    if(!title.trim()){toast("Give the task a title first.");return;}
    const t={id:uid(),title:title.trim(),priority:"med",due:pdState.date,estimated:String(mins),
      done:false,doneDate:"",createdAt:dayKey(),mustWin:false,top:false,energy:"med",tags:[],status:"open",
      projectId:null,goalId:null,blockId:null,actualMin:null};
    commit("add-task",()=>S.tasks.unshift(t));
    pdState.items.push({id:t.id,title:t.title,why:"added now",mins,adjusted:false,cal:null,energy:"med",checked:true,already:false});
    pdRender();
  },
  "pd-scratch":()=>{pdClose();go("planner");setTimeout(()=>blockModal(),90);},
  "pd-highlight":(el,ds)=>{pdState.highlightId=ds.id;pdState.highlightTitle="";pdRender();},
  "pd-nudge":(el,ds)=>{
    const x=pdState.placed[+ds.i];if(!x)return;
    const len=x.end-x.start;x.start=clamp(0,1440-len,x.start+ +ds.v);x.end=x.start+len;pdRender();
  },
  "pd-remove":(el,ds)=>{const[x]=pdState.placed.splice(+ds.i,1);if(x)pdState.unfit.push(x);pdRender();},
  "pd-unfit":(el,ds)=>{const x=pdState.unfit.find(u=>u.id===ds.id);if(x)x.choice=ds.v;toast(ds.v==="tomorrow"?"Moved to tomorrow when you add the plan":"Dropped from today");},
  "rp-open":()=>rpOpen(),
  "rp-unfit":(el,ds)=>{
    if(rpState)rpState.unfitChoice[ds.id]=ds.v;
    const seg=el.parentElement;
    if(seg)$$("button",seg).forEach(b=>{const on=b===el;b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));});
  },
  "pd-break":(el,ds)=>{
    commit("planner-prefs",()=>{if(!S.breakPrefs)S.breakPrefs={between:10,long:15,longAfter:90};S.breakPrefs[ds.k]=+ds.v;});
    render();
  }
};
let pdReady=false;
function pdInit(){
  if(pdReady)return;pdReady=true;
  document.addEventListener("change",e=>{
    const t=e.target;if(!t||!t.dataset)return;
    if(t.dataset.pdCheck){const i=pdState&&pdState.items.find(x=>x.id===t.dataset.pdCheck);if(i){i.checked=t.checked;pdRender();}}
    if(t.dataset.actionChange==="pd-hl-done"){
      const date=dayKey();
      commit("highlight-done",()=>{if(S.highlights&&S.highlights[date])S.highlights[date].done=t.checked;});
      render();
    }
    if(["pdWorkStart","pdWorkEnd","pdDayEnd"].includes(t.id)){
      const v=hmToMin(t.value);if(v==null)return;
      commit("planner-prefs",()=>{
        if(!S.workHours)S.workHours={start:540,end:1020};
        if(t.id==="pdWorkStart")S.workHours.start=v;
        if(t.id==="pdWorkEnd")S.workHours.end=v;
        if(t.id==="pdDayEnd")S.dayEnd=v;
      });
      toast("Planner hours saved");
    }
  });
  document.addEventListener("input",e=>{
    const t=e.target;if(!t||!t.dataset)return;
    if(t.dataset.pdMins){const i=pdState&&pdState.items.find(x=>x.id===t.dataset.pdMins);
      if(i)i.mins=clamp(5,480,+t.value||30);}
    if(t.id==="pdHlTitle"&&pdState){pdState.highlightTitle=t.value;if(t.value.trim())pdState.highlightId=null;}
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&$("#pdBack"))pdClose();
  });
}
