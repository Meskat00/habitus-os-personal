/* global Habitus, goalModal -- these run inside the page, where the app defines them */
import { test, expect } from "@playwright/test";
import { isolate, startLocal, watchErrors } from "./helpers.js";

test("cloud mode asks the owner to sign in first", async ({ page }) => {
  const errors = watchErrors(page);
  await isolate(page);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /Continue with Google/i }),
  ).toBeVisible();
  await expect(page.locator("#appShell")).toBeHidden();
  expect(
    errors.filter((e) => e.startsWith("CSP") || e.startsWith("pageerror")),
  ).toEqual([]);
});

test("local mode: smart quick add keeps the task after a reload", async ({
  page,
}) => {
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
  // keys work once loading has finished; the top-bar clock starts then
  await expect(page.locator("#clock")).not.toHaveText("--:--");
  await page.keyboard.press("g");
  await page.keyboard.press("k");
  await expect(page.locator("#view")).toContainText("Call the lab");
  const due = await page.evaluate(() =>
    Habitus.store.state().tasks.find((t) => t.title === "Call the lab"),
  );
  expect(due.priority).toBe("high");
  expect(errors).toEqual([]);
});

test("habits page shows the year map", async ({ page }) => {
  await startLocal(page);
  await page.evaluate(() => {
    const S = Habitus.store.state();
    Habitus.store.commit("test-habit", () => {
      S.habits.push({
        id: "h-test",
        name: "Read",
        icon: "📖",
        history: { [new Date().toISOString().slice(0, 10)]: true },
      });
    });
  });
  await page.evaluate(() => Habitus.router.go("habits"));
  await expect(page.locator(".hy-card")).toBeVisible();
  await expect(page.locator(".hy-grid .hy-c")).toHaveCount(53 * 7);
  await page.locator("#hySel").selectOption("h-test");
  await expect(page.locator(".hy-card")).toContainText("Best streak");
});

test("keyboard shortcuts open the list and move between pages", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "phone",
    "no hardware keyboard on the phone profile",
  );
  await startLocal(page);
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("?");
  await expect(page.getByText("Keyboard shortcuts")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("g");
  await page.keyboard.press("h");
  await expect(page.locator("#view")).toContainText("Habit");
});

test("progress sliders update their label without inline handlers", async ({
  page,
}) => {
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
      S.tasks.push({
        id: "t-ics",
        title: "Send report",
        due: key,
        priority: "high",
        done: false,
      });
    });
  });
  await page.evaluate(() => Habitus.router.go("settings"));
  const card = page.locator("#setAnchor-premium");
  await expect(card).toBeVisible();
  await card.locator("#remLead").selectOption("10");
  expect(
    await page.evaluate(() => localStorage.getItem("habitus-reminders")),
  ).toBe("10");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: /Export calendar/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^habitus-calendar-\d{4}-\d{2}-\d{2}\.ics$/,
  );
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
  for (const r of [
    "today",
    "habits",
    "tasks",
    "planner",
    "reading",
    "settings",
  ]) {
    await page.evaluate((x) => Habitus.router.go(x), r);
    await page.waitForTimeout(200);
    const [layout, screenW, scrollW] = await page.evaluate(() => [
      innerWidth,
      screen.width,
      document.documentElement.scrollWidth,
    ]);
    expect(layout, `${r}: layout width`).toBeLessThanOrEqual(
      Math.max(screenW, 1280),
    );
    expect(scrollW, `${r}: page scrolls sideways`).toBeLessThanOrEqual(
      layout + 1,
    );
  }
});

// Open the immersive clock in a mode, optionally during a focus session, then reload.
async function reloadWithImmersive(page, mode, withFocus) {
  await startLocal(page);
  await page.evaluate(
    ([mode, withFocus]) => {
      /* global S, startFocusSession, fcFullOpen */
      S.clock.keepImmersive = true; // headless Chrome leaves native fullscreen at once
      if (withFocus) startFocusSession("Focus", "Thesis chapter", 25, {});
      fcFullOpen(mode);
    },
    [mode, withFocus],
  );
  await expect(page.locator("#fcFull")).toBeVisible();
  await page.waitForTimeout(1500); // timers are saved shortly after a change
  await page.reload();
  const box = page.locator("#modalRoot .modal");
  await expect(box).toBeVisible();
  return box;
}

test("reload with only the clock open: the box offers just reopen or dismiss", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const box = await reloadWithImmersive(page, "clock", false);
  await expect(box.locator("h2")).toHaveText("Clock panel was open");
  await expect(box).not.toContainText(/save as interrupted/i);
  await expect(box.locator('button[type="submit"]')).toHaveCount(0);
  await expect(box.locator(".modal-foot button")).toHaveText(["Decide later"]);
  await box.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(1200);
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("reload during a focus countdown: the session can be resumed, saved or discarded", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const box = await reloadWithImmersive(page, "countdown", true);
  await expect(box.locator("h2")).toHaveText("Unfinished timers");
  await expect(box).toContainText("Thesis chapter");
  for (const name of [
    "Resume",
    "Save as interrupted",
    "Discard",
    "Reopen panel",
    "Dismiss",
  ]) {
    await expect(box.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await box.getByRole("button", { name: "Save as interrupted" }).click();
  await expect(box.locator("h2")).toHaveText("Clock panel was open");
  await box.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  const saved = await page.evaluate(() =>
    S.focusSessions
      .filter((x) => x.status === "interrupted")
      .map((x) => x.subject),
  );
  expect(saved).toEqual(["Thesis chapter"]);
  expect(errors).toEqual([]);
});

test("reload during a focus countdown: Resume carries on the same session", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const box = await reloadWithImmersive(page, "countdown", true);
  const id = await page.evaluate(() =>
    DB.getMeta("focus").then((f) => f.id),
  ); /* global DB */
  await box.getByRole("button", { name: "Resume", exact: true }).click();
  const f = await page.evaluate(() => ({
    id: FOCUS && FOCUS.id,
    subject: FOCUS && FOCUS.subject,
    left: FOCUS && FOCUS.left,
  })); /* global FOCUS */
  expect(f.id).toBe(id);
  expect(f.subject).toBe("Thesis chapter");
  expect(f.left).toBeGreaterThan(24 * 60);
  expect(errors).toEqual([]);
});

test("the scientific calculator opens inside Habitus", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() =>
    document.querySelectorAll(".toast").forEach((t) => t.remove()),
  );
  await page.locator(".topbar #toolsBtn").click();
  await page.locator('[role="menu"] [data-action="calc-open"]').click();
  const frame = page.locator(
    '#fcOverlay iframe[title="Scientific calculator"]',
  );
  await expect(frame).toBeVisible();
  await expect
    .poll(() =>
      page
        .frame({ url: /calculator\/index\.html/ })
        ?.evaluate(() => (document.body ? document.body.children.length : 0)),
    )
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  expect(errors.filter((e) => !/worker/i.test(e))).toEqual([]);
});
