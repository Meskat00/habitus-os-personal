/* global Habitus, S, dayKey, byId, blockModal, fxFormHTML, fxStartFrom, plSelect */
// Sub-items: written in the block form, shown on the timeline block and in its panel, ticked in Focus.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seed(page, items) {
  const t = new Date();
  t.setHours(10, 20, 0, 0);
  await page.clock.setFixedTime(t);
  await startLocal(page);
  await page.evaluate((items) => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      S.timelineBlocks.push(Object.assign({ id: "g", date: d, title: "GRE practice", start: 10 * 60, dur: 90, done: false, domain: "GRE", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] }, items ? { items } : {}));
    });
    Habitus.router.go("planner");
  }, items);
}

test("write sub-items in the block form, see them on the block, tick one in its panel", async ({ page }) => {
  const errors = watchErrors(page);
  await seed(page);
  await page.evaluate(() => blockModal(byId(S.timelineBlocks, "g")));
  const add = page.locator("#siEd .si-ed-in");
  await add.fill("Verbal set 1");
  await add.press("Enter");
  await expect(page.locator("#siEd .si-ed-row")).toHaveCount(1);
  await expect(page.locator("#modalRoot .modal")).toBeVisible(); // Enter added a row, it did not save
  await add.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "- Verbal set 2\n- Quant set");
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.locator("#siEd .si-ed-row")).toHaveCount(3);
  await page.locator('#modalRoot button[type="submit"]').click();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "g").items.map((x) => x.t))).toEqual(["Verbal set 1", "Verbal set 2", "Quant set"]);
  await expect(page.locator('.tl-block[data-bl="g"] .tl-si')).toHaveText(/0\/3/);
  await page.evaluate(() => plSelect("g"));
  const box = page.locator('.si-pl .si-box[data-i="0"]:visible').first();
  await box.click();
  await expect(page.locator('.tl-block[data-bl="g"] .tl-si')).toHaveText(/1\/3/);
  expect(errors).toEqual([]);
});

test("in Focus: number keys and clicks tick sub-items, and the last one offers to finish", async ({ page }, info) => {
  const errors = watchErrors(page);
  await seed(page, [{ t: "Verbal set 1", done: false }, { t: "Verbal set 2", done: false }, { t: "Quant set", done: false }]);
  await page.evaluate(() => {
    Habitus.router.go("focus");
    fxFormHTML(true);
    fxStartFrom({ what: "b:g", intent: "", len: "block" });
  });
  const card = page.locator("#fxSteps .si-fx");
  await expect(card).toBeVisible();
  await expect(card.locator(".si-n")).toHaveText("0 of 3");
  await page.keyboard.press("1");
  expect(await page.evaluate(() => byId(S.timelineBlocks, "g").items[0].done)).toBe(true);
  await expect(card.locator(".si-n")).toHaveText("1 of 3");
  await card.locator(".si-it:not(.is-done) .si-box").first().click();
  await expect(card.locator(".si-n")).toHaveText("2 of 3");
  if (info.project.name === "desktop") {
    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id)).toBe("fx");
    expect(await page.locator("#fxSteps").evaluate((el) => getComputedStyle(el).position)).toBe("absolute");
    await expect(page.locator("#fxSteps .si-box").first()).toBeVisible();
  }
  await page.keyboard.press("1");
  await expect(page.locator("#fxSteps .si-all")).toBeVisible();
  await expect(page.locator("#fxSteps .si-all [data-action=fx-done]")).toBeVisible();
  if (info.project.name === "phone") {
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw).toBeLessThanOrEqual(cw);
  }
  expect(errors).toEqual([]);
});
