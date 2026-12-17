/* Habitus OS service worker — app-shell caching only.
   Never caches: Firebase Auth, Firestore, personal records, tokens, backups. */
"use strict";
const CACHE_VERSION = "habitus-os-v5-31-fullscreen-pauses"; /* bump on every release so installed copies update */
/* Config files that must never be served stale from cache. */
const NEVER_CACHE_PATHS = ["owner.json"];
function neverCache(url){
  try{
    const u = new URL(url, self.location.origin);
    return NEVER_CACHE_PATHS.some(n => u.pathname === "/" + n || u.pathname.endsWith("/" + n));
  }catch{ return false; }
}
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./offline.html",
  "./clock.html",
  "./calculator/index.html",
  "./calculator/assets/index-_15_hqtt.js",
  "./calculator/assets/index-CRlgKhmn.css",
  "./calculator/assets/press.worker-o1LcGpxb.js",
  "./calculator/icon.svg",
  "./css/clock.css",
  "./js/clock.js",
  "./js/offline.js",
  "./css/app.css",
  "./css/quote.css",
  "./css/flipclock.css",
  "./css/premium.css",
  "./js/config.js",
  "./js/core.js",
  "./js/domain.js",
  "./js/views.js",
  "./js/app.js",
  "./js/durability.js",
  "./js/plan-actual.js",
  "./js/learn.js",
  "./js/lab.js",
  "./js/flipclock.js",
  "./js/quantum.js",
  "./js/sync.js",
  "./js/premium.js",
  "./js/plan-day.js",
  "./js/insights.js",
  "./js/connections.js",
  "./css/connections.css",
  "./js/apps.js","./js/places.js","./js/gre.js","./js/gre-bank.js","./js/motion.js","./js/vlab-entry.js","./js/portfolio.js","./js/vlab-core.js","./js/vlab.js","./js/qpath.js","./js/qpath-bank.js","./js/studio.js","./js/today.js","./js/quotes.js","./js/drip.js","./js/focus.js","./js/planner.js","./js/plan-intel.js","./js/plan-pva.js","./js/plan-motion.js","./js/plan-views.js","./js/subitems.js","./js/midnight.js","./js/focus-live.js","./js/navmotion.js",
  "./vendor/katex/0.16.47/katex.min.js","./vendor/katex/0.16.47/katex.min.css",
  "./css/apps.css","./css/places.css","./css/gre.css","./css/vlab.css","./css/portfolio.css","./css/qpath.css","./css/studio.css","./css/motion.css","./css/navmotion.css","./css/today.css","./css/focus.css","./css/planner.css","./css/plan-intel.css","./css/plan-pva.css","./css/plan-motion.css","./css/plan-views.css","./css/subitems.css","./css/midnight.css","./css/foundations.css","./css/quotes.css",
  "./css/insights.css",
  "./css/reading.css",
  "./css/learn.css",
  "./css/design.css",
  "./css/polish.css",
  "./js/reading.js",
  "./js/cloud-boot.mjs",
  "./js/pwa.js",
  "./js/boot.js",
  "./vendor/firebase/10.12.2/firebase-app.js",
  "./vendor/firebase/10.12.2/firebase-auth.js",
  "./vendor/firebase/10.12.2/firebase-firestore.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];
/* Hosts that must always bypass the cache (auth, database, SDK). */
const NETWORK_ONLY = [
  "firestore.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "firebase.googleapis.com",
  "firebaseinstallations.googleapis.com",
  "firebaseremoteconfig.googleapis.com",
  "www.gstatic.com",
  "apis.google.com",
  "accounts.google.com"
];
function bypass(url){
  try{
    const u = new URL(url);
    if(u.origin !== self.location.origin) {
      /* Third-party: only cache nothing by default; SDK comes from gstatic (bypassed above). */
      if(NETWORK_ONLY.some(h => u.hostname === h || u.hostname.endsWith("." + h))) return true;
    }
    return NETWORK_ONLY.some(h => u.hostname === h || u.hostname.endsWith("." + h));
  }catch{ return true; }
}
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
      /* A failed cache fill must fail the install, so the browser keeps the
         old worker and retries later instead of running with an empty cache. */
      .catch((err) => { console.warn("[habitus-sw] install failed:", err); throw err; })
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if(req.method !== "GET") return;
  const url = req.url;
  if(bypass(url)) return; /* network-only: auth, Firestore, SDK */
  if(neverCache(url)) return; /* config: always fresh from network */
  /* Navigation: network first (keeps index.html fresh), cached copy or offline page when offline. */
  if(req.mode === "navigate"){
    event.respondWith(
      caches.match("./index.html").then((cached) =>
        fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put("./index.html", copy)).catch(()=>{});
          return res;
        }).catch(() => cached || caches.match("./offline.html"))
      )
    );
    return;
  }
  /* Code and styles: network-first so HTML and its assets always
     match after a release; the cache is the offline fallback.
     (Cache-first here once served new HTML with old CSS.) */
  if(/\.(?:css|js|mjs)$/.test(url.pathname)){
    event.respondWith(
      fetch(req).then((res) => {
        if(res && res.ok){
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(()=>{});
        }
        return res;
      }).catch(() => caches.match(req, {ignoreSearch: true}))
    );
    return;
  }
  /* Other app-shell assets: cache-first, refresh in background. */
  event.respondWith(
    caches.match(req, {ignoreSearch: false}).then((cached) => {
      const net = fetch(req).then((res) => {
        if(res && res.ok){
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(()=>{});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
/* Allow the page to trigger skipWaiting after its own safety checks. */
self.addEventListener("message", (event) => {
  if(event.data && event.data.type === "HABITUS_SKIP_WAITING") self.skipWaiting();
});
