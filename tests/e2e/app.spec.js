/* global Habitus, goalModal -- these run inside the page, where the app defines them */
import { test, expect } from "@playwright/test";
import { isolate, startLocal, watchErrors } from "./helpers.js";

test("cloud mode asks the owner to sign in first", async ({ page }) => {
  const errors = watchErrors(page);
  await isolate(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
  await expect(page.locator("#appShell")).toBeHidden();
  expect(errors.filter((e) => e.startsWith("CSP") || e.startsWith("pageerror"))).toEqual([]);
});

test("local mode: smart quick add keeps the task after a reload", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  const input = page.locator("#quickAdd input");
  await input.fill("Call the lab tomorrow !high");
  await expect(page.locator("#quickAddHint")).toContainText("high priority");
  await input.press("Enter");
  await expect(page.locator(".toast", { hasText: "Task added" })).toBeVisible();
  await page.waitForTimeout(800); // the app saves shortly after a change
  await page.reload();
  await page.locator("#appShell").waitFor({ state: "visible" });
  await page.keyboard.press("g");
  await page.keyboard.press("k");
  await expect(page.locator("#view")).toContainText("Call the lab");
  const due = await page.evaluate(() => Habitus.store.state().tasks.find((t) => t.title === "Call the lab"));
  expect(due.priority).toBe("high");
  expect(errors).toEqual([]);
});

test("habits page shows the year map", async ({ page }) => {
  await startLocal(page);
  await page.evaluate(() => {
    const S = Habitus.store.state();
    Habitus.store.commit("test-habit", () => {
      S.habits.push({ id: "h-test", name: "Read", icon: "📖", history: { [new Date().toISOString().slice(0, 10)]: true } });
    });
  });
  await page.evaluate(() => Habitus.router.go("habits"));
  await expect(page.locator(".hy-card")).toBeVisible();
  await expect(page.locator(".hy-grid .hy-c")).toHaveCount(53 * 7);
  await page.locator("#hySel").selectOption("h-test");
  await expect(page.locator(".hy-card")).toContainText("Best streak");
});

test("keyboard shortcuts open the list and move between pages", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "no hardware keyboard on the phone profile");
  await startLocal(page);
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("?");
  await expect(page.getByText("Keyboard shortcuts")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("g");
  await page.keyboard.press("h");
  await expect(page.locator("#view")).toContainText("Habit");
});

test("progress sliders update their label without inline handlers", async ({ page }) => {
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("goals"));
  await page.evaluate(() => goalModal());
  const slider = page.locator("#mGoal");
  await slider.fill("70");
  await slider.dispatchEvent("input");
  await expect(page.locator("#gOut")).toHaveText("70%");
});

test("settings: reminders and calendar export", async ({ page }) => {
  await startLocal(page);
  await page.evaluate(() => {
    const S = Habitus.store.state();
    const d = new Date();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    Habitus.store.commit("test-task", () => {
      S.tasks.push({ id: "t-ics", title: "Send report", due: key, priority: "high", done: false });
    });
  });
  await page.evaluate(() => Habitus.router.go("settings"));
  const card = page.locator("#setAnchor-premium");
  await expect(card).toBeVisible();
  await card.locator("#remLead").selectOption("10");
  expect(await page.evaluate(() => localStorage.getItem("habitus-reminders"))).toBe("10");
  const [download] = await Promise.all([page.waitForEvent("download"), card.getByRole("button", { name: /Export calendar/ }).click()]);
  expect(download.suggestedFilename()).toMatch(/^habitus-calendar-\d{4}-\d{2}-\d{2}\.ics$/);
  const path = await download.path();
  const text = (await import("node:fs")).readFileSync(path, "utf8");
  expect(text).toContain("SUMMARY:Task: Send report");
});

test("offline page works under its policy", async ({ page }) => {
  const errors = watchErrors(page);
  await isolate(page);
  await page.goto("/offline.html");
  await expect(page.locator("#retry")).toBeVisible();
  expect(errors).toEqual([]);
});

test("pages fit the screen without sideways scrolling", async ({ page }) => {
  await startLocal(page);
  for (const r of ["today", "habits", "tasks", "planner", "settings"]) {
    await page.evaluate((x) => Habitus.router.go(x), r);
    await page.waitForTimeout(200);
    const [layout, screenW, scrollW] = await page.evaluate(() => [innerWidth, screen.width, document.documentElement.scrollWidth]);
    expect(layout, `${r}: layout width`).toBeLessThanOrEqual(Math.max(screenW, 1280));
    expect(scrollW, `${r}: page scrolls sideways`).toBeLessThanOrEqual(layout + 1);
  }
});
