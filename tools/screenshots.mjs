/* global Habitus -- used inside the page, where the app defines it */
// Takes the README screenshots with made-up demo data, in local mode.
// Usage: npm run screenshots   (set CHROME_PATH to use an installed Chrome)
// Writes docs/screenshots/*.png. No request leaves your machine.
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const port = 4199;
const server = spawn(process.execPath, ["tools/serve.mjs", String(port), "."], { stdio: "ignore" });
await wait(600);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

async function open(contextOptions) {
  const ctx = await browser.newContext({ ...contextOptions, serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.route(/^https?:\/\/(?!localhost[:/])/, (r) => r.abort());
  await page.addInitScript(() => Object.defineProperty(window, "CLOUD_ENABLED", { get: () => false, set() {} }));
  await page.goto(`http://localhost:${port}/`);
  const next = page.locator("#obNext");
  await next.waitFor({ state: "visible" });
  while (await next.count()) await next.click();
  await page.evaluate(() => {
    const S = Habitus.store.state();
    const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return key(d); };
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const habit = (id, name, icon, p) => {
      const history = {};
      for (let i = 0; i < 330; i++) if (rnd() < p + i / 2000) history[day(-330 + i + 1)] = true;
      return { id, name, icon, history };
    };
    Habitus.store.commit("demo", () => {
      S.identity = "Physicist in training";
      S.habits = [habit("h1", "Deep work · 90 min", "🧠", 0.55), habit("h2", "Read a paper", "📄", 0.45), habit("h3", "Run", "🏃", 0.35), habit("h4", "Journal", "📝", 0.5)];
      S.tasks = [
        { id: "t1", title: "Finish band-structure figure", priority: "high", due: day(0), done: false, top: true, createdAt: day(-2) },
        { id: "t2", title: "Email supervisor the draft", priority: "med", due: day(1), done: false, createdAt: day(-1) },
        { id: "t3", title: "Review Qiskit exercise set 4", priority: "low", due: day(3), done: false, createdAt: day(-1) },
        { id: "t4", title: "Book lab slot", priority: "med", due: day(0), done: true, doneDate: day(0), createdAt: day(-3) },
      ];
      S.timelineBlocks = [
        { id: "b1", date: day(0), start: 8 * 60, dur: 90, title: "Deep work: thesis ch. 2", domain: "research" },
        { id: "b2", date: day(0), start: 10 * 60, dur: 30, title: "Break and walk", domain: "health" },
        { id: "b3", date: day(0), start: 11 * 60, dur: 60, title: "Quantum circuits practice", domain: "learning" },
        { id: "b4", date: day(0), start: 14 * 60, dur: 120, title: "DFT runs: convergence check", domain: "research" },
      ];
    });
  });
  await page.waitForTimeout(400);
  await page.addStyleTag({ content: ".toast{display:none!important}" });
  return { ctx, page };
}

const shots = [];
{
  const { ctx, page } = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.evaluate(() => Habitus.router.go("today"));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "docs/screenshots/today.png" });
  shots.push("today.png");
  const qa = page.locator("#quickAdd input");
  await qa.fill("Submit abstract fri !high");
  await page.waitForTimeout(200);
  await page.locator("#quickAdd").screenshot({ path: "docs/screenshots/quick-add.png" });
  shots.push("quick-add.png");
  await qa.fill("");
  await page.evaluate(() => Habitus.router.go("habits"));
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/screenshots/habits-year.png" });
  shots.push("habits-year.png");
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/screenshots/planner.png" });
  shots.push("planner.png");
  await page.evaluate(() => Habitus.router.go("settings"));
  await page.locator("#setAnchor-premium").scrollIntoViewIfNeeded();
  await page.locator("#setAnchor-premium").screenshot({ path: "docs/screenshots/reminders.png" });
  shots.push("reminders.png");
  await page.keyboard.press("Escape");
  await page.locator("body").click({ position: { x: 3, y: 3 } });
  await page.keyboard.press("?");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/screenshots/shortcuts.png" });
  shots.push("shortcuts.png");
  await ctx.close();
}
{
  const { ctx, page } = await open({ ...devices["Pixel 7"] });
  await page.evaluate(() => Habitus.router.go("habits"));
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/screenshots/phone-habits.png" });
  shots.push("phone-habits.png");
  await ctx.close();
}
await browser.close();
server.kill();
console.log("Saved:", shots.join(", "));
