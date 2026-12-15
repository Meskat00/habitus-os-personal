/* global Habitus, S, dayKey, byId */
// The Planner's blocks in motion: the running block fills, a dragged block shows where it lands and settles.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

test("the running block fills; a drag shows where it lands, then settles", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse drag");
  const errors = watchErrors(page);
  const t = new Date();
  t.setHours(10, 30, 0, 0);
  await page.clock.setFixedTime(t);
  await startLocal(page);
  await page.evaluate(() => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      const B = (id, title, start, dur) => S.timelineBlocks.push({ id, date: d, title, start, dur, done: false, domain: "General", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] });
      B("b", "Deep work", 10 * 60, 120);
      B("c", "GRE practice", 13 * 60, 60);
    });
    Habitus.router.go("planner");
  });
  const fill = page.locator('.tl-block[data-bl="b"] .tl-fill');
  await expect(fill).toHaveCount(1);
  expect(+(await fill.evaluate((el) => getComputedStyle(el).getPropertyValue("--p")))).toBeCloseTo(0.25, 2);
  const blk = page.locator('.tl-block[data-bl="c"] .tt').first();
  const bb = await blk.boundingBox();
  const h = await page.evaluate(() => HOUR_H); // eslint-disable-line no-undef
  await page.mouse.move(bb.x + 20, bb.y + 5);
  await page.mouse.down();
  await page.mouse.move(bb.x + 20, bb.y + 5 + h / 2, { steps: 4 });
  await page.mouse.move(bb.x + 20, bb.y + 5 + h, { steps: 4 });
  await expect(page.locator('.tl-block[data-bl="c"] .tl-bubble')).toHaveText(/2:00.*3:00 PM/);
  await page.mouse.up();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "c").start)).toBe(14 * 60);
  await expect(page.locator('.tl-block[data-bl="c"]')).toHaveClass(/is-settle/);
  await expect(page.locator(".tl-bubble")).toHaveCount(0);
  expect(errors).toEqual([]);
});
