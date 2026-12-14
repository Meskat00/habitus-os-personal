/* global Habitus, VLAB */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const fits = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth <=
      1,
  );
/* how much of the canvas is not the background */
const inked = (page) =>
  page.evaluate(() => {
    const c = document.getElementById("vlCanvas"),
      d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 16)
      if (d[i] > 40 || d[i + 1] > 40 || d[i + 2] > 40) n++;
    return n / (d.length / 16);
  });

test("every instrument draws, and the physics shows in the readouts", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("visual"));
  await expect(page.locator("#view h1")).toHaveText("Visual Lab");
  await expect(page.locator("#vlCanvas")).toBeVisible();
  await expect(page.locator(".vl-eq .katex").first()).toBeVisible();

  // Bloch: H takes |0> to |+>, so P(0) = 0.5
  await page.locator('[data-action="vl-act"][data-v="H"]').click();
  await expect(page.locator("#vlRead")).toContainText("0.5000");
  expect(await inked(page)).toBeGreaterThan(0.01);

  for (const id of ["circuit", "wavefunction", "bands", "waves"]) {
    await page.locator(`.vl-tabs [data-route="visual/${id}"]`).click();
    await expect(page.locator(".vl-tabs [aria-selected='true']")).toHaveText(
      await page.evaluate((i) => VLAB.INSTR[i].name, id),
    );
    await page.waitForTimeout(150);
    expect(await inked(page), id).toBeGreaterThan(0.01);
  }

  // circuit: a Bell pair has two outcomes of one half each
  await page.locator('.vl-tabs [data-route="visual/circuit"]').click();
  await page.locator('[data-action="vl-act"][data-v="Bell"]').click();
  await expect(page.locator("#vlRead")).toContainText("|00⟩");
  await expect(page.locator("#vlRead")).toContainText("|11⟩");
  await expect(page.locator("#vlRead")).toContainText("p 0.5000");
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("recording: preview runs keyframes and Record makes a WebM", async ({
  page,
}, info) => {
  test.skip(info.project.name.includes("phone"), "desktop is enough");
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("visual/bloch"));
  await page.locator('[data-action="vl-rec"]').click();
  await expect(page.locator("#vlRec")).toBeVisible();
  await expect(page.locator(".vl-key")).toHaveCount(3);
  await page.locator('[data-action="vl-rec-set"][data-v="9:16"]').click();
  const ratio = await page.evaluate(() => {
    const c = document.getElementById("vlRecCv");
    return c.width / c.height;
  });
  expect(ratio).toBeCloseTo(9 / 16, 3);
  await page.locator('[data-action="vl-rec-set"][data-v="16:9"]').click();
  await page.locator("#vlRecDur").fill("2");
  await page.locator("#vlRecDur").dispatchEvent("change");
  await page.locator('[data-action="vl-rec-go"]').click();
  await expect(page.locator("#vlRecBadge")).toContainText("REC");
  await expect(page.locator("#vlRecOut a")).toBeVisible({ timeout: 8000 });
  const href = await page.locator("#vlRecOut a").getAttribute("href");
  expect(href).toMatch(/^blob:/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#vlRec")).toHaveCount(0);
  expect(errors).toEqual([]);
});
