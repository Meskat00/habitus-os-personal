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
function weakTopicsHTML(){
  const rows=S.topics.map(t=>({t,acc:topicAccuracy(t.id)}))
    .filter(({t,acc})=>(acc!=null&&acc<0.6)||(t.mastery||0)<40)
    .sort((a,b)=>(a.acc??1)-(b.acc??1));
  if(!rows.length)return emptyHTML(UI_I.muscle,"No weak spots detected. Keep the streak.");
  return rows.slice(0,8).map(({t,acc})=>`<div class="row-item"><div class="t"><b>${esc(t.name)}</b>
    <small>${esc(t.subject||"")} · mastery ${t.mastery||0}%${acc!=null?` · attempt accuracy ${Math.round(acc*100)}%`:" · no attempts logged"}</small></div>
    <button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="topics" data-id="${t.id}">Review</button></div>`).join("");
}
function retryQueueHTML(){
  const t=dayKey();
  const list=S.problems.filter(p=>p.status==="open"&&(p.nextReview||"")<=t);
  if(!list.length)return emptyHTML(UI_I.repeat,"Retry queue is clear.");
  return list.slice(0,8).map(p=>`<div class="row-item"><div class="t"><b>${esc((p.statement||"Problem").slice(0,70))}</b>
    <small>${esc(p.errorCat||"")} · ${(p.attempts||[]).length} attempt(s) · due ${fmtD(p.nextReview)}</small></div>
    <button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="problems" data-id="${p.id}">Retry</button></div>`).join("");
}
function reviewSchedHTML(){
  const days=Array.from({length:7},(_,i)=>dayKey(addDays(new Date(),i)));
  const rows=days.map(d=>{
    const n=S.topics.filter(t=>t.nextReview===d).length+S.problems.filter(p=>p.nextReview===d&&p.status!=="mastered").length;
    return `<div class="kv"><span class="k">${d===dayKey()?"Today":fmtD(d)}</span><span class="mono">${n} due</span></div>`;
  }).join("");
  return rows;
}
/* ---------- Learn view ---------- */
function learnQueueHTML(){
  const q=reviewQueue();
  if(!q.length)return emptyHTML(UI_I.party,"Nothing due. Your memory is fresh.");
  return q.slice(0,8).map(e=>{const it=e.it,isT=e.kind==="topics";
    return `<div class="row-item"><div class="habit-dot" aria-hidden="true">${isT?UI_I.grad:UI_I.notebook}</div>
    <div class="t"><b>${esc(isT?it.name:(it.statement||"Problem").slice(0,60))}</b><small>${isT?"topic":"problem"} · ${esc(it.subject||"")} · due ${fmtD(it.nextReview)}</small></div>
    <button class="btn btn-ghost btn-xs" data-action="review-one" data-kind="${e.kind}" data-id="${it.id}">Review</button></div>`;}).join("")
    +(q.length>8?`<p class="hint">+${q.length-8} more due</p>`:"");
}
function topicMapHTML(){
  const kids=id=>S.topics.filter(t=>t.parentId===id);
  const node=(t,depth)=>{
    const due=(t.nextReview||"")<=dayKey();
    return `<div class="row-item" style="${depth?`margin-left:${Math.min(depth,3)*1.1}rem`:""}">
      <div class="t"><b>${esc(t.name)}</b><small>${esc(t.subject||"")} · mastery ${t.mastery||0}%${due?' · <span class="pill high">due</span>':""}</small>
      <div class="bar" style="margin-top:.3rem;max-width:220px" role="progressbar" aria-valuenow="${t.mastery||0}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t.name)} mastery"><i style="width:${t.mastery||0}%"></i></div></div>
      <button class="icon-btn good" data-action="review-one" data-kind="topics" data-id="${t.id}" title="Review now" aria-label="Review topic">${UI_I.play}</button>
      <button class="icon-btn" data-action="add-topic" data-parent="${t.id}" title="Add subtopic" aria-label="Add subtopic">${UI_I.plus}</button>
      <button class="icon-btn" data-action="edit-topic" data-id="${t.id}" aria-label="Edit topic">${UI_I.pen}</button>
      <button class="icon-btn" data-action="del-topic" data-id="${t.id}" aria-label="Delete topic">${UI_I.x}</button></div>`
      +kids(t.id).map(c=>node(c,depth+1)).join("");
  };
  const roots=S.topics.filter(t=>!t.parentId);
  return roots.map(t=>node(t,0)).join("")||emptyHTML(UI_I.grad,"No topics yet. Map what you're learning.");
}
function problemListHTML(){
  let list=[...S.problems].reverse();
  if(probFilter!=="all")list=list.filter(p=>p.status===probFilter);
  if(!list.length)return emptyHTML(UI_I.notebook,"No problems logged. Errors are data — capture them.");
  return list.map(p=>{
    const tp=p.topicId?byId(S.topics,p.topicId):null;
    const due=(p.nextReview||"")<=dayKey()&&p.status!=="mastered";
    return `<div class="row-item ${p.status==="mastered"?"done":""}"><div class="habit-dot" aria-hidden="true">${UI_I.notebook}</div>
    <div class="t"><b>${esc((p.statement||"Untitled").slice(0,90))}</b>
    <small>${esc(p.source||"")} · ${esc(p.errorCat||"")} · difficulty ${p.difficulty||3}/5 · <span class="pill ${p.status==="mastered"?"low":p.status==="reviewed"?"info":"neutral"}">${p.status}</span>${tp?` · ${UI_I.grad} ${esc(tp.name)}`:""}${due?' · <span class="pill high">due</span>':""}</small>
    ${p.lesson?`<small style="white-space:normal">${UI_I.bulb} ${esc(p.lesson)}</small>`:""}</div>
    <button class="icon-btn good" data-action="review-one" data-kind="problems" data-id="${p.id}" title="Review now" aria-label="Review problem">${UI_I.play}</button>
    <button class="icon-btn" data-action="edit-problem" data-id="${p.id}" aria-label="Edit problem">${UI_I.pen}</button>
    <button class="icon-btn" data-action="del-problem" data-id="${p.id}" aria-label="Delete problem">${UI_I.x}</button></div>`;}).join("");
}
function resListHTML(){
  let list=[...S.resources].reverse();
  if(resFilter!=="all")list=list.filter(r=>r.kind===resFilter);
  if(!list.length)return emptyHTML(UI_I.bookmark,"No resources yet. Save what you read and watch.");
  return list.map(r=>{
    const title=r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a>`:esc(r.title);
    const stars=r.rating?" · "+"★".repeat(r.rating):"";
    return `<div class="row-item"><div class="habit-dot" aria-hidden="true">${r.kind==="watching"?UI_I.play:UI_I.book}</div>
    <div class="t"><b>${title}</b>
    <small>${r.kind} · <span class="pill ${r.status==="done"?"low":"neutral"}">${r.status}</span>${stars}</small></div>
    <button class="icon-btn" data-action="edit-resource" data-id="${r.id}" aria-label="Edit resource">${UI_I.pen}</button>
    <button class="icon-btn" data-action="del-resource" data-id="${r.id}" aria-label="Delete resource">${UI_I.x}</button></div>`;
  }).join("");
}
const LEARN_TABS=[["quantum","Ψ Quantum"],["topics","Topics"],["review","Review"],["problems","Problems"]];
function learnTabsHTML(){
  return `<div class="seg" role="tablist" aria-label="Learn" style="margin-bottom:1rem">${LEARN_TABS.map(([id,label])=>`<button role="tab" aria-selected="${learnTab===id}" class="${learnTab===id?"sel":""}" data-action="learn-tab" data-v="${id}">${label}</button>`).join("")}</div>`;
}
function viewLearn(){
  if(learnTab==="quantum"){QuantumWorkspace.render();return;}
  const q=reviewQueue();
  const acts=learnTab==="topics"?`<button class="btn btn-primary" data-action="add-topic">${UI_I.plus} Topic</button>`
    :learnTab==="problems"?`<button class="btn btn-primary" data-action="add-problem">${UI_I.plus} Problem</button>`
    :`<button class="btn btn-primary btn-sm" data-action="start-review">${UI_I.play} Review${q.length?` (${q.length})`:""}</button>
      <button class="btn btn-sm" data-action="gre-drill">${UI_I.target} GRE drill</button>`;
  let body="";
  if(learnTab==="topics"){
    body=`<div class="card"><div class="plan-col-head"><h3>Topic map</h3><span class="sub">Mastery by topic · subject → topic</span></div><div id="topicMap" style="margin-top:.6rem">${topicMapHTML()}</div></div>
    <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Weak-topic recommendations</h3><span class="sub">low accuracy or mastery — evidence, not vibes</span></div><div id="weakTopics">${weakTopicsHTML()}</div></div>`;
  }else if(learnTab==="review"){
    body=`<div class="card"><div class="plan-col-head"><h3>Due for review</h3><span class="sub">${q.length} item(s) due · spaced repetition</span></div><div id="learnQueue" style="margin-top:.6rem">${learnQueueHTML()}</div></div>
    <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Retry queue</h3><span class="sub">open problems due for another attempt</span></div><div id="retryQueue">${retryQueueHTML()}</div></div>
    <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Review schedule · next 7 days</h3></div><div id="reviewSched">${reviewSchedHTML()}</div></div>`;
  }else{
    body=`<div class="card"><div class="plan-col-head"><h3>Problem / error log</h3>
      <div class="seg" role="group" aria-label="Problem filter">${["all","open","reviewed","mastered"].map(f=>`<button data-action="prob-filter" data-v="${f}" class="${probFilter===f?"sel":""}" aria-pressed="${probFilter===f}">${f[0].toUpperCase()+f.slice(1)}</button>`).join("")}</div></div>
      <div id="problemList">${problemListHTML()}</div></div>`;
  }
  setHTML("#view",`
  ${viewHead(`Learn <span class="grad">System</span>`,`Topic maps · spaced review · error log · GRE drills`,acts)}
  ${learnTabsHTML()}${body}`);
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
    `<label class="f" for="mPLess">Lesson learned</label><textarea class="input" id="mPLess" name="lesson" rows="2" style="margin-top:.32rem" placeholder="What will you do differently?">${esc(p.lesson||"")}</textarea>`+
    `<label class="f" for="mPStatus">Status</label><select class="input" id="mPStatus" name="status" style="margin-top:.32rem">${["open","reviewed","mastered"].map(s=>`<option${p.status===s?" selected":""}>${s}</option>`).join("")}</select>`,
    v=>{const obj={topicId:v.topicId||null,subject:String(v.subject||"").trim(),source:String(v.source||"").trim(),
      statement:String(v.statement||"").trim(),attempt:String(v.attempt||"").trim(),errorCat:v.errorCat,
      lesson:String(v.lesson||"").trim(),status:v.status,difficulty:+v.difficulty||3};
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
