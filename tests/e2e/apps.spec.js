/* global Habitus, S, dayKey, addDays */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const fits = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth <=
      1,
  );

test("add a program: card, next due, tasks, Today, countdown and Planner", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("apps"));
  await expect(page.locator("#view h1")).toHaveText("Applications");
  await expect(page.locator("#gaBody")).toContainText("Track every program");
  const inTwoDays = await page.evaluate(() => dayKey(addDays(new Date(), 2)));

  await page.locator('#view [data-action="ga-add"]').first().click();
  const form = page.locator("#modalRoot");
  await form.locator('input[name="school"]').fill("UC Berkeley");
  await form.locator('input[name="deadline"]').fill(inTwoDays);
  await form.locator('select[name="pgre"]').selectOption("required");
  await form.locator('button[type="submit"]').click();

  await expect(page.locator(".ga-card")).toContainText("UC Berkeley");
  await expect(page.locator(".ga-due")).toContainText(
    "UC Berkeley: submit Physics PhD",
  );
  const tasks = await page.evaluate(
    () => S.tasks.filter((t) => t.title.startsWith("UC Berkeley:")).length,
  );
  expect(tasks).toBe(4);
  expect(await fits(page)).toBe(true);

  // move it to Preparing
  await page.locator('.ga-card [data-action="ga-move"][data-v="1"]').click();
  await expect(
    page.locator('.ga-col[aria-label="Preparing"] .ga-card'),
  ).toHaveCount(1);

  // letters: add a recommender and mark the Berkeley letter as "to ask"
  await page.locator('[data-action="ga-tab"][data-v="letters"]').click();
  await page.locator('#gaBody [data-action="ga-rec-add"]').first().click();
  await page.locator('#modalRoot input[name="name"]').fill("Dr. Karim");
  await page.locator('#modalRoot button[type="submit"]').click();
  await page.locator(".ga-cell").first().click();
  await expect(page.locator(".ga-cell").first()).toContainText("To ask");

  // statement: live word count and a saved version
  await page.locator('[data-action="ga-tab"][data-v="statement"]').click();
  await page.locator("#gaSop").fill("I want to build error corrected qubits.");
  await expect(page.locator("#gaSopCount")).toHaveText("7 words");
  await page.locator('[data-action="ga-sop-version"]').click();
  await expect(page.locator(".ga-versions li")).toHaveCount(1);

  // Today: the rail shows what is due and the countdown includes the deadline
  await page.evaluate(() => Habitus.router.go("today"));
  await expect(page.locator(".ga-today")).toContainText("UC Berkeley");
  await expect(page.locator(".rd-cd-card")).toContainText(
    "UC Berkeley deadline",
  );

  // Planner: a deadline within three days is flagged on today's plan
  await page.evaluate(() => Habitus.router.go("planner"));
  await expect(page.locator(".ga-plan-note")).toContainText(
    "UC Berkeley deadline",
  );
  expect(errors).toEqual([]);
});
