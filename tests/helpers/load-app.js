// Loads the app's classic scripts into a jsdom window, in the same order as
// index.html, without starting the app (js/boot.js and the Firebase module
// are left out). Returns the window; use win.eval("name") to reach a
// top-level function or const, since classic scripts share one global scope.
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import { JSDOM } from "jsdom";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const read = (p) => readFileSync(resolve(root, p), "utf8");

export function scriptOrder() {
  const html = read("index.html");
  return [...html.matchAll(/<script src="\.\/(js\/[^"?]+\.js)(?:\?v=[^"]+)?"><\/script>/g)].map((m) => m[1]);
}

export function loadApp({ skip = ["js/boot.js", "js/pwa.js"], now } = {}) {
  const html = read("index.html").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<link[^>]*stylesheet[^>]*>/g, "");
  const dom = new JSDOM(html, { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true });
  const win = dom.window;
  const ctx = dom.getInternalVMContext();
  win.indexedDB = indexedDB;
  win.IDBKeyRange = IDBKeyRange;
  win.matchMedia = win.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  win.scrollTo = () => {};
  win.TextEncoder = win.TextEncoder || TextEncoder;
  win.TextDecoder = win.TextDecoder || TextDecoder;
  win.HTMLCanvasElement.prototype.getContext = () => null;
  if (now) {
    const RealDate = win.Date;
    const fixed = new RealDate(now).getTime();
    new Script(`(() => { const R = Date; const t = ${fixed};
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }
      window.Date = D; })()`).runInContext(ctx);
    void RealDate;
  }
  for (const file of scriptOrder()) {
    if (skip.includes(file)) continue;
    // Run as a real top-level script (not eval), so "use strict" files still
    // put their declarations in the shared global scope, like in a browser.
    new Script(read(file), { filename: file }).runInContext(ctx);
  }
  return win;
}
