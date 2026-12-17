/* global Habitus, S, dayKey, fxFormHTML, fxStartFrom, render, setPlanDate, pvaSummary, pvaActuals */
// Part C: full screen holds through a tick and a sync-style redraw, shows three sub-items at a time,
// and an hour's pause shows as a gap in Plan vs Actual.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seed(page, items) {
  await startLocal(page);
  await page.evaluate((items) => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      S.timelineBlocks.push({ id: "g", date: d, title: "GRE practice", start: 9 * 60, dur: 150, done: false, domain: "GRE", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [], items });
    });
    Habitus.router.go("focus");
    fxFormHTML(true);
    fxStartFrom({ what: "b:g", intent: "", len: 180 });
  }, items);
  await expect(page.locator("#fx")).toBeVisible();
}
const five = ["Verbal set 1", "Verbal set 2", "Quant set", "Review wrong answers", "Vocabulary"].map((t) => ({ t, done: false }));

test("full screen holds through a tick and a redraw, and shows three sub-items at a time", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "full screen");
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date(2026, 2, 11, 9, 5));
  await seed(page, five);
  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id)).toBe("fx");
  await page.evaluate(() => {
    window.__fx = document.getElementById("fx");
    window.__fr = document.querySelector(".fx-clock");
  });
  // three in view, two more below
  const list = page.locator("#fxSteps .si-list.fx-steps");
  const rows = await list.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [...el.querySelectorAll(".si-it")].filter((li) => li.getBoundingClientRect().bottom <= r.bottom + 1).length;
  });
  expect(rows).toBe(3);
  await expect(page.locator("#fxSteps .si-more")).toHaveText(/2 more/);
  // tick the first; a sync arrives and redraws
  await page.locator("#fxSteps .si-box").first().click();
  await page.evaluate(() => render());
  await expect(page.locator("#fxSteps .si-more")).toHaveText(/1 more/);
  await expect(page.locator("#fxSteps .si-list.fx-steps .si-it").nth(2)).toContainText("Review wrong answers");
  expect(await page.evaluate(() => [!!document.fullscreenElement, document.getElementById("fx") === window.__fx, document.querySelector(".fx-clock") === window.__fr])).toEqual([true, true, true]);
  expect(errors).toEqual([]);
});

test("an hour's pause shows as a gap in Plan vs Actual and is not counted", async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date(2026, 2, 11, 9, 0));
  await seed(page, []);
  await page.clock.setFixedTime(new Date(2026, 2, 11, 10, 0));
  await page.keyboard.press(" ");
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "paused");
  await page.clock.setFixedTime(new Date(2026, 2, 11, 11, 0));
  await page.keyboard.press(" ");
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "running");
  await page.clock.setFixedTime(new Date(2026, 2, 11, 11, 30));
  await page.keyboard.press("d");
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  await page.evaluate(() => {
    Habitus.router.go("planner");
    setPlanDate(dayKey(new Date()));
    render();
  });
  await expect(page.locator(".tl-pause")).toHaveCount(1);
  await expect(page.locator(".tl-pause")).toHaveAttribute("aria-label", "Paused 1h");
  expect(await page.evaluate(() => [pvaSummary(dayKey(new Date())).onPlan, pvaActuals(dayKey(new Date())).filter((x) => x.kind === "plan").length])).toEqual([90, 2]);
  expect(errors).toEqual([]);
});
