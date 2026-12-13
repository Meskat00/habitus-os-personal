// Builds the Lively Wallpaper package for My Clock: dist/habitus-clock-wallpaper/
// and dist/habitus-clock-wallpaper.zip, holding clock.html with its CSS and JS,
// LivelyInfo.json (so Lively imports the zip as a web wallpaper) and
// LivelyProperties.json, which Lively reads to show the clock's options.
// Run: node tools/build-wallpaper.mjs
import { mkdirSync, rmSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "dist/habitus-clock-wallpaper");
const zip = resolve(root, "dist/habitus-clock-wallpaper.zip");

rmSync(outDir, { recursive: true, force: true });
rmSync(zip, { force: true });
for (const d of ["css", "js", "icons"]) mkdirSync(resolve(outDir, d), { recursive: true });

for (const f of ["clock.html", "css/clock.css", "js/clock.js", "icons/icon-192.png", "LICENSE"]) copyFileSync(resolve(root, f), resolve(outDir, f));
for (const f of ["LivelyInfo.json", "LivelyProperties.json"]) {
  const o = JSON.parse(readFileSync(resolve(root, "wallpaper", f), "utf8")); // fails loudly on a broken file
  writeFileSync(resolve(outDir, f), JSON.stringify(o, null, 2) + "\n");
}
copyFileSync(resolve(root, "wallpaper/thumbnail.jpg"), resolve(outDir, "thumbnail.jpg"));

try {
  // zip on Linux/macOS, PowerShell's Compress-Archive on Windows
  if (process.platform === "win32") {
    execFileSync("powershell", ["-NoProfile", "-Command", `Compress-Archive -Path '${outDir}\\*' -DestinationPath '${zip}'`], { stdio: "inherit" });
  } else {
    execFileSync("zip", ["-qr", zip, "."], { cwd: outDir, stdio: "inherit" });
  }
  console.log(`Wallpaper package: ${zip}`);
} catch (e) {
  console.log(`Wallpaper folder: ${outDir} (no zip tool found: ${e.message})`);
}
