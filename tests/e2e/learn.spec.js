/* global Habitus, S, dayKey, addDays */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seed(page) {
  await page.evaluate(() => {
    const d = (n) => dayKey(addDays(new Date(), n));
    Habitus.store.commit("seed-learn", () => {
      S.topics.push(
        {
          id: "t1",
          name: "Quantum Mechanics",
          subject: "Physics",
          mastery: 62,
          nextReview: d(0),
          parentId: null,
          stage: "practicing",
        },
        {
          id: "t2",
          name: "WKB approximation",
          subject: "Physics",
          mastery: 35,
          nextReview: d(-1),
          parentId: "t1",
          stage: "learning",
        },
      );
      S.problems.push(
        {
          id: "p1",
          statement: "WKB tunnelling through a triangular barrier",
          source: "Griffiths 9.5",
          errorCat: "Formula recall",
          difficulty: 4,
          status: "open",
          topicId: "t2",
          nextReview: d(0),
          attempts: [{ date: d(-2), quality: 2 }],
          lesson: "Find the turning points first.",
        },
        {
          id: "p2",
          statement: "Two-level partition function",
          source: "GRE",
          errorCat: "Careless error",
          difficulty: 2,
          status: "mastered",
          topicId: null,
          nextReview: d(9),
          attempts: [{ date: d(-2), quality: 5 }],
        },
      );
      S.studioItems.push({
        id: "s1",
        title: "WKB in 60 seconds",
        kind: "video",
        stage: "idea",
        notes: "One animation.",
      });
    });
  });
}
const fits = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

test("Learn and Content Studio: overview, rows, filters and the pipeline", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seed(page);

  await page.evaluate(() => Habitus.router.go("learn/topics"));
  await expect(page.locator("#view h1")).toContainText("Topic");
  await expect(page.locator(".lx-tree")).toHaveCount(1);
  await expect(page.locator(".lx-row")).toContainText("Overdue 1 day");
  expect(await fits(page)).toBe(true);

  await page.evaluate(() => Habitus.router.go("learn/review"));
  await expect(page.locator(".lx-stats .pva-stat b").first()).toHaveText("3"); // two topics and a problem due
  await expect(page.locator(".lx-hero")).toContainText("3 to review");
  await expect(page.locator("#learnQueue")).not.toContainText("· ·");

  await page.evaluate(() => Habitus.router.go("learn/problems"));
  await expect(page.locator(".lx-lesson")).toContainText("turning points");
  await page.locator('[data-action="prob-filter"][data-v="mastered"]').click();
  await expect(
    page.locator('[data-action="prob-filter"][data-v="mastered"]'),
  ).toHaveClass(/sel/);
  await expect(page.locator(".lx-prob")).toHaveCount(1);
  expect(await fits(page)).toBe(true);

  await page.evaluate(() => Habitus.router.go("studio"));
  // an empty stage is a thin column with an Add button
  await expect(
    page.locator('.st-col.is-empty .st-thin[data-stage="research"]'),
  ).toBeVisible();
  await page.locator('[data-action="st-move"][data-d="1"]').click();
  await expect(
    page.locator(".st-col", { hasText: "Research" }).locator(".st-card"),
  ).toContainText("WKB in 60 seconds");
  await page.locator('.st-thin[data-stage="script"]').click();
  await expect(page.locator('#modalRoot select[name="stage"]')).toHaveValue(
    "script",
  );
  await page.locator('#modalRoot input[name="title"]').fill("Bands, part 2");
  await page
    .locator('#modalRoot [data-action="st-pick"][data-v="short"]')
    .click();
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(
    page.locator(".st-col", { hasText: "Script" }).locator(".st-card.k-short"),
  ).toContainText("Bands, part 2");
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});
