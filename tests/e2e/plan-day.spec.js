/* global Habitus, S, dayKey, addDays, render */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seedTasks(page) {
  await page.evaluate(() => {
    Habitus.store.commit("seed-plan-day", () => {
      S.tasks.push(
        {
          id: "pd-t1",
          title: "GRE Physics set 4",
          priority: "high",
          mustWin: true,
          due: dayKey(),
          done: false,
          estimated: "60",
          energy: "high",
          tags: [],
          status: "open",
        },
        {
          id: "pd-t2",
          title: "Email supervisor",
          priority: "low",
          mustWin: false,
          due: dayKey(),
          done: false,
          estimated: "30",
          energy: "low",
          tags: [],
          status: "open",
        },
      );
      // calibration history: Writing blocks run 25% long
      for (let i = 1; i <= 3; i++) {
        const d = dayKey(addDays(new Date(), -i));
        S.timelineBlocks.push({
          id: "pd-cal" + i,
          date: d,
          title: "Writing paper draft",
          domain: "Writing",
          start: 540,
          dur: 60,
          done: true,
          status: "done",
          execState: "completed",
          actualStart: 540,
          actualEnd: 615,
          buffer: false,
          logged: false,
          sessionIds: [],
        });
      }
    });
    render();
  });
}

test("plan my day: pick, highlight, timebox, blocks appear, undo removes them", async ({
  page,
}) => {
  const errors = watchErrors(page);
  /* plan at 10 AM so the work still fits before working hours end, whatever time the test runs */
  const ten = new Date();
  ten.setHours(10, 0, 0, 0);
  await page.clock.setFixedTime(ten);
  await startLocal(page);
  await seedTasks(page);
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.locator("#plPlanBtn").click();
  await page.locator('[role="menu"] [data-action="pd-open-plan"]').click();
  await expect(page.locator("#pdBack")).toContainText("Pick today's work");
  await expect(page.locator("#pdBack")).toContainText("GRE Physics set 4");
  await page.locator('[data-action="pd-next"]').click();
  await expect(page.locator("#pdBack")).toContainText("Choose today's one thing");
  await page.locator('[data-action="pd-highlight"][data-id="pd-t1"]').click();
  await page.locator('[data-action="pd-next"]').click();
  await expect(page.locator("#pdBack")).toContainText("one thing");
  await page.locator('[data-action="pd-commit"]').click();
  const blocks = await page.evaluate(() =>
    S.timelineBlocks
      .filter((b) => b.date === dayKey() && b.taskId)
      .map((b) => b.title),
  );
  expect(blocks).toContain("GRE Physics set 4");
  const hl = await page.evaluate(() => S.highlights[dayKey()]);
  expect(hl.planned).toBe(true);
  expect(hl.title).toBe("GRE Physics set 4");
  // undo removes the created blocks
  await page.locator(".toast button", { hasText: "Undo" }).click();
  const after = await page.evaluate(
    () =>
      S.timelineBlocks.filter((b) => b.date === dayKey() && b.taskId).length,
  );
  expect(after).toBe(0);
  expect(errors).toEqual([]);
});

test("replan preview, apply and undo restores exact times", async ({
  page,
}) => {
  const errors = watchErrors(page);
  // mid-afternoon, so the rest of the day has room (late at night nothing can move)
  const afternoon = new Date();
  afternoon.setHours(14, 0, 0, 0);
  await page.clock.setFixedTime(afternoon);
  await startLocal(page);
  const before = await page.evaluate(() => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const start = Math.max(0, nowMin - 120);
    Habitus.store.commit("seed-replan", () => {
      S.timelineBlocks.push({
        id: "rp-1",
        date: dayKey(),
        title: "Slipped block",
        domain: "General",
        start,
        dur: 30,
        done: false,
        status: "planned",
        actualStart: null,
        actualEnd: null,
        buffer: false,
        logged: false,
        sessionIds: [],
      });
    });
    render();
    return start;
  });
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.locator("#plPlanBtn").click();
  await page.locator('[role="menu"] [data-action="rp-open"]').click();
  // the preview shows on the timeline: dashed ghosts, nothing moved yet
  await expect(page.locator(".tl-ghost.is-fit")).toContainText("Slipped block");
  await page.locator('.pi-fit [data-action="pi-fit-apply"]').click();
  const moved = await page.evaluate(
    () => S.timelineBlocks.find((b) => b.id === "rp-1").start,
  );
  expect(moved).toBeGreaterThan(before);
  await page.locator(".toast button", { hasText: "Undo" }).click();
  const restored = await page.evaluate(
    () => S.timelineBlocks.find((b) => b.id === "rp-1").start,
  );
  expect(restored).toBe(before);
  expect(errors).toEqual([]);
});

test("calibration hint appears in the block form with seeded history", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seedTasks(page);
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.locator('[data-action="add-block"]').click();
  await page.locator('#mForm input[name="title"]').fill("Writing paper notes");
  await expect(page.locator("#bfCal")).toContainText("run 25% long");
  await expect(page.locator('[data-action="bf-cal-use"]')).toBeVisible();
  // fixed-time checkbox is offered in plan mode
  await expect(page.locator('#mForm input[name="fixed"]')).toBeVisible();
  const noSideways = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(noSideways).toBe(true);
  expect(errors).toEqual([]);
});
