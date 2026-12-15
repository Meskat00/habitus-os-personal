/* global Habitus, S, dayKey, byId, FOCUS, applyMotion, FC_BREAK */
// v5.20 Focus: two presses to start, three buttons while it runs, a short close-out
// that lands on the plan block, overtime with +10 min, and reduced motion.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function openAt(page, hh, mm) {
  const t = new Date();
  t.setHours(hh, mm, 0, 0);
  await page.clock.setFixedTime(t);
  await startLocal(page);
  await page.evaluate(() => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      S.tasks.push({ id: "t1", title: "Statement of purpose: Berkeley paragraph", priority: "high", due: d, done: false, doneDate: "", createdAt: d, steps: [{ t: "Reread the Berkeley prompt", done: false }] });
      S.timelineBlocks.push({ id: "b2", date: d, title: "Statement of purpose: Berkeley paragraph", start: 9 * 60 + 30, dur: 90, done: false, domain: "Applications", taskId: "t1", projectId: null, intention: "", buffer: false, status: "planned", actualStart: null, actualEnd: null, varianceReason: "", outcome: "", sessionIds: [] });
    });
    Habitus.router.go("today");
  });
}

test("from any page a session starts in two presses: F, then Enter", async ({ page }) => {
  const errors = watchErrors(page);
  await openAt(page, 10, 20);
  await page.keyboard.press("f");
  const sheet = page.locator("#modalRoot .modal");
  await expect(sheet.locator("#fxWhat")).toHaveValue("b:b2"); // filled in from the Now card
  await expect(sheet.locator("#fxIntent")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#fx")).toBeVisible();
  expect(await page.evaluate(() => FOCUS.link.blockId)).toBe("b2");
  // three buttons and one menu
  await expect(page.locator(".fx-bar button")).toHaveCount(3);
  await expect(page.locator(".fx-top [data-menu]")).toHaveCount(1);
  // the flip clock shows only its digits
  const clock = page.frameLocator(".fx-clock");
  await expect(clock.locator("#clock")).toBeVisible();
  await expect(clock.locator("#ctrl")).toBeHidden();
  await expect(clock.locator("#top")).toBeHidden();
  await expect(page.locator(".fx-steps")).toContainText("Reread the Berkeley prompt");
  expect(errors).toEqual([]);
});

test("Space, X and Q work while it runs; D closes out onto the plan block", async ({ page }) => {
  await openAt(page, 10, 20);
  await page.keyboard.press("f");
  await page.locator("#fxIntent").fill("Paragraph two is done");
  await page.keyboard.press("Enter");
  await expect(page.locator(".fx-intent")).toContainText("Paragraph two is done");

  await page.keyboard.press(" ");
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "paused");
  await page.keyboard.press(" ");
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "running");
  // a late "paused" echo from the embedded clock does not undo the resume
  await page.evaluate(() => {
    const fr = document.querySelector(".fx-clock");
    window.dispatchEvent(new MessageEvent("message", { data: { type: "habitus-clock", event: "focus-paused", phase: "focus" }, source: fr.contentWindow, origin: location.origin }));
  });
  await page.waitForTimeout(300);
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "running");

  await page.keyboard.press("x");
  await expect(page.locator("#fDistN2")).toHaveText("1");
  await expect(page.locator("#fxParkIn")).toBeFocused();
  await page.locator("#fxParkIn").fill("Look up the Berkeley fee waiver rules");
  await page.locator("#fxParkIn").press("Enter");
  expect(await page.evaluate(() => S.tasks.some((x) => x.title === "Look up the Berkeley fee waiver rules" && x.due === ""))).toBe(true);
  await expect(page.locator("#fxPark")).toBeHidden();

  await page.keyboard.press("q");
  await expect(page.locator("#fxPark")).toBeVisible();
  await page.locator("#fxParkIn").press("Escape");
  await expect(page.locator("#fxPark")).toBeHidden();

  await page.keyboard.press("d");
  const box = page.locator("#modalRoot .modal");
  await expect(box.locator(".fx-total")).toBeVisible();
  await expect(box.locator("#mSBlock")).toHaveValue("b2");
  await box.locator('.fx-q[data-q="5"]').click();
  await page.locator("#fxReflect").fill("Drafted it");
  await page.locator("#fxReflect").press("Enter");
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  const s = await page.evaluate(() => S.focusSessions[S.focusSessions.length - 1]);
  expect(s.quality).toBe(5);
  expect(s.outcome).toBe("Drafted it");
  expect(s.intention).toBe("Paragraph two is done");
  expect(s.distractions).toBe(1);
  expect(await page.evaluate((id) => byId(S.timelineBlocks, "b2").sessionIds.includes(id), s.id)).toBe(true);
});

test("overtime counts on, and 10 more minutes is one press", async ({ page }) => {
  await openAt(page, 10, 20);
  await page.keyboard.press("f");
  await page.keyboard.press("Enter");
  await expect(page.locator("#fx")).toBeVisible();
  await page.evaluate(() => {
    S.clock.overtime = true;
    FOCUS.endsAt = Date.now() - 2000 - FOCUS.pausedTotal;
  });
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "overtime");
  await expect(page.locator("#fxOt")).toBeVisible();
  await page.locator("#fxTen").click();
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "running");
  expect(await page.evaluate(() => Math.round(FOCUS.left))).toBe(600);
});

test("Back leaves the session running; the Focus button brings it back", async ({ page }) => {
  await openAt(page, 10, 20);
  await page.keyboard.press("f");
  await page.keyboard.press("Enter");
  await expect(page.locator("#fx")).toBeVisible();
  await page.locator('[data-action="fx-back"]').click();
  await expect(page.locator("#fx")).toHaveCount(0);
  expect(await page.evaluate(() => !!FOCUS)).toBe(true);
  await page.keyboard.press("f");
  await expect(page.locator("#fx")).toBeVisible();
});

test("with reduced motion the clock does not flip and the ring does not animate", async ({ page }) => {
  await openAt(page, 10, 20);
  await page.evaluate(() => {
    S.motion = "reduced";
    applyMotion();
  });
  await page.keyboard.press("f");
  await page.keyboard.press("Enter");
  await expect(page.locator(".fx-clock")).toHaveAttribute("src", /still=1/);
  const dur = await page.locator("#fxRing").evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
  expect(dur).toBeLessThan(0.01);
});

test("on a phone the running screen fits without sideways scroll", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await openAt(page, 10, 20);
  await page.evaluate(() => Habitus.router.go("focus"));
  await page.locator(".fx-go").click();
  await expect(page.locator("#fx")).toBeVisible();
  for (const b of await page.locator(".fx-bar button").all()) await expect(b).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("Done saves the session and starts nothing: the break is offered, and only runs if you start it", async ({ page }) => {
  await openAt(page, 10, 20);
  await page.keyboard.press("f");
  await page.keyboard.press("Enter");
  await expect(page.locator("#fx")).toBeVisible();
  const frame = await page.locator(".fx-clock").elementHandle();
  // pause and resume happen in place: the clock is not reloaded
  await page.keyboard.press(" ");
  await expect(page.locator("#fx")).toHaveAttribute("data-state", "paused");
  await page.keyboard.press(" ");
  expect(await page.evaluate((el) => el.isConnected, frame)).toBe(true);
  await page.keyboard.press("d");
  await page.locator("#fxReflect").press("Enter");
  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [!!FOCUS, FC_BREAK.active, !!document.getElementById("fcOverlay")])).toEqual([false, false, false]);
  await expect(page.locator(".fx-offer")).toBeVisible();
  await page.keyboard.press("b");
  await expect(page.locator("#fxBreak")).toBeVisible();
  expect(await page.evaluate(() => FC_BREAK.active)).toBe(true);
  await page.locator('[data-action="fx-break-end"]').click();
  await expect(page.locator("#fxInline")).toBeVisible();
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => [!!FOCUS, FC_BREAK.active])).toEqual([false, false]);
});

test("the water clock fills as the session runs, and F makes the session full screen", async ({ page }, info) => {
  await openAt(page, 10, 20);
  await page.keyboard.press("f");
  await page.keyboard.press("Enter");
  await expect(page.locator("#fxDrip")).toBeVisible();
  await page.evaluate(() => {
    FOCUS.endsAt -= 600 * 1000;
  });
  await expect(page.locator("#fxWaterL")).toContainText(/^6\d\d of /);
  if (info.project.name === "phone") return;
  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id)).toBe("fx");
  // the water clock can be switched off from the menu
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.locator("#fx")).toBeVisible();
  await page.locator(".fx-top [data-menu]").click();
  await page.locator('[data-action="fx-water"]').click();
  await expect(page.locator("#fxDrip")).toHaveCount(0);
  expect(await page.evaluate(() => S.focusDrip)).toBe(false);
});
