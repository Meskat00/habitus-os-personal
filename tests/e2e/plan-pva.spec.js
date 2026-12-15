/* global Habitus, S, dayKey, addDays, setPlanDate, plannerBlocks */
// Plan vs Actual: the fidelity ring, drift ribbons, variance rows and lessons, on a day with two weeks behind it.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seedHistory(page) {
  await page.evaluate(() => {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    Habitus.store.commit("seed", () => {
      let n = 0;
      const B = (d, title, start, dur, x) => S.timelineBlocks.push(Object.assign({ id: "h" + n++, date: d, title, start, dur, done: false, domain: "General", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] }, x || {}));
      const sess = (d, subject, a, b, blockId) => {
        const t0 = new Date(d + "T00:00:00").getTime();
        S.focusSessions.push({ id: "s" + n++, date: d, type: "Deep Work", subject, minutes: b - a, blockId: blockId || null, startedAt: t0 + a * 60000, endedAt: t0 + b * 60000, completed: true, quality: 4 });
      };
      for (let k = 6; k >= 1; k--) {
        const d = dayKey(addDays(base, -k));
        B(d, "Deep work: QFT problem set", 8 * 60, 90, { domain: "Study", done: true, status: "done", execState: "completed", actualStart: 8 * 60 + 15 + (k % 3) * 5, actualEnd: 9 * 60 + 50 });
        B(d, "GRE practice", 13 * 60, 60, { domain: "GRE", done: true, status: "done", execState: "completed", actualStart: 13 * 60, actualEnd: 14 * 60 + 20 });
        B(d, "Statement of purpose", 20 * 60, 60, { domain: "Applications" });
        if (k % 2) sess(d, "Email", 16 * 60, 16 * 60 + 30);
      }
      const y = dayKey(addDays(base, -1));
      B(y, "Read: Nielsen & Chuang ch. 4", 10 * 60 + 30, 60, { domain: "Reading", done: true, status: "done", execState: "completed", actualStart: 10 * 60 + 20, actualEnd: 11 * 60 + 20 });
      const id = "hx";
      B(y, "Manim: Bloch sphere scene", 15 * 60, 45, { id, domain: "Create" });
      S.timelineBlocks[S.timelineBlocks.length - 1].id = "hx";
      sess(y, "Manim: Bloch sphere scene", 15 * 60 + 10, 15 * 60 + 40, "hx");
      const t = dayKey(addDays(base, 1));
      B(t, "Deep work: QFT problem set", 8 * 60, 90, { domain: "Study" });
      B(t, "GRE practice", 13 * 60, 60, { domain: "GRE" });
      setPlanDate(y);
    });
    Habitus.router.go("planner");
  });
}
test("Plan vs Actual: the ring, ribbons, rows and lessons, and a lesson's fix with Undo", async ({ page }, info) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seedHistory(page);
  // the timeline joins each planned block to when it ran
  await expect(page.locator(".tl-connect.rib .rib-g")).toHaveCount(4);
  await expect(page.locator(".tl-connect.rib .rib-g.t-late")).not.toHaveCount(0);
  // the Day tab: the ring
  await page.locator('[data-action="pl-tab"][data-v="day"]:visible').first().dispatchEvent("click");
  await expect(page.locator(".pvf-c b").first()).toHaveText(/^\d+%$/);
  await expect(page.locator(".pvf-ring").first()).toHaveAttribute("aria-label", /of the plan kept/);
  // Review: rows with a plan bar and what happened, and the lessons
  await page.locator('[data-action="pl-tab"][data-v="review"]:visible').first().dispatchEvent("click");
  await expect(page.locator(".pvr")).toHaveCount(6);
  await expect(page.locator(".pvr.st-missed")).toHaveCount(1);
  await expect(page.locator(".pvl")).toHaveCount(3);
  if (info.project.name === "desktop") {
    await page.locator(".pvr", { hasText: "GRE practice" }).hover();
    await expect(page.locator(".tl-block.is-hl")).toHaveCount(1);
  }
  const tmr = await page.evaluate(() => dayKey(addDays(new Date(), 1)));
  await page.locator(".pvl", { hasText: "Email" }).getByRole("button", { name: /Plan it tomorrow/ }).first().dispatchEvent("click");
  expect(await page.evaluate((t) => plannerBlocks(t).map((b) => b.title), tmr)).toContain("Email");
  await page.locator(".toast").getByRole("button", { name: "Undo" }).dispatchEvent("click");
  expect(await page.evaluate((t) => plannerBlocks(t).map((b) => b.title), tmr)).not.toContain("Email");
  expect(errors).toEqual([]);
});
