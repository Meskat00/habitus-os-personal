/* global Habitus, S, dayKey, addDays, setPlanDate */
// The Planner's views: fidelity rings on Week and Month, moving between views, and replaying a day.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seed(page) {
  await page.evaluate(() => {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    const y = dayKey(addDays(base, -1));
    Habitus.store.commit("seed", () => {
      const B = (id, d, title, start, dur, x) => S.timelineBlocks.push(Object.assign({ id, date: d, title, start, dur, done: false, domain: "General", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] }, x || {}));
      B("a", y, "Problem set", 8 * 60, 90, { done: true, status: "done", execState: "completed", actualStart: 8 * 60 + 20, actualEnd: 9 * 60 + 50 });
      B("b", y, "Reading", 11 * 60, 60, { done: true, status: "done", execState: "completed", actualStart: 11 * 60, actualEnd: 12 * 60 });
      setPlanDate(y);
    });
    Habitus.router.go("planner");
  });
}

test("Week and Month carry plan fidelity; a day picked there opens in Day view", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => (window.__plvForceVT = true)); // run the view transitions, as a person's browser would
  await startLocal(page);
  await seed(page);
  await page.locator('[data-action="pl-mode"][data-v="week"]').click();
  expect(await page.evaluate(() => plannerMode)).toBe("week"); // eslint-disable-line no-undef
  await expect(page.locator(".pl-week .plv-sum")).toContainText("of the plan kept");
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("pl-vt"))).toBe(false);
  await expect(page.locator(".wk-head .plv-fid")).not.toHaveCount(0);
  await page.locator('[data-action="pl-mode"][data-v="month"]').click();
  await expect(page.locator(".pl-month .plv-fid.xs")).not.toHaveCount(0);
  const y = await page.evaluate(() => dayKey(addDays(new Date(), -1)));
  await page.locator(`.mo-d[data-v="${y}"]`).click();
  await expect(page.locator(".pl-tl-card")).toBeVisible();
  expect(await page.evaluate(() => plannerMode)).toBe("day"); // eslint-disable-line no-undef
  expect(errors).toEqual([]);
});

test("Replay plays a past day back and leaves the timeline as it was", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seed(page);
  const btn = page.locator(".plv-rp-b");
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page.locator("#tl.is-replay")).toHaveCount(1);
  await expect(page.locator(".tl-play")).toHaveCount(1);
  await expect(page.locator("#tl.is-replay")).toHaveCount(0, { timeout: 15000 });
  await expect(page.locator(".tl-play")).toHaveCount(0);
  await expect(page.locator(".tl-actual")).toHaveCount(2);
  expect(errors).toEqual([]);
});
