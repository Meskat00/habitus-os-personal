// Checks that the site is complete and consistent before it ships.
// Usage: node tools/check-site.mjs [rootDir]   (default: repository root)
// Fails (exit 1) if a page, the service worker or the manifest points at a
// file that does not exist, if a code or style file is not loaded or cached,
// if inline scripts or a missing security policy slip in, or if the version
// numbers disagree.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";

const root = resolve(process.argv[2] || ".");
const repo = resolve(".");
const problems = [];
const read = (p) => readFileSync(join(root, p), "utf8");
const has = (p) => existsSync(join(root, p.replace(/^\.\//, "").split(/[?#]/)[0]));
const local = (u) => !/^(https?:|data:|blob:|mailto:|#)/.test(u);

for (const page of ["index.html", "offline.html", "clock.html", "calculator/index.html"]) {
  const html = read(page);
  const refs = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter(local);
  // links resolve from the page's own folder (calculator/index.html uses ./assets/...)
  for (const r of refs) if (!has(join(dirname(page), r.replace(/^\.\//, "")))) problems.push(`${page} points at a missing file: ${r}`);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!/\ssrc=/.test(m[1]) || m[2].trim()) problems.push(`${page} has an inline script; move it to a file`);
  }
  if (/\son[a-z]+="/i.test(html)) problems.push(`${page} has an inline event handler`);
  if (!/http-equiv="Content-Security-Policy"/.test(html)) problems.push(`${page} has no content security policy`);
}

const index = read("index.html");
const sw = read("sw.js");
const shellBlock = (sw.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/) || [])[1] || "";
const shell = [...shellBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
if (!shell.length) problems.push("sw.js: could not read APP_SHELL");
for (const f of shell) if (f !== "./" && !has(f)) problems.push(`sw.js caches a missing file: ${f}`);

/* scripts may also load a file later, when it is first needed (the GRE question bank) */
const scripts = readdirSync(join(root, "js")).filter((f) => /\.m?js$/.test(f)).map((f) => read(`js/${f}`)).join("\n");
for (const dir of ["js", "css"]) {
  for (const f of readdirSync(join(root, dir))) {
    const rel = `./${dir}/${f}`;
    const lazy = scripts.includes(`"${rel}"`) || scripts.includes(`"${rel}?`);
    const loaded = lazy || index.includes(`"${rel}"`) || index.includes(`"${rel}?`) || read("offline.html").includes(`"${rel}"`) || read("clock.html").includes(`"${rel}?`);
    if (!loaded) problems.push(`${rel} is not loaded by any page`);
    if (!shell.includes(rel)) problems.push(`${rel} is not in the service worker's APP_SHELL`);
  }
}

const manifest = JSON.parse(read("manifest.webmanifest"));
for (const icon of manifest.icons || []) if (!has(icon.src)) problems.push(`manifest icon is missing: ${icon.src}`);

const pkg = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));
const build = (read("js/core.js").match(/const BUILD="([^"]+)"/) || [])[1];
if (build !== pkg.version) problems.push(`js/core.js BUILD (${build}) differs from package.json version (${pkg.version})`);
const cacheVersion = (sw.match(/CACHE_VERSION\s*=\s*"([^"]+)"/) || [])[1] || "";
const [maj, min] = pkg.version.split(".");
if (!cacheVersion.includes(`v${maj}-${min}`)) problems.push(`sw.js CACHE_VERSION (${cacheVersion}) does not mention v${maj}-${min}`);

for (const m of index.matchAll(/"\.\/(?:css|js)\/[^"]+\.(?:css|js|mjs)(\?v=([^"]+))?"/g)) {
  if (m[2] !== pkg.version) problems.push(`index.html asset ${m[0]} is not versioned ?v=${pkg.version}`);
}

const owner = JSON.parse(read("owner.json")).uid;
if (!readFileSync(join(repo, "firestore.rules"), "utf8").includes(`"${owner}"`)) {
  problems.push("firestore.rules does not allow the UID in owner.json");
}

if (problems.length) {
  console.error(`Site check failed (${root}):\n - ` + problems.join("\n - "));
  process.exit(1);
}
console.log(`Site check passed (${root}): ${shell.length} cached files, ${(index.match(/<script /g) || []).length} scripts.`);
