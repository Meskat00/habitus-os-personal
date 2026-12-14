"use strict";
/* Boot last: every layer above must be parsed before the app starts. */
Object.assign(Actions,FC_ACTIONS);
Object.assign(Actions,Q_ACTIONS);
Object.assign(Actions,DIAG_ACTIONS);
Object.assign(Actions,{"q-export-portable":()=>qExportPortable()});
Object.assign(Actions,PREMIUM_ACTIONS);
Object.assign(Actions,READING_ACTIONS);
Object.assign(Actions,PD_ACTIONS);
Object.assign(Actions,INS_ACTIONS);
premiumInit();
readingInit();
pdInit();
/* Public namespace: the single organized surface of the application. */
Object.assign(window.Habitus,{
  version:BUILD,
  store:{state:()=>S,commit:commit,Persist:Persist,Store:Store},
  db:DB,
  router:{go:go,route:()=>route,routeParam:()=>routeParam},
  timer:{engine:TE,startFocusSession:startFocusSession,endFocusSession:endFocusSession,adjust:fcAdjustFocus},
  modules:{QuantumWorkspace:QuantumWorkspace},
  services:{Diag:Diag,notify:notifyUser,a11y:a11yAnnounce},
  ui:{modal:openModal,toast:toast,esc:esc}
});
/* Startup gate: cloud-configured builds wait for the ESM auth module
   (owner sign-in -> Firestore -> boot). Local-only builds and the
   module-failure fallback boot immediately. Exposed for tests. */
window.HabitusBoot=boot;
(function(){
  var appShell=document.getElementById("appShell"),authShell=document.getElementById("authShell");
  window.__habitusLocalFallback=function(){
    if(window.__habitusStarted)return;
    window.__habitusStarted=true;
    if(authShell)authShell.hidden=true;
    if(appShell)appShell.hidden=false;
    try{toast("Cloud unavailable — running locally");}catch(e){hwarn("boot.__habitusLocalFallback",e);}
    boot();
  };
  if(!window.CLOUD_ENABLED){
    window.__habitusStarted=true;
    if(authShell)authShell.hidden=true;
    if(appShell)appShell.hidden=false;
    boot();
    return;
  }
  if(authShell)authShell.hidden=false; /* "Starting…" until the module decides */
  setTimeout(window.__habitusLocalFallback,window.__HABITUS_BOOT_WAIT_MS||6000);
})();
