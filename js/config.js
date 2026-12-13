"use strict";
/* ============================================================
   FIREBASE / CLOUD CONFIG — owner setup (one time).
   Firebase project "habitus-os-personal" (Spark plan, NO billing) is configured.
   Auth: Google + Email/Password enabled. Firestore: production mode, asia-southeast1.
   The apiKey etc. are public client identifiers (Firebase docs); access is
   enforced by Firebase Auth + Security Rules, not by secrecy.
   OWNER UID: read at boot from owner.json (repo root) so it can be granted
   without re-uploading this file. If empty/unset, sign-in shows the UID to
   send to Muse. firestore.rules in this repo must carry the same UID.
   Until cloud is configured, the app runs fully local-only (browser storage,
   no sync) and says so in Settings.
   NEVER paste: service-account JSON, Admin SDK keys, or private keys here.
============================================================ */
window.FIREBASE_CONFIG={
  apiKey:"AIzaSyDLDMDUjrxKPdv-KKATa7yGGjFy0Tvn7FQ",
  authDomain:"habitus-os-personal.firebaseapp.com",
  projectId:"habitus-os-personal",
  storageBucket:"habitus-os-personal.firebasestorage.app",
  messagingSenderId:"350990022704",
  appId:"1:350990022704:web:6bd79d4d31410e21b415f5"
};
/* Inline override (optional). When empty, the UID is fetched from owner.json. */
window.OWNER_UID="";
window.FIREBASE_SDK_VERSION="10.12.2";
window.CLOUD_ENABLED=!!(window.FIREBASE_CONFIG.apiKey
  &&window.FIREBASE_CONFIG.apiKey!=="REPLACE_WITH_FIREBASE_API_KEY");
