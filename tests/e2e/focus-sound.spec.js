/* global Habitus, Actions, S */
// Browsers start sound only after a click or key press in the page. The flip clock on the
// Focus page sits in its own frame that is never clicked, so the page has to start its sound.
// Each drop of the water clock is heard as it lands; while it is, the clock's own tick rests.
import { test, expect } from "@playwright/test";
import { startLocal } from "./helpers.js";

test.use({ launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ["--autoplay-policy=document-user-activation-required"] } });

test("in a session every drop is heard, and with the drip sound off the clock ticks instead", async ({ page }) => {
  await page.addInitScript(() => {
    window.__snd = 0;
    const o = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...a) {
      window.__snd++;
      return o.apply(this, a);
    };
  });
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("focus"));
  await page.locator(".fx-go").click();
  await expect(page.locator("#fxDrip")).toBeVisible();
  const clock = () => page.frames().find((f) => f.url().includes("bare=1"));
  await expect.poll(() => !!clock()).toBe(true);
  await expect.poll(() => clock().evaluate(() => (window.fcAudioState ? window.fcAudioState() : "loading"))).toBe("running");

  // drops are heard, about one a second; the clock stays quiet
  const top0 = await page.evaluate(() => window.__snd);
  const clk0 = await clock().evaluate(() => window.__snd);
  await page.waitForTimeout(3200);
  expect((await page.evaluate(() => window.__snd)) - top0).toBeGreaterThanOrEqual(4);
  expect(await clock().evaluate(() => window.__snd)).toBe(clk0);

  // drip sound off: the drops fall silently and the clock's tick comes back
  await page.evaluate(() => Actions["fx-drip-sound"]());
  expect(await page.evaluate(() => S.focusDripAudio)).toBe(false);
  const top1 = await page.evaluate(() => window.__snd);
  const clk1 = await clock().evaluate(() => window.__snd);
  await page.waitForTimeout(3200);
  expect(await page.evaluate(() => window.__snd)).toBe(top1);
  expect((await clock().evaluate(() => window.__snd)) - clk1).toBeGreaterThanOrEqual(2);
});
