/* global Habitus, dayKey, addDays */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const dateOf = (page, offset) =>
  page.evaluate((n) => dayKey(addDays(new Date(), n)), offset);

test("add block: log what happened, plan what's next, and edit it", async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("planner"));
  const form = page.locator("#modalRoot");

  // "I slept 12:35-9:12", logged for yesterday
  await page.locator('[data-action="add-block"]').first().click();
  await form.locator('input[name="date"]').fill(await dateOf(page, -1));
  await form.locator('input[name="title"]').fill("Slept 12:35-9:12");
  await expect(
    form.locator('[data-action="bf-mode"][data-v="done"]'),
  ).toHaveAttribute("aria-checked", "true");
  await expect(form.locator('input[name="start"]')).toHaveValue("00:35");
  await expect(form.locator('input[name="end"]')).toHaveValue("09:12");
  await expect(form.locator("#bfDur")).toContainText("8h 37m");
  await form.locator('[data-action="bf-dom"][data-v="Health"]').click();
  if (info.project.name === "desktop")
    await form
      .locator(".modal")
      .screenshot({ path: "test-results/bf-done.png" });
  await form.locator('button[type="submit"]').click();
  await expect(page.locator(".tl-actual.k-logged")).toContainText("Slept");
  await page.locator('[data-action="pl-tab"][data-v="review"]').click();
  await expect(page.locator("#pvaReview")).toContainText("Logged");

  // "I wanted to study 11:00-1:00 WKB", planned for tomorrow
  await page.locator('[data-action="add-block"]').first().click();
  await form.locator('input[name="date"]').fill(await dateOf(page, 1));
  await form
    .locator('input[name="title"]')
    .fill("i wanted to study 11:00-1:00 WKB");
  await expect(
    form.locator('[data-action="bf-mode"][data-v="plan"]'),
  ).toHaveAttribute("aria-checked", "true");
  await expect(form.locator('input[name="start"]')).toHaveValue("11:00");
  await expect(form.locator('input[name="end"]')).toHaveValue("13:00");
  await expect(form.locator('button[type="submit"]')).toHaveText(/Add to plan/);
  if (info.project.name === "desktop")
    await form
      .locator(".modal")
      .screenshot({ path: "test-results/bf-plan.png" });
  else await page.screenshot({ path: "test-results/bf-phone.png" });
  await form.locator('button[type="submit"]').click();
  const block = page.locator(".tl-block", { hasText: "Study WKB" });
  await expect(block).toBeVisible();

  // select it, then Edit in the inspector
  await block.locator(".tt").click();
  await page.locator('#plInsp [data-action="bl-edit"]').click();
  await expect(form.locator("h2")).toHaveText("Edit block");
  await form.locator('input[name="end"]').fill("13:30");
  await form.locator('button[type="submit"]').click();
  await expect(block).toContainText("11:00 AM–1:30 PM");
  expect(errors).toEqual([]);
});
