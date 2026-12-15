/* global Habitus, S, dayKey, addDays, HOUR_H, FOCUS, byId, route, plSelect */
// v5.21 Planner: each block once, the inspector, drag to create / move / resize /
// copy, keys on a selected block, tasks onto the timeline, icons, week and month.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function openPlanner(page) {
  const t = new Date();
  t.setHours(10, 20, 0, 0);
  await page.clock.setFixedTime(t);
  await startLocal(page);
  await page.evaluate(() => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      const B = (id, title, start, dur, extra) =>
        S.timelineBlocks.push(Object.assign({ id, date: d, title, start, dur, done: false, domain: "General", taskId: null, projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] }, extra || {}));
      B("b1", "GRE drill: electromagnetism", 11 * 60, 60, { domain: "Study" });
      B("b2", "CASTEP band structure run", 13 * 60, 90, { domain: "Research" });
      S.tasks.push({ id: "t1", title: "Email Prof. Rahman about spin qubits", priority: "high", due: d, done: false, doneDate: "", createdAt: d, estimated: "30m" });
      S.grad.programs.push({ id: "g1", school: "UC Berkeley", name: "PhD Physics", deadline: dayKey(addDays(new Date(), 2)), status: "preparing", docs: {} });
    });
    Habitus.router.go("planner");
  });
  await expect(page.locator("#tl")).toBeVisible();
}
/* the page position of a time on the day timeline */
async function yAt(page, minutes) {
  return page.evaluate((m) => {
    const tl = document.getElementById("tl");
    const r = tl.getBoundingClientRect();
    return r.top + tl.clientTop + (m / 60) * HOUR_H - tl.scrollTop;
  }, minutes);
}
async function scrollTo(page, minutes) {
  // the Planner opens scrolled to now; let that settle before scrolling elsewhere
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(300);
  await page.evaluate((m) => {
    document.getElementById("tl").scrollTop = (m / 60) * HOUR_H;
  }, minutes);
}

test("each block shows once in Day view, and the inspector follows the selection", async ({ page }) => {
  const errors = watchErrors(page);
  await openPlanner(page);
  await expect(page.locator('[data-bl="b1"]')).toHaveCount(1);
  await expect(page.locator("#execChecklist")).toHaveCount(0);
  await expect(page.locator('#plInsp [data-action="pl-tab"][data-v="day"]')).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#plInsp .ga-plan-note")).toContainText("UC Berkeley");
  // icons follow the domain
  await expect(page.locator('[data-bl="b2"] .pl-ico')).toHaveCount(1);
  await page.locator('[data-bl="b2"] .tt').click();
  await expect(page.locator("#plInsp h3")).toHaveText("CASTEP band structure run");
  await expect(page.locator('#plInsp [data-action="pl-icon"][data-v="atom"]')).toHaveAttribute("aria-checked", "true");
  await page.locator('#plInsp [data-action="pl-icon"][data-v="code"]').click();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b2").icon)).toBe("code");
  await expect(page.locator('#plInsp [data-action="pl-icon"][data-v="code"]')).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#plInsp .pl-blk")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("drag on empty time to create a block, title typed in place", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "mouse drag on the desktop timeline");
  await openPlanner(page);
  await scrollTo(page, 13 * 60);
  const box = await page.locator("#tl").boundingBox();
  const x = box.x + 120;
  await page.mouse.move(x, (await yAt(page, 15 * 60)) + 3);
  await page.mouse.down();
  await page.mouse.move(x, (await yAt(page, 15 * 60 + 50)) + 3, { steps: 6 });
  await page.mouse.move(x, (await yAt(page, 16 * 60 + 30)) + 3, { steps: 6 });
  await page.mouse.up();
  const input = page.locator(".tl-new input");
  await expect(input).toBeFocused();
  await input.fill("Write the SOP introduction");
  await input.press("Enter");
  const b = await page.evaluate(() => S.timelineBlocks.find((x) => x.title === "Write the SOP introduction"));
  expect([b.start, b.dur]).toEqual([15 * 60, 90]);
  await expect(page.locator("#plInsp h3")).toHaveText("Write the SOP introduction");
});

test("drag a block to move it, its edge to resize, Alt-drag to copy", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "mouse drag on the desktop timeline");
  await openPlanner(page);
  await scrollTo(page, 10 * 60);
  const blk = page.locator('[data-bl="b1"]');
  let bb = await blk.boundingBox();
  await page.mouse.move(bb.x + 40, bb.y + 12);
  await page.mouse.down();
  await page.mouse.move(bb.x + 40, bb.y + 12 + (await page.evaluate(() => HOUR_H)), { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b1").start)).toBe(12 * 60);
  // resize: the bottom edge, 30 minutes longer
  const edge = page.locator('[data-bl="b1"] .tl-resize');
  bb = await edge.boundingBox();
  const half = await page.evaluate(() => HOUR_H / 2);
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2 + half, { steps: 6 });
  await page.mouse.up();
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b1").dur)).toBe(90);
  // Alt-drag copies
  bb = await page.locator('[data-bl="b1"]').boundingBox();
  await page.keyboard.down("Alt");
  await page.mouse.move(bb.x + 40, bb.y + 12);
  await page.mouse.down();
  await page.mouse.move(bb.x + 40, bb.y + 12 - 2 * half, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.up("Alt");
  const copies = await page.evaluate(() => S.timelineBlocks.filter((x) => x.title === "GRE drill: electromagnetism").map((x) => x.start).sort((a, b) => a - b));
  expect(copies).toEqual([11 * 60, 12 * 60]);
});

test("keys on a selected block: arrows nudge, Delete with Undo, Enter edits; focus only when chosen", async ({ page }) => {
  await openPlanner(page);
  await page.locator('[data-bl="b1"] .tt').click();
  await expect(page.locator("#plInsp h3")).toHaveText("GRE drill: electromagnetism");
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b1").start)).toBe(11 * 60 + 15);
  await page.keyboard.press("Shift+ArrowUp");
  expect(await page.evaluate(() => byId(S.timelineBlocks, "b1").start)).toBe(10 * 60 + 15);
  await page.keyboard.press("Delete");
  await expect(page.locator('[data-bl="b1"]')).toHaveCount(0);
  await page.locator(".toast").getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('[data-bl="b1"]')).toHaveCount(1);
  await page.locator('[data-bl="b1"] .tt').click();
  await expect(page.locator("#plInsp h3")).toHaveText("GRE drill: electromagnetism");
  // a click on a planned block shows it; nothing pushes you into a session
  expect(await page.evaluate(() => [route, !!FOCUS])).toEqual(["planner", false]);
  await expect(page.locator(".pl-blk .btn-primary")).toHaveCount(0);
  await page.evaluate(() => document.querySelector('[data-bl="b1"]').focus());
  await page.keyboard.press("Enter");
  await expect(page.locator("#modalRoot .modal")).toBeVisible();
  expect(await page.evaluate(() => [route, !!FOCUS])).toEqual(["planner", false]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  await page.evaluate(() => plSelect("b1"));
  await page.locator('.pl-blk [data-action="f-start-block"]:visible').first().click();
  await expect(page.locator("#fx")).toBeVisible();
  expect(await page.evaluate(() => FOCUS.link.blockId)).toBe("b1");
  await expect(page.locator(".fx-task")).toHaveText("GRE drill: electromagnetism");
});

test("a task goes onto the plan from the inspector, by drag or by its Plan button", async ({ page }, info) => {
  await openPlanner(page);
  const row = page.locator('.pl-task[data-task="t1"]');
  await expect(row).toBeVisible();
  if (info.project.name !== "phone") {
    await scrollTo(page, 14 * 60);
    const box = await page.locator("#tl").boundingBox();
    const y = await yAt(page, 15 * 60);
    await row.dragTo(page.locator("#tl"), { targetPosition: { x: 120, y: y - box.y + 4 } });
  } else await row.getByRole("button", { name: /Add to the plan/ }).click();
  const b = await page.evaluate(() => S.timelineBlocks.find((x) => x.taskId === "t1"));
  expect(b.dur).toBe(30);
  if (info.project.name !== "phone") expect(b.start).toBe(15 * 60);
  await expect(page.locator('.pl-task[data-task="t1"]')).toHaveCount(0);
});

test("week view: real times, deadlines on top, capacity, and drag to another day", async ({ page }, info) => {
  await openPlanner(page);
  await page.locator('[data-action="pl-mode"][data-v="week"]').click();
  const today = await page.evaluate(() => dayKey());
  const col = page.locator(`.wk-col[data-d="${today}"]`);
  await expect(col.locator(".wk-b")).toHaveCount(2);
  await expect(col.locator(".wk-capt")).toHaveText("2.5/8 h");
  const tops = await col.locator(".wk-b").evaluateAll((els) => els.map((e) => parseFloat(e.style.top)));
  expect(tops[1] - tops[0]).toBeCloseTo(2 * 34, 0); // 11:00 and 13:00 at 34 px an hour
  const due = await page.evaluate(() => dayKey(addDays(new Date(), 2)));
  if (await page.locator(`.wk-col[data-d="${due}"]`).count()) await expect(page.locator(`.wk-col[data-d="${due}"] .wk-mark`)).toContainText("UC Berkeley");
  if (info.project.name === "phone") return;
  const next = await page.evaluate(() => dayKey(addDays(new Date(), 1)));
  const target = page.locator(`.wk-col[data-d="${next}"] .wk-body`);
  if (!(await target.count())) return; // Sunday: tomorrow is next week
  const src = await col.locator('[data-wb="b1"]').boundingBox();
  const dst = await target.boundingBox();
  await page.mouse.move(src.x + 20, src.y + 6);
  await page.mouse.down();
  await page.mouse.move(dst.x + 30, src.y + 6, { steps: 10 });
  await page.mouse.up();
  expect(await page.evaluate(() => [byId(S.timelineBlocks, "b1").date, byId(S.timelineBlocks, "b1").start])).toEqual([next, 11 * 60]);
});

test("month view shows how full each day is; a day opens it", async ({ page }) => {
  await openPlanner(page);
  await page.locator('[data-action="pl-mode"][data-v="month"]').click();
  const today = await page.evaluate(() => dayKey());
  const cell = page.locator(`.mo-d[data-v="${today}"]`);
  await expect(cell).toHaveClass(/is-today/);
  await expect(cell.locator(".mo-h")).toHaveText("2h 30m");
  expect(await cell.evaluate((el) => el.style.getPropertyValue("--fill"))).toBe("31%");
  await cell.click();
  await expect(page.locator('[data-action="pl-mode"][data-v="day"]')).toHaveClass(/sel/);
  await expect(page.locator("#tl")).toBeVisible();
});

test("on a phone a block opens the inspector as a sheet, and nothing scrolls sideways", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await openPlanner(page);
  await page.locator('[data-bl="b2"] .tt').click();
  await expect(page.locator("#plSheet .pl-sheet")).toBeVisible();
  await expect(page.locator("#plSheet .pl-sheet h3")).toHaveText("CASTEP band structure run");
  await page.locator("#plSheet .pl-sheet .pl-x").click();
  await expect(page.locator("#plSheet .pl-sheet")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.locator('[data-action="pl-mode"][data-v="week"]').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("on a phone, hold on empty time, then drag down to draw a block", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "touch");
  await openPlanner(page);
  await scrollTo(page, 14 * 60);
  const box = await page.locator("#tl").boundingBox();
  const x = box.x + 90,
    y1 = (await yAt(page, 15 * 60)) + 4,
    y2 = (await yAt(page, 16 * 60)) + 4;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await touch("touchStart", y1);
  await page.waitForTimeout(600); // hold still: it is not a scroll
  for (let i = 1; i <= 6; i++) await touch("touchMove", y1 + ((y2 - y1) * i) / 6);
  await touch("touchEnd", y2);
  const input = page.locator(".tl-new input");
  await expect(input).toBeVisible();
  await input.fill("Problem set 7");
  await input.press("Enter");
  const b = await page.evaluate(() => S.timelineBlocks.find((x) => x.title === "Problem set 7"));
  expect(b.start).toBe(15 * 60);
  expect(b.dur).toBeGreaterThanOrEqual(45); // about the hour the finger drew, snapped to 15 minutes
  expect(b.dur).toBeLessThanOrEqual(75);
});

test("on a phone, a quick swipe on the timeline scrolls and draws nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "touch");
  await openPlanner(page);
  await scrollTo(page, 14 * 60);
  const box = await page.locator("#tl").boundingBox();
  const x = box.x + 90,
    y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, yy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: yy }] });
  await touch("touchStart", y);
  for (let i = 1; i <= 6; i++) await touch("touchMove", y - i * 20);
  await touch("touchEnd", y - 120);
  await page.waitForTimeout(600);
  await expect(page.locator(".tl-new")).toHaveCount(0);
});
