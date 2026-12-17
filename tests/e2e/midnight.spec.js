/* global Habitus, S, dayKey, fxFormHTML, fxStartFrom, setPlanDate, pvaActuals, pvaSummary, render, planDate */
// A Focus session from 11:30 PM to 1:20 AM counts on the evening it started, and shows on both days.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

test("a session that runs past midnight counts on its evening and is carried into the morning", async ({ page }) => {
  const errors = watchErrors(page);
  const eve = new Date(2026, 2, 10, 23, 30, 0);
  await page.clock.setFixedTime(eve);
  await startLocal(page);
  await page.evaluate(() => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      S.timelineBlocks.push({ id: "b", date: d, title: "Study: QFT", start: 23 * 60 + 30, dur: 90, done: false, domain: "Study", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] });
    });
    Habitus.router.go("focus");
    fxFormHTML(true);
    fxStartFrom({ what: "b:b", intent: "", len: "block" });
  });
  await expect(page.locator("#fx")).toBeVisible();
  // the clock moves on to 1:20 AM: still in the session, now past its planned end
  await page.clock.setFixedTime(new Date(2026, 2, 11, 1, 20, 0));
  await page.keyboard.press("d");
  await page.locator("#fxReflect").fill("Problem set 4 done");
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  const r = await page.evaluate(() => {
    const s = S.focusSessions[S.focusSessions.length - 1];
    const a = pvaActuals("2026-03-10").find((x) => x.kind === "plan");
    return { date: s.date, piece: a && [a.start, a.end], morning: pvaActuals("2026-03-11").map((x) => x.kind), unplanned: pvaSummary("2026-03-11").unplanned };
  });
  expect(r).toEqual({ date: "2026-03-10", piece: [1410, 1520], morning: ["carry"], unplanned: 0 });
  // the evening shows the block's time running past midnight
  await page.evaluate(() => {
    Habitus.router.go("planner");
    setPlanDate("2026-03-10");
    render();
  });
  await expect(page.locator(".tl-actual.runs-over .tm")).toContainText("11:30 PM–1:20 AM +1 day");
  // the morning shows it carried over from last night
  await page.evaluate(() => {
    setPlanDate("2026-03-11");
    render();
  });
  await expect(page.locator(".tl-actual.k-carry")).toContainText("from last night");
  await page.locator(".tl-actual.k-carry").first().click();
  expect(await page.evaluate(() => planDate())).toBe("2026-03-10");
  expect(errors).toEqual([]);
});
