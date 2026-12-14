"use strict";
/* ================================================================
   LAYER 19 — Quantum Computing workspace
   A complete learning, practice and research command center for an
   undergraduate physicist / computational-materials researcher.
   Entities: quantumPaths, quantumTopics, quantumSkills, quantumExercises,
   quantumProjects, quantumExperiments, quantumReviews.
   Papers/resources/notes are REUSED (quantum-linked), never duplicated.
================================================================ */
"use strict";
/* ---------- 19.1 constants ---------- */
const Q_TOPIC_STATUSES=["not-started","should-learn","planned","learning","practicing","review-due","demonstrated","mastered","paused","skipped"];
const Q_TOPIC_STATUS_META={
  "not-started":{label:"Not started",color:"var(--faint)",icon:"○"},
  "should-learn":{label:"Should learn",color:"#8ea2c9",icon:UI_I.focus},
  "planned":{label:"Planned",color:"#60a5fa",icon:UI_I.calendar},
  "learning":{label:"Learning",color:"#a78bfa",icon:UI_I.pen},
  "practicing":{label:"Practicing",color:"#22d3ee",icon:UI_I.flask},
  "review-due":{label:"Review due",color:"#fbbf24",icon:UI_I.repeat},
  "demonstrated":{label:"Demonstrated",color:"#2dd4bf",icon:UI_I.check},
  "mastered":{label:"Mastered",color:"#34d399",icon:UI_I.star},
  "paused":{label:"Paused",color:"#9ca3af",icon:"⏸"},
  "skipped":{label:"Skipped",color:"#6b7280",icon:"⏭"}};
const Q_EVIDENCE_DIMS=["explain","derive","solve","implement","retain"];
const Q_EVIDENCE_LEVELS={"not-tested":0,"needs-work":1,"adequate":2,"strong":3};
const Q_EVIDENCE_LABELS={"not-tested":"Not tested","needs-work":"Needs work","adequate":"Adequate","strong":"Strong"};
const Q_EXERCISE_TYPES=["concept-question","derivation","numerical","circuit-construction","circuit-interpretation","qiskit-implementation","debugging","hardware-experiment","paper-reproduction","mini-project","oral-explanation"];
const Q_EXERCISE_TYPE_LABELS={"concept-question":"Concept question","derivation":"Derivation","numerical":"Numerical problem","circuit-construction":"Circuit construction","circuit-interpretation":"Circuit interpretation","qiskit-implementation":"Qiskit implementation","debugging":"Debugging","hardware-experiment":"Hardware experiment","paper-reproduction":"Paper reproduction","mini-project":"Mini-project","oral-explanation":"Oral explanation"};
const Q_ERROR_CATS=["linear-algebra","tensor-product","basis-confusion","phase-confusion","measurement-interpretation","probability-normalization","gate-order","qubit-ordering","endianness","register-confusion","circuit-construction","transpilation","backend-config","noise-interpretation","api-version","python","derivation","conceptual","careless","time-management"];
const Q_ERROR_LABELS={"linear-algebra":"Linear-algebra mistake","tensor-product":"Tensor-product mistake","basis-confusion":"Basis confusion","phase-confusion":"Global/relative phase confusion","measurement-interpretation":"Measurement interpretation","probability-normalization":"Probability normalization","gate-order":"Gate-order mistake","qubit-ordering":"Qubit-ordering mistake","endianness":"Endianness mistake","register-confusion":"Classical/quantum register confusion","circuit-construction":"Circuit-construction mistake","transpilation":"Transpilation misunderstanding","backend-config":"Backend/configuration error","noise-interpretation":"Noise interpretation","api-version":"API/version mismatch","python":"Python mistake","derivation":"Mathematical derivation error","conceptual":"Conceptual misunderstanding","careless":"Careless error","time-management":"Time-management error"};
const Q_EXP_STATUSES=["idea","designed","implemented","simulated","queued","running","completed","failed","analyzed","documented","reproduced"];
const Q_REVIEW_RESULTS=["forgot","partial","correct-with-help","correct","strong"];
const Q_REVIEW_LABELS={"forgot":"Forgot","partial":"Partial","correct-with-help":"Correct with help","correct":"Correct","strong":"Strong and transferable"};
const Q_PAPER_CATS=["quantum-information","algorithms","simulation","chemistry","materials","qml","optimization","noise-mitigation","hardware","error-correction","benchmarking","advantage","education","review"];
const Q_PAPER_CAT_LABELS={"quantum-information":"Quantum information","algorithms":"Quantum algorithms","simulation":"Quantum simulation","chemistry":"Quantum chemistry","materials":"Quantum materials","qml":"Quantum machine learning","optimization":"Optimization","noise-mitigation":"Noise and mitigation","hardware":"Hardware","error-correction":"Error correction","benchmarking":"Benchmarking","advantage":"Quantum advantage","education":"Education","review":"Review article"};
const Q_PAPER_STAGES=["inbox","to-screen","selected","reading","annotated","summarized","critiqued","reproduced","cited","archived"];
const Q_RESOURCE_TYPES=["course","textbook","lecture","documentation","tutorial","notebook","repository","video","problem-set","paper","blog","reference","community","conference","workshop"];
/* ---------- 19.2 roadmap seed (stages 0–10) ---------- */
const Q_ROADMAP=[
 {n:0,name:"Prerequisites",desc:"Mathematical and programming foundations every quantum topic builds on.",
  topics:["Complex numbers","Vectors and inner products","Matrices","Eigenvalues and eigenvectors","Unitary and Hermitian operators","Tensor products","Probability","Classical bits and logic","Basic Python","NumPy","Jupyter notebooks","Git fundamentals"]},
 {n:1,name:"Quantum information foundations",desc:"What a qubit is, how states combine, and what measurement means.",
  topics:["Qubits","Ket and bra notation","State vectors","Bloch sphere","Global and relative phase","Measurement","Basis changes","Density matrices","Pure and mixed states","Composite systems","Entanglement","Reduced density matrices","Partial trace","No-cloning theorem"]},
 {n:2,name:"Gates and circuits",desc:"The gate set, circuit diagrams, and simulation.",
  topics:["Pauli gates","Hadamard gate","Phase gates","Rotation gates","Controlled gates","CNOT","SWAP","Universal gate sets","Circuit diagrams","Measurements in circuits","Mid-circuit measurement","Classical conditions","Statevector simulation","Shot-based simulation"]},
 {n:3,name:"Qiskit workflow",desc:"Conceptual understanding vs practical implementation — tracked separately.",
  topics:["Environment setup","QuantumCircuit","Registers","Circuit visualization","Statevector simulation in Qiskit","Sampling","Operators","Observables","Primitives","Backend selection","Transpilation","Coupling maps","Circuit depth","Gate count","Running on real hardware","Reading job results","Visualizing distributions","Reproducible environments"]},
 {n:4,name:"Protocols",desc:"Canonical protocols that make entanglement operational.",
  topics:["Bell states","Quantum teleportation","Superdense coding","BB84","CHSH inequality","Entanglement swapping","Quantum random-number generation"]},
 {n:5,name:"Core algorithms",desc:"The algorithmic core: oracles, amplitude manipulation, phase estimation.",
  topics:["Deutsch algorithm","Deutsch–Jozsa","Bernstein–Vazirani","Simon's algorithm","Grover search","Quantum Fourier transform","Quantum phase estimation","Shor's algorithm","Amplitude estimation"]},
 {n:6,name:"Noise and hardware",desc:"NISQ reality: decoherence, errors, mitigation, and honest comparison.",
  topics:["Decoherence","Relaxation (T1)","Dephasing (T2)","Readout error","Gate error","Noise models","Calibration data","Hardware topology","Circuit depth limitations","Transpilation optimization","Error mitigation","Dynamical decoupling","NISQ constraints","Simulator vs hardware comparison"]},
 {n:7,name:"Variational computing",desc:"Parameterized circuits and hybrid quantum-classical loops.",
  topics:["Parameterized circuits","Expectation values","Cost functions","Classical optimizers","Variational Quantum Eigensolver","QAOA","Ansatz selection","Barren plateaus","Sampling noise","Convergence analysis","Reproducibility"]},
 {n:8,name:"Quantum applications",desc:"Physics, chemistry, materials, optimization, and quantum machine learning.",
  topics:["Quantum simulation","Quantum chemistry","Condensed-matter models","Ising model","Heisenberg model","Hubbard model","Optimization","Quantum machine learning","Quantum kernels","Quantum neural networks","Materials-oriented applications"]},
 {n:9,name:"Error correction",desc:"From classical codes to fault tolerance.",
  topics:["Classical error correction review","Bit-flip and phase-flip codes","Three-qubit codes","Stabilizer formalism","Surface-code concepts","Logical vs physical qubits","Fault tolerance","Threshold theorem","Resource estimation"]},
 {n:10,name:"Research readiness",desc:"Reproduce, benchmark, critique, and communicate.",
  topics:["Reproducing a published result","Evaluating quantum advantage claims","Reading circuit-complexity arguments","Benchmark design","Noise-aware experimentation","Reproducible notebooks","Literature reviews","Research-question formulation","Experimental limitations","Writing technical reports","Creating a public project portfolio"]}
];
/* prerequisite chains: [topic, prerequisite] — "study anyway" is always allowed */
const Q_PREREQS=[
 ["Tensor products","Matrices"],["Composite systems","Tensor products"],["Entanglement","Composite systems"],
 ["Partial trace","Entanglement"],["Density matrices","Partial trace"],["Pure and mixed states","Density matrices"],
 ["Reduced density matrices","Partial trace"],["No-cloning theorem","Qubits"],
 ["Bloch sphere","Qubits"],["Global and relative phase","Bloch sphere"],["Measurement","State vectors"],
 ["Basis changes","Measurement"],["CNOT","Controlled gates"],["SWAP","CNOT"],
 ["Universal gate sets","CNOT"],["Mid-circuit measurement","Measurements in circuits"],
 ["QuantumCircuit","Qubits"],["Transpilation","Coupling maps"],["Running on real hardware","Backend selection"],
 ["Bell states","Entanglement"],["Quantum teleportation","Bell states"],["Superdense coding","Bell states"],
 ["CHSH inequality","Bell states"],["Entanglement swapping","Quantum teleportation"],
 ["Grover search","Amplitude estimation"],["Quantum phase estimation","Quantum Fourier transform"],
 ["Shor's algorithm","Quantum phase estimation"],["Deutsch–Jozsa","Deutsch algorithm"],
 ["Bernstein–Vazirani","Deutsch–Jozsa"],["Simon's algorithm","Bernstein–Vazirani"],
 ["Noise models","Density matrices"],["Error mitigation","Noise models"],["Dynamical decoupling","Decoherence"],
 ["Variational Quantum Eigensolver","Expectation values"],["QAOA","Variational Quantum Eigensolver"],
 ["Ansatz selection","Parameterized circuits"],["Barren plateaus","Parameterized circuits"],
 ["Ising model","Condensed-matter models"],["Heisenberg model","Ising model"],["Hubbard model","Heisenberg model"],
 ["Quantum chemistry","Variational Quantum Eigensolver"],["Bit-flip and phase-flip codes","Classical error correction review"],
 ["Stabilizer formalism","Three-qubit codes"],["Surface-code concepts","Stabilizer formalism"],
 ["Reproducing a published result","Reproducible notebooks"]
];
function seedQuantum(){
  /* idempotent: only seeds when the workspace is empty */
  if(S.quantumTopics.length||S.quantumPaths.length)return;
  const now=Date.now();
  for(const st of Q_ROADMAP){
    S.quantumPaths.push(meta51({id:uid(),stage:st.n,name:st.name,description:st.desc,createdAt:now,updatedAt:now}));
  }
  const byTitle={};
  for(const st of Q_ROADMAP){
    for(const title of st.topics){
      const t=meta51({id:uid(),title,category:"roadmap",stage:st.n,parentId:null,prerequisiteIds:[],
        status:"not-started",priority:"normal",importance:3,difficulty:3,
        confidence:0,demonstratedScore:0,
        evidence:{explain:"not-tested",derive:"not-tested",solve:"not-tested",implement:"not-tested",retain:"not-tested"},
        implementNA:false,whyLearn:"",learningObjectives:[],summary:"",derivationNotes:"",misconceptions:"",
        firstStudiedAt:null,lastStudiedAt:null,lastReviewedAt:null,nextReviewAt:null,
        reviewCount:0,totalStudySeconds:0,
        linkedResourceIds:[],linkedPaperIds:[],linkedExerciseIds:[],linkedProjectIds:[],linkedNoteIds:[],linkedSessionIds:[],
        nextAction:"",createdAt:now,updatedAt:now});
      S.quantumTopics.push(t);byTitle[title]=t;
    }
  }
  for(const[title,pre]of Q_PREREQS){
    const t=byTitle[title],p=byTitle[pre];
    if(t&&p&&!t.prerequisiteIds.includes(p.id))t.prerequisiteIds.push(p.id);
  }
}
/* ---------- 19.3 evidence-based mastery (transparent formula) ----------
   Dimensions: explain / derive / solve / implement / retain.
   Level map: not-tested=0, needs-work=1, adequate=2, strong=3.
   demonstrated: every applicable dimension ≥ adequate.
   mastered: demonstrated AND retain ≥ adequate AND ≥1 review after demonstration.
   The UI always shows the reasons — never a bare percentage. */
function qMastery(t){
  const ev=t.evidence||{};
  const dims=Q_EVIDENCE_DIMS.filter(d=>!(d==="implement"&&t.implementNA));
  const score=d=>Q_EVIDENCE_LEVELS[ev[d]]??0;
  const tested=dims.filter(d=>score(d)>0);
  const allAdequate=dims.length>0&&dims.every(d=>score(d)>=2);
  const retainOk=score("retain")>=2&&(t.reviewCount||0)>=1;
  const reasons=[];
  for(const d of dims){
    const s=score(d);
    reasons.push({dim:d,level:ev[d]||"not-tested",
      ok:s>=2,note:s>=2?"adequate or better":s===1?"needs work":"not tested"});
  }
  let level="not-started";
  if(t.firstStudiedAt)level="learning";
  if(t.status==="practicing"||tested.some(d=>["solve","implement"].includes(d)))level="practicing";
  if(allAdequate)level="demonstrated";
  if(allAdequate&&retainOk)level="mastered";
  const avg=tested.length?tested.reduce((a,d)=>a+score(d),0)/tested.length:0;
  return{level,avg:Math.round(avg*10)/10,tested:tested.length,total:dims.length,allAdequate,retainOk,reasons};
}
function qMasteryLine(t){
  const m=qMastery(t);
  return `${m.level} · evidence ${m.tested}/${m.total} dims tested · avg ${m.avg}/3`;
}
/* ---------- 19.4 review scheduling ---------- */
function qNextReviewDate(result,prevInterval){
  const d=new Date();let days;
  if(result==="forgot")days=1;
  else if(result==="partial")days=2;
  else if(result==="correct-with-help")days=4;
  else if(result==="correct")days=Math.min(60,Math.max(7,(prevInterval||7)*2));
  else days=Math.min(90,Math.max(14,(prevInterval||14)*2));
  d.setDate(d.getDate()+days);
  return dayKey(d);
}
function qReviewDue(t){
  if(!t.nextReviewAt)return false;
  return t.nextReviewAt<=dayKey();
}
function qReviewQueue(){
  const now=dayKey();
  return S.quantumTopics.filter(t=>!["paused","skipped","mastered"].includes(t.status)&&t.nextReviewAt&&t.nextReviewAt<=now)
    .sort((a,b)=>{
      const od=(a.nextReviewAt<now?0:1)-(b.nextReviewAt<now?0:1);
      if(od)return od;
      const ma=qMastery(a).avg,mb=qMastery(b).avg;
      if(ma!==mb)return ma-mb;
      return (b.importance||3)-(a.importance||3);
    });
}
/* ---------- 19.5 quantum CRUD ---------- */
function qTopicModal(t){
  const isNew=!t||!t.id;
  t=Object.assign({title:"",stage:3,status:"should-learn",priority:"normal",importance:3,difficulty:3,confidence:0,
    prerequisiteIds:[],whyLearn:"",summary:"",nextAction:"",implementNA:false,
    evidence:{explain:"not-tested",derive:"not-tested",solve:"not-tested",implement:"not-tested",retain:"not-tested"}},t||{});
  const ev=t.evidence||{};
  const stageOpts=Q_ROADMAP.map(s=>`<option value="${s.n}"${t.stage===s.n?" selected":""}>Stage ${s.n} · ${esc(s.name)}</option>`).join("");
  const preOpts=S.quantumTopics.filter(x=>!t.id||x.id!==t.id)
    .map(x=>`<option value="${x.id}"${(t.prerequisiteIds||[]).includes(x.id)?" selected":""}>${esc(x.title)}</option>`).join("");
  const evRows=Q_EVIDENCE_DIMS.map(d=>`
    <div><label class="f" for="qEv_${d}" style="text-transform:capitalize">${d}${d==="implement"?' <small style="color:var(--faint)">(or mark N/A)</small>':""}</label>
    <select class="input" id="qEv_${d}" name="ev_${d}" style="margin-top:.32rem">${Object.keys(Q_EVIDENCE_LEVELS).map(l=>`<option value="${l}"${(ev[d]||"not-tested")===l?" selected":""}>${Q_EVIDENCE_LABELS[l]}</option>`).join("")}</select></div>`).join("");
  openModal(isNew?"New quantum topic":"Edit quantum topic","Evidence first — confidence alone never counts.",
    field("Topic","title",t.title,"e.g. Quantum teleportation")+
    `<div class="field-row"><div><label class="f" for="qStage">Roadmap stage</label><select class="input" id="qStage" name="stage" style="margin-top:.32rem">${stageOpts}</select></div>
    <div><label class="f" for="qStatus">Status</label><select class="input" id="qStatus" name="status" style="margin-top:.32rem">${Q_TOPIC_STATUSES.map(s=>`<option value="${s}"${t.status===s?" selected":""}>${Q_TOPIC_STATUS_META[s].label}</option>`).join("")}</select></div></div>`+
    `<div class="field-row"><div><label class="f" for="qPri">Priority</label><select class="input" id="qPri" name="priority" style="margin-top:.32rem">${["low","normal","high"].map(p=>`<option${t.priority===p?" selected":""}>${p}</option>`).join("")}</select></div>
    <div>${field("Importance (1–5)","importance",t.importance,"","number")}</div>
    <div>${field("Difficulty (1–5)","difficulty",t.difficulty,"","number")}</div></div>`+
    `<label class="f" for="qPre">Prerequisites <small style="color:var(--faint)">— missing ones are shown, never blocking</small></label>
     <select class="input" id="qPre" name="prerequisiteIds" multiple size="4" style="margin-top:.32rem;min-height:90px">${preOpts}</select>`+
    `<div class="field-row" style="margin-top:.5rem">${evRows}</div>`+
    `<label class="checkline" style="margin-top:.4rem"><input type="checkbox" name="implementNA" ${t.implementNA?"checked":""}/> Implementation not applicable (pure theory topic)</label>`+
    field("Why learn this","whyLearn",t.whyLearn,"How it connects to your physics/materials research")+
    `<label class="f" for="qSum">Summary</label><textarea class="input" id="qSum" name="summary" rows="2" style="margin-top:.32rem">${esc(t.summary||"")}</textarea>`+
    field("Next action","nextAction",t.nextAction,"One concrete next step"),
    v=>{
      const pre=Array.from(document.querySelectorAll('#qPre option:checked')).map(o=>o.value);
      const evidence={};for(const d of Q_EVIDENCE_DIMS)evidence[d]=v["ev_"+d]||"not-tested";
      const obj={title:String(v.title||"").trim()||"Untitled topic",stage:+v.stage||0,status:v.status,
        priority:v.priority,importance:clamp(1,5,+v.importance||3),difficulty:clamp(1,5,+v.difficulty||3),
        prerequisiteIds:pre,evidence,implementNA:!!v.implementNA,
        whyLearn:String(v.whyLearn||"").trim(),summary:String(v.summary||"").trim(),
        nextAction:String(v.nextAction||"").trim()};
      if(isNew){
        const rec=Repos.add("quantumTopics",Object.assign({category:"custom",parentId:null,
          confidence:0,demonstratedScore:0,learningObjectives:[],derivationNotes:"",misconceptions:"",
          firstStudiedAt:null,lastStudiedAt:null,lastReviewedAt:null,nextReviewAt:null,
          reviewCount:0,totalStudySeconds:0,linkedResourceIds:[],linkedPaperIds:[],linkedExerciseIds:[],
          linkedProjectIds:[],linkedNoteIds:[],linkedSessionIds:[]},obj),"q-add-topic");
        if(!t.firstStudiedAt&&["learning","practicing"].includes(obj.status))rec.firstStudiedAt=Date.now();
      }else{
        Repos.update("quantumTopics",t.id,obj,"q-edit-topic");
        if(!t.firstStudiedAt&&["learning","practicing"].includes(obj.status))Repos.update("quantumTopics",t.id,{firstStudiedAt:Date.now()},"q-topic-start");
      }
      QuantumWorkspace.render();toast(isNew?"Quantum topic added":"Topic updated");
    },
    isNew?"Add topic":"Save",UI_I.atom);
}
function qExerciseModal(e){
  const isNew=!e||!e.id;
  e=Object.assign({title:"",topicId:"",type:"concept-question",difficulty:3,status:"open",prompt:"",source:""},e||{});
  const tOpts=`<option value="">—</option>`+S.quantumTopics.map(t=>`<option value="${t.id}"${e.topicId===t.id?" selected":""}>${esc(t.title)}</option>`).join("");
  openModal(isNew?"New exercise":"Edit exercise","Practice with error tracking.",
    field("Title","title",e.title,"e.g. Derive the teleportation circuit")+
    `<div class="field-row"><div><label class="f" for="qeType">Type</label><select class="input" id="qeType" name="type" style="margin-top:.32rem">${Q_EXERCISE_TYPES.map(x=>`<option value="${x}"${e.type===x?" selected":""}>${Q_EXERCISE_TYPE_LABELS[x]}</option>`).join("")}</select></div>
    <div><label class="f" for="qeTopic">Topic</label><select class="input" id="qeTopic" name="topicId" style="margin-top:.32rem">${tOpts}</select></div>
    <div>${field("Difficulty (1–5)","difficulty",e.difficulty,"","number")}</div></div>`+
    field("Source","source",e.source,"e.g. Nielsen & Chuang Ex 2.14")+
    `<label class="f" for="qePrompt">Prompt</label><textarea class="input" id="qePrompt" name="prompt" rows="3" style="margin-top:.32rem">${esc(e.prompt||"")}</textarea>`,
    v=>{
      const obj={title:String(v.title||"").trim()||"Untitled exercise",type:v.type,topicId:v.topicId||null,
        difficulty:clamp(1,5,+v.difficulty||3),source:String(v.source||"").trim(),prompt:String(v.prompt||"").trim()};
      if(isNew)Repos.add("quantumExercises",Object.assign({status:"open",result:null,attempt:"",solutionSummary:"",
        confidenceBefore:null,confidenceAfter:null,timeSpentSeconds:0,attemptCount:0,errorCategories:[],
        lesson:"",nextAttemptAt:null,codePath:"",notebookPath:"",repositoryUrl:"",createdAt:Date.now(),completedAt:null},obj),"q-add-exercise");
      else Repos.update("quantumExercises",e.id,obj,"q-edit-exercise");
      QuantumWorkspace.render();toast(isNew?"Exercise added":"Exercise updated");
    },isNew?"Add exercise":"Save",UI_I.flask);
}
function qExperimentModal(x){
  const isNew=!x;
  const q=S.quantum;
  x=x||{title:"",objective:"",status:"idea",qubitCount:2,shotCount:1024,backend:q.defaultBackend,simulator:q.defaultSimulator,
    qiskitVersion:q.defaultQiskit,pythonVersion:"",environment:q.defaultEnv,optimizationLevel:1,linkedTopicIds:[],linkedProjectId:""};
  const tOpts=S.quantumTopics.map(t=>`<option value="${t.id}"${(x.linkedTopicIds||[]).includes(t.id)?" selected":""}>${esc(t.title)}</option>`).join("");
  const pOpts=`<option value="">—</option>`+S.quantumProjects.map(p=>`<option value="${p.id}"${x.linkedProjectId===p.id?" selected":""}>${esc(p.title)}</option>`).join("");
  openModal(isNew?"New Qiskit experiment":"Edit experiment","Reproducibility is the point — record the environment.",
    field("Title","title",x.title,"e.g. Bell-state hardware run")+
    `<label class="f" for="qxObj">Objective</label><textarea class="input" id="qxObj" name="objective" rows="2" style="margin-top:.32rem">${esc(x.objective||"")}</textarea>`+
    `<div class="field-row"><div><label class="f" for="qxStatus">Status</label><select class="input" id="qxStatus" name="status" style="margin-top:.32rem">${Q_EXP_STATUSES.map(s=>`<option${x.status===s?" selected":""}>${s}</option>`).join("")}</select></div>
    <div>${field("Qubits","qubitCount",x.qubitCount,"","number")}</div><div>${field("Shots","shotCount",x.shotCount,"","number")}</div></div>`+
    `<div class="field-row"><div>${field("Backend", "backend", x.backend||"", "e.g. ibm_kyoto or simulator")}</div><div>${field("Simulator","simulator",x.simulator||"","")}</div></div>`+
    `<div class="field-row"><div>${field("Qiskit version","qiskitVersion",x.qiskitVersion||"",q.defaultQiskit||"e.g. 1.2.0")}</div>
    <div>${field("Python version","pythonVersion",x.pythonVersion||"","e.g. 3.11")}</div>
    <div>${field("Environment","environment",x.environment||"",q.defaultEnv)}</div></div>`+
    `<div class="field-row"><div>${field("Seed","seed",x.seed??"","")}</div><div>${field("Optimization level (0–3)","optimizationLevel",x.optimizationLevel??1,"","number")}</div></div>`+
    `<div class="field-row"><div>${field("Code path","codePath",x.codePath||"","")}</div><div>${field("Notebook path","notebookPath",x.notebookPath||"","")}</div></div>`+
    field("Repository URL","repositoryUrl",x.repositoryUrl||"","")+
    `<label class="f" for="qxTopics">Linked topics</label><select class="input" id="qxTopics" name="linkedTopicIds" multiple size="4" style="margin-top:.32rem;min-height:80px">${tOpts}</select>`+
    `<div style="margin-top:.5rem"><label class="f" for="qxProj">Linked project</label><select class="input" id="qxProj" name="linkedProjectId" style="margin-top:.32rem">${pOpts}</select></div>`,
    v=>{
      const topics=Array.from(document.querySelectorAll('#qxTopics option:checked')).map(o=>o.value);
      const obj={title:String(v.title||"").trim()||"Untitled experiment",objective:String(v.objective||"").trim(),
        status:v.status,qubitCount:clamp(1,10000,+v.qubitCount||2),shotCount:clamp(1,1e9,+v.shotCount||1024),
        backend:String(v.backend||"").trim(),simulator:String(v.simulator||"").trim(),
        qiskitVersion:String(v.qiskitVersion||"").trim(),pythonVersion:String(v.pythonVersion||"").trim(),
        environment:String(v.environment||"").trim(),seed:v.seed===""?null:+v.seed,
        optimizationLevel:clamp(0,3,+v.optimizationLevel||0),
        codePath:String(v.codePath||"").trim(),notebookPath:String(v.notebookPath||"").trim(),
        repositoryUrl:String(v.repositoryUrl||"").trim(),linkedTopicIds:topics,linkedProjectId:v.linkedProjectId||null};
      if(isNew)Repos.add("quantumExperiments",Object.assign({linkedPaperId:null,circuitDescription:"",circuitMetrics:"",
        observables:"",expectedResult:"",actualResult:"",resultSummary:"",noiseModel:"",errorMitigation:"",
        errorMessage:"",interpretation:"",limitations:"",nextExperiment:"",startedAt:null,completedAt:null},obj),"q-add-experiment");
      else Repos.update("quantumExperiments",x.id,obj,"q-edit-experiment");
      QuantumWorkspace.render();toast(isNew?"Experiment logged":"Experiment updated");
    },isNew?"Log experiment":"Save",UI_I.flask);
}
function qProjectModal(p,template){
  const isNew=!p;
  p=p||{title:template?template.title:"",status:"idea",researchQuestion:template?template.question:"",motivation:"",
    prerequisites:"",expectedResult:"",nextAction:""};
  const ms=(p.milestones||[]).map(m=>m.title).join("\n");
  openModal(isNew?"New quantum project":"Edit quantum project",template?"From template — edit freely.":"A research-grade project record.",
    field("Title","title",p.title,"")+
    `<div class="field-row"><div><label class="f" for="qpStatus">Status</label><select class="input" id="qpStatus" name="status" style="margin-top:.32rem">${["idea","active","paused","completed","archived"].map(s=>`<option${p.status===s?" selected":""}>${s}</option>`).join("")}</select></div>
    <div><label class="f" for="qpPortfolio">Portfolio</label><select class="input" id="qpPortfolio" name="portfolio" style="margin-top:.32rem"><option value="">—</option>${["showcase","private"].map(s=>`<option${p.portfolio===s?" selected":""}>${s}</option>`).join("")}</select></div></div>`+
    `<label class="f" for="qpRQ">Research question</label><textarea class="input" id="qpRQ" name="researchQuestion" rows="2" style="margin-top:.32rem">${esc(p.researchQuestion||"")}</textarea>`+
    field("Motivation","motivation",p.motivation||"","")+
    field("Prerequisites","prerequisites",p.prerequisites||"","")+
    `<label class="f" for="qpMs">Milestones (one per line)</label><textarea class="input" id="qpMs" name="milestones" rows="3" style="margin-top:.32rem">${esc(ms)}</textarea>`+
    field("Expected result","expectedResult",p.expectedResult||"","")+
    field("Next action","nextAction",p.nextAction||"","One concrete step"),
    v=>{
      const milestones=String(v.milestones||"").split("\n").map(s=>s.trim()).filter(Boolean)
        .map((title,i)=>{const old=(p.milestones||[])[i];return{id:(old&&old.id)||uid(),title,done:!!(old&&old.done)};});
      const obj={title:String(v.title||"").trim()||"Untitled project",status:v.status,portfolio:v.portfolio||"",
        researchQuestion:String(v.researchQuestion||"").trim(),motivation:String(v.motivation||"").trim(),
        prerequisites:String(v.prerequisites||"").trim(),milestones,
        expectedResult:String(v.expectedResult||"").trim(),nextAction:String(v.nextAction||"").trim()};
      if(isNew)Repos.add("quantumProjects",Object.assign({tasks:[],learningTopicIds:[],paperIds:[],experimentIds:[],
        codeRepositories:[],notebooks:[],observedResult:"",limitations:"",finalReport:""},obj),"q-add-project");
      else Repos.update("quantumProjects",p.id,obj,"q-edit-project");
      QuantumWorkspace.render();toast(isNew?"Project created":"Project updated");
    },isNew?"Create project":"Save",UI_I.rocket);
}
/* ---------- 19.6 project templates (user-editable) ---------- */
const Q_PROJECT_TEMPLATES=[
 {title:"Single-qubit visualizer",question:"How do single-qubit gates move a state on the Bloch sphere?",
  brief:["Prepare arbitrary state","Apply gates","Visualize Bloch vector","Measure in different bases","Explain global vs relative phase"]},
 {title:"Bell-state laboratory",question:"How do ideal and noisy Bell-state measurements compare?",
  brief:["Construct all four Bell states","Measure correlations","Compare ideal and noisy simulations","Run on hardware","Explain results"]},
 {title:"Quantum teleportation",question:"Can an arbitrary qubit state be transferred with 2 classical bits?",
  brief:["Derive protocol","Build circuit","Verify arbitrary input state","Analyze classical communication","Compare simulation and hardware"]},
 {title:"Grover search",question:"How does success probability scale with problem size?",
  brief:["Build oracle","Implement diffusion","Analyze success probability","Compare problem sizes","Track circuit depth"]},
 {title:"Quantum Fourier transform",question:"How does the QFT enable phase estimation?",
  brief:["Derive QFT","Implement it manually","Compare with library implementation","Analyze inverse QFT","Connect to phase estimation"]},
 {title:"VQE for a small Hamiltonian",question:"How close can VQE get to the exact ground-state energy under noise?",
  brief:["Define Hamiltonian","Choose ansatz","Choose optimizer","Run ideal simulation","Add noise","Analyze convergence","Compare against exact result"]},
 {title:"Ising-model exploration",question:"What does a small quantum Ising model reveal vs classical approaches?",
  brief:["Define Hamiltonian","Calculate observables","Investigate small-system behavior","Compare classical and quantum approaches","Relate to condensed-matter physics"]},
 {title:"Quantum-materials literature review",question:"Where is the credible quantum advantage in materials research?",
  brief:["Identify a focused research question","Collect papers","Classify algorithms and materials systems","Record claimed advantages","Record resource requirements","Record limitations","Produce a literature matrix","Write a research-gap statement"]}
];
function qProjectTemplateModal(){
  openModal("New project from template","Eight research-grade starters — edit or delete freely.",
    `<div style="display:flex;flex-direction:column;gap:.5rem">${Q_PROJECT_TEMPLATES.map((t,i)=>`
      <div class="row-item"><div class="t"><b>${esc(t.title)}</b><small>${esc(t.question)}</small>
      <small style="color:var(--faint)">${t.brief.length} milestones</small></div>
      <button class="btn btn-sm btn-primary" data-action="q-proj-from-template" data-v="${i}">Use</button></div>`).join("")}</div>
      <div style="margin-top:.7rem"><button class="btn btn-ghost" data-action="q-proj-blank">${UI_I.plus} Blank project instead</button></div>`,
    ()=>{},"Close",UI_I.rocket);
}
/* ---------- 19.7 review flow ---------- */
function qReviewModal(t){
  const prompts=["Explain from memory","Write key equations","Solve one representative problem",
    "Draw or construct the circuit","Predict measurement results","Write a small Qiskit implementation",
    "Identify common misconceptions","Compare with a related concept","State practical limitations"];
  openModal("Review: "+t.title,"Spaced review — repetition alone never proves mastery.",
    `<p class="ob-sub2">Work through the prompts, then record an honest result.</p>
     <ol style="margin:.4rem 0 .8rem 1.2rem;display:flex;flex-direction:column;gap:.3rem">
     ${prompts.map(p=>`<li>${esc(p)}</li>`).join("")}</ol>
     <div class="field-row"><div><label class="f" for="qrRes">Result</label><select class="input" id="qrRes" name="result" style="margin-top:.32rem">${Q_REVIEW_RESULTS.map(r=>`<option value="${r}">${Q_REVIEW_LABELS[r]}</option>`).join("")}</select></div>
     <div>${field("Time spent (min)","minutes","15","number")}</div></div>
     <div class="field-row"><div>${field("Confidence before (1–5)","confB","3","number")}</div><div>${field("Confidence after (1–5)","confA","3","number")}</div></div>
     <label class="f" for="qrMist">Mistakes / error categories</label>
     <select class="input" id="qrMist" name="mistakes" multiple size="4" style="margin-top:.32rem;min-height:80px">${Q_ERROR_CATS.map(c=>`<option value="${c}">${Q_ERROR_LABELS[c]}</option>`).join("")}</select>
     <div style="margin-top:.5rem">${field("One next action","nextAction","","e.g. Redo the phase-estimation derivation")}</div>`,
    v=>{
      const mistakes=Array.from(document.querySelectorAll('#qrMist option:checked')).map(o=>o.value);
      const result=v.result,mins=clamp(1,600,+v.minutes||15);
      const prevInterval=t.lastReviewedAt&&t.nextReviewAt?Math.max(1,Math.round((Date.parse(t.nextReviewAt)-t.lastReviewedAt)/86400000)):0;
      const next=qNextReviewDate(result,prevInterval);
      const now=Date.now();
      Repos.add("quantumReviews",{topicId:t.id,result,confidenceBefore:clamp(1,5,+v.confB||3),
        confidenceAfter:clamp(1,5,+v.confA||3),timeSpentSeconds:mins*60,mistakes,
        nextAction:String(v.nextAction||"").trim(),nextReviewAt:next,createdAt:now},"q-review");
      /* update the topic: confidence, demonstrated evidence, schedule, time */
      const patch={lastReviewedAt:now,nextReviewAt:next,reviewCount:(t.reviewCount||0)+1,
        totalStudySeconds:(t.totalStudySeconds||0)+mins*60,lastStudiedAt:now,
        confidence:clamp(1,5,+v.confA||3)};
      const ev=Object.assign({},t.evidence||{});
      /* a review is a retention test — never auto-mastery, but honest evidence */
      if(result==="strong"||result==="correct")ev.retain=ev.retain==="strong"?"strong":"adequate";
      else if(result==="correct-with-help")ev.retain=ev.retain==="not-tested"?"not-tested":"needs-work";
      else if(result==="forgot"||result==="partial")ev.retain="needs-work";
      patch.evidence=ev;
      if(!t.firstStudiedAt)patch.firstStudiedAt=now;
      Repos.update("quantumTopics",t.id,patch,"q-review-topic");
      QuantumWorkspace.render();
      toast(`Review recorded: ${Q_REVIEW_LABELS[result]} · next ${next}`);
    },"Record review",UI_I.repeat);
}
function qSkillModal(s){
  const isNew=!s;s=s||{title:"",category:"circuit",level:"not-started",description:""};
  openModal(isNew?"New Qiskit skill":"Edit skill","Demonstrable abilities, not vibes.",
    field("Skill","title",s.title,"e.g. Transpile for a hardware backend")+
    `<div class="field-row"><div><label class="f" for="qsCat">Category</label><select class="input" id="qsCat" name="category" style="margin-top:.32rem">${["circuit","simulation","hardware","algorithms","noise","software"].map(c=>`<option${s.category===c?" selected":""}>${c}</option>`).join("")}</select></div>
    <div><label class="f" for="qsLvl">Level</label><select class="input" id="qsLvl" name="level" style="margin-top:.32rem">${["not-started","learning","demonstrated","proficient"].map(l=>`<option${s.level===l?" selected":""}>${l}</option>`).join("")}</select></div></div>`+
    `<label class="f" for="qsDesc">Evidence</label><textarea class="input" id="qsDesc" name="description" rows="2" style="margin-top:.32rem" placeholder="What proves this? Link experiment or notebook…">${esc(s.description||"")}</textarea>`,
    v=>{
      const obj={title:String(v.title||"").trim()||"Untitled skill",category:v.category,level:v.level,
        description:String(v.description||"").trim()};
      if(isNew)Repos.add("quantumSkills",Object.assign({linkedTopicIds:[],linkedExperimentIds:[],evidence:""},obj),"q-add-skill");
      else Repos.update("quantumSkills",s.id,obj,"q-edit-skill");
      QuantumWorkspace.render();toast(isNew?"Skill added":"Skill updated");
    },isNew?"Add skill":"Save",UI_I.target);
}
/* ---------- 19.20 Today + Weekly Review integration ---------- */
function quantumTodayHTML(){
  /* compact — never the full dashboard */
  if(!S.quantumTopics.length)return "";
  const rec=qRecommend();
  const due=qReviewQueue().length;
  const proj=S.quantumProjects.filter(p=>p.status==="active").sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0];
  const ms=(proj?.milestones||[]).filter(m=>!m.done)[0];
  const qBlocks=S.timelineBlocks.filter(b=>b.date===dayKey()&&(b.quantumTopicId||b.quantumProjectId||b.domain==="Quantum Computing")&&!b.done);
  if(!rec&&!due&&!proj&&!qBlocks.length)return "";
  return `<div class="card q-card"><div class="plan-col-head"><h3>${UI_I.atom} Quantum today</h3>
    <button class="btn btn-ghost btn-xs" data-route="learn/quantum">Workspace →</button></div>
    <div class="grid g3">
      <div>${rec?`<p class="sub" style="margin-bottom:.2rem">Next action</p><b>${esc(rec.title)}</b><p class="sub">${esc(rec.reason)}</p>`:'<p class="sub">No recommendation.</p>'}</div>
      <div>${due?`<p class="sub" style="margin-bottom:.2rem">Review due</p><b class="mono">${due} topic${due>1?"s":""}</b>`:'<p class="sub">Reviews clear.</p>'}
        ${proj&&ms?`<p class="sub" style="margin:.4rem 0 .2rem">Milestone</p><b>${esc(ms.title)}</b><p class="sub">${esc(proj.title)}</p>`:""}</div>
      <div>${qBlocks.length?`<p class="sub" style="margin-bottom:.2rem">Planned</p>${qBlocks.slice(0,3).map(b=>`<div class="kv"><span class="k mono">${minFmt(b.start)}</span><span>${esc(b.title)}</span></div>`).join("")}`:'<p class="sub">No quantum blocks planned.</p>'}
        <div style="margin-top:.5rem"><button class="btn btn-sm" data-action="q-focus">${UI_I.play} Quantum Focus</button></div></div>
    </div></div>`;
}
const Q_WEEKLY_PROMPTS=["What did I understand this week?","What can I now implement?",
  "What remains unclear?","Which error repeated?","Which topic needs review?",
  "Which project moved forward?","Which paper changed my understanding?",
  "What is next week's Quantum Computing objective?"];

/* ---------- 19.20b Quantum inbox ---------- */
function qInboxHTML(){
  const items=S.quantumReviews.filter(r=>r._inbox);
  if(!items.length)return "";
  return `<div class="card q-card" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.inbox} Quantum Inbox</h3><span class="sub">${items.length} to triage</span></div>
    ${items.map(r=>`<div class="row-item"><div class="t"><b>${esc(r.text||"")}</b><small>${esc(r.inboxType||"")}</small></div>
      <div style="display:flex;gap:.3rem;flex-wrap:wrap">
        <button class="btn btn-xs" data-action="q-inbox-convert" data-v="${r.id}" data-k="topic">Topic</button>
        <button class="btn btn-xs" data-action="q-inbox-convert" data-v="${r.id}" data-k="note">Note</button>
        <button class="btn btn-xs" data-action="q-inbox-convert" data-v="${r.id}" data-k="task">Task</button>
        <button class="btn btn-xs" data-action="q-inbox-convert" data-v="${r.id}" data-k="exercise">Exercise</button>
        <button class="btn btn-xs btn-ghost" data-action="q-inbox-done" data-v="${r.id}">${UI_I.check} Done</button>
      </div></div>`).join("")}</div>`;
}
/* ---------- 19.21 Quantum settings + Diagnostics ---------- */
function qSettingsHTML(){
  const q=S.quantum;
  const num=(k,label,min,max)=>`<label class="f" for="qs_${k}">${label}</label><div class="slider-row"><input type="range" id="qs_${k}" data-qset="${k}" min="${min}" max="${max}" value="${q[k]}"/><output id="qs_${k}Out" class="mono">${q[k]}</output></div>`;
  return `<div class="grid g2" style="gap:.8rem">
    <div><label class="f" for="qs_framework">Primary framework</label>
      <select class="input" id="qs_framework" data-qset="framework" style="margin-top:.32rem">${["qiskit","q#","cirq","general"].map(f=>`<option${q.framework===f?" selected":""}>${f}</option>`).join("")}</select>
      <div style="margin-top:.5rem">${num("weeklyStudyTarget","Weekly study target · min",30,900)}</div>
      <div style="margin-top:.5rem">${num("weeklyCodingTarget","Weekly coding target · min",0,600)}</div>
      <div style="margin-top:.5rem">${num("weeklyPaperTarget","Weekly paper target",0,10)}</div>
      <div style="margin-top:.5rem">${num("preferredSessionMin","Preferred session length · min",15,180)}</div></div>
    <div><label class="f">Current stage</label>
      <select class="input" data-qset="stage" style="margin-top:.32rem">${Q_ROADMAP.map(s=>`<option value="${s.name}"${q.stage===s.name?" selected":""}>Stage ${s.n} · ${s.name}</option>`).join("")}</select>
      <div style="margin-top:.5rem"><label class="f">Default environment</label>
        <select class="input" data-qset="defaultEnv" style="margin-top:.32rem">${["local","cluster","cloud","ibm-quantum"].map(e=>`<option${q.defaultEnv===e?" selected":""}>${e}</option>`).join("")}</select></div>
      <div class="field-row" style="margin-top:.5rem">
        <div><label class="f" for="qs_qiskit">Default Qiskit version</label><input class="input" id="qs_qiskit" data-qset="defaultQiskit" value="${esc(q.defaultQiskit||"")}" placeholder="e.g. 1.2.0" style="margin-top:.32rem"/></div>
        <div><label class="f" for="qs_sim">Default simulator</label><input class="input" id="qs_sim" data-qset="defaultSimulator" value="${esc(q.defaultSimulator||"")}" style="margin-top:.32rem"/></div></div>
      <label class="f" for="qs_be">Default hardware backend</label><input class="input" id="qs_be" data-qset="defaultBackend" value="${esc(q.defaultBackend||"")}" placeholder="e.g. ibm_kyoto" style="margin-top:.32rem"/>
      <div style="margin:.5rem 0"><label class="f">Preferred review days</label>
        <div class="chips" role="group" aria-label="Review days" style="margin-top:.32rem">
        ${["Su","Mo","Tu","We","Th","Fr","Sa"].map((d,i)=>`<button class="chip ${(q.reviewDays||[]).includes(i)?"sel":""}" data-action="q-reviewday" data-v="${i}" aria-pressed="${(q.reviewDays||[]).includes(i)}">${d}</button>`).join("")}</div></div>
      <label class="checkline"><input type="checkbox" data-qset="showPrereqs" ${q.showPrereqs?"checked":""}/> Show mathematical prerequisites</label>
      <label class="checkline"><input type="checkbox" data-qset="enableQML" ${q.enableQML?"checked":""}/> Enable quantum-machine-learning branch</label>
      <label class="checkline"><input type="checkbox" data-qset="enableMaterials" ${q.enableMaterials?"checked":""}/> Enable quantum-materials branch</label>
      <p class="hint" style="margin-top:.4rem">Defaults to Qiskit — nothing is locked to it. Mastery requires every evidence dimension ≥ adequate; mastered additionally needs retain ≥ adequate and ≥1 review.</p>
    </div></div>`;
}
/* diagnostics */
function diagHTML(){
  const rows=[
    ["Database available",DB.available?"yes":"no"],
    ["Database version","v"+DB.VER],
    ["Schema",S.schemaVersion||"unknown"],
    ["Last successful write",Health.lastSave?new Date(Health.lastSave).toLocaleString():"—"],
    ["Last verified backup",Health.lastVerified?new Date(Health.lastVerified).toLocaleString():"—"],
    ["Storage used",Health.usage?Math.round(Health.usage/1048576)+" MB":"—"],
    ["Persistent storage",Health.persisted==null?"unknown":String(Health.persisted)],
    ["Active timer",FOCUS?`focus (${FOCUS.status})`:FC_BREAK.active?"break":FC_PRES.running?"presentation":FC_SW.running?"stopwatch":"none"],
    ["Recent noncritical errors",Diag.list().length?Diag.list().slice(0,5).map(e=>`${e.area}: ${e.msg}`).join(" · "):"none"]];
  return rows.map(([k,v])=>`<div class="kv"><span class="k">${k}</span><span class="mono">${esc(String(v))}</span></div>`).join("")
    +`<div id="diagScanOut" style="margin-top:.6rem"></div>`;
}
async function diagScan(){
  const out=document.getElementById("diagScanOut");
  if(out)out.innerHTML=`<p class="sub">Scanning…</p>`;
  const issues=[];
  /* broken references */
  const kinds={};for(const k of ENTITY_KINDS)kinds[k]=S[k]||[];
  for(const i of integrityCheck51(kinds))issues.push(["Broken reference",i]);
  /* duplicate ids */
  for(const k of ENTITY_KINDS){if(k==="trash")continue;const seen=new Set();
    for(const x of S[k]||[]){if(!x)continue;if(seen.has(x.id))issues.push(["Duplicate id",`${k}: ${x.id}`]);seen.add(x.id);}}
  /* invalid durations */
  for(const s of S.focusSessions||[]){
    if(s.originalPlannedSeconds!=null&&!(s.originalPlannedSeconds>=0))issues.push(["Invalid duration",`session ${s.id}`]);
    if(s.actualFocusedSeconds!=null&&s.actualFocusedSeconds<0)issues.push(["Invalid duration",`session ${s.id}`]);}
  /* orphaned sessions (linked block/task gone, link not null) */
  for(const s of S.focusSessions||[]){
    if(s.blockId&&!Repos.byId("timelineBlocks",s.blockId))issues.push(["Orphaned session link",`session "${s.subject}" → block ${s.blockId}`]);}
  /* missing linked topics */
  for(const e of S.quantumExercises||[])if(e.topicId&&!qTopicById(e.topicId))issues.push(["Missing topic",`exercise "${e.title}"`]);
  const html=issues.length
    ?`<p class="sub" style="color:var(--warn)">${issues.length} issue(s) found:</p>`+issues.slice(0,30).map(([k,v])=>`<div class="kv"><span class="k">${k}</span><span class="sub">${esc(v)}</span></div>`).join("")
    :`<p class="sub" style="color:var(--good)">${UI_I.check} No issues found.</p>`;
  if(out)out.innerHTML=html;
  Diag.log("diagnostics",`integrity scan: ${issues.length} issues`);
  return issues;
}
const DIAG_ACTIONS={
  "diag-scan":()=>diagScan(),
  "diag-export":()=>{
    const data={exportedAt:new Date().toISOString(),build:BUILD,schema:S.schemaVersion,
      diagnostics:Diag.list(),integrity:"run via diag-scan"};
    const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="habitus-diagnostics.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast("Diagnostics exported");},
  "diag-snap":async()=>{const id=await Snapshots.take("manual");toast(id?"Snapshot created":"Snapshot failed");},
};
/* portable quantum export */
function qExportPortable(){
  const data={type:"habitus-quantum-workspace",schemaVersion:1,exportedAt:new Date().toISOString(),
    roadmaps:S.quantumPaths,topics:S.quantumTopics,skills:S.quantumSkills,exercises:S.quantumExercises,
    projects:S.quantumProjects,experiments:S.quantumExperiments,
    papers:S.papers.filter(p=>p.quantumCategory),
    resources:S.resources.filter(r=>r.quantum),
    reviews:S.quantumReviews};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="habitus-quantum-export.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast("Quantum workspace exported");
}

/* ---------- 19.8 Quantum workspace shell ---------- */
let quantumTab="overview";
const QUANTUM_TABS=[["overview","Overview"],["roadmap","Roadmap"],["topics","Topics"],["practice","Practice"],
 ["lab","Qiskit Lab"],["projects","Projects"],["papers","Papers"],["resources","Resources"],["reviews","Reviews"],["insights","Insights"]];
function qStageName(n){const s=Q_ROADMAP.find(x=>x.n===n);return s?`Stage ${n} · ${s.name}`:`Stage ${n}`;}
function qTopicById(id){return S.quantumTopics.find(t=>t.id===id)||null;}
function qMissingPrereqs(t){
  return (t.prerequisiteIds||[]).map(qTopicById).filter(p=>p&&!["demonstrated","mastered"].includes(qMastery(p).level));
}
function qCurrentStage(){
  /* transparent: the lowest stage with any topic not yet demonstrated/mastered/skipped */
  for(const st of Q_ROADMAP){
    const topics=S.quantumTopics.filter(t=>t.stage===st.n);
    if(topics.some(t=>!["demonstrated","mastered","skipped"].includes(qMastery(t).level)))return st.n;
  }
  return 10;
}
function qRecommend(){
  /* decision order: overdue review → weak evidence → planned → next new topic */
  const q=qReviewQueue();
  if(q.length){const t=q[0];
    const overdue=Math.max(0,Math.round((Date.now()-Date.parse(t.nextReviewAt))/86400000));
    return{kind:"review",topic:t,title:`Review: ${t.title}`,
      reason:`${overdue>0?`Overdue by ${overdue}d`:"Due today"} · evidence: ${qMasteryLine(t)}`,
      effort:"1 session"};}
  const cands=S.quantumTopics.filter(t=>["should-learn","planned","learning","practicing"].includes(t.status));
  cands.sort((a,b)=>(b.importance||3)-(a.importance||3)||a.stage-b.stage);
  if(cands.length){const t=cands[0];const miss=qMissingPrereqs(t);
    return{kind:"study",topic:t,title:`Continue: ${t.title}`,
      reason:`${Q_TOPIC_STATUS_META[t.status].label} · ${miss.length?`missing foundations: ${miss.map(m=>m.title).join(", ")}`:"prerequisites satisfied"}`,
      effort:"1–2 sessions"};}
  const fresh=S.quantumTopics.filter(t=>t.status==="not-started").sort((a,b)=>a.stage-b.stage||(b.importance||3)-(a.importance||3));
  if(fresh.length){const t=fresh[0];const miss=qMissingPrereqs(t);
    return{kind:"study",topic:t,title:`Next: ${t.title}`,
      reason:`${qStageName(t.stage)} · ${miss.length?`missing foundations: ${miss.map(m=>m.title).join(", ")}`:"ready to start"}`,
      effort:"2 sessions"};}
  return null;
}
function qWeeklyStats(){
  const from=Date.now()-7*86400000;
  const sess=S.focusSessions.filter(s=>(s.endedAt||0)>=from&&(s.linkedQuantumTopicId||s.linkedQuantumProjectId||/quantum/i.test(s.subject||"")));
  const focused=sess.reduce((a,s)=>a+(s.actualFocusedSeconds||0),0);
  const topics=new Set();sess.forEach(s=>{if(s.linkedQuantumTopicId)topics.add(s.linkedQuantumTopicId);});
  const ex=S.quantumExercises.filter(e=>(e.completedAt||0)>=from);
  const rev=S.quantumReviews.filter(r=>(r.createdAt||0)>=from);
  const exp=S.quantumExperiments.filter(e=>["completed","analyzed","documented","reproduced"].includes(e.status)&&(e.completedAt||e.updatedAt||0)>=from);
  const papers=S.papers.filter(p=>p.quantumCategory&&(p.readDate&&Date.parse(p.readDate)>=from));
  return{focused,topicsStudied:topics.size,exAttempted:ex.filter(e=>e.attemptCount>0).length,
    exSolved:ex.filter(e=>e.status==="solved").length,reviews:rev.length,experiments:exp.length,
    papers:papers.length,milestones:0};
}
const QuantumWorkspace=(()=>{
  function tabStrip(){
    return `<div class="q-tabs" role="tablist" aria-label="Quantum Computing" style="display:flex;gap:.35rem;overflow-x:auto;padding-bottom:.4rem;margin-bottom:1rem">
      ${QUANTUM_TABS.map(([id,label])=>`<button role="tab" aria-selected="${quantumTab===id}" class="chip ${quantumTab===id?"sel":""}" data-action="q-tab" data-v="${id}" style="white-space:nowrap;min-height:44px">${label}</button>`).join("")}
    </div>`;
  }
  function render(){
    seedQuantum();
    const heads={overview:["Quantum <span class='grad'>Computing</span>","Learn, build, and research — with evidence, not vibes."],
      roadmap:["Quantum <span class='grad'>Roadmap</span>","Stages 0–10 · prerequisites · three views."],
      topics:["Quantum <span class='grad'>Topics</span>","Every topic with evidence and status."],
      practice:["Quantum <span class='grad'>Practice</span>","Exercises, error log, retry queue."],
      lab:["Qiskit <span class='grad'>Lab</span>","Reproducible experiments."],
      projects:["Quantum <span class='grad'>Projects</span>","Build the portfolio."],
      papers:["Quantum <span class='grad'>Papers</span>","Reading workflow + literature matrix."],
      resources:["Quantum <span class='grad'>Resources</span>","Curated, stage-linked."],
      reviews:["Quantum <span class='grad'>Reviews</span>","Spaced review queue."],
      insights:["Quantum <span class='grad'>Insights</span>","Explainable metrics only."]};
    const[title,sub]=heads[quantumTab]||heads.overview;
    const bodies={overview:qOverviewHTML,roadmap:qRoadmapHTML,topics:qTopicsHTML,practice:qPracticeHTML,
      lab:qLabHTML,projects:qProjectsHTML,papers:qPapersHTML,resources:qResourcesHTML,reviews:qReviewsHTML,insights:qInsightsHTML};
    const acts=quantumTab==="overview"
      ?`<button class="btn btn-primary btn-sm" data-action="q-topic-add">${UI_I.plus} Topic</button><button class="btn btn-sm" data-action="q-focus">${UI_I.play} Quantum Focus</button>`
      :quantumTab==="topics"?`<button class="btn btn-primary btn-sm" data-action="q-topic-add">${UI_I.plus} Topic</button>`
      :quantumTab==="practice"?`<button class="btn btn-primary btn-sm" data-action="q-exercise-add">${UI_I.plus} Exercise</button>`
      :quantumTab==="lab"?`<button class="btn btn-primary btn-sm" data-action="q-experiment-add">${UI_I.plus} Experiment</button>`
      :quantumTab==="projects"?`<button class="btn btn-primary btn-sm" data-action="q-project-templates">${UI_I.plus} From template</button><button class="btn btn-sm" data-action="q-project-add">${UI_I.plus} Blank</button>`
      :quantumTab==="papers"?`<button class="btn btn-primary btn-sm" data-action="add-paper">${UI_I.plus} Paper</button><button class="btn btn-sm" data-action="q-papers-csv">${UI_I.download} CSV</button>`
      :quantumTab==="resources"?`<button class="btn btn-primary btn-sm" data-action="add-resource">${UI_I.plus} Resource</button>`
      :quantumTab==="reviews"?`<button class="btn btn-primary btn-sm" data-action="q-review-start">${UI_I.play} Start review queue</button>`:"";
    setHTML("#view",`${viewHead(title,sub,acts)}<div class="q-wrap">${tabStrip()}${(bodies[quantumTab]||qOverviewHTML)()}</div>`);
  }
  return{render};
})();
function qStatusPill(status){
  const m=Q_TOPIC_STATUS_META[status]||Q_TOPIC_STATUS_META["not-started"];
  return `<span class="pill" style="border-color:${m.color};color:${m.color}" title="${m.label}">${m.icon} ${m.label}</span>`;
}
/* ---------- 19.9 Overview ---------- */
function qOverviewHTML(){
  const stage=qCurrentStage(),stg=Q_ROADMAP[stage];
  const rec=qRecommend();
  const queue=qReviewQueue();
  const overdue=queue.filter(t=>t.nextReviewAt<dayKey());
  const lowConf=S.quantumTopics.filter(t=>t.confidence>0&&t.confidence<=2&&qMastery(t).avg<2);
  const failed=S.quantumExercises.filter(e=>e.result==="failed"||e.status==="needs-review");
  const ws=qWeeklyStats();
  const proj=S.quantumProjects.filter(p=>p.status==="active").sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0];
  const doneMs=(proj?.milestones||[]).filter(m=>m.done).length,totalMs=(proj?.milestones||[]).length;
  return `
  <div class="grid g2">
    <div class="card q-card"><div class="plan-col-head"><h3>${UI_I.atom} Current stage</h3><span class="sub">computed, not guessed</span></div>
      <div class="font-display" style="font-size:1.5rem;margin:.3rem 0">${esc(stg.name)}</div>
      <p class="sub">${esc(stg.desc)}</p>
      <p class="sub" style="margin-top:.5rem;color:var(--faint)">Formula: lowest stage (0–10) with any topic not yet demonstrated, mastered, or skipped.</p></div>
    <div class="card q-card"><div class="plan-col-head"><h3>${UI_I.play} Continue learning</h3>${rec?`<button class="btn btn-sm btn-primary" data-action="q-rec-go" data-v="${rec.topic.id}">Start →</button>`:""}</div>
      ${rec?`<div class="font-display" style="font-size:1.15rem;margin:.3rem 0">${esc(rec.title)}</div>
      <p class="sub"><b>Reason:</b> ${esc(rec.reason)}</p>
      <p class="sub"><b>Estimated effort:</b> ${esc(rec.effort)}</p>`
      :`<p class="sub">Everything is demonstrated or mastered. Pick a research project.</p>`}</div>
  </div>
  <div class="grid g3" style="margin-top:1rem">
    <div class="card q-card"><div class="plan-col-head"><h3>${UI_I.repeat} Review due</h3><button class="btn btn-sm btn-ghost" data-action="q-tab" data-v="reviews">Queue →</button></div>
      <div class="kv"><span class="k">Due now</span><span class="mono">${queue.length}</span></div>
      <div class="kv"><span class="k">Overdue</span><span class="mono">${overdue.length}</span></div>
      <div class="kv"><span class="k">Low confidence</span><span class="mono">${lowConf.length}</span></div>
      <div class="kv"><span class="k">Failed exercises</span><span class="mono">${failed.length}</span></div></div>
    <div class="card q-card"><div class="plan-col-head"><h3>${UI_I.rocket} Current project</h3>${proj?`<button class="btn btn-sm btn-ghost" data-action="q-tab" data-v="projects">Open →</button>`:""}</div>
      ${proj?`<div class="font-display" style="font-size:1.1rem;margin:.3rem 0">${esc(proj.title)}</div>
      <div class="bar" role="progressbar" aria-label="Milestones"><i style="width:${totalMs?Math.round(doneMs/totalMs*100):0}%"></i></div>
      <p class="sub" style="margin-top:.4rem">${doneMs}/${totalMs} milestones</p>
      ${proj.nextAction?`<p class="sub"><b>Next:</b> ${esc(proj.nextAction)}</p>`:""}
      <div style="margin-top:.6rem"><button class="btn btn-sm btn-primary" data-action="q-focus-project" data-v="${proj.id}">${UI_I.play} Start Focus</button></div>`
      :`<p class="sub">No active project.</p><div style="margin-top:.6rem"><button class="btn btn-sm" data-action="q-project-templates">${UI_I.plus} From template</button></div>`}</div>
    <div class="card q-card"><div class="plan-col-head"><h3>${UI_I.chart} This week</h3><button class="btn btn-sm btn-ghost" data-action="q-tab" data-v="insights">Details →</button></div>
      <div class="kv"><span class="k">Focused time</span><span class="mono">${fmtP(ws.focused)}</span></div>
      <div class="kv"><span class="k">Exercises solved</span><span class="mono">${ws.exSolved}/${ws.exAttempted}</span></div>
      <div class="kv"><span class="k">Reviews done</span><span class="mono">${ws.reviews}</span></div>
      <div class="kv"><span class="k">Experiments</span><span class="mono">${ws.experiments}</span></div>
      <div class="kv"><span class="k">Papers read</span><span class="mono">${ws.papers}</span></div></div>
  </div>
  ${qInboxHTML()}
  <div class="card q-card" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.zap} Quick actions</h3></div>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap">
      <button class="btn btn-sm" data-action="q-topic-add">${UI_I.plus} Topic</button>
      <button class="btn btn-sm" data-action="q-exercise-add">${UI_I.plus} Exercise</button>
      <button class="btn btn-sm" data-action="add-paper">${UI_I.plus} Paper</button>
      <button class="btn btn-sm" data-action="q-experiment-add">${UI_I.plus} Experiment</button>
      <button class="btn btn-sm btn-primary" data-action="q-focus">${UI_I.play} Quantum Focus</button>
      <button class="btn btn-sm" data-action="add-note">${UI_I.pen} Concept note</button>
      <button class="btn btn-sm" data-action="q-capture">${UI_I.zap} Capture</button>
      <button class="btn btn-sm" data-action="q-tab" data-v="reviews">${UI_I.repeat} Review queue</button>
    </div></div>`;
}
/* ---------- 19.10 Roadmap: path / kanban / compact ---------- */
let qRoadmapView="path";
function qRoadmapHTML(){
  const view=qRoadmapView;
  const seg=`<div class="seg" role="group" aria-label="Roadmap view">${["path","kanban","compact"].map(v=>`<button data-action="q-roadmap-view" data-v="${v}" class="${view===v?"sel":""}" aria-pressed="${view===v}">${v[0].toUpperCase()+v.slice(1)}</button>`).join("")}</div>`;
  let body="";
  if(view==="path"){
    body=`<div class="q-path">${Q_ROADMAP.map(st=>{
      const topics=S.quantumTopics.filter(t=>t.stage===st.n);
      const done=topics.filter(t=>["demonstrated","mastered"].includes(qMastery(t).level)).length;
      return `<div class="card q-stage"><div class="plan-col-head"><h3>Stage ${st.n} · ${esc(st.name)}</h3><span class="mono sub">${done}/${topics.length}</span></div>
        <div class="bar" role="progressbar" aria-label="${esc(st.name)} progress"><i style="width:${topics.length?Math.round(done/topics.length*100):0}%"></i></div>
        <div style="display:flex;flex-direction:column;gap:.3rem;margin-top:.6rem">
        ${topics.map(t=>{const m=qMastery(t);const sm=Q_TOPIC_STATUS_META[t.status]||Q_TOPIC_STATUS_META["not-started"];
          return `<button class="row-item q-topic-row" data-action="q-topic-open" data-v="${t.id}" style="text-align:left;cursor:pointer">
          <span class="t" style="flex:1"><b>${esc(t.title)}</b><small style="color:${sm.color}">${sm.icon} ${sm.label} · evidence ${m.tested}/${m.total}</small></span></button>`;}).join("")||'<p class="sub">No topics.</p>'}
        </div></div>`;}).join("")}</div>`;
  }else if(view==="kanban"){
    const cols=["not-started","should-learn","planned","learning","practicing","review-due","demonstrated","mastered"];
    body=`<div class="q-kanban">${cols.map(c=>{
      const items=S.quantumTopics.filter(t=>t.status===c||(c==="review-due"&&qReviewDue(t)));
      const m=Q_TOPIC_STATUS_META[c];
      return `<div class="card q-kanban-col"><h3 style="font-size:.85rem;color:${m.color}">${m.icon} ${m.label} (${items.length})</h3>
        <div style="display:flex;flex-direction:column;gap:.3rem;margin-top:.5rem">
        ${items.slice(0,12).map(t=>`<button class="row-item" data-action="q-topic-open" data-v="${t.id}" style="text-align:left;cursor:pointer"><span class="t"><b>${esc(t.title)}</b><small>Stage ${t.stage}</small></span></button>`).join("")||'<p class="sub">—</p>'}
        ${items.length>12?`<p class="sub">+${items.length-12} more</p>`:""}</div></div>`;}).join("")}</div>`;
  }else{
    body=`<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Topic</th><th>Stage</th><th>Status</th><th>Evidence</th><th>Mastery</th><th>Next review</th></tr></thead><tbody>
      ${S.quantumTopics.map(t=>{const m=qMastery(t);
        return `<tr><td><button class="linklike" data-action="q-topic-open" data-v="${t.id}">${esc(t.title)}</button></td>
        <td class="mono">${t.stage}</td><td>${qStatusPill(t.status)}</td>
        <td class="mono">${m.tested}/${m.total}</td><td>${m.level}</td><td class="mono">${t.nextReviewAt||"—"}</td></tr>`;}).join("")}
      </tbody></table></div></div>`;
  }
  return `<div class="card" style="margin-bottom:1rem"><div class="plan-col-head"><h3>Dependency-aware roadmap</h3>${seg}</div>
    <p class="sub">Prerequisites never block — missing foundations are shown, and you can always “study anyway”.</p></div>${body}`;
}
/* ---------- 19.11 Topics ---------- */
let qTopicFilter="all";
function qTopicsHTML(){
  const f=qTopicFilter;
  const counts={};for(const t of S.quantumTopics)counts[t.status]=(counts[t.status]||0)+1;
  let list=S.quantumTopics.slice().sort((a,b)=>a.stage-b.stage||a.title.localeCompare(b.title));
  if(f==="due")list=list.filter(t=>qReviewDue(t));
  else if(f==="weak")list=list.filter(t=>qMastery(t).avg<2&&qMastery(t).tested>0);
  else if(f!=="all")list=list.filter(t=>t.status===f);
  return `<div class="card"><div class="plan-col-head"><h3>Topic inventory</h3>
    <div class="seg" role="group" aria-label="Topic filter">
    ${["all","due","weak","learning","practicing","demonstrated","mastered"].map(x=>`<button data-action="q-topic-filter" data-v="${x}" class="${f===x?"sel":""}" aria-pressed="${f===x}">${x[0].toUpperCase()+x.slice(1)}</button>`).join("")}</div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Topic</th><th>Stage</th><th>Status</th><th>Evidence</th><th>Mastery</th><th>Confidence</th><th></th></tr></thead><tbody>
    ${list.map(t=>{const m=qMastery(t);const miss=qMissingPrereqs(t);
      return `<tr><td><button class="linklike" data-action="q-topic-open" data-v="${t.id}">${esc(t.title)}</button>
      ${miss.length?`<br/><small style="color:var(--warn)" title="Missing foundations">${UI_I.warn} ${miss.map(x=>esc(x.title)).join(", ")}</small>`:""}</td>
      <td class="mono">${t.stage}</td><td>${qStatusPill(t.status)}</td>
      <td class="mono" title="${m.reasons.map(r=>r.dim+": "+r.level).join(", ")}">${m.tested}/${m.total}</td>
      <td><b style="color:${m.level==="mastered"?"var(--good)":m.level==="demonstrated"?"#2dd4bf":"var(--muted)"}">${m.level}</b></td>
      <td class="mono">${t.confidence||"—"}/5</td>
      <td style="white-space:nowrap"><button class="icon-btn" data-action="q-topic-focus" data-v="${t.id}" title="Start focus on this topic" aria-label="Start focus">${UI_I.play}</button>
      <button class="icon-btn" data-action="q-topic-edit" data-v="${t.id}" title="Edit" aria-label="Edit">${UI_I.pen}</button></td></tr>`;}).join("")||`<tr><td colspan="7"><p class="sub">No topics match.</p></td></tr>`}
    </tbody></table></div></div>`;
}
function qTopicDrawer(t){
  const m=qMastery(t),miss=qMissingPrereqs(t);
  const pre=(t.prerequisiteIds||[]).map(qTopicById).filter(Boolean);
  const ex=S.quantumExercises.filter(e=>e.topicId===t.id);
  const xp=S.quantumExperiments.filter(e=>(e.linkedTopicIds||[]).includes(t.id));
  const rev=S.quantumReviews.filter(r=>r.topicId===t.id).sort((a,b)=>b.createdAt-a.createdAt).slice(0,5);
  const sess=S.focusSessions.filter(s=>s.linkedQuantumTopicId===t.id);
  openModal(t.title,`${qStageName(t.stage)} · ${qStatusPill(t.status)}`,
    `${miss.length?`<div class="card" style="border-color:var(--warn);margin-bottom:.7rem"><b style="color:var(--warn)">${UI_I.warn} Missing foundations:</b> ${miss.map(x=>esc(x.title)).join(", ")}<div style="margin-top:.4rem"><button class="btn btn-sm" data-action="q-topic-prereq-review" data-v="${miss[0].id}">Suggest prerequisite review →</button> <span class="sub">or study anyway — nothing is blocked.</span></div></div>`:""}
     <div class="kv"><span class="k">Mastery</span><span><b>${m.level}</b> <small style="color:var(--faint)">· ${qMasteryLine(t)}</small></span></div>
     <div class="kv"><span class="k">Formula</span><span class="sub">demonstrated = every dimension ≥ adequate · mastered = demonstrated + retain ≥ adequate + ≥1 review</span></div>
     <div style="margin:.5rem 0"><b>Evidence</b><div class="grid g2" style="margin-top:.3rem;gap:.4rem">
       ${m.reasons.map(r=>`<div class="kv"><span class="k" style="text-transform:capitalize">${r.dim}</span><span class="mono" style="color:${r.ok?"var(--good)":"var(--faint)"}">${Q_EVIDENCE_LABELS[r.level]}</span></div>`).join("")}
     </div></div>
     ${pre.length?`<div class="kv"><span class="k">Prerequisites</span><span class="sub">${pre.map(p=>esc(p.title)).join(", ")}</span></div>`:""}
     ${t.whyLearn?`<p class="sub"><b>Why:</b> ${esc(t.whyLearn)}</p>`:""}
     ${t.nextAction?`<p class="sub"><b>Next action:</b> ${esc(t.nextAction)}</p>`:""}
     <div class="kv"><span class="k">Study time</span><span class="mono">${fmtP(t.totalStudySeconds||0)}</span></div>
     <div class="kv"><span class="k">Reviews</span><span class="mono">${t.reviewCount||0}${t.nextReviewAt?` · next ${t.nextReviewAt}`:""}</span></div>
     <div class="kv"><span class="k">Exercises</span><span class="mono">${ex.length} (${ex.filter(e=>e.status==="solved").length} solved)</span></div>
     <div class="kv"><span class="k">Experiments</span><span class="mono">${xp.length}</span></div>
     <div class="kv"><span class="k">Focus sessions</span><span class="mono">${sess.length} · ${fmtP(sess.reduce((a,s)=>a+(s.actualFocusedSeconds||0),0))}</span></div>
     ${rev.length?`<div style="margin-top:.5rem"><b>Recent reviews</b>${rev.map(r=>`<div class="kv"><span class="k">${new Date(r.createdAt).toLocaleDateString()}</span><span>${Q_REVIEW_LABELS[r.result]}${r.mistakes&&r.mistakes.length?` · ${r.mistakes.map(c=>Q_ERROR_LABELS[c]).join(", ")}`:""}</span></div>`).join("")}</div>`:""}
     <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem">
       <button class="btn btn-primary btn-sm" data-action="q-topic-focus" data-v="${t.id}">${UI_I.play} Start Focus</button>
       <button class="btn btn-sm" data-action="q-topic-plan" data-v="${t.id}">${UI_I.calendar} Plan session</button>
       <button class="btn btn-sm" data-action="q-topic-review" data-v="${t.id}">${UI_I.repeat} Review now</button>
       <button class="btn btn-sm" data-action="q-topic-note" data-v="${t.id}">${UI_I.pen} Note</button>
       <button class="btn btn-sm" data-action="q-topic-edit" data-v="${t.id}">Edit</button>
     </div>`,
    ()=>{},"Close",UI_I.atom);
}
/* ---------- 19.12 Practice ---------- */
function qPracticeHTML(){
  const ex=S.quantumExercises;
  const retry=ex.filter(e=>["needs-review","attempted"].includes(e.status)||(e.nextAttemptAt&&e.nextAttemptAt<=dayKey()));
  const errFreq={};for(const e of ex)for(const c of e.errorCategories||[])errFreq[c]=(errFreq[c]||0)+1;
  const topErr=Object.entries(errFreq).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const highConfFail=ex.filter(e=>(e.confidenceBefore||0)>=4&&e.result==="failed");
  return `
  <div class="grid g2">
    <div class="card"><div class="plan-col-head"><h3>${UI_I.repeat} Retry queue</h3><span class="sub">${retry.length} due</span></div>
      ${retry.map(e=>{const t=qTopicById(e.topicId);
        return `<div class="row-item"><div class="t"><b>${esc(e.title)}</b><small>${Q_EXERCISE_TYPE_LABELS[e.type]}${t?` · ${esc(t.title)}`:""} · ${e.attemptCount||0} attempt(s)</small></div>
        <button class="btn btn-sm" data-action="q-exercise-attempt" data-v="${e.id}">Attempt →</button></div>`;}).join("")||'<p class="sub">Queue clear. Add exercises to keep it honest.</p>'}
    </div>
    <div class="card"><div class="plan-col-head"><h3>${UI_I.warn} Error patterns</h3><span class="sub">real frequencies</span></div>
      ${topErr.map(([c,n])=>`<div class="kv"><span class="k">${Q_ERROR_LABELS[c]}</span><span class="mono">×${n}</span></div>`).join("")||'<p class="sub">No errors logged yet.</p>'}
      ${highConfFail.length?`<p class="sub" style="color:var(--warn);margin-top:.5rem">${highConfFail.length} high-confidence failure(s) — confidence ≠ evidence.</p>`:""}
    </div>
  </div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Exercise log</h3><button class="btn btn-sm btn-primary" data-action="q-exercise-add">${UI_I.plus} Exercise</button></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Exercise</th><th>Type</th><th>Topic</th><th>Status</th><th>Attempts</th><th>Time</th><th></th></tr></thead><tbody>
    ${ex.map(e=>{const t=qTopicById(e.topicId);
      return `<tr><td>${esc(e.title)}</td><td>${Q_EXERCISE_TYPE_LABELS[e.type]}</td><td>${t?esc(t.title):"—"}</td>
      <td><span class="pill">${e.status}</span></td><td class="mono">${e.attemptCount||0}</td><td class="mono">${fmtP(e.timeSpentSeconds||0)}</td>
      <td style="white-space:nowrap"><button class="icon-btn" data-action="q-exercise-attempt" data-v="${e.id}" title="Log attempt" aria-label="Log attempt">${UI_I.flask}</button>
      <button class="icon-btn" data-action="q-exercise-edit" data-v="${e.id}" title="Edit" aria-label="Edit">${UI_I.pen}</button></td></tr>`;}).join("")||`<tr><td colspan="7"><p class="sub">No exercises yet. <button class="linklike" data-action="q-exercise-add">Add one →</button></p></td></tr>`}
    </tbody></table></div></div>`;
}
function qExerciseAttemptModal(e){
  const t=qTopicById(e.topicId);
  openModal("Log attempt",`${esc(e.title)}${t?` · ${esc(t.title)}`:""}`,
    `<div class="field-row"><div><label class="f" for="qaRes">Result</label><select class="input" id="qaRes" name="result" style="margin-top:.32rem">
      ${["solved","solved-with-help","failed","gave-up"].map(r=>`<option${e.result===r?" selected":""}>${r}</option>`).join("")}</select></div>
      <div>${field("Time spent (min)","minutes","20","number")}</div></div>
     <div class="field-row"><div>${field("Confidence before (1–5)","confB",e.confidenceBefore??3,"number")}</div>
      <div>${field("Confidence after (1–5)","confA",e.confidenceAfter??3,"number")}</div></div>
     <label class="f" for="qaErr">Error categories</label>
     <select class="input" id="qaErr" name="errorCategories" multiple size="5" style="margin-top:.32rem;min-height:100px">${Q_ERROR_CATS.map(c=>`<option value="${c}"${(e.errorCategories||[]).includes(c)?" selected":""}>${Q_ERROR_LABELS[c]}</option>`).join("")}</select>
     <div style="margin-top:.5rem">${field("Lesson extracted","lesson",e.lesson||"","What will you do differently?")}</div>
     <label class="f" for="qaSol">Solution summary</label><textarea class="input" id="qaSol" name="solutionSummary" rows="2" style="margin-top:.32rem">${esc(e.solutionSummary||"")}</textarea>`,
    v=>{
      const errs=Array.from(document.querySelectorAll('#qaErr option:checked')).map(o=>o.value);
      const mins=clamp(1,600,+v.minutes||20);
      const solved=v.result==="solved"||v.result==="solved-with-help";
      Repos.update("quantumExercises",e.id,{
        result:v.result,status:solved?"solved":(v.result==="failed"?"needs-review":"attempted"),
        attemptCount:(e.attemptCount||0)+1,timeSpentSeconds:(e.timeSpentSeconds||0)+mins*60,
        confidenceBefore:clamp(1,5,+v.confB||3),confidenceAfter:clamp(1,5,+v.confA||3),
        errorCategories:errs,lesson:String(v.lesson||"").trim(),
        solutionSummary:String(v.solutionSummary||"").trim(),
        nextAttemptAt:solved?null:qNextReviewDate("partial",0),completedAt:solved?Date.now():e.completedAt||null,
      },"q-exercise-attempt");
      /* feed evidence: solving exercises is "solve" evidence for the topic */
      if(e.topicId&&solved){
        const t=qTopicById(e.topicId);
        if(t){const ev=Object.assign({},t.evidence||{});ev.solve="adequate";
          Repos.update("quantumTopics",t.id,{evidence:ev,lastStudiedAt:Date.now(),
            totalStudySeconds:(t.totalStudySeconds||0)+mins*60},"q-exercise-evidence");}
      }
      QuantumWorkspace.render();toast("Attempt logged");
    },"Log attempt",UI_I.flask);
}
/* ---------- 19.13 Qiskit Lab ---------- */
function qReproChecklist(x){
  const items=[
    ["Environment recorded",!!x.environment],["Package versions recorded",!!(x.qiskitVersion&&x.pythonVersion)],
    ["Random seed recorded",x.seed!=null],["Backend recorded",!!(x.backend||x.simulator)],
    ["Shots recorded",!!x.shotCount],["Circuit saved",!!x.circuitDescription],
    ["Result saved",!!(x.actualResult||x.resultSummary)],["Interpretation written",!!x.interpretation],
    ["Limitations written",!!x.limitations],["Notebook path attached",!!x.notebookPath],
    ["Repository attached",!!x.repositoryUrl]];
  const done=items.filter(i=>i[1]).length;
  return `<div class="kv"><span class="k">Reproducibility</span><span class="mono">${done}/${items.length}</span></div>
    <div style="display:flex;flex-wrap:wrap;gap:.3rem;margin-top:.3rem">
    ${items.map(([l,ok])=>`<span class="pill ${ok?"low":""}" title="${l}">${ok?UI_I.check:"○"} ${l}</span>`).join("")}</div>`;
}
function qLabHTML(){
  const xp=S.quantumExperiments.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  return `<div class="card"><div class="plan-col-head"><h3>Experiment log</h3><button class="btn btn-sm btn-primary" data-action="q-experiment-add">${UI_I.plus} Experiment</button></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Experiment</th><th>Status</th><th>Backend</th><th>Qubits</th><th>Shots</th><th>Result</th><th></th></tr></thead><tbody>
    ${xp.map(x=>`<tr><td><button class="linklike" data-action="q-experiment-open" data-v="${x.id}">${esc(x.title)}</button>
      <br/><small style="color:var(--faint)">${esc(x.qiskitVersion||"")}${x.qiskitVersion&&x.backend?" · ":""}${esc(x.backend||x.simulator||"")}</small></td>
      <td><span class="pill">${x.status}</span></td><td class="mono">${esc(x.backend||x.simulator||"—")}</td>
      <td class="mono">${x.qubitCount||"—"}</td><td class="mono">${x.shotCount||"—"}</td>
      <td><small>${esc((x.resultSummary||"").slice(0,60))}</small></td>
      <td style="white-space:nowrap"><button class="icon-btn" data-action="q-experiment-edit" data-v="${x.id}" aria-label="Edit">${UI_I.pen}</button></td></tr>`).join("")
      ||`<tr><td colspan="7"><p class="sub">No experiments yet. <button class="linklike" data-action="q-experiment-add">Log your first →</button></p></td></tr>`}
    </tbody></table></div></div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.target} Demonstrable skills</h3><button class="btn btn-sm" data-action="q-skill-add">${UI_I.plus} Skill</button></div>
    <div style="display:flex;flex-wrap:wrap;gap:.4rem">
    ${S.quantumSkills.map(s=>`<span class="pill ${s.level==="proficient"?"low":s.level==="demonstrated"?"med":""}" title="${esc(s.description||s.title)}">${s.level==="proficient"?UI_I.star:s.level==="demonstrated"?UI_I.check:"○"} ${esc(s.title)}</span>`).join("")||'<p class="sub">No skills tracked yet.</p>'}
    </div></div>`;
}
function qExperimentDrawer(x){
  const topics=(x.linkedTopicIds||[]).map(qTopicById).filter(Boolean);
  const proj=x.linkedProjectId?S.quantumProjects.find(p=>p.id===x.linkedProjectId):null;
  openModal(x.title,`<span class="pill">${x.status}</span>`,
    `${x.objective?`<p class="ob-sub2">${esc(x.objective)}</p>`:""}
     <div class="grid g2" style="gap:.4rem;margin:.6rem 0">
       <div class="kv"><span class="k">Qubits / shots</span><span class="mono">${x.qubitCount||"—"} / ${x.shotCount||"—"}</span></div>
       <div class="kv"><span class="k">Backend</span><span class="mono">${esc(x.backend||x.simulator||"—")}</span></div>
       <div class="kv"><span class="k">Qiskit / Python</span><span class="mono">${esc(x.qiskitVersion||"—")} / ${esc(x.pythonVersion||"—")}</span></div>
       <div class="kv"><span class="k">Seed / opt. level</span><span class="mono">${x.seed??"—"} / ${x.optimizationLevel??"—"}</span></div>
     </div>
     ${topics.length?`<p class="sub"><b>Topics:</b> ${topics.map(t=>esc(t.title)).join(", ")}</p>`:""}
     ${proj?`<p class="sub"><b>Project:</b> ${esc(proj.title)}</p>`:""}
     ${x.circuitDescription?`<p class="sub"><b>Circuit:</b> ${esc(x.circuitDescription)}</p>`:""}
     ${x.expectedResult?`<p class="sub"><b>Expected:</b> ${esc(x.expectedResult)}</p>`:""}
     ${x.actualResult?`<p class="sub"><b>Actual:</b> ${esc(x.actualResult)}</p>`:""}
     ${x.resultSummary?`<p class="sub"><b>Summary:</b> ${esc(x.resultSummary)}</p>`:""}
     ${x.interpretation?`<p class="sub"><b>Interpretation:</b> ${esc(x.interpretation)}</p>`:""}
     ${x.limitations?`<p class="sub"><b>Limitations:</b> ${esc(x.limitations)}</p>`:""}
     ${x.nextExperiment?`<p class="sub"><b>Next experiment:</b> ${esc(x.nextExperiment)}</p>`:""}
     ${x.codePath?`<p class="sub"><b>Code:</b> <span class="mono">${esc(x.codePath)}</span></p>`:""}
     ${x.notebookPath?`<p class="sub"><b>Notebook:</b> <span class="mono">${esc(x.notebookPath)}</span></p>`:""}
     <div style="margin-top:.6rem">${qReproChecklist(x)}</div>
     <div style="margin-top:.6rem"><label class="f" for="qxInterp">Interpretation</label>
       <textarea class="input" id="qxInterp" rows="2" style="margin-top:.32rem">${esc(x.interpretation||"")}</textarea></div>
     <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem">
       <button class="btn btn-sm btn-primary" data-action="q-experiment-save-interp" data-v="${x.id}">${UI_I.save} Save interpretation</button>
       <button class="btn btn-sm" data-action="q-experiment-edit" data-v="${x.id}">Edit all fields</button>
       <button class="btn btn-sm" data-action="q-experiment-compare" data-v="${x.id}">⇄ Compare runs</button>
     </div>`,
    ()=>{},"Close",UI_I.flask);
}
/* ---------- 19.14 Projects ---------- */
function qProjectsHTML(){
  const ps=S.quantumProjects.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  return `<div class="card" style="margin-bottom:1rem"><div class="plan-col-head"><h3>Starter templates</h3><span class="sub">editable · deletable</span></div>
    <div style="display:flex;gap:.4rem;flex-wrap:wrap">${Q_PROJECT_TEMPLATES.map((t,i)=>`<button class="chip" data-action="q-proj-from-template" data-v="${i}" title="${esc(t.question)}">${UI_I.plus} ${esc(t.title)}</button>`).join("")}</div></div>
  <div class="grid g2">
  ${ps.map(p=>{
    const ms=p.milestones||[],done=ms.filter(m=>m.done).length;
    const xp=S.quantumExperiments.filter(e=>e.linkedProjectId===p.id);
    return `<div class="card q-card"><div class="plan-col-head"><h3>${esc(p.title)}</h3><span class="pill">${p.status}</span></div>
      ${p.researchQuestion?`<p class="sub"><b>Q:</b> ${esc(p.researchQuestion)}</p>`:""}
      <div class="bar" role="progressbar" aria-label="Milestones"><i style="width:${ms.length?Math.round(done/ms.length*100):0}%"></i></div>
      <p class="sub" style="margin-top:.3rem">${done}/${ms.length} milestones · ${xp.length} experiments</p>
      ${p.nextAction?`<p class="sub"><b>Next:</b> ${esc(p.nextAction)}</p>`:""}
      <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.6rem">
        <button class="btn btn-sm btn-primary" data-action="q-focus-project" data-v="${p.id}">${UI_I.play} Focus</button>
        <button class="btn btn-sm" data-action="q-project-open" data-v="${p.id}">Open →</button>
        <button class="btn btn-sm btn-ghost" data-action="q-project-edit" data-v="${p.id}">${UI_I.pen}</button>
      </div></div>`;}).join("")||'<div class="card"><p class="sub">No projects yet. Start from a template above.</p></div>'}
  </div>`;
}
function qProjectDrawer(p){
  const ms=p.milestones||[];
  const xp=S.quantumExperiments.filter(e=>e.linkedProjectId===p.id);
  const papers=S.papers.filter(x=>(x.linkedQuantumProjectIds||[]).includes(p.id));
  openModal(p.title,`<span class="pill">${p.status}</span>${p.portfolio?` · <span class="tag">portfolio: ${p.portfolio}</span>`:""}`,
    `${p.researchQuestion?`<p class="ob-sub2"><b>Research question:</b> ${esc(p.researchQuestion)}</p>`:""}
     ${p.motivation?`<p class="sub"><b>Motivation:</b> ${esc(p.motivation)}</p>`:""}
     <div style="margin:.6rem 0"><b>Milestones</b>
     ${ms.map((m,i)=>`<label class="checkline"><input type="checkbox" data-qms="${p.id}:${i}" ${m.done?"checked":""}/> <span>${esc(m.title)}</span></label>`).join("")||'<p class="sub">No milestones.</p>'}</div>
     <div class="kv"><span class="k">Experiments</span><span class="mono">${xp.length}</span></div>
     <div class="kv"><span class="k">Papers</span><span class="mono">${papers.length}</span></div>
     ${p.expectedResult?`<p class="sub"><b>Expected:</b> ${esc(p.expectedResult)}</p>`:""}
     ${p.observedResult?`<p class="sub"><b>Observed:</b> ${esc(p.observedResult)}</p>`:""}
     ${p.limitations?`<p class="sub"><b>Limitations:</b> ${esc(p.limitations)}</p>`:""}
     ${p.nextAction?`<p class="sub"><b>Next action:</b> ${esc(p.nextAction)}</p>`:""}
     <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem">
       <button class="btn btn-sm btn-primary" data-action="q-focus-project" data-v="${p.id}">${UI_I.play} Start Focus</button>
       <button class="btn btn-sm" data-action="q-project-plan" data-v="${p.id}">${UI_I.calendar} Plan session</button>
       <button class="btn btn-sm" data-action="q-project-note" data-v="${p.id}">${UI_I.pen} Note</button>
       <button class="btn btn-sm" data-action="q-project-edit" data-v="${p.id}">Edit</button>
     </div>`,
    ()=>{},"Close",UI_I.rocket);
}
/* ---------- 19.15 Papers (unified library + quantum filter) ---------- */
let qPaperCat="all",qPaperStage="all";
function qPapersHTML(){
  let list=S.papers.filter(p=>p.quantumCategory);
  if(qPaperCat!=="all")list=list.filter(p=>p.quantumCategory===qPaperCat);
  if(qPaperStage!=="all")list=list.filter(p=>(p.readingStage||"inbox")===qPaperStage);
  const m=list.map(p=>[p.id,p.title,p.year||"",Q_PAPER_CAT_LABELS[p.quantumCategory]||p.quantumCategory,
    p.researchQuestion||"",p.method||"",p.material||"",p.numericalResult||"",p.claimedAdvantage||"",
    p.limitation||"",p.relevance||"",p.readingStage||"inbox"]);
  return `<div class="card"><div class="plan-col-head"><h3>Quantum papers</h3>
    <div style="display:flex;gap:.4rem;flex-wrap:wrap">
    <select class="input" data-qsel="papercat" style="width:auto" aria-label="Category filter"><option value="all">All categories</option>${Object.entries(Q_PAPER_CAT_LABELS).map(([v,l])=>`<option value="${v}"${qPaperCat===v?" selected":""}>${l}</option>`).join("")}</select>
    <select class="input" data-qsel="paperstage" style="width:auto" aria-label="Reading stage filter"><option value="all">All stages</option>${Q_PAPER_STAGES.map(s=>`<option${qPaperStage===s?" selected":""}>${s}</option>`).join("")}</select>
    <button class="btn btn-sm" data-action="q-papers-csv">${UI_I.download} CSV</button>
    <button class="btn btn-sm btn-primary" data-action="add-paper">${UI_I.plus} Paper</button></div></div>
    <p class="sub" style="margin-bottom:.5rem">Unified library — quantum papers are filtered here, never duplicated. ${list.length} shown.</p>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Paper</th><th>Year</th><th>Category</th><th>Main result</th><th>Claim</th><th>Limitation</th><th>Stage</th><th></th></tr></thead><tbody>
    ${m.map(r=>{const p=S.papers.find(x=>x.id===r[0]);
      return `<tr><td><b>${esc(r[1])}</b><br/><small style="color:var(--faint)">${esc(p.authors||"")}</small></td>
      <td class="mono">${r[2]}</td><td><small>${r[3]}</small></td><td><small>${esc((r[5]||"").slice(0,80))||esc((p.mainResult||"").slice(0,80))}</small></td>
      <td><small>${esc((p.claimedAdvantage||"").slice(0,60))}</small></td><td><small>${esc((p.limitation||"").slice(0,60))}</small></td>
      <td><span class="pill">${p.readingStage||"inbox"}</span></td>
      <td><button class="icon-btn" data-action="edit-paper" data-id="${p.id}" aria-label="Edit paper">${UI_I.pen}</button></td></tr>`;}).join("")
      ||`<tr><td colspan="8"><p class="sub">No quantum papers yet. Tag a paper with a quantum category (edit any paper → Ψ Quantum fields).</p></td></tr>`}
    </tbody></table></div></div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.clipboard} Paper review template</h3><span class="sub">ask before you cite</span></div>
    <ol style="margin:.4rem 0 0 1.2rem;display:flex;flex-direction:column;gap:.25rem" class="sub">
    <li>What problem is addressed? Why is it important?</li><li>What is the quantum contribution?</li>
    <li>What assumptions are made? What hardware or simulator is used?</li><li>What are the qubit and circuit requirements?</li>
    <li>What is compared against a classical method?</li><li>Is advantage demonstrated or only proposed?</li>
    <li>What limitations are acknowledged? Can any result be reproduced?</li>
    <li>How is it relevant to physics or materials research? What next?</li></ol></div>`;
}
function qPapersCSV(){
  const rows=[["Paper","Year","Category","Problem","Method","System","Qubits","Hardware","Main result","Claim","Limitation","Relevance","Status"]];
  for(const p of S.papers.filter(p=>p.quantumCategory)){
    rows.push([p.title,p.year||"",Q_PAPER_CAT_LABELS[p.quantumCategory]||"",p.researchQuestion||"",
      p.method||"",p.material||"","",p.url||"",p.mainResult||"",p.claimedAdvantage||"",p.limitation||"",
      p.relevance||"",p.readingStage||"inbox"]);
  }
  const csv=rows.map(r=>r.map(c=>`"${String(c??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob=new Blob([csv],{type:"text/csv"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="quantum-papers.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast("Literature matrix exported");
}
/* ---------- 19.16 Resources (unified hub + quantum views) ---------- */
const Q_RESOURCE_TEMPLATES=[
 ["IBM Quantum Learning","course","https://learning.quantum.ibm.com/","Official learning paths: fundamentals, algorithms, physics/chemistry applications."],
 ["Qiskit documentation","documentation","https://docs.quantum.ibm.com/","Circuits, compilation, execution, analysis."],
 ["Qiskit tutorials","tutorial","https://github.com/Qiskit/textbook","Hands-on notebooks."],
 ["Qiskit Machine Learning","documentation","","Quantum kernels and quantum neural networks (advanced branch)."]];
function qResourcesHTML(){
  const list=S.resources.filter(r=>r.quantum||r.quantumStage!=null||/quantum|qiskit/i.test(r.title||""));
  return `<div class="card"><div class="plan-col-head"><h3>Quantum resources</h3><button class="btn btn-sm btn-primary" data-action="add-resource">${UI_I.plus} Resource</button></div>
    <p class="sub" style="margin-bottom:.6rem">Unified Resource Hub — quantum views here, never a second database. Link resources to roadmap stages.</p>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Resource</th><th>Type</th><th>Stage</th><th>Progress</th><th>Rating</th><th></th></tr></thead><tbody>
    ${list.map(r=>`<tr><td><b>${esc(r.title)}</b><br/><small style="color:var(--faint)">${esc(r.author||r.provider||"")}</small></td>
      <td>${r.kind||"—"}</td><td class="mono">${r.quantumStage??"—"}</td>
      <td><div class="bar" style="min-width:80px"><i style="width:${r.progress||0}%"></i></div></td>
      <td class="mono">${r.rating||"—"}/5</td>
      <td><button class="icon-btn" data-action="edit-resource" data-id="${r.id}" aria-label="Edit">${UI_I.pen}</button></td></tr>`).join("")
      ||`<tr><td colspan="6"><p class="sub">No quantum resources yet.</p></td></tr>`}
    </tbody></table></div></div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.book} Official starting templates</h3><span class="sub">empty — fill as you go, nothing pre-marked complete</span></div>
    ${Q_RESOURCE_TEMPLATES.map(([t,kind,url,note],i)=>`
      <div class="row-item"><div class="t"><b>${esc(t)}</b><small>${kind} · ${esc(note)}</small>${url?`<br/><small class="mono">${esc(url)}</small>`:""}</div>
      <button class="btn btn-sm" data-action="q-resource-from-template" data-v="${i}">${UI_I.plus} Add</button></div>`).join("")}</div>`;
}
/* ---------- 19.17 Reviews ---------- */
function qReviewsHTML(){
  const q=qReviewQueue();
  const hist=S.quantumReviews.slice().sort((a,b)=>b.createdAt-a.createdAt).slice(0,20);
  return `<div class="card"><div class="plan-col-head"><h3>${UI_I.repeat} Review queue</h3>
    <span class="sub">${q.length} due · sorted: overdue → weak evidence → priority</span>
    ${q.length?`<button class="btn btn-sm btn-primary" data-action="q-review-start">${UI_I.play} Start</button>`:""}</div>
    ${q.map(t=>{const m=qMastery(t);
      return `<div class="row-item"><div class="t"><b>${esc(t.title)}</b>
      <small>due ${t.nextReviewAt} · evidence ${m.tested}/${m.total} · ${qMasteryLine(t)}</small></div>
      <button class="btn btn-sm btn-primary" data-action="q-topic-review" data-v="${t.id}">Review →</button></div>`;}).join("")||'<p class="sub">Queue clear. Reviews are scheduled after each study/review.</p>'}
  </div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>Review history</h3></div>
    ${hist.map(r=>{const t=qTopicById(r.topicId);
      return `<div class="kv"><span class="k">${new Date(r.createdAt).toLocaleDateString()} · ${t?esc(t.title):"?"}</span>
      <span>${Q_REVIEW_LABELS[r.result]}${r.mistakes&&r.mistakes.length?` · ${r.mistakes.map(c=>Q_ERROR_LABELS[c]).join(", ")}`:""}</span></div>`;}).join("")||'<p class="sub">No reviews yet.</p>'}
  </div>`;
}
/* ---------- 19.18 Insights (explainable only) ---------- */
function qInsightsHTML(){
  const topics=S.quantumTopics;
  const byStage=Q_ROADMAP.map(st=>{
    const ts=topics.filter(t=>t.stage===st.n);
    const secs=ts.reduce((a,t)=>a+(t.totalStudySeconds||0),0);
    return{name:st.name,secs,count:ts.length,done:ts.filter(t=>["demonstrated","mastered"].includes(qMastery(t).level)).length};
  });
  const byStatus={};for(const t of topics)byStatus[t.status]=(byStatus[t.status]||0)+1;
  const ex=S.quantumExercises;
  const solved=ex.filter(e=>e.status==="solved").length;
  const errFreq={};for(const e of ex)for(const c of e.errorCategories||[])errFreq[c]=(errFreq[c]||0)+1;
  const topErr=Object.entries(errFreq).sort((a,b)=>b[1]-a[1]).slice(0,8);
  const mismatched=topics.filter(t=>t.confidence>=4&&qMastery(t).avg<2&&qMastery(t).tested>0);
  const revDone=S.quantumReviews.length;
  const xpDone=S.quantumExperiments.filter(e=>["completed","analyzed","documented","reproduced"].includes(e.status)).length;
  const projDone=S.quantumProjects.filter(p=>p.status==="completed").length;
  const papersRead=S.papers.filter(p=>p.quantumCategory&&["annotated","summarized","critiqued","reproduced","cited"].includes(p.readingStage)).length;
  const neglected=topics.filter(t=>(t.importance||3)>=4&&!["demonstrated","mastered","skipped"].includes(qMastery(t).level))
    .sort((a,b)=>(a.lastStudiedAt||0)-(b.lastStudiedAt||0))[0];
  const bottlenecks=topics.filter(t=>{const miss=qMissingPrereqs(t);return miss.length>0&&["learning","practicing"].includes(t.status);}).slice(0,5);
  const theory=topics.filter(t=>t.implementNA||["explain","derive"].some(d=>(Q_EVIDENCE_LEVELS[(t.evidence||{})[d]]??0)>=2)).length;
  const impl=topics.filter(t=>(Q_EVIDENCE_LEVELS[(t.evidence||{}).implement]??0)>=2).length;
  const f=(label,value,formula)=>`<div class="kv"><span class="k">${label}</span><span class="mono">${value}</span></div><p class="sub" style="color:var(--faint);margin:-.3rem 0 .5rem">${formula}</p>`;
  return `<div class="grid g2">
  <div class="card"><div class="plan-col-head"><h3>${UI_I.chart} Evidence</h3></div>
    ${f("Study time by stage",byStage.filter(s=>s.secs>0).map(s=>`${s.name.split(" ")[0]}: ${fmtP(s.secs)}`).join(" · ")||"No data","Σ totalStudySeconds per topic, grouped by roadmap stage")}
    ${f("Topics by status",Object.entries(byStatus).map(([k,v])=>`${k}: ${v}`).join(" · ")||"No data","count of topics per workflow status")}
    ${f("Exercise success",ex.length?`${solved}/${ex.length} solved`:"No data",`solved ÷ all exercises (${ex.length})`)}
    ${f("Reviews completed",revDone,"count of quantumReviews")}
    ${f("Experiments completed",xpDone,"status ∈ completed/analyzed/documented/reproduced")}
    ${f("Projects completed",projDone,"status = completed")}
    ${f("Papers read & critiqued",papersRead,"quantum papers with readingStage ≥ annotated")}
  </div>
  <div class="card"><div class="plan-col-head"><h3>${UI_I.search} Diagnosis</h3></div>
    ${f("Confidence vs evidence mismatch",mismatched.length?mismatched.slice(0,5).map(t=>t.title).join("; "):"none","confidence ≥4 but evidence avg <2 with ≥1 dimension tested")}
    ${f("Most neglected important topic",neglected?neglected.title:"none","importance ≥4, not demonstrated, oldest lastStudiedAt")}
    ${f("Prerequisite bottlenecks",bottlenecks.length?bottlenecks.map(t=>`${t.title} (needs ${qMissingPrereqs(t).map(m=>m.title).join(", ")})`).join("; "):"none","learning/practicing topics with undemonstrated prerequisites")}
    ${f("Theory vs implementation",`${theory} theory-evidenced · ${impl} implementation-evidenced`,"topics with explain/derive ≥ adequate vs implement ≥ adequate")}
    <div class="kv"><span class="k">Error categories</span><span class="mono">${topErr.length?"":"No data"}</span></div>
    ${topErr.map(([c,n])=>`<div class="kv"><span class="k" style="padding-left:1rem">${Q_ERROR_LABELS[c]}</span><span class="mono">×${n}</span></div>`).join("")}
    <p class="sub" style="color:var(--faint)">frequency across exercise attempts</p>
  </div></div>
  <div class="card" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.check} Research readiness checklist</h3><span class="sub">objective evidence only — each item links to it</span></div>
    ${qReadinessHTML()}
  </div>`;
}
function qReadinessHTML(){
  const hasExpWith=pred=>S.quantumExperiments.some(pred);
  const topicLevel=t=>{const x=S.quantumTopics.find(x=>x.title===t);return x?qMastery(x).level:"not-started";};
  const items=[
    ["Can construct and analyze multi-qubit circuits",
      S.quantumExercises.some(e=>e.type==="circuit-construction"&&e.status==="solved"),"solved circuit-construction exercise"],
    ["Can explain measurement and entanglement",
      ["demonstrated","mastered"].includes(topicLevel("Measurement"))&&["demonstrated","mastered"].includes(topicLevel("Entanglement")),"Measurement + Entanglement topics demonstrated"],
    ["Can use Qiskit simulation",
      S.quantumSkills.some(s=>/simulat/i.test(s.title)&&["demonstrated","proficient"].includes(s.level))||hasExpWith(e=>e.status==="simulated"||/simulat/i.test(e.simulator||"")),"skill or simulated experiment"],
    ["Can transpile for a hardware backend",
      S.quantumSkills.some(s=>/transpil/i.test(s.title)&&["demonstrated","proficient"].includes(s.level)),"transpilation skill demonstrated"],
    ["Can run and interpret a hardware experiment",
      hasExpWith(e=>e.backend&&!/simulat/i.test(e.backend)&&["completed","analyzed","documented"].includes(e.status)),"experiment on a real backend"],
    ["Can model or analyze noise",
      ["demonstrated","mastered"].includes(topicLevel("Noise models")),"Noise models topic demonstrated"],
    ["Can implement representative algorithms",
      S.quantumExercises.some(e=>["qiskit-implementation","mini-project"].includes(e.type)&&e.status==="solved"),"solved implementation exercise"],
    ["Can reproduce a paper or tutorial",
      S.quantumExperiments.some(e=>e.status==="reproduced")||S.quantumExercises.some(e=>e.type==="paper-reproduction"&&e.status==="solved"),"reproduced experiment or exercise"],
    ["Can document a reproducible experiment",
      hasExpWith(e=>["documented","reproduced"].includes(e.status)),"documented experiment"],
    ["Can critique quantum-advantage claims",
      S.papers.some(p=>p.quantumCategory&&["critiqued","cited"].includes(p.readingStage)),"paper at critiqued stage or beyond"]];
  return items.map(([label,ok,ev])=>`
    <div class="kv"><span class="k">${ok?UI_I.check:"○"} ${label}</span><span class="sub">${ok?ev:"no evidence yet"}</span></div>`).join("");
}
/* ---------- 19.19 Quantum actions ---------- */
function qFocusModal(preset){
  /* preset: {title, quantumTopicId, quantumProjectId} */
  const q=S.quantum;
  const tOpts=`<option value="">—</option>`+S.quantumTopics.filter(t=>!["skipped"].includes(t.status))
    .map(t=>`<option value="${t.id}"${preset&&preset.quantumTopicId===t.id?" selected":""}>${esc(t.title)}</option>`).join("");
  const pOpts=`<option value="">—</option>`+S.quantumProjects.filter(p=>p.status!=="archived")
    .map(p=>`<option value="${p.id}"${preset&&preset.quantumProjectId===p.id?" selected":""}>${esc(p.title)}</option>`).join("");
  const taskOpts=`<option value="">—</option>`+S.tasks.filter(t=>!t.done).map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join("");
  const blockOpts=`<option value="">—</option>`+S.timelineBlocks.filter(b=>b.date===dayKey()&&!b.done).map(b=>`<option value="${b.id}">${minFmt(b.start)} · ${esc(b.title)}</option>`).join("");
  openModal("Start Quantum Focus","A focus session linked to your quantum work.",
    field("Subject","subject",(preset&&preset.title)||"Quantum study","e.g. Grover search — diffusion operator")+
    `<div class="field-row"><div>${field("Minutes","minutes",q.preferredSessionMin||45,"","number")}</div>
    <div><label class="f" for="qfTopic">Quantum topic</label><select class="input" id="qfTopic" name="quantumTopicId" style="margin-top:.32rem">${tOpts}</select></div></div>`+
    `<div class="field-row"><div><label class="f" for="qfProj">Quantum project</label><select class="input" id="qfProj" name="quantumProjectId" style="margin-top:.32rem">${pOpts}</select></div>
    <div><label class="f" for="qfTask">Task (optional)</label><select class="input" id="qfTask" name="taskId" style="margin-top:.32rem">${taskOpts}</select></div></div>`+
    `<label class="f" for="qfBlock">Planner block (optional)</label><select class="input" id="qfBlock" name="blockId" style="margin-top:.32rem">${blockOpts}</select>`,
    v=>{
      const mins=clamp(1,1440,+v.minutes||45);
      startFocusSession("Focus",String(v.subject||"Quantum study").trim()||"Quantum study",mins,{
        taskId:v.taskId||null,blockId:v.blockId||null,
        quantumTopicId:v.quantumTopicId||null,quantumProjectId:v.quantumProjectId||null});
      go("focus");toast("Quantum focus started");
    },"▶ Start focus",UI_I.atom);
}
function qPlanModal(preset){
  /* preset: {title, quantumTopicId, quantumProjectId} — creates a planner block */
  const today=dayKey();
  openModal("Plan quantum session","Carries the topic/project link into the planner.",
    field("Title","title",(preset&&preset.title)||"Quantum study","")+
    `<div class="field-row"><div>${field("Date","date",today,"","date")}</div>
    <div>${field("Start","start","18:00","","time")}</div>
    <div>${field("Duration (min)","dur",S.quantum.preferredSessionMin||45,"","number")}</div></div>`+
    field("Intention","intention","","What will you achieve?"),
    v=>{
      const[dH,dM]=String(v.start||"18:00").split(":").map(Number);
      const rec=Repos.add("timelineBlocks",{date:v.date||today,title:String(v.title||"Quantum study").trim(),
        start:(dH||18)*60+(dM||0),dur:clamp(5,1440,+v.dur||45),done:false,domain:"Quantum Computing",
        taskId:null,projectId:null,intention:String(v.intention||"").trim(),buffer:false,status:"planned",
        quantumTopicId:(preset&&preset.quantumTopicId)||null,quantumProjectId:(preset&&preset.quantumProjectId)||null,
        actualStart:null,actualEnd:null,sessionIds:[]},"q-plan");
      go("planner");toast("Planned — link preserved");
    },"▦ Plan",UI_I.calendar);
}
function qNoteModal(preset){
  /* uses the existing Notes system with a quantum type + links */
  const titles={topic:"Quantum concept note",project:"Quantum project note",experiment:"Experiment note",paper:"Paper note"};
  openModal(titles[preset.kind]||"Quantum note","Saved in Concept Notes — linked, not duplicated.",
    field("Title","title",(preset&&preset.title)||"","")+
    `<label class="f" for="qnBody">Note</label><textarea class="input" id="qnBody" name="body" rows="5" style="margin-top:.32rem"></textarea>`,
    v=>{
      Repos.add("notes",{title:String(v.title||"Untitled").trim(),type:"quantum",
        body:String(v.body||"").trim(),tags:["quantum"],
        quantumTopicId:preset.quantumTopicId||null,quantumProjectId:preset.quantumProjectId||null,
        updated:dayKey()},"q-note");
      toast("Note saved in Concept Notes");
    },"Save note",UI_I.save);
}
/* quick capture → quantum inbox */
function qCaptureModal(){
  const types=["concept","question","paper","resource","experiment-idea","project-idea","code-issue","research-idea"];
  openModal("Quick capture","Goes to the Quantum Inbox — triage later.",
    `<label class="f" for="qcType">Type</label><select class="input" id="qcType" name="ctype" style="margin-top:.32rem">${types.map(t=>`<option>${t}</option>`).join("")}</select>`+
    field("Capture","text","","One line is enough"),
    v=>{
      Repos.add("quantumReviews",{topicId:null,result:"forgot",timeSpentSeconds:0,createdAt:Date.now(),
        _inbox:true,inboxType:v.ctype,text:String(v.text||"").trim(),nextAction:"",nextReviewAt:null,mistakes:[]},"q-capture");
      toast("Captured → Quantum Inbox");
    },"Capture",UI_I.zap);
}
const Q_ACTIONS={
  "q-tab":(el,ds)=>{quantumTab=ds.v;QuantumWorkspace.render();},
  "q-roadmap-view":(el,ds)=>{qRoadmapView=ds.v;QuantumWorkspace.render();},
  "q-topic-filter":(el,ds)=>{qTopicFilter=ds.v;QuantumWorkspace.render();},
  "q-topic-add":()=>qTopicModal(null),
  "q-topic-edit":(el,ds)=>{const t=qTopicById(ds.v);if(t)qTopicModal(t);},
  "q-topic-open":(el,ds)=>{const t=qTopicById(ds.v);if(t)qTopicDrawer(t);},
  "q-topic-focus":(el,ds)=>{const t=qTopicById(ds.v);if(t)qFocusModal({title:t.title,quantumTopicId:t.id});},
  "q-topic-plan":(el,ds)=>{const t=qTopicById(ds.v);if(t)qPlanModal({title:"Study: "+t.title,quantumTopicId:t.id});},
  "q-topic-review":(el,ds)=>{const t=qTopicById(ds.v);if(t)qReviewModal(t);},
  "q-topic-note":(el,ds)=>{const t=qTopicById(ds.v);if(t)qNoteModal({kind:"topic",title:"Note: "+t.title,quantumTopicId:t.id});},
  "q-topic-prereq-review":(el,ds)=>{const t=qTopicById(ds.v);if(t)qReviewModal(t);},
  "q-topic-del":async(el,ds)=>{if(await confirmDanger({title:"Delete this topic?",body:"Linked exercises keep a text label.",verb:"Delete topic"})){Repos.remove("quantumTopics",ds.v,"q-topic-del");QuantumWorkspace.render();}},
  "q-rec-go":(el,ds)=>{const t=qTopicById(ds.v);if(!t)return;
    if(qReviewDue(t))qReviewModal(t);else qFocusModal({title:t.title,quantumTopicId:t.id});},
  "q-focus":()=>qFocusModal(null),
  "q-focus-project":(el,ds)=>{const p=S.quantumProjects.find(x=>x.id===ds.v);if(p)qFocusModal({title:p.title,quantumProjectId:p.id});},
  "q-plan":()=>qPlanModal(null),
  "q-capture":()=>qCaptureModal(),
  "q-review-start":()=>{const q=qReviewQueue();if(q.length)qReviewModal(q[0]);else toast("Review queue is clear");},
  "q-exercise-add":()=>qExerciseModal(null),
  "q-exercise-edit":(el,ds)=>{const e=S.quantumExercises.find(x=>x.id===ds.v);if(e)qExerciseModal(e);},
  "q-exercise-attempt":(el,ds)=>{const e=S.quantumExercises.find(x=>x.id===ds.v);if(e)qExerciseAttemptModal(e);},
  "q-exercise-del":async(el,ds)=>{if(await confirmDanger({title:"Delete this exercise?",body:"This can\u2019t be undone.",verb:"Delete exercise"})){Repos.remove("quantumExercises",ds.v,"q-exercise-del");QuantumWorkspace.render();}},
  "q-experiment-add":()=>qExperimentModal(null),
  "q-experiment-edit":(el,ds)=>{const x=S.quantumExperiments.find(e=>e.id===ds.v);if(x)qExperimentModal(x);},
  "q-experiment-open":(el,ds)=>{const x=S.quantumExperiments.find(e=>e.id===ds.v);if(x)qExperimentDrawer(x);},
  "q-experiment-save-interp":(el,ds)=>{const v=(document.getElementById("qxInterp")||{}).value||"";
    Repos.update("quantumExperiments",ds.v,{interpretation:String(v).trim()},"q-exp-interp");toast("Interpretation saved");},
  "q-experiment-compare":(el,ds)=>{const x=S.quantumExperiments.find(e=>e.id===ds.v);if(x)qCompareModal(x);},
  "q-experiment-del":async(el,ds)=>{if(await confirmDanger({title:"Delete this experiment?",body:"This can\u2019t be undone.",verb:"Delete experiment"})){Repos.remove("quantumExperiments",ds.v,"q-exp-del");QuantumWorkspace.render();}},
  "q-skill-add":()=>qSkillModal(null),
  "q-project-add":()=>qProjectModal(null),
  "q-project-templates":()=>qProjectTemplateModal(),
  "q-proj-blank":()=>qProjectModal(null),
  "q-proj-from-template":(el,ds)=>{const t=Q_PROJECT_TEMPLATES[+ds.v];if(!t)return;
    qProjectModal(null,{title:t.title,question:t.question,brief:t.brief});},
  "q-project-edit":(el,ds)=>{const p=S.quantumProjects.find(x=>x.id===ds.v);if(p)qProjectModal(p);},
  "q-project-open":(el,ds)=>{const p=S.quantumProjects.find(x=>x.id===ds.v);if(p)qProjectDrawer(p);},
  "q-project-plan":(el,ds)=>{const p=S.quantumProjects.find(x=>x.id===ds.v);if(p)qPlanModal({title:"Work: "+p.title,quantumProjectId:p.id});},
  "q-project-note":(el,ds)=>{const p=S.quantumProjects.find(x=>x.id===ds.v);if(p)qNoteModal({kind:"project",title:"Note: "+p.title,quantumProjectId:p.id});},
  "q-project-del":async(el,ds)=>{if(await confirmDanger({title:"Delete this project?",body:"Experiments keep their records.",verb:"Delete project"})){Repos.remove("quantumProjects",ds.v,"q-project-del");QuantumWorkspace.render();}},
  "q-papers-csv":()=>qPapersCSV(),
  "q-inbox-done":(el,ds)=>{Repos.remove("quantumReviews",ds.v,"q-inbox-done");QuantumWorkspace.render();toast("Triaged");},
  "q-inbox-convert":(el,ds)=>{const r=S.quantumReviews.find(x=>x.id===ds.v);if(!r)return;const k=ds.k,text=r.text||"";
    if(k==="topic")qTopicModal({title:text});
    else if(k==="note")qNoteModal({kind:"topic",title:"Note: "+text});
    else if(k==="exercise")qExerciseModal({title:text});
    else if(k==="task"){go("tasks");setTimeout(()=>taskModal({title:text}),150);}
    Repos.remove("quantumReviews",ds.v,"q-inbox-convert");},
  "q-reviewday":(el,ds)=>{const d=+ds.v,arr=(S.quantum.reviewDays||[]).slice();
    const i=arr.indexOf(d);if(i>=0)arr.splice(i,1);else arr.push(d);
    commit("q-reviewday",()=>{S.quantum.reviewDays=arr.sort();});
    const on=arr.includes(d);el.classList.toggle("sel",on);el.setAttribute("aria-pressed",String(on));},
  "q-resource-from-template":(el,ds)=>{const[t,kind,url,note]=Q_RESOURCE_TEMPLATES[+ds.v];
    Repos.add("resources",{title:t,kind:kind==="course"?"reading":kind,url:url||"",status:"to-do",rating:0,
      notes:note,quantum:true,quantumStage:null,progress:0,topicId:null},"q-resource-template");
    toast("Resource added — link it to a stage");QuantumWorkspace.render();},
};
function qCompareModal(x){
  /* compare runs of similar experiments: ideal vs noisy vs hardware */
  const related=S.quantumExperiments.filter(e=>e.id!==x.id&&e.title!==x.title).slice(0,8);
  const related2=related.filter(e=>(e.linkedTopicIds||[]).some(t=>(x.linkedTopicIds||[]).includes(t)));
  const cands=[x,...related2].slice(0,5);
  openModal("Compare runs",esc(x.title),
    `<div class="table-wrap"><table class="tbl"><thead><tr><th>Run</th><th>Backend</th><th>Shots</th><th>Result summary</th></tr></thead><tbody>
     ${cands.map(e=>`<tr><td>${esc(e.title)}</td><td class="mono">${esc(e.backend||e.simulator||"—")}</td><td class="mono">${e.shotCount||"—"}</td><td><small>${esc((e.resultSummary||"").slice(0,80))}</small></td></tr>`).join("")}
     </tbody></table></div>
     <p class="sub" style="margin-top:.5rem">Values come from saved experiment records — nothing is fabricated. Record ideal, noisy, and hardware runs separately to compare.</p>`,
    ()=>{},"Close","⇄");
}
/* milestone checkbox handling (delegated change) */
document.addEventListener("change",e=>{
  const cb=e.target.closest("[data-qms]");
  if(!cb)return;
  const[pid,idx]=cb.dataset.qms.split(":");
  const p=S.quantumProjects.find(x=>x.id===pid);if(!p||!p.milestones||!p.milestones[+idx])return;
  const ms=p.milestones.slice();ms[+idx]=Object.assign({},ms[+idx],{done:cb.checked});
  Repos.update("quantumProjects",pid,{milestones:ms},"q-milestone");
  toast(cb.checked?"Milestone done":"Milestone reopened");
});
/* quantum paper/reading-stage select filters */
document.addEventListener("change",e=>{
  const s=e.target.closest("[data-qsel]");
  if(!s)return;
  if(s.dataset.qsel==="papercat")qPaperCat=s.value;
  else if(s.dataset.qsel==="paperstage")qPaperStage=s.value;
  QuantumWorkspace.render();
});

/* normalize state additions */
