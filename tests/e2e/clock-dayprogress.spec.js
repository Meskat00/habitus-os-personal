// The flip clock's day progress: today, the working day and the year.
import { test, expect } from "@playwright/test";
import { isolate } from "./helpers.js";

test("the clock shows how much of today, the working day and the year has passed", async ({ page }) => {
  const t = new Date();
  t.setHours(10, 20, 0, 0);
  await page.clock.setFixedTime(t);
  await isolate(page);
  await page.goto("/clock.html");
  const dp = page.locator("#dayp");
  await expect(dp).toBeVisible();
  await expect(dp.locator(".dp")).toHaveCount(3);
  await expect(dp.locator(".dp").nth(0)).toContainText("43%");
  await expect(dp.locator(".dp").nth(1)).toContainText("16%"); // 9:00 to 17:00
  await expect(dp.locator(".dp").nth(2)).toContainText(String(t.getFullYear()));
});

test("switched off in the clock's settings, day progress is hidden", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("fc.s", JSON.stringify({ showDay: false })));
  await isolate(page);
  await page.goto("/clock.html");
  await expect(page.locator("#clock")).toBeVisible();
  await expect(page.locator("#dayp")).toBeHidden();
});

test("before the working day starts, it says when", async ({ page }) => {
  const t = new Date();
  t.setHours(7, 30, 0, 0);
  await page.clock.setFixedTime(t);
  await isolate(page);
  await page.goto("/clock.html");
  await expect(page.locator("#dayp .dp").nth(1)).toContainText("Starts in 1h 30m");
});
