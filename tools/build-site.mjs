// Copies only the published site into _site/ (or the folder given) and checks it.
// Usage: node tools/build-site.mjs [outDir]
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { SITE_FILES, SITE_DIRS } from "./site-files.mjs";

const out = resolve(process.argv[2] || "_site");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of SITE_FILES) cpSync(f, join(out, f));
for (const d of SITE_DIRS) cpSync(d, join(out, d), { recursive: true });
execFileSync(process.execPath, ["tools/check-site.mjs", out], { stdio: "inherit" });
console.log(`Built ${out}`);
