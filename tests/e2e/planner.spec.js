/* global Habitus, S, dayKey, HOUR_H, setPlanDate, planDate, render */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

// Yesterday, so every block is in the past whatever time the test runs.
async function seedDay(page) {
  return page.evaluate(() => {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    y.setHours(0, 0, 0, 0);
    const d = dayKey(y),
      at = (m) => y.getTime() + m * 60000;
    Habitus.store.commit("seed-plan", () => {
      const B = (id, title, start, dur, extra) =>
        S.timelineBlocks.push(
          Object.assign(
            {
              id,
              date: d,
              title,
              start,
              dur,
              done: false,
              domain: "General",
              taskId: null,
              projectId: null,
              intention: "",
              buffer: false,
              status: "planned",
              actualStart: null,
              actualEnd: null,
              varianceReason: "",
              outcome: "",
              sessionIds: [],
            },
            extra || {},
          ),
        );
      B("p1", "Deep work", 8 * 60, 90, {
        done: true,
        status: "done",
        execState: "completed",
        actualStart: 8 * 60 + 20,
        actualEnd: 10 * 60,
      });
      B("p2", "Problem set", 11 * 60, 60);
      B("p3", "Reading", 14 * 60, 60);
      S.focusSessions.push({
        id: "q1",
        date: d,
        type: "Deep Work",
        subject: "Problem set",
        minutes: 50,
        blockId: "p2",
        startedAt: at(11 * 60 + 5),
        endedAt: at(11 * 60 + 55),
        completed: true,
        quality: 4,
      });
      S.focusSessions.push({
        id: "q2",
        date: d,
        type: "Deep Work",
        subject: "Email",
        minutes: 30,
        startedAt: at(16 * 60),
        endedAt: at(16 * 60 + 30),
        completed: true,
        quality: 3,
      });
    });
    setPlanDate(d);
    Habitus.router.go("planner");
    return d;
  });
}

test("Plan vs Actual: tracks line up, sessions show at their times, variance is reviewed", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seedDay(page);
  // hour rows and blocks use the same scale at every zoom
  for (const z of ["compact", "normal", "detailed"]) {
    await page.locator(`[data-action="pl-zoom"][data-v="${z}"]`).click();
    const [rowH, h, top] = await page.evaluate(() => [
      document.querySelector(".tl-hour").getBoundingClientRect().height,
      HOUR_H,
      document.querySelector('[data-bl="p1"].tl-block').offsetTop,
    ]);
    expect(rowH, `zoom ${z}`).toBeCloseTo(h, 0);
    expect(top, `zoom ${z}`).toBeCloseTo(8 * h, 0);
  }
  await expect(page.locator(".tl-actual.k-unplanned")).toContainText("Email");
  await expect(page.locator(".tl-actual.k-plan")).toContainText("Problem set");
  await expect(page.locator(".tl-actual.k-manual")).toContainText("Deep work");
  await expect(page.locator('[data-bl="p3"].tl-block')).toHaveClass(
    /st-missed/,
  );
  await expect(page.locator('[data-bl="p2"].tl-block')).toContainText(
    "Worked, not closed",
  );
  // a day that is over opens the inspector on the blocks that need a decision
  await expect(page.locator('[data-action="pl-tab"][data-v="review"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".pl-need li")).toHaveCount(2);
  await expect(page.locator("#pvaReview")).toContainText("20 min late");
  await expect(page.locator("#pvaReview")).toContainText("Not on the plan");
  // closing the block fills in the session's times, and the actual track stays drawn
  await page
    .locator('#pvaReview [data-action="bl-done"][data-id="p2"]')
    .click();
  await expect(
    page.locator('#modalRoot input[name="actualStart"]'),
  ).toHaveValue("11:05");
  await expect(page.locator('#modalRoot input[name="actualEnd"]')).toHaveValue(
    "11:55",
  );
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(page.locator('[data-bl="p2"].tl-block')).toContainText("Done");
  await expect(page.locator(".tl-actual")).toHaveCount(3);
  await page.locator('[data-action="pl-tab"][data-v="day"]').click();
  const stats = page.locator(".pvf-k li b");
  await expect(stats.nth(0)).toHaveText("2h 30m"); // done on plan: 100 recorded + 50 from the session on p2
  await expect(stats.nth(1)).toHaveText("3h 30m"); // planned
  await expect(stats.nth(2)).toHaveText("30m"); // unplanned
  await expect(page.locator(".pl-sum-sub")).toContainText("2 of 3 blocks done");
  expect(errors).toEqual([]);
});

test("the Planner opens on today, never on a day saved earlier", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  // the bug: an old version saved the day you looked at, so the next morning it opened on yesterday
  await page.evaluate(() => {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    Habitus.store.commit("old-save", () => {
      S.blocksDate = dayKey(y);
    });
  });
  await page.reload();
  // the clock in the top bar starts ticking once the app has finished loading
  await expect(page.locator("#clock")).not.toHaveText("--:--");
  await page.evaluate(() => Habitus.router.go("planner"));
  expect(
    await page.evaluate(() => [planDate() === dayKey(), S.blocksDate]),
  ).toEqual([true, null]);
  // browsing yesterday, then the date changes while the app stays open
  await page.locator('[data-action="tl-prev"]').first().click();
  expect(await page.evaluate(() => planDate() < dayKey())).toBe(true);
  // what tick() sees just after midnight (a string, because _lastDayKey is a script-level let)
  await page.evaluate('_lastDayKey = "2000-01-01"; tick();');
  expect(await page.evaluate(() => planDate() === dayKey())).toBe(true);
  // a planner left on today simply follows the clock
  await page.evaluate(() => render());
  expect(await page.evaluate(() => planDate() === dayKey())).toBe(true);
  expect(errors).toEqual([]);
});
