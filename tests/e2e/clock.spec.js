/* global S, openClock */
import { test, expect } from "@playwright/test";
import { isolate, startLocal, watchErrors } from "./helpers.js";

test("full page clock has a Back button to Habitus", async ({ page }) => {
  const errors = watchErrors(page);
  await isolate(page);
  await page.goto("/clock.html");
  const back = page.locator("#bBack");
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute("href", "./index.html");
  await back.click();
  await expect(page).toHaveURL(/index\.html$/);
  expect(errors).toEqual([]);
});

test("timer Done stops early and saves the time so far", async ({ page }) => {
  const errors = watchErrors(page);
  await isolate(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    const now = Date.now();
    localStorage.setItem(
      "fc.st",
      JSON.stringify({
        mode: "timer",
        T: {
          dur: 600000,
          rem: 480000,
          endAt: now + 480000,
          running: true,
          done: false,
          t0: now - 120000,
          seg: now - 120000,
          segs: [],
        },
      }),
    );
  });
  await page.goto("/clock.html");
  const done = page.locator("#tDone");
  await expect(done).toBeVisible();
  await expect(done).toHaveText(/Done · 2 min/);
  await done.click();
  await expect(page.locator("#toast")).toContainText("Timer session saved");
  await expect(done).toBeHidden();
  const log = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("fc.log")),
  );
  const last = log.sessions[log.sessions.length - 1];
  expect(last.kind).toBe("timer");
  expect(Math.round(last.ms / 60000)).toBe(2);
  expect(errors).toEqual([]);
});

test("focus Done finishes the session as completed and starts the break", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await isolate(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    const now = Date.now();
    localStorage.setItem(
      "fc.st",
      JSON.stringify({
        mode: "focus",
        F: {
          phase: "focus",
          running: true,
          endAt: now + 900000,
          rem: 900000,
          n: 0,
          sid: "",
          cur: { t0: now - 600000, segs: [], sid: "", pg: 0 },
          seg: now - 600000,
        },
      }),
    );
  });
  await page.goto("/clock.html");
  const done = page.locator("#fDone");
  await expect(done).toBeVisible();
  await done.click();
  await expect(page.locator("#toast")).toContainText("Session saved · 10 min");
  const log = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("fc.log")),
  );
  const last = log.sessions[log.sessions.length - 1];
  expect(last.done).toBe(true);
  expect(Math.round(last.ms / 60000)).toBe(10);
  await expect(page.locator('#phases button[data-p="short"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(errors).toEqual([]);
});

test("inside Habitus the clock's Back closes it and Done logs the timer", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => {
    const now = Date.now();
    localStorage.setItem(
      "fc.st",
      JSON.stringify({
        mode: "timer",
        T: {
          dur: 1500000,
          rem: 1200000,
          endAt: now + 1200000,
          running: true,
          done: false,
          t0: now - 300000,
          seg: now - 300000,
          segs: [],
        },
      }),
    );
    openClock("timer");
  });
  const frame = page.frameLocator("#fcMyClock");
  await expect(frame.locator("#tDone")).toBeVisible();
  const before = await page.evaluate(() => S.focusSessions.length);
  await frame.locator("#tDone").click();
  await expect
    .poll(() => page.evaluate(() => S.focusSessions.length))
    .toBe(before + 1);
  const mins = await page.evaluate(
    () => S.focusSessions[S.focusSessions.length - 1].minutes,
  );
  expect(mins).toBe(5);
  await frame.locator("#bBack").click();
  await expect(page.locator("#fcOverlay")).toHaveCount(0);
  expect(errors).toEqual([]);
});
