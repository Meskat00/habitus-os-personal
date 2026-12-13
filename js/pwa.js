/* ================================================================
   LAYER 21 — Cloud settings UI + PWA registration
================================================================ */
"use strict";
function cloudAccountHTML(){
  const c=window.Cloud;
  if(!c||!c.enabled){
    return `<div class="card" id="setAnchor-account" style="margin-top:1rem"><h3>${UI_I.user} Account</h3>
      <p class="sub">Cloud sync is not configured in this build — the app runs local-only.
      See README.md (Firebase setup) to enable Google sign-in and sync.</p></div>`;
  }
  const u=c.user||{},pd=(u.providerData&&u.providerData[0])||{};
  return `<div class="card" id="setAnchor-account" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.user} Account</h3></div>
    <div class="kv"><span class="k">Signed in</span><span class="mono">${esc(u.email||u.uid||"—")}</span></div>
    <div class="kv"><span class="k">Provider</span><span>${esc(pd.providerId||"—")}</span></div>
    <div class="kv"><span class="k">Owner verified</span><span>${c.uid?UI_I.check:"—"}</span></div>
    <div class="head-actions" style="margin-top:.8rem;flex-wrap:wrap">
      <button class="btn btn-sm" data-action="cloud-signout">Sign out</button>
      <button class="btn btn-sm btn-danger" data-action="cloud-signout-wipe">Sign out and remove local data</button>
    </div></div>`;
}
function cloudSyncHTML(){
  const c=window.Cloud,counts=c?c.counts().local:{};
  const total=Object.values(counts).reduce((a,b)=>a+(+b||0),0);
  const on=c&&c.enabled;
  return `<div class="card" id="setAnchor-sync" style="margin-top:1rem"><div class="plan-col-head"><h3>${UI_I.cloud} Synchronization</h3><span id="syncStatusBig"></span></div>
    ${on?"":`<p class="sub">Cloud sync is not configured — local-only mode.</p>`}
    <div class="kv"><span class="k">Last server-confirmed sync</span><span class="mono">${c&&c.lastSyncAt?new Date(c.lastSyncAt).toLocaleString():"—"}</span></div>
    <div class="kv"><span class="k">Pending local changes</span><span class="mono">${on?c.pendingOps():"—"}</span></div>
    <div class="kv"><span class="k">Local records</span><span class="mono">${total}</span></div>
    <div class="kv"><span class="k">Session reads / writes</span><span class="mono">${on?c.stats.reads+" / "+c.stats.writes:"—"}</span></div>
    <div class="kv"><span class="k">Active listeners</span><span class="mono">${on?c.listeners.length:"—"}</span></div>
    <div class="kv"><span class="k">Cache mode</span><span>${on?(c.trusted?"Persistent (trusted device)":"Memory only"):"—"}</span></div>
    ${on&&window.HabitusCloudCacheWarn?`<p class="sub" style="color:var(--warn)">${esc(window.HabitusCloudCacheWarn)}</p>`:""}
    ${on&&c.conflicts.length?`<p class="sub" style="color:var(--warn)">${UI_I.warn} ${c.conflicts.length} conflict(s) need review <button class="btn btn-xs" data-action="cloud-conflicts">Review</button></p>`:""}
    <div class="head-actions" style="margin-top:.8rem;flex-wrap:wrap">
      <button class="btn btn-sm btn-primary" data-action="cloud-sync-now" ${on?"":"disabled"}>Sync now</button>
      ${on?(c.paused?`<button class="btn btn-sm" data-action="cloud-resume">Resume listeners</button>`:`<button class="btn btn-sm" data-action="cloud-pause">Pause listeners</button>`):""}
    </div>
    <p class="hint">Reads/writes are this session's approximate Firestore usage, not official billing totals.</p></div>`;
}
function cloudDeviceHTML(){
  const c=window.Cloud,on=c&&c.enabled;
  return `<div class="card" id="setAnchor-device" style="margin-top:1rem"><h3>${UI_I.phone} Device</h3>
    <div class="kv"><span class="k">Device name</span><span>${esc((c&&c.deviceName)||"—")} <button class="btn btn-xs btn-ghost" data-action="cloud-device-rename">Rename</button></span></div>
    <div class="kv"><span class="k">Device ID</span><span class="mono sub">${esc(((c&&c.deviceId)||"").slice(0,12))}…</span></div>
    <div class="kv"><span class="k">Trusted device</span><span>${on?(c.trusted?"Yes — offline storage on":"No — memory only"):"—"}</span></div>
    <div class="kv"><span class="k">App version</span><span class="mono">${typeof BUILD!=="undefined"?BUILD:"—"}</span></div>
    <div class="head-actions" style="margin-top:.8rem;flex-wrap:wrap">
      <button class="btn btn-sm" data-action="cloud-trusted-toggle" ${on?"":"disabled"}>${on&&c.trusted?"Make untrusted":"Make trusted"}</button>
      <button class="btn btn-sm btn-danger" data-action="cloud-remove-local">Remove local offline data</button>
    </div>
    <p class="hint">Changing trust restarts the app to reinitialize storage.</p></div>`;
}
function cloudInstallHTML(){
  return `<div class="card" id="setAnchor-install" style="margin-top:1rem"><h3>⬇ Installation</h3>
    <div class="kv"><span class="k">PWA status</span><span id="pwaStatus">Checking…</span></div>
    <div class="kv"><span class="k">Service worker</span><span class="mono" id="swStatus">…</span></div>
    <div class="kv"><span class="k">Cache version</span><span class="mono">habitus-os-v5-1-release-4</span></div>
    <div class="kv"><span class="k">Update</span><span id="swUpdate">Up to date</span></div>
    <div class="head-actions" style="margin-top:.8rem;flex-wrap:wrap">
      <button class="btn btn-sm btn-primary" id="pwaInstallBtn" data-action="cloud-install" hidden>Install app</button>
      <button class="btn btn-sm" data-action="cloud-update-check">Check for updates</button>
    </div>
    <p class="hint">iPhone: Share → Add to Home Screen. Updates never interrupt an active timer — you'll be asked first.</p></div>`;
}
/* PWA: registration + timer-safe update flow */
const PWA={
  reg:null,
  init(){
    if(!("serviceWorker" in navigator))return;
    if(!/^https?:$/.test(location.protocol))return;
    window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();window.__pwaPrompt=e;
      const b=document.getElementById("pwaInstallBtn");if(b)b.hidden=false;
      const ps=document.getElementById("pwaStatus");if(ps)ps.textContent="Installable";});
    window.addEventListener("appinstalled",()=>{window.__pwaPrompt=null;
      const b=document.getElementById("pwaInstallBtn");if(b)b.hidden=true;
      const ps=document.getElementById("pwaStatus");if(ps)ps.textContent="Installed";});
    if(window.matchMedia&&matchMedia("(display-mode: standalone)").matches){
      const ps=document.getElementById("pwaStatus");if(ps)ps.textContent="Installed (standalone)";}
    navigator.serviceWorker.register(new URL("./sw.js",location.href),{scope:"./",updateViaCache:"none"}).then(reg=>{
      this.reg=reg;
      reg.update().catch(e=>hwarn("pwa.update",e));
      const sw=document.getElementById("swStatus");if(sw)sw.textContent="registered";
      const track=(w)=>{if(!w)return;w.addEventListener("statechange",()=>{
        if(w.state==="installed"&&navigator.serviceWorker.controller)this.onUpdateReady(w);});};
      reg.addEventListener("updatefound",()=>track(reg.installing));
      if(reg.waiting)this.onUpdateReady(reg.waiting);
      setInterval(()=>{reg.update().catch(e=>hwarn("pwa.track",e));},6*3600*1000);
    }).catch(()=>{const sw=document.getElementById("swStatus");if(sw)sw.textContent="unavailable";});
    setTimeout(()=>{const sw=document.getElementById("swStatus");if(sw&&sw.textContent==="--"){sw.textContent="unavailable";
      const ps=document.getElementById("pwaStatus");if(ps&&ps.textContent==="Checking…")ps.textContent="Browser mode";}},8000);
    let refreshing=false;
    navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!refreshing){refreshing=true;location.reload();}});
  },
  safeToUpdate(){
    try{
      if(window.FOCUS&&FOCUS.status==="running")return false;
      if(window.FC_SW&&FC_SW.running)return false;
      if(window.FC_PRES&&FC_PRES.running)return false;
      if(window.Cloud&&(Cloud.syncing||Cloud.pendingOps()>0))return false;
      if(document.querySelector("#modalRoot form"))return false;
    }catch(e){hwarn("pwa.safeToUpdate",e);}
    return true;
  },
  onUpdateReady(worker){
    const apply=async()=>{
      try{if(window.Cloud)await Cloud.syncDirty().catch(e=>hwarn("pwa.apply",e));}catch(e){hwarn("pwa.apply",e);}
      try{await Snapshots.take("pre-update");}catch(e){hwarn("pwa.apply",e);}
      try{if(window.Persist&&Persist.now)await Persist.now();}catch(e){hwarn("pwa.apply",e);}
      worker.postMessage({type:"HABITUS_SKIP_WAITING"});
    };
    const upd=document.getElementById("swUpdate");
    const auth=document.getElementById("authShell");
    if(auth&&!auth.hidden){ apply(); return; } /* signed out: nothing to protect, self-heal */
    if(this.safeToUpdate()){
      if(upd)upd.innerHTML="<b>Update available</b>";
      this.showUpdateBar(apply);
    }else{
      if(upd)upd.innerHTML="<b>Update available</b> — applies when timers finish";
      const iv=setInterval(()=>{if(this.safeToUpdate()){clearInterval(iv);this.onUpdateReady(worker);}},15000);
    }
  },
  showUpdateBar(apply){
    if(document.getElementById("updateBar"))return;
    const b=document.createElement("div");
    b.id="updateBar";b.setAttribute("role","alert");
    b.innerHTML=`<span>⬇ A new Habitus OS version is ready.</span>
      <span style="display:flex;gap:.4rem"><button class="btn btn-sm btn-primary" id="updNow">Update now</button>
      <button class="btn btn-sm btn-ghost" id="updLater">Later</button></span>`;
    document.body.prepend(b);
    document.getElementById("updNow").onclick=()=>{b.remove();apply();};
    document.getElementById("updLater").onclick=()=>b.remove();
  },
  checkUpdate(){
    if(this.reg)this.reg.update().then(()=>toast("Checked for updates")).catch(()=>toast("Update check failed"));
    else toast("Service worker not registered");
  }
};
Object.assign(Actions,{
  "goto-sync":()=>{go("settings");setTimeout(()=>{const el=document.getElementById("setAnchor-sync");if(el)el.scrollIntoView({block:"start"});},150);},
  "cloud-sync-now":()=>{if(window.Cloud)Cloud.syncNow();},
  "cloud-pause":()=>{if(window.Cloud){Cloud.pause();render();}},
  "cloud-resume":()=>{if(window.Cloud){Cloud.resume();render();}},
  "cloud-conflicts":()=>{const c=window.Cloud&&Cloud.conflicts[0];if(c)Cloud.showConflict(c);else toast("No conflicts");},
  "cloud-signout":()=>{if(window.Cloud)Cloud.signOut(false);},
  "cloud-signout-wipe":()=>{if(window.Cloud)Cloud.signOut(true);},
  "cloud-trusted-toggle":()=>{const v=!(localStorage.getItem("habitus-trusted-device")==="1");
    try{localStorage.setItem("habitus-trusted-device",v?"1":"0");}catch(e){hwarn("pwa.trustedToggle",e);}
    toast(v?"Trusted — restarting with offline storage":"Untrusted — restarting");setTimeout(()=>location.reload(),700);},
  "cloud-device-rename":()=>{if(!window.Cloud||!Cloud.enabled)return;
    openModal("Device name","Identifies this device for timer handoff.",
      `<label class="f" for="mDName">Name</label><input class="input" id="mDName" name="dname" value="${esc(Cloud.deviceName||"")}" style="margin-top:.3rem"/>`,
      v=>{const nm=String(v.dname||"").trim();if(!nm)return;
        try{localStorage.setItem("habitus-device-name",nm);}catch(e){hwarn("pwa.deviceRename",e);}
        Cloud.deviceName=nm;if(Cloud.saveDevice)Cloud.saveDevice().catch(e=>hwarn("pwa.deviceRename",e));
        render();toast("Device renamed");},"Save →","");},
  "cloud-remove-local":async()=>{
    if(!window.Cloud)return;
    const ok=await Cloud.confirmAsync("Remove local offline data (IndexedDB + caches) from this device? The cloud copy is untouched. The app will restart.");
    if(!ok)return;
    try{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)));}catch(e){hwarn("pwa.removeLocal",e);}
    try{if(window.DB&&DB.clearAll)await DB.clearAll();}catch(e){hwarn("pwa.removeLocal",e);}
    location.reload();},
  "cloud-install":()=>{if(window.__pwaPrompt)window.__pwaPrompt.prompt();else toast("Use your browser's install/share menu");},
  "cloud-update-check":()=>PWA.checkUpdate(),
  "cloud-timer-takeover":()=>{if(window.Cloud)Cloud.takeoverTimer();},
  "cloud-timer-dismiss":()=>{if(window.Cloud)Cloud.hidePeerBanner();}
});
/* update-bar CSS (injected once) */
(function(){
  const st=document.createElement("style");
  st.textContent="#updateBar{position:fixed;bottom:1rem;left:50%;transform:translateX(-50%);z-index:190;display:flex;gap:.8rem;align-items:center;background:#0d1024;border:1px solid #7c3aed;border-radius:12px;padding:.6rem 1rem;font-size:.88rem;box-shadow:0 12px 40px rgba(0,0,0,.5)}";
  document.head.appendChild(st);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>PWA.init());
  else PWA.init();
})();
