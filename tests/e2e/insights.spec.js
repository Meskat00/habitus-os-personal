/* global Habitus, S, dayKey, addDays */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seed60(page) {
  await page.evaluate(() => {
    Habitus.store.commit("seed-insights", () => {
      for (let i = 59; i >= 0; i--) {
        const d = dayKey(addDays(new Date(), -i));
        const prev = dayKey(addDays(new Date(), -i - 1));
        const goodSleep = i % 2 === 0;
        // sleep the night before, waking on day d
        S.timelineBlocks.push({
          id: "ins-sleep" + i,
          date: prev,
          title: "Sleep",
          start: goodSleep ? 1320 : 1380,
          dur: goodSleep ? 480 : 300,
          logged: true,
          done: true,
          domain: "Rest",
        });
        S.focusSessions.push({
          id: "ins-f" + i,
          date: d,
          type: "focus",
          subject: "Physics",
          minutes: goodSleep ? 300 : 120,
          distractions: 1,
          startedAt: new Date(d + "T08:00:00").getTime(),
        });
      }
    });
  });
}

test("insights shows the sleep pattern, quality chart and copy works", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seed60(page);
  await page.evaluate(() => {
    window.__copied = "";
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (t) => { window.__copied = t; } },
      configurable: true,
    });
  });
  await page.locator('[data-route="insights"]').first().click();
  await expect(page.locator("#view")).toContainText("What affects your focus");
  await expect(page.locator("#view")).toContainText("after 7+ hours of sleep");
  await expect(page.locator(".ins-chart")).toBeVisible();
  await page.locator('[data-action="wk-copy"]').click();
  const copied = await page.evaluate(() => window.__copied);
  expect(copied).toContain("My week in review");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
