"use strict";
/* ================================================================
   LAYER 18A — P2: Learn system (topics, spaced review, error log,
   resources) + spaced-repetition engine
================================================================ */
const ERR_CATS=["Conceptual","Algebra","Sign/unit","Formula recall","Interpretation","Time management","Careless error"];
function mapOldErrCat(c){const m={"concept gap":"Conceptual","wrong formula":"Formula recall","algebra slip":"Algebra","units":"Sign/unit","misread question":"Interpretation","strategy":"Interpretation","careless":"Careless error"};return m[c]||c;}
let resFilter="all",probFilter="all";
function scheduleNext(it,q){
  it.reviewCount=(it.reviewCount||0)+1;
  it.lastReviewed=dayKey();
  let ease=it.ease||2.5;
  ease=Math.max(1.3,ease+(0.1-(5-q)*(0.08+(5-q)*0.02)));
  it.ease=Math.round(ease*100)/100;
  let iv;
  if(q<3)iv=1;
  else if(it.reviewCount<=1)iv=1;
  else if(it.reviewCount===2)iv=3;
  else iv=Math.max(3,Math.round((it.prevInterval||3)*ease));
  it.prevInterval=iv;
  it.nextReview=dayKey(addDays(new Date(),iv));
}
function reviewQueue(){
  const t=dayKey();
  return [
    ...S.topics.filter(x=>(x.nextReview||"")<=t).map(x=>({kind:"topics",it:x})),
    ...S.problems.filter(x=>(x.nextReview||"")<=t&&x.status!=="mastered").map(x=>({kind:"problems",it:x}))
  ].sort((a,b)=>String(a.it.nextReview||"").localeCompare(String(b.it.nextReview||"")));
}
function dueReviewCount(){return reviewQueue().length;}
function topicAccuracy(tid){
  const atts=[];
  for(const p of S.problems)if(p.topicId===tid)for(const a of (p.attempts||[]))atts.push(a);
  if(!atts.length)return null;
  const good=atts.filter(a=>(a.quality||0)>=3).length;
  return good/atts.length;
}
/* ---------- shared pieces for the Learn pages ---------- */
const lxSep=' <span class="lx-dot" aria-hidden="true">·</span> ';
const lxJoin=(...p)=>p.filter(x=>x!=null&&String(x).trim()!=="").join(lxSep);
const lxCap=s=>{s=String(s||"");return s?s[0].toUpperCase()+s.slice(1):"";};
/** A calm badge for a review date: red only when it is really overdue. */
function lxDue(next,showFuture){
  if(!next)return "";
  const d=Math.round((parseD(dayKey())-parseD(next))/864e5);
  if(d>0)return `<span class="pva-chip bad lx-badge">Overdue ${d} day${d>1?"s":""}</span>`;
  if(d===0)return `<span class="pva-chip warn lx-badge">Due today</span>`;
  if(!showFuture)return "";
  return `<span class="pva-chip muted lx-badge">${d===-1?"Tomorrow":fmtD(next)}</span>`;
}
const lxIcon=(action,id,icon,label,extra)=>`<button type="button" class="icon-btn" data-action="${action}" data-id="${esc(id||"")}"${extra||""} title="${esc(label)}" aria-label="${esc(label)}">${icon}</button>`;
function learnStats(){
  const t=dayKey(),q=reviewQueue(),since=dayKey(addDays(new Date(),-30));
  const atts=S.problems.flatMap(p=>(p.attempts||[]).filter(a=>!a.date||a.date>=since));
  const open=S.problems.filter(p=>p.status!=="mastered").length;
  return{q,overdue:q.filter(e=>(e.it.nextReview||"")<t).length,
    mast:S.topics.length?Math.round(S.topics.reduce((a,x)=>a+(+x.mastery||0),0)/S.topics.length):null,
    acc:atts.length?Math.round(atts.filter(a=>(a.quality||0)>=3).length/atts.length*100):null,attempts:atts.length,
    open,mastered:S.problems.length-open};
}
function learnStatsHTML(){
  const L=learnStats();
  const tile=(k,v,s,c)=>`<div class="pva-stat${c?" "+c:""}"><span class="k">${k}</span><b class="mono">${v}</b><span class="s">${s}</span></div>`;
  return `<div class="pva-stats lx-stats">
    ${tile("Due today",L.q.length,L.overdue?`${L.overdue} overdue`:L.q.length?"On schedule":"All caught up",L.overdue?"bad":"")}
    ${tile("Average mastery",L.mast==null?"—":L.mast+"%",`${S.topics.length} topic${S.topics.length===1?"":"s"}`)}
    ${tile("Accuracy, 30 days",L.acc==null?"—":L.acc+"%",L.attempts?`${L.attempts} attempt${L.attempts===1?"":"s"}`:"No attempts yet",L.acc!=null&&L.acc<60?"warn":"")}
    ${tile("Open problems",L.open,`${L.mastered} mastered`)}
  </div>`;
}
/* ---------- topics ---------- */
function weakTopicsHTML(){
  const rows=S.topics.map(t=>({t,acc:topicAccuracy(t.id),n:S.problems.filter(p=>p.topicId===t.id).reduce((a,p)=>a+(p.attempts||[]).length,0)}))
    .filter(({t,acc})=>(acc!=null&&acc<0.6)||(t.mastery||0)<40)
    .sort((a,b)=>(a.acc??1)-(b.acc??1)||(a.t.mastery||0)-(b.t.mastery||0));
  if(!rows.length)return emptyHTML(UI_I.muscle,"Nothing weak right now. Keep it up.");
  return rows.slice(0,6).map(({t,acc,n})=>`<div class="lx-mini"><div class="t"><b>${esc(t.name)}</b>
    <small>${lxJoin(`Mastery ${t.mastery||0}%`,acc!=null?`accuracy ${Math.round(acc*100)}% over ${n} attempt${n===1?"":"s"}`:"no attempts yet")}</small></div>
    <button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="topics" data-id="${t.id}">Practice</button></div>`).join("");
}
/** The next 7 days of reviews as small labelled bars; today includes anything overdue. */
function reviewSchedHTML(){
  const t=dayKey(),days=Array.from({length:7},(_,i)=>dayKey(addDays(new Date(),i)));
  const n=days.map(d=>d===t?reviewQueue().length:S.topics.filter(x=>x.nextReview===d).length+S.problems.filter(p=>p.nextReview===d&&p.status!=="mastered").length);
  const max=Math.max(1,...n),lbl=d=>d===t?"Today":parseD(d).toLocaleDateString(undefined,{weekday:"short"});
  return `<div class="lx-week" role="img" aria-label="Reviews in the next 7 days: ${days.map((d,i)=>`${lbl(d)} ${n[i]}`).join(", ")}">
    ${days.map((d,i)=>`<div class="lx-day${d===t?" is-today":""}" title="${esc(fmtD(d))}: ${n[i]} to review"><span class="n mono">${n[i]}</span><div class="b"><i style="height:${n[i]?Math.max(8,n[i]/max*100):0}%"></i></div><span class="d">${lbl(d)}</span></div>`).join("")}</div>`;
}
const lxStage=s=>lxCap(s||"learning");
function topicRowHTML(t,depth){
  const kids=S.topics.filter(x=>x.parentId===t.id),m=+t.mastery||0;
  return `<li class="lx-row" style="--depth:${depth}">
    <div class="lx-row-main"><button type="button" class="lx-name" data-action="edit-topic" data-id="${t.id}">${esc(t.name)}</button>
      <span class="lx-stage">${esc(lxStage(t.stage))}</span>${lxDue(t.nextReview)}</div>
    <div class="lx-bar" role="progressbar" aria-valuenow="${m}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t.name)} mastery"><i style="width:${m}%"></i></div><span class="lx-pct mono">${m}%</span>
    <div class="lx-acts">${lxIcon("review-one",t.id,UI_I.play,"Review "+t.name,' data-kind="topics"')}${lxIcon("add-topic","",UI_I.plus,"Add a subtopic",` data-parent="${t.id}"`)}${lxIcon("del-topic",t.id,UI_I.trash,"Delete "+t.name)}</div>
  </li>${kids.map(c=>topicRowHTML(c,depth+1)).join("")}`;
}
function topicMapHTML(){
  const roots=S.topics.filter(t=>!t.parentId||!byId(S.topics,t.parentId));
  if(!roots.length)return `<div class="card">${emptyHTML(UI_I.grad,"No topics yet. Add the subjects you're learning, then their subtopics.",`<button class="btn btn-primary btn-sm" data-action="add-topic">${UI_I.plus} New topic</button>`)}</div>`;
  const all=id=>{const k=S.topics.filter(x=>x.parentId===id);return k.concat(...k.map(x=>all(x.id)));};
  return roots.map(r=>{
    const sub=all(r.id),m=+r.mastery||0,due=[r,...sub].filter(x=>(x.nextReview||"")<=dayKey()).length;
    return `<section class="card lx-tree" aria-label="${esc(r.name)}">
      <header class="lx-tree-head">
        <div class="lx-ring" style="--p:${m}" role="img" aria-label="Mastery ${m}%"><b class="mono">${m}</b></div>
        <div class="t"><h3><button type="button" class="lx-name" data-action="edit-topic" data-id="${r.id}">${esc(r.name)}</button></h3>
          <div class="lx-meta">${lxJoin(esc(r.subject||""),lxStage(r.stage),sub.length?`${sub.length} subtopic${sub.length>1?"s":""}`:"",due?`${due} due`:"")}</div></div>
        <div class="lx-tree-acts"><button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="topics" data-id="${r.id}">${UI_I.play} Review</button>
          <div class="lx-acts">${lxIcon("add-topic","",UI_I.plus,"Add a subtopic",` data-parent="${r.id}"`)}${lxIcon("del-topic",r.id,UI_I.trash,"Delete "+r.name)}</div></div>
      </header>
      ${sub.length?`<ul class="lx-rows">${S.topics.filter(x=>x.parentId===r.id).map(c=>topicRowHTML(c,0)).join("")}</ul>`
        :`<button type="button" class="lx-add" data-action="add-topic" data-parent="${r.id}">${UI_I.plus} Add a subtopic</button>`}
    </section>`;}).join("");
}
/* ---------- review ---------- */
function learnQueueHTML(){
  const q=reviewQueue();
  if(!q.length)return emptyHTML(UI_I.party,"Nothing to review. Your memory is fresh.");
  return q.slice(0,12).map(e=>{const it=e.it,isT=e.kind==="topics",tp=!isT&&it.topicId?byId(S.topics,it.topicId):null;
    return `<div class="lx-q"><span class="lx-type ${isT?"is-topic":"is-problem"}" aria-hidden="true">${isT?UI_I.grad:UI_I.notebook||UI_I.book}</span>
    <div class="t"><b>${esc(isT?it.name:(it.statement||"Problem"))}</b><small>${lxJoin(isT?"Topic":"Problem",esc(isT?it.subject:it.source),tp?esc(tp.name):"",!isT&&it.errorCat?esc(it.errorCat):"")}</small></div>
    ${lxDue(it.nextReview)}
    <button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="${e.kind}" data-id="${it.id}">${isT?"Review":"Retry"}</button></div>`;}).join("")
    +(q.length>12?`<p class="hint">and ${q.length-12} more in the session</p>`:"");
}
function reviewHeroHTML(){
  const L=learnStats(),nt=L.q.filter(e=>e.kind==="topics").length,np=L.q.length-nt,mins=nt*3+np*6;
  if(!L.q.length)return `<div class="card lx-hero is-clear"><div><span class="k">Today</span><b class="font-display">All caught up</b><p class="sub">Nothing is due. The next reviews are below.</p></div></div>`;
  return `<div class="card lx-hero"><div><span class="k">Today’s session</span><b class="font-display">${L.q.length} to review</b>
    <p class="sub">${lxJoin(nt?`${nt} topic${nt>1?"s":""}`:"",np?`${np} problem${np>1?"s":""}`:"",`about ${mins} min`)}${L.overdue?` · <span class="lx-warn">${L.overdue} overdue</span>`:""}</p></div>
    <button class="btn btn-primary" data-action="start-review">${UI_I.play} Start review</button></div>`;
}
/* ---------- problems ---------- */
const PROB_ST={open:["Open","muted"],reviewed:["Reviewed","accent"],mastered:["Mastered","good"]};
const lxDiff=d=>{d=clamp(1,5,+d||3);return `<span class="lx-diff" role="img" aria-label="Difficulty ${d} of 5">${"●".repeat(d)}<span>${"●".repeat(5-d)}</span></span>`;};
function problemListHTML(){
  let list=[...S.problems].reverse();
  if(probFilter!=="all")list=list.filter(p=>p.status===probFilter);
  if(!list.length)return emptyHTML(UI_I.notebook,probFilter==="all"?"No problems logged yet. Every mistake you log becomes a lesson.":`No ${probFilter} problems.`);
  return list.map(p=>{
    const tp=p.topicId?byId(S.topics,p.topicId):null,[sl,sc]=PROB_ST[p.status]||PROB_ST.open,n=(p.attempts||[]).length;
    return `<article class="lx-prob st-${esc(p.status||"open")}">
      <div class="lx-prob-main"><button type="button" class="lx-name lx-clamp" data-action="edit-problem" data-id="${p.id}">${esc(p.statement||"Untitled problem")}</button>
        <div class="lx-meta">${lxJoin(esc(p.source||""),tp?`${UI_I.grad} ${esc(tp.name)}`:"",esc(p.errorCat||""),lxDiff(p.difficulty),n?`${n} attempt${n>1?"s":""}`:"")}</div>
        ${p.lesson?`<p class="lx-lesson">${UI_I.bulb}<span>${esc(p.lesson)}</span></p>`:""}</div>
      <div class="lx-prob-side"><div class="lx-badges">${p.status!=="open"?`<span class="pva-chip ${sc} lx-badge">${p.status==="mastered"?UI_I.check+" ":""}${sl}</span>`:""}${p.status!=="mastered"?lxDue(p.nextReview):""}</div>
        <div class="lx-prob-acts">${p.status!=="mastered"?`<button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="problems" data-id="${p.id}">Retry</button>`:""}
          <div class="lx-acts">${lxIcon("edit-problem",p.id,UI_I.pen,"Edit problem")}${lxIcon("del-problem",p.id,UI_I.trash,"Delete problem")}</div></div></div>
    </article>`;}).join("");
}
/** Where mistakes come from: logged problems by error category. */
function errorCatsHTML(){
  const c={};for(const p of S.problems){const k=p.errorCat||"Uncategorised";c[k]=(c[k]||0)+1;}
  const rows=Object.entries(c).sort((a,b)=>b[1]-a[1]);
  if(!rows.length)return emptyHTML(UI_I.chart,"Log problems to see where your mistakes come from.");
  const max=rows[0][1];
  return `<div class="lx-hbars">${rows.map(([k,n])=>`<div class="lx-hbar"><span class="l">${esc(k)}</span><div class="b"><i style="width:${n/max*100}%"></i></div><span class="n mono">${n}</span></div>`).join("")}</div>`;
}
/* ---------- resources ---------- */
const RES_ST={done:["Done","good"],"in progress":["In progress","accent"],reading:["In progress","accent"],watching:["In progress","accent"],queued:["Queued","muted"]};
function resListHTML(){
  let list=[...S.resources].reverse();
  if(resFilter!=="all")list=list.filter(r=>r.kind===resFilter);
  if(!list.length)return emptyHTML(UI_I.bookmark,resFilter==="watching"?"Nothing saved to watch yet.":"Nothing saved to read yet.");
  return list.map(r=>{
    let host="";try{host=r.url?new URL(r.url).hostname.replace(/^www\./,""):"";}catch(e){host="";}
    const title=r.url?`<a class="lx-link" href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)} <span aria-hidden="true">↗</span></a>`:`<b>${esc(r.title)}</b>`;
    const [sl,sc]=RES_ST[r.status]||[lxCap(r.status||"queued"),"muted"];
    const stars=r.rating?`<span class="lx-stars" role="img" aria-label="Rated ${r.rating} of 5">${"★".repeat(r.rating)}<span>${"★".repeat(5-r.rating)}</span></span>`:"";
    return `<div class="lx-q lx-res"><span class="lx-type" aria-hidden="true">${r.kind==="watching"?UI_I.play:UI_I.book}</span>
    <div class="t">${title}<small>${lxJoin(esc(host),stars)}</small></div>
    <span class="pva-chip ${sc} lx-badge">${esc(sl)}</span>
    <div class="lx-acts">${lxIcon("edit-resource",r.id,UI_I.pen,"Edit "+r.title)}${lxIcon("del-resource",r.id,UI_I.trash,"Delete "+r.title)}</div></div>`;
  }).join("");
}
const LEARN_TABS=[["quantum","Quantum"],["topics","Topics"],["review","Review"],["problems","Problems"]];
function learnTabsHTML(){
  const n={topics:S.topics.length,review:reviewQueue().length,problems:S.problems.filter(p=>p.status!=="mastered").length};
  return `<div class="seg lx-tabs" role="tablist" aria-label="Learn">${LEARN_TABS.map(([id,label])=>`<button role="tab" aria-selected="${learnTab===id}" class="${learnTab===id?"sel":""}" data-action="learn-tab" data-v="${id}">${label}${n[id]?`<span class="lx-count">${n[id]}</span>`:""}</button>`).join("")}</div>`;
}
const LEARN_HEAD={
  topics:[`Topics`,"What you’re learning, how well you know it, and what needs work."],
  review:[`Spaced review`,"Each topic and problem comes back just before you would forget it."],
  problems:[`Problems`,"Every mistake, why it happened, and the lesson you took from it."]};
function viewLearn(){
  if(learnTab==="quantum"){QuantumWorkspace.render();return;}
  const q=reviewQueue(),[title,sub]=LEARN_HEAD[learnTab]||LEARN_HEAD.topics;
  const acts=learnTab==="topics"?`<button class="btn btn-primary" data-action="add-topic">${UI_I.plus} New topic</button>`
    :learnTab==="problems"?`<button class="btn btn-primary" data-action="add-problem">${UI_I.plus} Log a problem</button>`
    :`<button class="btn btn-sm" data-action="gre-drill">${UI_I.target} Problem flashcards</button>`;
  const side=`<div class="card"><div class="plan-col-head"><h3>Next 7 days</h3><span class="sub">Reviews coming up</span></div><div id="reviewSched">${reviewSchedHTML()}</div></div>
    <div class="card"><div class="plan-col-head"><h3>Needs attention</h3><span class="sub">Low mastery or accuracy</span></div><div id="weakTopics">${weakTopicsHTML()}</div></div>`;
  let body="";
  if(learnTab==="topics"){
    body=`<div class="lx-layout"><div class="lx-main" id="topicMap">${topicMapHTML()}</div><aside class="lx-side"><div class="card"><div class="plan-col-head"><h3>Needs attention</h3><span class="sub">Low mastery or accuracy</span></div><div id="weakTopics">${weakTopicsHTML()}</div></div></aside></div>`;
  }else if(learnTab==="review"){
    body=`<div class="lx-layout"><div class="lx-main">${reviewHeroHTML()}${typeof greReviewCardHTML==="function"?greReviewCardHTML():""}
      <div class="card"><div class="plan-col-head"><h3>Queue</h3><span class="sub">Oldest first</span></div><div id="learnQueue">${learnQueueHTML()}</div></div></div>
      <aside class="lx-side">${side}</aside></div>`;
  }else{
    const cnt=f=>f==="all"?S.problems.length:S.problems.filter(p=>p.status===f).length;
    body=`<div class="lx-layout"><div class="lx-main"><div class="card"><div class="plan-col-head lx-head-wrap"><h3>Problems</h3>
      <div class="seg" role="group" aria-label="Show problems">${["all","open","reviewed","mastered"].map(f=>`<button data-action="prob-filter" data-v="${f}" class="${probFilter===f?"sel":""}" aria-pressed="${probFilter===f}">${lxCap(f)}<span class="lx-count">${cnt(f)}</span></button>`).join("")}</div></div>
      <div id="problemList">${problemListHTML()}</div></div></div>
      <aside class="lx-side"><div class="card"><div class="plan-col-head"><h3>Where mistakes come from</h3></div><div id="errorCats">${errorCatsHTML()}</div></div>
        <div class="card"><div class="plan-col-head"><h3>Needs attention</h3><span class="sub">Low mastery or accuracy</span></div><div id="weakTopics">${weakTopicsHTML()}</div></div></aside></div>`;
  }
  /* The sidebar lists each Learn section, so the page has no second tab strip. */
  setHTML("#view",`${viewHead(title,sub,acts)}${learnTab==="review"?learnStatsHTML():""}${body}`);
}
/* ---------- topic modal ---------- */
const TOPIC_STAGES=["learning","practicing","review","mastered"];
function topicModal(t,parentId){
  const isNew=!t;t=t||{name:"",subject:"DFT",parentId:parentId||null,mastery:20,confidence:3,notes:"",stage:"learning",formulas:[],nextReview:dayKey()};
  const pOpts=`<option value="">— Top level —</option>`+S.topics.filter(x=>!isNew||x.id!==t.id).map(x=>`<option value="${x.id}"${t.parentId===x.id?" selected":""}>${esc(x.name)}</option>`).join("");
  openModal(isNew?"New topic":"Edit topic","Map the territory before you conquer it.",
    field("Topic","name",t.name,"e.g. Kohn–Sham equations")+
    `<div class="field-row"><div>${field("Subject","subject",t.subject,"DFT")}</div>
    <div><label class="f" for="mTPar">Parent topic</label><select class="input" id="mTPar" name="parentId" style="margin-top:.32rem">${pOpts}</select></div></div>`+
    `<div class="field-row"><div><label class="f" for="mTMas">Mastery · <output id="tmOut" class="mono">${t.mastery}%</output></label><input type="range" id="mTMas" name="mastery" min="0" max="100" value="${t.mastery}" data-out="tmOut"/></div>
    <div><label class="f" for="mTConf">Confidence (1–5)</label><select class="input" id="mTConf" name="confidence" style="margin-top:.32rem">${[1,2,3,4,5].map(i=>`<option${t.confidence===i?" selected":""}>${i}</option>`).join("")}</select></div></div>`+
    `<div class="field-row"><div><label class="f" for="mTStage">Stage</label><select class="input" id="mTStage" name="stage" style="margin-top:.32rem">${TOPIC_STAGES.map(s=>`<option${t.stage===s?" selected":""}>${s}</option>`).join("")}</select></div>
    <div>${field("Next review", "nextReview", t.nextReview||dayKey(), "", "date")}</div></div>`+
    `<label class="f" for="mTNotes">Notes</label><textarea class="input" id="mTNotes" name="notes" rows="2" style="margin-top:.32rem" placeholder="Key ideas…">${esc(t.notes||"")}</textarea>`+
    `<label class="f" for="mTForm">Formula / derivation cards (one per line)</label><textarea class="input mono" id="mTForm" name="formulas" rows="2" style="margin-top:.32rem" placeholder="E_n = n²π²ℏ² / 2mL²">${esc((t.formulas||[]).join("\n"))}</textarea>`,
    v=>{const obj={name:String(v.name||"").trim()||"Untitled topic",subject:v.subject||"",parentId:v.parentId||null,stage:v.stage,
      mastery:clamp(0,100,+v.mastery||0),confidence:+v.confidence||3,notes:String(v.notes||"").trim(),
      nextReview:v.nextReview||dayKey(),formulas:String(v.formulas||"").split("\n").map(s=>s.trim()).filter(Boolean)};
      commit(isNew?"add-topic":"edit-topic",()=>{
        if(isNew)S.topics.push(Object.assign({id:uid(),lastReviewed:null,reviewCount:0,ease:2.5,prevInterval:0},obj));
        else Object.assign(t,obj);});
      Regions.topics();Regions.learnQueue();toast(isNew?"Topic added":"Topic updated");},
    isNew?"Add topic":"Save",UI_I.grad);
}
/* ---------- problem modal ---------- */
function problemModal(p){
  const isNew=!p;p=p||{topicId:"",subject:"GRE Physics",source:"",statement:"",attempt:"",errorCat:"concept gap",lesson:"",status:"open",difficulty:3};
  const tOpts=`<option value="">—</option>`+S.topics.map(t=>`<option value="${t.id}"${p.topicId===t.id?" selected":""}>${esc(t.name)}</option>`).join("");
  openModal(isNew?"Log problem":"Edit problem","Capture the error, extract the lesson.",
    `<div class="field-row"><div><label class="f" for="mPTopic">Topic</label><select class="input" id="mPTopic" name="topicId" style="margin-top:.32rem">${tOpts}</select></div>
    <div>${field("Subject","subject",p.subject,"GRE Physics")}</div></div>`+
    field("Source","source",p.source,"e.g. REA test 3, Q12")+
    `<label class="f" for="mPState">Problem statement</label><textarea class="input" id="mPState" name="statement" rows="2" style="margin-top:.32rem">${esc(p.statement||"")}</textarea>`+
    `<label class="f" for="mPAtt">Your attempt / where it went wrong</label><textarea class="input" id="mPAtt" name="attempt" rows="2" style="margin-top:.32rem">${esc(p.attempt||"")}</textarea>`+
    `<div class="field-row"><div><label class="f" for="mPErr">Error category</label><select class="input" id="mPErr" name="errorCat" style="margin-top:.32rem">${ERR_CATS.map(c=>`<option${p.errorCat===c?" selected":""}>${c}</option>`).join("")}</select></div>
    <div><label class="f" for="mPDiff">Difficulty</label><select class="input" id="mPDiff" name="difficulty" style="margin-top:.32rem">${[1,2,3,4,5].map(i=>`<option${p.difficulty===i?" selected":""}>${i}</option>`).join("")}</select></div></div>`+
    (typeof greAreaSelectHTML==="function"?greAreaSelectHTML(p.greArea||""):"")+
    `<label class="f" for="mPLess">Lesson learned</label><textarea class="input" id="mPLess" name="lesson" rows="2" style="margin-top:.32rem" placeholder="What will you do differently?">${esc(p.lesson||"")}</textarea>`+
    `<label class="f" for="mPStatus">Status</label><select class="input" id="mPStatus" name="status" style="margin-top:.32rem">${["open","reviewed","mastered"].map(s=>`<option${p.status===s?" selected":""}>${s}</option>`).join("")}</select>`,
    v=>{const obj={topicId:v.topicId||null,subject:String(v.subject||"").trim(),source:String(v.source||"").trim(),
      statement:String(v.statement||"").trim(),attempt:String(v.attempt||"").trim(),errorCat:v.errorCat,
      lesson:String(v.lesson||"").trim(),status:v.status,difficulty:+v.difficulty||3,greArea:typeof GRE_AREA_IDS!=="undefined"&&GRE_AREA_IDS.includes(v.greArea)?v.greArea:""};
      commit(isNew?"add-problem":"edit-problem",()=>{
        if(isNew)S.problems.push(Object.assign({id:uid(),date:dayKey(),lastReviewed:null,nextReview:dayKey(),reviewCount:0,ease:2.5,prevInterval:0},obj));
        else Object.assign(p,obj);});
      Regions.problems();Regions.learnQueue();toast(isNew?"Problem logged":"Problem updated");},
    isNew?"Log problem":"Save",UI_I.notebook);
}
/* ---------- resource modal ---------- */
function resourceModal(r){
  const isNew=!r||!r.id;r=Object.assign({title:"",url:"",kind:"reading",topicId:"",status:"to-do",rating:0,notes:""},r||{});
  const tOpts=`<option value="">—</option>`+S.topics.map(t=>`<option value="${t.id}"${r.topicId===t.id?" selected":""}>${esc(t.name)}</option>`).join("");
  const qOpts=`<option value="">—</option>`+S.quantumTopics.map(t=>`<option value="${t.id}"${r.quantumTopicId===t.id?" selected":""}>${esc(t.title)}</option>`).join("");
  openModal(isNew?"Add resource":"Edit resource","Reading and watching, in one place.",
    field("Title","title",r.title,"e.g. DFT in a nutshell (video)")+
    field("URL","url",r.url,"https://…")+
    `<div class="field-row"><div><label class="f" for="mRKind">Kind</label><select class="input" id="mRKind" name="kind" style="margin-top:.32rem">${["reading","watching"].map(k=>`<option${r.kind===k?" selected":""}>${k}</option>`).join("")}</select></div>
    <div><label class="f" for="mRTopic">Topic</label><select class="input" id="mRTopic" name="topicId" style="margin-top:.32rem">${tOpts}</select></div></div>`+
    `<div class="field-row"><div><label class="f" for="mRStatus">Status</label><select class="input" id="mRStatus" name="status" style="margin-top:.32rem">${["to-do","doing","done"].map(s=>`<option${r.status===s?" selected":""}>${s}</option>`).join("")}</select></div>
    <div><label class="f" for="mRRate">Rating</label><select class="input" id="mRRate" name="rating" style="margin-top:.32rem">${[0,1,2,3,4,5].map(i=>`<option value="${i}"${+r.rating===i?" selected":""}>${i===0?"—":("★".repeat(i))}</option>`).join("")}</select></div></div>`+
    `<label class="f" for="mRNotes">Notes</label><textarea class="input" id="mRNotes" name="notes" rows="2" style="margin-top:.32rem">${esc(r.notes||"")}</textarea>`+
    `<details style="margin-top:.6rem"><summary class="sub" style="cursor:pointer">${UI_I.atom} Quantum link</summary>
     <div style="margin-top:.5rem"><label class="checkline"><input type="checkbox" name="quantum" ${r.quantum?"checked":""}/> Quantum computing resource</label></div>
     <div class="field-row"><div><label class="f" for="mRQTopic">Quantum topic</label><select class="input" id="mRQTopic" name="quantumTopicId" style="margin-top:.32rem">${qOpts}</select></div>
     <div><label class="f" for="mRQStage">Roadmap stage</label><select class="input" id="mRQStage" name="quantumStage" style="margin-top:.32rem"><option value="">—</option>${Q_ROADMAP.map(s=>`<option value="${s.n}"${String(r.quantumStage)===String(s.n)?" selected":""}>Stage ${s.n} · ${esc(s.name)}</option>`).join("")}</select></div></div>
     <label class="f" for="mRQProg">Progress · <output id="rqProgOut" class="mono">${r.progress||0}%</output></label>
     <input type="range" id="mRQProg" name="progress" min="0" max="100" value="${r.progress||0}" data-out="rqProgOut"/></details>`,
    v=>{const obj={title:String(v.title||"").trim()||"Untitled",url:String(v.url||"").trim(),kind:v.kind,topicId:v.topicId||null,
      status:v.status,rating:+v.rating||0,notes:String(v.notes||"").trim(),
      quantum:!!v.quantum,quantumTopicId:v.quantumTopicId||null,
      quantumStage:v.quantumStage===""?null:+v.quantumStage,progress:clamp(0,100,+v.progress||0)};
      commit(isNew?"add-resource":"edit-resource",()=>{
        if(isNew)S.resources.push(Object.assign({id:uid()},obj));else Object.assign(r,obj);});
      Regions.resources();toast(isNew?"Resource saved":"Resource updated");},
    isNew?"Add resource":"Save",UI_I.bookmark);
}
/* ---------- review flow ---------- */
function reviewModal(entry){
  const kind=entry.kind,it=entry.it,isT=kind==="topics";
  const body=isT
    ?`<h3 class="font-display" style="margin-bottom:.4rem">${esc(it.name)}</h3><p class="ob-sub2">${esc(it.notes||"No notes on this topic yet.")}</p><div class="kv"><span class="k">Mastery</span><span class="mono">${it.mastery||0}%</span></div><div class="kv"><span class="k">Stage</span><span>${esc(it.stage||"learning")}</span></div>${(it.formulas||[]).length?`<div class="hint" style="margin:.4rem 0">Formula cards</div>`+(it.formulas||[]).map(f=>`<div class="mono" style="background:var(--surface2);border-radius:8px;padding:.5rem .7rem;margin-bottom:.35rem;font-size:.9rem">${esc(f)}</div>`).join(""):""}`
    :`<h3 class="font-display" style="margin-bottom:.4rem">Problem recall</h3><p style="line-height:1.6">${esc(it.statement||"")}</p>
     <div class="kv"><span class="k">Source</span><span>${esc(it.source||"—")}</span></div>
     <div class="kv"><span class="k">Error type</span><span>${esc(it.errorCat||"—")}</span></div>
     <p class="hint">Try to recall the lesson before rating.</p>`;
  openModal("Review",isT?"How well do you know this?":"How solid is the fix?",
    body+`<div class="mood-row" id="rqRow" role="group" aria-label="Recall quality">${[1,2,3,4,5].map(q=>`<button type="button" class="mood-btn" data-q="${q}" aria-label="Quality ${q} of 5">${q}</button>`).join("")}</div>
    <p class="hint">1 = forgot · 3 = shaky · 5 = perfect recall</p>`,
    null,"",UI_I.star);
  const row=$("#rqRow");
  if(row)row.addEventListener("click",e=>{
    const b=e.target.closest("[data-q]");if(!b)return;
    const q=+b.dataset.q;
    commit("review",()=>{
      const o=byId(S[kind],it.id);if(!o)return;
      scheduleNext(o,q);
      if(isT){o.mastery=clamp(0,100,(o.mastery||0)+(q>=4?6:q===3?2:q===2?-4:-8));
        if(o.mastery>=85&&o.reviewCount>=3)o.stage="mastered";else if(o.mastery>=55)o.stage="practicing";else o.stage="review";}
      else{if(!Array.isArray(o.attempts))o.attempts=[];o.attempts.push({date:dayKey(),quality:q});
        if(q>=4&&o.reviewCount>=2)o.status="reviewed";}
    });
    Modal.close();
    Regions.learnQueue();Regions.topics();Regions.problems();
    const nq=reviewQueue();
    if(nq.length){toast(`Rated ${q}/5 · ${nq.length} more due`);setTimeout(()=>reviewModal(nq[0]),350);}
    else toast("All caught up");
  });
}
/* ---------- GRE drill ---------- */
let DRILL=null;
function greDrillModal(){
  const pool=S.problems.filter(p=>/gre/i.test(p.subject||"")&&p.status!=="mastered");
  const list=(pool.length?pool:S.problems.filter(p=>p.status!=="mastered"));
  if(!list.length){toast("No problems to drill — log some first");return;}
  openModal("GRE drill","Mixed-topic flashcard drill.",
    `<label class="checkline"><input type="checkbox" name="timed" style="width:18px;height:18px"/> Timed mode · 90 seconds per card</label>`,
    v=>{DRILL={list:[...list].sort(()=>Math.random()-0.5).slice(0,10),i:0,show:false,timed:!!v.timed,deadline:0,timer:null};drillPaint();},
    "Start drill",UI_I.target);
}
function drillTick(){
  const d=DRILL;if(!d||!d.timed)return;
  const left=Math.max(0,Math.ceil((d.deadline-Date.now())/1000));
  const el=$("#drillTimer");if(el)el.textContent=left+"s";
  if(left<=0){d.show=true;drillPaint();}
}
function drillPaint(){
  const d=DRILL;if(!d)return;
  if(d.i>=d.list.length){if(d.timer)clearInterval(d.timer);Modal.close();DRILL=null;Regions.problems();Regions.learnQueue();toast("Drill complete");return;}
  const p=d.list[d.i];
  if(d.timed&&!d.show){d.deadline=Date.now()+90000;if(d.timer)clearInterval(d.timer);d.timer=setInterval(drillTick,500);}
  else if(d.timer){clearInterval(d.timer);d.timer=null;}
  openModal(`Drill · ${d.i+1} of ${d.list.length}`,(d.timed?`<span class="mono" id="drillTimer" aria-label="Time left">90s</span> · `:"")+esc(p.source||"Problem"),
    `<p style="font-size:1.05rem;line-height:1.65">${esc(p.statement||"")}</p>`+
    (d.show
      ?`<div class="kv"><span class="k">Lesson</span><span>${esc(p.lesson||"—")}</span></div>
        <div class="kv"><span class="k">Error type</span><span>${esc(p.errorCat||"—")}</span></div>
        <div class="mood-row" id="dqRow" role="group" aria-label="Recall quality">${[1,2,3,4,5].map(q=>`<button type="button" class="mood-btn" data-dq="${q}" aria-label="Quality ${q}">${q}</button>`).join("")}</div>
        <p class="hint">Rate your recall 1–5</p>`
      :`<button type="button" class="btn btn-primary" id="drillShow" style="margin-top:.6rem">Show answer</button>`),
    null,"",UI_I.target);
  const sh=$("#drillShow");
  if(sh)sh.onclick=()=>{d.show=true;drillPaint();};
  const mr=$("#dqRow");
  if(mr)mr.addEventListener("click",e=>{
    const b=e.target.closest("[data-dq]");if(!b)return;
    const q=+b.dataset.dq;
    commit("drill",()=>{const o=byId(S.problems,p.id);if(o){scheduleNext(o,q);if(q>=4&&o.reviewCount>=2)o.status="reviewed";}});
    d.i++;d.show=false;drillPaint();
  });
}
