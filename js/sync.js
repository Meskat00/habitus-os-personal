/* ================================================================
   LAYER 20 — Cloud synchronization (Firebase Auth + Cloud Firestore)
   ----------------------------------------------------------------
   Classic-script layer. All Firebase access goes through window.__fbApi,
   a small promise bridge installed by the deferred ESM module. When cloud
   is not configured, every method below is a safe no-op: the app runs
   exactly as before, local-only.

   Design (single owner, a few devices):
   - One Firestore document per entity:
       users/{ownerUid}/{collection}/{id}
   - Envelope fields (underscore-prefixed, never collide with app fields):
       _rev (int), _uAt/_cAt (client ms), _dev (device id),
       _del (soft-delete ms|null), _schema (1), _owner (uid)
   - Write-through: Store.commit -> Cloud.noteChange -> debounced diff
     (stable hash per document, sync fields excluded) -> batched writes.
   - Soft delete first (Trash restores); hard delete only on purge.
   - Long-form kinds get explicit conflict detection before overwrite.
   - Active timer claim doc prevents duplicate session finalization.
   - Firestore persistent cache is the offline story; IndexedDB remains
     the local mirror, timer-recovery store and emergency-export source.
================================================================ */
"use strict";
const Cloud={
  enabled:false,ready:false,uid:null,user:null,
  deviceId:null,deviceName:null,trusted:false,
  status:"local",lastSyncAt:null,lastError:null,
  paused:false,syncing:false,_suspended:false,_deb:null,
  meta:{},conflicts:[],listeners:[],peerTimer:null,supersededTimer:false,
  stats:{reads:0,writes:0},
  KIND2COLL:{habits:"habits",tasks:"tasks",goals:"goals",projects:"projects",notes:"notes",
    focusSessions:"focusSessions",timelineBlocks:"plannerBlocks",journalEntries:"journalEntries",
    weeklyReviews:"weeklyReviews",books:"books",topics:"learningTopics",problems:"problems",
    calcRuns:"calculationRuns",papers:"papers",manuscripts:"manuscripts",resources:"resources",
    studioItems:"studioItems",breaks:"breakSessions",presentations:"presentationSessions",
    quantumPaths:"quantumPaths",quantumTopics:"quantumTopics",quantumSkills:"quantumSkills",
    quantumExercises:"quantumExercises",quantumProjects:"quantumProjects",
    quantumExperiments:"quantumExperiments",quantumReviews:"quantumReviews"},
  LONGFORM:["notes","journalEntries","papers","manuscripts","quantumExperiments","problems","studioItems","resources"],
  /* the settings doc: Firestore refuses undefined, so a preference not set yet is left out */
  prefsDoc(){const prefs={};for(const k of this.PREF_SYNC)if(S[k]!==undefined)prefs[k]=S[k];return prefs;},
  PREF_SYNC:["theme","motion","clock","quantum","scoreWeights","identity","roles","focusAreas",
    "preferredStudy","deepWorkTarget","studyTarget","waterTarget","showScore","retention","onboarded",
    "weeklyPlan","monthlyPlan","reading","restDays","countdowns","workHours","dayEnd","breakPrefs","highlights","insDismiss","grad","gre","portfolio","qpath","manimScenes","showQuote","dayClosed","focusLen","deepWorkGoal","autoBuffer","blockTemplates","focusDrip","focusDripAudio"],
  SYNC_EXCLUDE:["_rev","_uAt","_cAt","_dev","_del","_schema","_owner","_noSync","createdAt","updatedAt"],

  get api(){return window.__fbApi||null;},
  docKey(kind,id){return kind+":"+id;},

  /* ---------- setup (called by the auth module after owner verification) ---------- */
  async setup(opts){
    this.uid=opts.uid;this.user=opts.user;this.trusted=!!opts.trusted;
    this.deviceId=localStorage.getItem("habitus-device-id")||uid();
    localStorage.setItem("habitus-device-id",this.deviceId);
    this.deviceName=localStorage.getItem("habitus-device-name")||Cloud.defaultDeviceName();
    try{this.meta=JSON.parse(localStorage.getItem("habitus-sync-meta")||"{}");}catch(e){this.meta={};}
    this.enabled=true;
    try{await this.saveDevice();}catch(e){Diag.log("cloud","device register failed",e.message);}
    this.setStatus(navigator.onLine?"syncing":"offline");
    Diag.log("cloud","setup ok",this.deviceName+" trusted="+this.trusted);
  },
  defaultDeviceName(){
    try{return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)?"Phone":"Computer";}
    catch(e){return "Device";}
  },
  saveMeta(){try{localStorage.setItem("habitus-sync-meta",JSON.stringify(this.meta));}catch(e){hwarn("sync.saveMeta",e);}},

  /* ---------- status ---------- */
  setStatus(s,err){
    this.status=s;this.lastError=err||null;
    const pill=document.getElementById("syncPill");
    const map={local:["●","Local","var(--faint)"],synced:["●","Synced","var(--good)"],
      syncing:["◌","Syncing","var(--accent2)"],pending:["◌","Pending","var(--warn)"],
      offline:["■","Offline","var(--warn)"],failed:[UI_I.warn,"Failed","var(--bad)"]};
    const m=map[s]||map.local;
    if(pill){pill.innerHTML=`<span style="color:${m[2]}">${m[0]}</span> ${m[1]}`;
      pill.title="Sync: "+m[1]+(err?" — "+err:"")+" (Settings → Synchronization)";}
    const sb=document.getElementById("syncStatusBig");
    if(sb)sb.innerHTML=`<span style="color:${m[2]}">${m[0]}</span> <b>${m[1]}</b>`+(err?` <span class="sub">${esc(err)}</span>`:"");
  },

  /* ---------- hashing / envelope ---------- */
  stable(o){
    if(o===null||typeof o!=="object")return JSON.stringify(o);
    if(Array.isArray(o))return "["+o.map(x=>this.stable(x)).join(",")+"]";
    return "{"+Object.keys(o).filter(k=>this.SYNC_EXCLUDE.indexOf(k)<0).sort()
      .map(k=>JSON.stringify(k)+":"+this.stable(o[k])).join(",")+"}";
  },
  hashDoc(d){try{return this.stable(d);}catch(e){return String(Math.random());}},
  stripSync(d){
    const o={};for(const k of Object.keys(d||{}))if(this.SYNC_EXCLUDE.indexOf(k)<0)o[k]=d[k];return o;
  },
  /* Firestore stores no list inside a list, and one such value fails the whole upload:
     an inner list is kept as an object {0: …, 1: …} instead (normalizeState reads it back) */
  fsSafe(v){
    if(Array.isArray(v))return v.map(x=>Array.isArray(x)?Object.assign({},x.map(y=>this.fsSafe(y))):this.fsSafe(x));
    if(v&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype){const o={};for(const k of Object.keys(v))o[k]=this.fsSafe(v[k]);return o;}
    return v;
  },
  envelope(doc,prevRev,softDelete){
    const now=Date.now();
    const data=this.fsSafe(Object.assign({},this.stripSync(doc)));
    data._owner=this.uid;data._schema=1;
    data._rev=(prevRev||0)+1;data._uAt=now;data._dev=this.deviceId;
    data._cAt=(doc&&doc._cAt)||now;
    data._del=softDelete?now:null;
    data.updatedAt=this.api.serverTs();
    if(!data.createdAt)data.createdAt=this.api.serverTs();
    return data;
  },

  /* ---------- write-through ---------- */
  noteChange(){
    if(!this.enabled||!this.ready||this.paused||this._suspended||!this.api)return;
    this.setStatus("pending");
    clearTimeout(this._deb);
    this._deb=setTimeout(()=>{this.syncDirty().catch(e=>{this.setStatus("failed",e.message);Diag.log("cloud","syncDirty",e.message);});},2500);
  },
  async syncDirty(){
    if(!this.enabled||!this.api||!this.ready||this.paused||this._suspended||this.syncing)return;
    if(!navigator.onLine){this.setStatus("offline");return;}
    this.syncing=true;this.setStatus("syncing");
    try{
      const ops=[]; // {coll,id,data|null(hard delete)}
      for(const kind of Object.keys(this.KIND2COLL)){
        const arr=S[kind]||[],seen=new Set();
        for(const d of arr){
          if(!d||!d.id||d._noSync)continue;seen.add(d.id);
          const key=this.docKey(kind,d.id),h=this.hashDoc(d),m=this.meta[key];
          if(m&&m.deleted){ops.push({kind,id:d.id,doc:d,restore:true});}
          else if(!m||m.hash!==h){ops.push({kind,id:d.id,doc:d});}
        }
        for(const key of Object.keys(this.meta)){
          if(key.indexOf(kind+":")!==0)continue;
          const id=key.slice(kind.length+1);
          if(seen.has(id)||this.meta[key].deleted)continue;
          if(!this.meta[key].hash)continue; // never synced: ignore
          const t=(S.trash||[]).find(x=>x&&x.kind===kind&&x.item&&x.item.id===id);
          // Always soft-delete (tombstone) so the deletion propagates to other devices.
          // Hard deletes leave no trace, so other devices would keep (and re-upload) the doc.
          if(t)ops.push({kind,id,doc:null,softDelete:true});
          else ops.push({kind,id,doc:null,softDelete:true});
        }
      }
      // settings doc
      const prefs=this.prefsDoc();
      const ph=this.stable(prefs);
      if(this.meta["profile:settings"]!==ph)ops.push({settings:true,prefs});
      if(!ops.length){this.setStatus("synced");return;}
      // conflict pre-check for long-form updates (not first uploads)
      const checked=await this.conflictPrecheck(ops.filter(o=>o.doc&&this.LONGFORM.indexOf(o.kind)>=0&&this.meta[this.docKey(o.kind,o.id)]));
      const skipped=new Set(checked.map(c=>c.kind+":"+c.id));
      const batchable=ops.filter(o=>!skipped.has((o.kind||"")+":"+(o.id||"")));
      const items=[];
      for(const o of batchable){
        if(o.settings){items.push({coll:"profile",id:"settings",
          data:Object.assign({prefs:this.fsSafe(o.prefs),_uAt:Date.now(),_rev:(this.meta["profile:settings:rev"]||0)+1,_schema:1,_owner:this.uid},
            {updatedAt:this.api.serverTs()})});continue;}
        const coll=this.KIND2COLL[o.kind],key=this.docKey(o.kind,o.id),m=this.meta[key]||{};
        if(o.hardDelete){items.push({coll,id:o.id,del:true});continue;}
        const data=this.envelope(o.doc,m.rev,o.softDelete);
        items.push({coll,id:o.id,data});
        o._newRev=data._rev;o._key=key;o._soft=!!o.softDelete;
      }
      // split deletes (hard) from sets: deletes go one-by-one
      const sets=items.filter(i=>!i.del),dels=items.filter(i=>i.del);
      if(sets.length)await this.api.batchSet(sets);
      for(const d of dels)await this.api.delOne(d.coll,d.id);
      this.stats.writes+=sets.length+dels.length;
      for(const o of batchable){
        if(o.settings){this.meta["profile:settings"]=ph;this.meta["profile:settings:rev"]=(this.meta["profile:settings:rev"]||0)+1;continue;}
        if(o.hardDelete){delete this.meta[o._key||this.docKey(o.kind,o.id)];continue;}
        const d=(S[o.kind]||[]).find(x=>x&&x.id===o.id);
        if(d&&o._newRev){d._rev=o._newRev;d._uAt=Date.now();d._dev=this.deviceId;if(o._soft)d._del=Date.now();}
        this.meta[o._key]={rev:o._newRev,hash:this.hashDoc(d||{}),deleted:!!o._soft};
      }
      this.saveMeta();
      this.lastSyncAt=Date.now();
      this.setStatus("synced");
      if(window.Regions&&Regions.syncPanel)Regions.syncPanel();
    }finally{this.syncing=false;}
  },
  async conflictPrecheck(ops){
    const out=[];
    await Promise.all(ops.map(async o=>{
      try{
        const key=this.docKey(o.kind,o.id),m=this.meta[key]||{};
        const rem=await this.api.getOne(this.KIND2COLL[o.kind],o.id);this.stats.reads++;
        if(rem&&rem.data&&(rem.data._rev||0)>(m.rev||0)){
          const remoteContent=this.hashDoc(this.stripSync(rem.data));
          if(remoteContent!==this.hashDoc(o.doc)){
            this.queueConflict(o.kind,o.id,o.doc,rem.data);out.push(o);
          }
        }
      }catch(e){Diag.log("cloud","conflict precheck",e.message);}
    }));
    return out;
  },
  queueConflict(kind,id,local,remote){
    if(this.conflicts.some(c=>c.kind===kind&&c.id===id))return;
    this.conflicts.push({kind,id,local:JSON.parse(JSON.stringify(local)),
      remote:JSON.parse(JSON.stringify(this.stripSync(remote))),at:Date.now()});
    this.showConflict(this.conflicts[this.conflicts.length-1]);
  },

  /* ---------- download / merge ---------- */
  async downloadAll(){
    if(!this.enabled||!this.api)return{local:0,cloud:0};
    let cloud=0;
    this._suspended=true;
    try{
      for(const kind of Object.keys(this.KIND2COLL)){
        const coll=this.KIND2COLL[kind];
        const remotes=await this.api.getAll(coll);this.stats.reads++;
        cloud+=remotes.length;
        this.mergeKind(kind,remotes);
      }
      try{
        const sdoc=await this.api.getOne("profile","settings");this.stats.reads++;
        if(sdoc&&sdoc.data&&sdoc.data.prefs){
          const rp=sdoc.data._rev||0,lp=this.meta["profile:settings:rev"]||0;
          if(rp>lp){for(const k of this.PREF_SYNC)if(sdoc.data.prefs[k]!==undefined)S[k]=sdoc.data.prefs[k];
            this.meta["profile:settings"]=this.stable(sdoc.data.prefs);this.meta["profile:settings:rev"]=rp;}
        }
      }catch(e){Diag.log("cloud","settings download",e.message);}
    }finally{this._suspended=false;}
    this.saveMeta();Persist.soon();
    return{cloud};
  },
  mergeKind(kind,remotes){
    if(!Array.isArray(S[kind]))S[kind]=[];
    for(const r of remotes){
      const d=r.data||{},key=this.docKey(kind,r.id);
      const clean=this.stripSync(d);
      const idx=(S[kind]||[]).findIndex(x=>x&&x.id===r.id);
      if(d._del){
        if(idx>=0)S[kind].splice(idx,1);
        if(!(S.trash||[]).some(t=>t&&t.item&&t.item.id===r.id&&t.kind===kind)){
          if(!Array.isArray(S.trash))S.trash=[];
          S.trash.push({tid:"cloud-"+r.id,kind,item:clean,deletedAt:d._del});
        }
        this.meta[key]={rev:d._rev||1,hash:this.hashDoc(clean),deleted:true};
        continue;
      }
      if(idx<0){
        S[kind].push(clean);
        this.meta[key]={rev:d._rev||1,hash:this.hashDoc(clean)};
      }else{
        const m=this.meta[key]||{rev:0,hash:""};
        if((d._rev||0)>(m.rev||0)){
          const localHash=this.hashDoc(S[kind][idx]);
          if(localHash!==m.hash&&this.LONGFORM.indexOf(kind)>=0){
            this.queueConflict(kind,r.id,S[kind][idx],d);
          }else{
            S[kind][idx]=clean;
            this.meta[key]={rev:d._rev||1,hash:this.hashDoc(clean)};
          }
        }
      }
    }
  },

  /* ---------- first-run migration ---------- */
  localCount(){let n=0;for(const k of Object.keys(this.KIND2COLL))n+=((S[k]||[]).length);return n;},
  async cloudCount(){
    let n=0;const per={};
    for(const kind of Object.keys(this.KIND2COLL)){
      try{const r=await this.api.getAll(this.KIND2COLL[kind]);this.stats.reads++;per[kind]=r.length;n+=r.length;}
      catch(e){per[kind]="err";}
    }
    return{n,per};
  },
  async firstSync(){
    const local=this.localCount();
    this.setStatus("syncing");
    let cc={n:0,per:{}};
    try{cc=await this.cloudCount();}catch(e){this.setStatus("failed","Cannot reach Firestore: "+e.message);return;}
    const done=()=>{localStorage.setItem("habitus-cloud-init","1");};
    const finish=async(msg)=>{
      done();this.ready=true;
      await this.downloadAll().catch(e=>hwarn("sync.finish",e));
      this.subscribeCore();
      this.noteChange();
      this.setStatus("synced");
      render();
      if(msg)toast(msg);
    };
    const rec=cc.n===0?"upload":(local===0?"download":"merge");
    const recText={upload:"Upload this device as the initial cloud copy",
      download:"Download the cloud copy to this device",
      merge:"Merge local and cloud (newer revision wins; long notes ask you)"}[rec];
    const body=`
      <div class="kv"><span class="k">Local records</span><span class="mono"><b>${local}</b></span></div>
      <div class="kv"><span class="k">Cloud records</span><span class="mono"><b>${cc.n}</b></span></div>
      <p class="sub" style="margin:.6rem 0">Recommended: <b>${recText}</b></p>
      <p class="hint">A pre-sync snapshot is taken before any upload. Nothing is deleted either side without your choice.</p>`;
    openModal("Sync setup","First connection for this owner.",body,async v=>{
      const choice=v.choice;
      if(choice==="export"){exportData("habitus-pre-sync-backup-"+dayKey()+".json");return;}
      if(choice==="cancel"){this.setStatus("local");return;}
      const snapId=await Snapshots.take("pre-sync").catch(()=>null);
      if(choice==="upload"){
        this.ready=true; // allow noteChange path during upload? no — direct:
        await this.uploadAll();
        const verify=await this.cloudCount();
        await finish(`Cloud copy created ✓ (${verify.n} records)${snapId?" · pre-sync snapshot kept":""}`);
      }else if(choice==="download"){
        await this.downloadAll();
        await finish(`Cloud copy downloaded ✓ (${cc.n} records)`);
      }else{ // merge
        await this.downloadAll();
        this.ready=true;
        await this.syncDirty();
        await finish("Merged ✓ — newer revisions kept, conflicts flagged");
      }
    },"Continue →",UI_I.cloud);
    // inject choice radios into the modal
    const mr=document.querySelector("#modalRoot");
    if(mr){
      const form=mr.querySelector("form");
      if(form){
        const div=document.createElement("div");
        div.innerHTML=`<div class="f" style="margin:.4rem 0 .2rem">Action</div>
          <label class="checkline"><input type="radio" name="choice" value="${rec}" checked/> ${recText} (recommended)</label>
          ${rec!=="upload"?`<label class="checkline"><input type="radio" name="choice" value="upload"/> Upload this device as the initial cloud copy</label>`:""}
          ${rec!=="download"?`<label class="checkline"><input type="radio" name="choice" value="download"/> Replace local from cloud</label>`:""}
          ${rec!=="merge"?`<label class="checkline"><input type="radio" name="choice" value="merge"/> Merge local and cloud</label>`:""}
          <label class="checkline"><input type="radio" name="choice" value="export"/> Export a backup first</label>
          <label class="checkline"><input type="radio" name="choice" value="cancel"/> Cancel (stay local for now)</label>`;
        form.insertBefore(div,form.querySelector(".modal-actions")||null);
      }
    }
  },
  async uploadAll(){
    if(!this.enabled||!this.api)return;
    this._suspended=true;
    try{
      for(const kind of Object.keys(this.KIND2COLL)){
        const coll=this.KIND2COLL[kind],items=[];
        for(const d of (S[kind]||[])){
          if(!d||!d.id||d._noSync)continue;
          const key=this.docKey(kind,d.id);
          const data=this.envelope(d,0,false);
          items.push({coll,id:d.id,data});
          d._rev=1;d._uAt=Date.now();d._dev=this.deviceId;
          this.meta[key]={rev:1,hash:this.hashDoc(d)};
        }
        if(items.length){await this.api.batchSet(items);this.stats.writes+=items.length;}
      }
      const prefs=this.prefsDoc();
      await this.api.setOne("profile","settings",{prefs,_uAt:Date.now(),_rev:1,_schema:1,_owner:this.uid,updatedAt:this.api.serverTs()});
      this.meta["profile:settings"]=this.stable(prefs);this.meta["profile:settings:rev"]=1;
      this.saveMeta();this.lastSyncAt=Date.now();
    }finally{this._suspended=false;}
  },
  async afterLocalBoot(){
    if(!this.enabled||!this.api)return;
    if(localStorage.getItem("habitus-cloud-init")==="1"){
      this.ready=true;
      this.setStatus("syncing");
      try{
        await this.downloadAll();
        this.subscribeCore();
        this.setStatus("synced");
        this.noteChange(); // upload anything changed while away
      }catch(e){this.setStatus("failed",e.message);Diag.log("cloud","afterLocalBoot",e.message);}
    }else{
      await this.firstSync();
    }
  },

  /* ---------- listeners (targeted, not whole-database) ---------- */
  subscribeCore(){
    if(!this.api||this.paused)return;
    this.unsubscribeAll();
    const W=(f,op,v)=>({f,op,v});
    const subs=[
      ["tasks",[W("_del","==",null)],(docs)=>this.applyRemote("tasks",docs)],
      ["habits",[W("_del","==",null)],(docs)=>this.applyRemote("habits",docs)],
      ["plannerBlocks",[W("_del","==",null)],(docs)=>this.applyRemote("timelineBlocks",docs)],
      ["focusSessions",[W("_del","==",null)],(docs)=>this.applyRemote("focusSessions",docs)],
      ["notes",[W("_del","==",null)],(docs)=>this.applyRemote("notes",docs)],
      ["quantumTopics",[W("_del","==",null)],(docs)=>this.applyRemote("quantumTopics",docs)],
      ["quantumReviews",[W("_del","==",null)],(docs)=>this.applyRemote("quantumReviews",docs)],
      ["journalEntries",[W("_del","==",null)],(docs)=>this.applyRemote("journalEntries",docs)],
    ];
    for(const [coll,filters,cb] of subs){
      try{this.listeners.push(this.api.listenColl(coll,filters,(docs,err)=>{
        if(err){Diag.log("cloud","listener "+coll,err.message);return;}
        if(docs)cb(docs);
      }));}catch(e){Diag.log("cloud","subscribe "+coll,e.message);}
    }
    // active-timer claim (cross-device timer safety)
    try{this.listeners.push(this.api.listenDoc("syncMetadata","activeTimer",(doc,err)=>{
      if(err||!doc)return;this.onPeerTimer(doc.data);
    }));}catch(e){hwarn("sync.W",e);}
    Diag.log("cloud","subscribed",this.listeners.length+" listeners");
  },
  unsubscribeAll(){for(const u of this.listeners){try{u();}catch(e){hwarn("sync.unsubscribeAll",e);}}this.listeners=[];},
  applyRemote(kind,docs){
    if(!this.ready||this._suspended||this.paused)return;
    this._suspended=true;
    try{this.mergeKind(kind,docs||[]);}finally{this._suspended=false;}
    Persist.soon();
    if(typeof render==="function"){try{render();}catch(e){hwarn("sync.applyRemote",e);}}
  },

  /* ---------- device record ----------
     Always written whole, with the same envelope as every other document, so the
     Firestore rules can check it (setDoc replaces the document). */
  async saveDevice(){
    if(!this.api||!this.uid)return;
    const key="habitus-device-first-seen";
    let first=Number(localStorage.getItem(key))||0;
    if(!first){first=Date.now();try{localStorage.setItem(key,String(first));}catch(e){hwarn("sync.saveDevice",e);}}
    const rev=(this.meta["device:rev"]||0)+1;this.meta["device:rev"]=rev;
    await this.api.setOne("devices",this.deviceId,{name:this.deviceName,firstSeen:first,
      lastSeen:Date.now(),appVersion:BUILD,trusted:this.trusted,_uAt:Date.now(),_rev:rev,_schema:1,_owner:this.uid});
  },

  /* ---------- active timer claim ---------- */
  async claimTimer(info){
    if(!this.enabled||!this.api)return;
    try{await this.api.setOne("syncMetadata","activeTimer",Object.assign(
      {deviceId:this.deviceId,deviceName:this.deviceName,startedAt:Date.now(),updatedAt:Date.now(),
       _uAt:Date.now(),_rev:1,_schema:1,_owner:this.uid},info||{}));}catch(e){hwarn("sync.claimTimer",e);}
  },
  async releaseTimer(){
    if(!this.enabled||!this.api)return;
    try{await this.api.delOne("syncMetadata","activeTimer");}catch(e){hwarn("sync.releaseTimer",e);}
    this.supersededTimer=false;
  },
  onPeerTimer(data){
    if(!data||data.deviceId===this.deviceId){this.hidePeerBanner();return;}
    const age=Date.now()-(data.updatedAt||data.startedAt||0);
    if(age>3*3600*1000){this.hidePeerBanner();return;} // stale claim
    if(data.takeoverBy&&data.takeoverBy!==this.deviceId&&data.deviceId===this.deviceId){
      // my claim was taken over elsewhere
      this.supersededTimer=true;
      toast(`Timer taken over on ${data.takeoverName||"another device"} — this device won't upload the session`);
      this.hidePeerBanner();return;
    }
    if(data.deviceId!==this.deviceId&&!data.takeoverBy){
      this.peerTimer=data;this.showPeerBanner(data);
    }else this.hidePeerBanner();
  },
  showPeerBanner(d){
    let b=document.getElementById("peerBanner");
    if(!b){b=document.createElement("div");b.id="peerBanner";b.setAttribute("role","alert");
      document.body.prepend(b);}
    b.innerHTML=`<span>${UI_I.timer} This session is active on <b>${esc(d.deviceName||"another device")}</b>${d.label?` — ${esc(d.label)}`:""}</span>
      <span style="display:flex;gap:.4rem">
      <button class="btn btn-sm" data-action="cloud-timer-takeover">Take over on this device</button>
      <button class="btn btn-sm btn-ghost" data-action="cloud-timer-dismiss">Dismiss</button></span>`;
  },
  hidePeerBanner(){const b=document.getElementById("peerBanner");if(b)b.remove();this.peerTimer=null;},
  async takeoverTimer(){
    if(!this.peerTimer||!this.api)return;
    await this.api.setOne("syncMetadata","activeTimer",{deviceId:this.deviceId,deviceName:this.deviceName,
      startedAt:Date.now(),updatedAt:Date.now(),takeoverBy:this.deviceId,takeoverName:this.deviceName,
      label:this.peerTimer.label||"",kind:this.peerTimer.kind||"focus",
      _uAt:Date.now(),_rev:(this.peerTimer._rev||1)+1,_schema:1,_owner:this.uid});
    this.hidePeerBanner();toast("Timer taken over on this device");
  },

  /* ---------- conflicts UI ---------- */
  showConflict(c){
    const keys=[...new Set([...Object.keys(c.local),...Object.keys(c.remote)])]
      .filter(k=>this.SYNC_EXCLUDE.indexOf(k)<0&&JSON.stringify(c.local[k])!==JSON.stringify(c.remote[k]));
    const row=(side,o)=>`<div><p class="sub">${side} · ${new Date(o._uAt||c.at).toLocaleString()}</p>
      ${keys.slice(0,6).map(k=>`<div class="kv"><span class="k">${esc(k)}</span><span class="sub">${esc(String(o[k]??"").slice(0,120))}</span></div>`).join("")||'<p class="sub">No field differences captured.</p>'}</div>`;
    openModal("Sync conflict","A newer version exists on another device.",
      `<p class="sub" style="margin-bottom:.5rem">${esc(c.kind)} · changed fields: ${keys.map(esc).join(", ")||"—"}</p>
       <div class="grid g2">${row("This device",c.local)}${row("Cloud version",c.remote)}</div>`,
      v=>{
        const how=v.how;
        this._suspended=true;
        try{
          const arr=S[c.kind]||[],idx=arr.findIndex(x=>x&&x.id===c.id);
          if(how==="mine"){
            const key=this.docKey(c.kind,c.id);
            this.meta[key]={rev:(c.remote._rev||0)+1,hash:"!dirty"};
            this.noteChange();
          }else if(how==="cloud"){
            if(idx>=0)arr[idx]=Object.assign({},c.remote);
            this.meta[this.docKey(c.kind,c.id)]={rev:c.remote._rev||1,hash:this.hashDoc(c.remote)};
            Persist.soon();render();
          }else if(how==="both"){
            const copy=Object.assign({},c.local,{id:uid()+"-b",_rev:0});
            arr.push(copy);
            if(idx>=0)arr[idx]=Object.assign({},c.remote);
            delete this.meta[this.docKey(c.kind,c.id)];
            this.noteChange();Persist.soon();render();
          }
        }finally{this._suspended=false;}
        this.conflicts=this.conflicts.filter(x=>x!==c);
        toast("Conflict resolved");
      },"Resolve →",UI_I.warn);
    const mr=document.querySelector("#modalRoot form");
    if(mr){
      const div=document.createElement("div");
      div.innerHTML=`<div class="f" style="margin:.4rem 0 .2rem">Resolution</div>
        <label class="checkline"><input type="radio" name="how" value="mine" checked/> Keep this version</label>
        <label class="checkline"><input type="radio" name="how" value="cloud"/> Keep cloud version</label>
        <label class="checkline"><input type="radio" name="how" value="both"/> Preserve both</label>`;
      mr.insertBefore(div,mr.querySelector(".modal-actions")||null);
    }
  },

  /* ---------- manual ops ---------- */
  async syncNow(){
    if(!this.enabled||!this.api){toast("Cloud not configured");return;}
    this.setStatus("syncing");
    try{await this.syncDirty();await this.downloadAll();this.lastSyncAt=Date.now();this.setStatus("synced");toast("Synced");}
    catch(e){this.setStatus("failed",e.message);toast("Sync failed: "+e.message);}
    if(window.Regions&&Regions.syncPanel)Regions.syncPanel();
  },
  pause(){this.paused=true;this.unsubscribeAll();this.setStatus("local");},
  resume(){this.paused=false;this.subscribeCore();this.noteChange();},
  counts(){
    const local={};for(const k of Object.keys(this.KIND2COLL))local[k]=(S[k]||[]).length;
    return{local};
  },

  /* ---------- sign out ---------- */
  async signOut(removeLocal){
    if(this.api){
      try{
        // best-effort flush; persistent queue survives restart anyway
        await this.syncDirty().catch(e=>hwarn("sync.signOut",e));
      }catch(e){hwarn("sync.signOut",e);}
    }
    const pending=this.pendingOps();
    if(pending>0&&!removeLocal){
      const ok=await this.confirmAsync(`There are ${pending} unsynchronized change(s). They will sync next time you sign in on a trusted device.`,{title:"Sign out with unsynced changes?",verb:"Sign out anyway"});
      if(!ok)return false;
    }
    if(removeLocal){
      const ok=await this.confirmAsync("Every Habitus record on this device is removed and can't be brought back here. Your cloud copy is not touched.",{title:"Sign out and erase this device?",verb:"Erase this device"});
      if(!ok)return false;
    }
    this.unsubscribeAll();this.hidePeerBanner();
    try{if(this.api)await this.api.signOut();}catch(e){hwarn("sync.signOut",e);}
    // clear sensitive in-memory state
    for(const k of Object.keys(S))delete S[k];
    Object.assign(S,normalizeState(seedState()));
    this.enabled=false;this.ready=false;this.uid=null;this.user=null;this.meta={};this.conflicts=[];
    this.saveMeta();
    if(removeLocal){
      try{
        try{if(window.indexedDB&&window.DB)indexedDB.deleteDatabase(DB.NAME);}catch(e){hwarn("sync.signOut",e);}
        if(window.DB)DB.available=false;
        for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);
          if(k&&k.indexOf("habitus")===0&&k!=="habitus-device-id"&&k!=="habitus-device-name")localStorage.removeItem(k);}
        localStorage.removeItem("habitus-cloud-init");
        localStorage.removeItem("habitus-sync-meta");
        localStorage.removeItem("habitus-trusted-device");
      }catch(e){hwarn("sync.signOut",e);}
    }
    try{if(document.exitFullscreen&&document.fullscreenElement)await document.exitFullscreen();}catch(e){hwarn("sync.signOut",e);}
    location.reload();
    return true;
  },
  pendingOps(){
    let n=0;
    for(const kind of Object.keys(this.KIND2COLL)){
      for(const d of (S[kind]||[])){if(!d||!d.id)continue;
        const m=this.meta[this.docKey(kind,d.id)];
        if(!m||m.hash!==this.hashDoc(d))n++;}
    }
    return n;
  },
  /* Asks before a step that removes data or loses changes; the button names the step. */
  confirmAsync(msg,opts){
    const o=opts||{};
    return confirmDanger({title:o.title||"Are you sure?",body:msg,verb:o.verb||"Continue"});
  }
};
/* Expose to window: the ESM auth/cloud bootstrap (deferred module) drives
   setup through window.Cloud. Top-level const does not land on window. */
window.Cloud=Cloud;
