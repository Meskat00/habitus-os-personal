/* ================================================================
   Habitus OS — Cloud bootstrap (ESM).
   Deferred by default: runs after every classic layer is parsed.
   Owns: Firebase init, auth flow, owner gate, Firestore init
   (persistent cache on trusted devices), and the window.__fbApi
   bridge consumed by the classic Cloud layer (LAYER 20).
   If the module or the network fails, the classic fallback timer
   boots the app locally — the app never hard-depends on cloud.
================================================================ */
import { initializeApp } from "../vendor/firebase/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider,
  signInWithPopup, signInWithEmailAndPassword, sendPasswordResetEmail, signOut as fbSignOut
} from "../vendor/firebase/10.12.2/firebase-auth.js";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch,
  onSnapshot, query, where, serverTimestamp
} from "../vendor/firebase/10.12.2/firebase-firestore.js";

/* Error log from js/config.js (classic script, loaded first). */
const hwarn = window.hwarn || (() => {});

const cfg = window.FIREBASE_CONFIG || {};
let OWNER_UID = window.OWNER_UID || "";
/* Owner UID lives in owner.json (repo root) so access can be granted without
   re-uploading this file. Fetched fresh (no-store) at boot; inline
   window.OWNER_UID above still wins when set. */
async function resolveOwnerUid(){
  if(OWNER_UID) return OWNER_UID;
  try{
    const r=await fetch("owner.json",{cache:"no-store"});
    if(r.ok){ const j=await r.json(); if(j&&j.uid) OWNER_UID=String(j.uid); }
  }catch(e){hwarn("cloud-boot.resolveOwnerUid",e);}
  return OWNER_UID;
}
const appShell = () => document.getElementById("appShell");
const authShell = () => document.getElementById("authShell");

function started(){ window.__habitusStarted = true; }
function skipTarget(href, text){ const l=document.querySelector(".skip-link"); if(l){ l.setAttribute("href", href); l.textContent=text; } }
function showApp(){ const a=authShell(), s=appShell(); if(a)a.hidden=true; if(s)s.hidden=false; skipTarget("#view", "Skip to content"); }
function showAuth(forms){
  const a=authShell(), s=appShell(); if(s)s.hidden=true; if(a)a.hidden=false;
  const l=document.getElementById("authLoading"), f=document.getElementById("authForms");
  if(l)l.hidden=!!forms; if(f)f.hidden=!forms;
  skipTarget("#authCard", "Skip to sign in");
}
function authError(msg, allowLocal){
  showAuth(true);
  const e=document.getElementById("authErr");
  if(e){ e.hidden=false; e.textContent=msg; }
  if(allowLocal){
    let b=document.getElementById("authLocalBtn");
    if(!b){
      b=document.createElement("button");
      b.id="authLocalBtn"; b.className="btn auth-btn"; b.textContent="Continue locally (no sync)";
      b.onclick=()=>{ started(); showApp(); window.HabitusBoot(); };
      document.getElementById("authForms").appendChild(b);
    }
  }
}
function clearError(){ const e=document.getElementById("authErr"); if(e){e.hidden=true;e.textContent="";} }
function authOk(msg){ const o=document.getElementById("authOk"); if(o){ o.hidden=false; o.textContent=msg; } }
function clearOk(){ const o=document.getElementById("authOk"); if(o){o.hidden=true;o.textContent="";} }

/* Trusted-device choice. Stored per browser: habitus-trusted-device = "1"|"0". */
function ensureTrustedDevice(){
  return new Promise((resolve)=>{
    try{
      const v=localStorage.getItem("habitus-trusted-device");
      if(v==="1")return resolve(true);
      if(v==="0")return resolve(false);
    }catch{ return resolve(false); }
    const ov=document.createElement("div");
    ov.className="auth-wrap"; ov.style.position="fixed"; ov.style.zIndex="300";
    ov.innerHTML=`<div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="tdT">
      <h2 id="tdT" class="font-display" style="margin-bottom:.4rem">Trusted device?</h2>
      <p class="sub" style="margin-bottom:1rem">Is this your trusted personal device?</p>
      <button class="btn btn-primary auth-btn" id="tdYes">Yes — enable offline storage</button>
      <button class="btn auth-btn" id="tdNo">No — online session only</button>
      <p class="hint">On untrusted devices the app keeps personal data in memory only and never persists the cloud cache.</p>
    </div>`;
    document.body.appendChild(ov);
    const done=(val)=>{ try{localStorage.setItem("habitus-trusted-device",val?"1":"0");}catch(e){hwarn("cloud-boot.done",e);} ov.remove(); resolve(val); };
    ov.querySelector("#tdYes").onclick=()=>done(true);
    ov.querySelector("#tdNo").onclick=()=>done(false);
  });
}

function makeApi(auth, db, user){
  const uid=user.uid;
  const P=(coll,id)=>"users/"+uid+"/"+coll+(id?"/"+id:"");
  return {
    uid, serverTimestamp, serverTs: serverTimestamp,
    async batchSet(items){
      for(let i=0;i<items.length;i+=400){
        const b=writeBatch(db);
        for(const it of items.slice(i,i+400)) b.set(doc(db,P(it.coll,it.id)), it.data);
        await b.commit();
      }
    },
    async getAll(coll){
      const snap=await getDocs(collection(db,P(coll)));
      return snap.docs.map(d=>({id:d.id,data:d.data(),meta:d.metadata}));
    },
    async getOne(coll,id){
      const s=await getDoc(doc(db,P(coll,id)));
      return s.exists()?{id:s.id,data:s.data(),meta:s.metadata}:null;
    },
    async setOne(coll,id,data){ await setDoc(doc(db,P(coll,id)),data); },
    async delOne(coll,id){ await deleteDoc(doc(db,P(coll,id))); },
    listenColl(coll,filters,cb){
      let q=collection(db,P(coll));
      if(filters&&filters.length) q=query(q,...filters.map(x=>where(x.f,x.op,x.v)));
      return onSnapshot(q,
        (snap)=>cb(snap.docs.map(d=>({id:d.id,data:d.data(),meta:d.metadata})),null),
        (err)=>cb(null,err));
    },
    listenDoc(coll,id,cb){
      return onSnapshot(doc(db,P(coll,id)),
        (s)=>cb(s.exists()?{id:s.id,data:s.data(),meta:s.metadata}:null,null),
        (err)=>cb(null,err));
    },
    async signOut(){ await fbSignOut(auth); }
  };
}

async function initDb(app, trusted){
  if(trusted){
    try{
      return initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
    }catch(e){
      console.warn("[habitus] persistent cache unavailable, using memory cache:",e);
      try{ window.HabitusCloudCacheWarn="Persistent offline cache unavailable on this browser — using memory cache."; }catch(_e){hwarn("cloud-boot.initDb",_e);}
    }
  }
  return getFirestore(app);
}

async function main(){
  if(!window.CLOUD_ENABLED){
    /* Local-only build: the classic Layer-21 startup gate already booted
       (module scripts are deferred and run after it). Never boot twice —
       a second boot stacked two onboarding overlays with duplicate IDs,
       leaving the visible Continue button without a handler. */
    if(!window.__habitusStarted){ started(); showApp(); window.HabitusBoot(); }
    return;
  }
  await resolveOwnerUid();
  let app, auth;
  try{
    app=initializeApp(cfg); auth=getAuth(app);
  }catch(e){ authError("Cloud configuration invalid: "+(e&&e.message||e), true); return; }

  const gBtn=document.getElementById("googleSignIn");
  const eTgl=document.getElementById("emailToggle");
  const eForm=document.getElementById("emailForm");
  if(gBtn) gBtn.onclick=async()=>{
    clearError();
    try{ await signInWithPopup(auth,new GoogleAuthProvider()); }
    catch(e){ hwarn("cloud-boot.googleSignIn", e); authError("Sign-in failed. Please try again.", false); }
  };
  if(eTgl&&eForm) eTgl.onclick=()=>{
    eForm.hidden=!eForm.hidden;
    eTgl.setAttribute("aria-expanded", String(!eForm.hidden));
    if(!eForm.hidden){ const em=document.getElementById("authEmail"); if(em) em.focus(); }
  };
  const pTgl=document.getElementById("passToggle");
  if(pTgl) pTgl.onclick=()=>{
    const pw=document.getElementById("authPass"); if(!pw) return;
    const show=pw.type==="password";
    pw.type=show?"text":"password";
    pTgl.textContent=show?"Hide":"Show";
    pTgl.setAttribute("aria-pressed", String(show));
    pw.focus();
  };
  const fBtn=document.getElementById("forgotPass");
  if(fBtn) fBtn.onclick=async()=>{
    clearError(); clearOk();
    const em=(document.getElementById("authEmail").value||"").trim();
    if(!em){ authError("Enter your email above first, then tap Forgot password.", false); return; }
    fBtn.disabled=true;
    try{ await sendPasswordResetEmail(auth, em); }
    catch(e){ hwarn("cloud-boot.forgotPass", e); }
    finally{ fBtn.disabled=false; }
    /* Same message either way: never reveal whether an account exists. */
    authOk("If that email has an account, a password-reset link is on its way.");
  };
  if(eForm) eForm.onsubmit=async(ev)=>{
    ev.preventDefault(); clearError(); clearOk();
    const em=document.getElementById("authEmail").value.trim();
    const pw=document.getElementById("authPass").value;
    try{ await signInWithEmailAndPassword(auth,em,pw); }
    catch(e){ hwarn("cloud-boot.emailSignIn", e); authError("Sign-in failed. Check your credentials and try again.", false); }
  };

  onAuthStateChanged(auth, async(user)=>{
    if(!user){ started(); showAuth(true); return; }
    if(!OWNER_UID||user.uid!==OWNER_UID){
      const signedInUid=user.uid, signedInEmail=user.email||"";
      try{ await fbSignOut(auth); }catch(e){hwarn("cloud-boot.onsubmit",e);}
      started(); showAuth(true);
      authError(OWNER_UID
        ? "Access denied. This is a private single-owner workspace."
        : "Owner access is not set up yet.", false);
      /* Show the signed-in person their own UID so they can send it to Muse
         to grant access. Displayed only to the person who just signed in. */
      try{
        const e=document.getElementById("authErr");
        if(e){
          const d=document.createElement("div");
          d.style.cssText="margin-top:10px;font-size:12px;line-height:1.6;opacity:.9;word-break:break-all;";
          d.textContent=(signedInEmail?("Signed in as "+signedInEmail+". "):"")
            +"Your UID: "+signedInUid+" — send this UID to Muse to grant owner access.";
          e.appendChild(d);
        }
      }catch(_e){hwarn("cloud-boot.onsubmit",_e);}
      try{ window.Cloud&&window.Cloud.setStatus("local"); }catch(e){hwarn("cloud-boot.onsubmit",e);}
      return;
    }
    showAuth(false); // loading state while we initialize
    const trusted=await ensureTrustedDevice();
    let db;
    try{ db=await initDb(app,trusted); }
    catch(e){ authError("Could not start the database: "+(e&&e.message||e), true); return; }
    window.__fbApi=makeApi(auth,db,user);
    try{
      await window.Cloud.setup({uid:user.uid,user,trusted});
    }catch(e){ authError("Cloud setup failed: "+(e&&e.message||e), true); return; }
    started(); showApp();
    window.HabitusBoot();
  });
}
main().catch((e)=>authError("Startup failed: "+(e&&e.message||e), true));
