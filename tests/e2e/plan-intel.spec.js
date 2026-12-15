/* global Habitus, S, dayKey, byId */
// v5.22 Planner intelligence: the energy band, breaks between deep blocks,
// re-fit with a ghost preview and Undo, and block templates.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function open(page, hh, mm) {
  const t = new Date();
  t.setHours(hh, mm, 0, 0);
  await page.clock.setFixedTime(t);
  await startLocal(page);
  await page.evaluate(() => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      const B = (id, title, start, dur, extra) =>
        S.timelineBlocks.push(Object.assign({ id, date: d, title, start, dur, done: false, domain: "General", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] }, extra || {}));
      B("b1", "GRE drill: electromagnetism", 8 * 60, 60, { domain: "GRE Physics" });
      B("b2", "Statement of purpose", 9 * 60, 90, { domain: "Applications" });
      B("b3", "CASTEP band structure run", 15 * 60, 90, { domain: "DFT / CASTEP" });
      for (let i = 1; i <= 8; i++) {
        const day = new Date();
        day.setDate(day.getDate() - i);
        const at = (h) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 0).getTime();
        S.focusSessions.push({ id: "m" + i, date: dayKey(day), minutes: 50, type: "Study", subject: "GRE", quality: 5, startedAt: at(9) });
        S.focusSessions.push({ id: "a" + i, date: dayKey(day), minutes: 50, type: "Research", subject: "DFT", quality: 2, startedAt: at(14) });
      }
    });
  });
}

test("the energy band and your best hours", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 7, 30);
  await page.evaluate(() => Habitus.router.go("planner"));
  await expect(page.locator(".tl-energy i")).toHaveCount(2);
  await expect(page.locator(".tl-energy i.e-peak")).toHaveAttribute("title", /focus quality 5\.0 of 5/);
  await expect(page.locator(".pi-peak")).toContainText("9:00 AM–10:00 AM");
  expect(errors).toEqual([]);
});

test("a break between back-to-back deep blocks is one press, with Undo", async ({ page }) => {
  await open(page, 7, 30);
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.locator('.tl-buf[data-id="b2"]').click();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b2").start)).toBe(9 * 60 + 10);
  await expect(page.locator(".tl-buf")).toHaveCount(0);
  await page.locator(".toast").getByRole("button", { name: "Undo" }).click();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b2").start)).toBe(9 * 60);
  // or added for you as you plan
  await page.locator('#plInsp input[data-action="pi-auto-buf"]').check();
  expect(await page.evaluate(() => [S.autoBuffer, byId(S.timelineBlocks, "b2").start])).toEqual([true, 9 * 60 + 10]);
});

test("re-fit the rest of today: a preview first, then Apply, then Undo", async ({ page }) => {
  await open(page, 11, 0);
  await page.evaluate(() => Habitus.router.go("today"));
  await page.locator('.td-notice [data-action="rp-open"]').click();
  await expect(page.locator(".pi-fit")).toBeVisible();
  await expect(page.locator(".tl-ghost.is-fit")).toHaveCount(3); // the rest of the day closes up behind them
  await expect(page.locator('.tl-block[data-bl="b1"]')).toHaveClass(/pi-mv/);
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b1").start)).toBe(8 * 60); // nothing moved yet
  await page.locator('.pi-fit [data-action="pi-fit-cancel"]').click();
  await expect(page.locator(".pi-fit")).toHaveCount(0);
  await page.locator("#plPlanBtn").click();
  await page.locator('#plPlanMenu [data-action="rp-open"]').click();
  await page.locator('.pi-fit [data-action="pi-fit-apply"]').click();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b1").start)).toBe(11 * 60);
  await page.locator(".toast").getByRole("button", { name: "Undo" }).last().click();
  expect(await page.evaluate(() => [byId(S.timelineBlocks, "b1").start, byId(S.timelineBlocks, "b2").start])).toEqual([8 * 60, 9 * 60]);
});

test("templates drop in with one press, and a block can become one", async ({ page }) => {
  await open(page, 7, 30);
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.locator('.pi-tpl-b[data-i="2"]').click(); // Paper reading, 45 min
  const b = await page.evaluate(() => S.timelineBlocks.find((x) => x.title === "Paper reading"));
  expect([b.dur, b.domain, b.start]).toEqual([45, "Reading", 10 * 60 + 30]);
  await expect(page.locator("#plInsp .pl-blk h3")).toHaveText("Paper reading");
  await page.keyboard.press("Escape"); // back to the day (on a phone, the sheet closes)
  await page.locator('[data-bl="b3"] .tt').click();
  await page.locator('#plInsp [data-action="pi-tpl-save"]').click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".pi-tpl-b").first()).toContainText("CASTEP band structure run");
});
