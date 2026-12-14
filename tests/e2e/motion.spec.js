/* global Habitus, S, dayKey, Actions, taskModal */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

test("the planner's view pill glides, and turns off with reduced motion", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("planner"));
  await page.locator('[data-action="pl-mode"][data-v="week"]').click();
  await expect(page.locator(".seg-ind")).toHaveCount(1);
  await expect(page.locator(".seg-ind")).toHaveCount(0); // gone once it lands
  await expect(
    page.locator('[data-action="pl-mode"][data-v="week"]'),
  ).toHaveClass(/sel/);

  await page.evaluate(() => {
    document.documentElement.dataset.motionEffective = "reduced";
  });
  await page.locator('[data-action="pl-mode"][data-v="day"]').click();
  await page.waitForTimeout(60);
  expect(await page.locator(".seg-ind").count()).toBe(0);
  expect(errors).toEqual([]);
});

test("a new task grows in and a deleted one collapses before it goes", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("tasks"));
  await page.keyboard.press("q");
  await page.locator("#qaInput").fill("Read Griffiths ch. 4 today");
  await page.locator("#qaInput").press("Enter");
  const id = await page.evaluate(
    () => S.tasks.find((t) => t.title === "Read Griffiths ch. 4").id,
  );
  const row = page
    .locator(`#taskList [data-action="toggle-task"][data-id="${id}"]`)
    .locator("xpath=ancestor::div[contains(@class,'row-item')][1]");
  await expect(row).toHaveClass(/row-in/);

  await page.evaluate((tid) => Actions["del-task"](null, { id: tid }), id);
  await expect(row).toHaveClass(/row-out/);
  await expect(
    page.locator(`#taskList [data-action="toggle-task"][data-id="${id}"]`),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      (tid) => S.trash.some((t) => t.item && t.item.id === tid),
      id,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("phone dialogs are sheets you can drag down to close", async ({
  page,
}, info) => {
  test.skip(!info.project.name.includes("phone"), "phone only");
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => {
    Habitus.router.go("today");
    taskModal();
  });
  const modal = page.locator("#modalRoot .modal");
  await expect(modal).toBeVisible();
  await page.waitForTimeout(400);
  const box = await modal.boundingBox();
  const vh = page.viewportSize().height;
  expect(Math.abs(box.y + box.height - vh)).toBeLessThan(2); // sits on the bottom edge
  const head = await page.locator("#modalRoot .modal-head").boundingBox();
  await page.mouse.move(head.x + 40, head.y + 12);
  await page.mouse.down();
  await page.mouse.move(head.x + 40, head.y + 80, { steps: 4 });
  await page.mouse.move(head.x + 40, head.y + 180, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  expect(
    await page.evaluate(() => S.tasks.filter((t) => t.due === dayKey()).length),
  ).toBe(0);
  expect(errors).toEqual([]);
});
