/* global Habitus, S, dayKey */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const fits = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth <=
      1,
  );
const seed = (page) =>
  page.evaluate(() => {
    Habitus.store.commit("seed-places", () => {
      S.tasks.push({
        id: "pl1",
        title: "Draft the Berkeley statement",
        priority: "high",
        due: dayKey(),
        done: false,
        doneDate: "",
        createdAt: dayKey(),
      });
    });
    Habitus.router.go("today");
  });

test("six places, quick add to the Inbox, and keys", async ({ page }, info) => {
  test.skip(info.project.name.includes("phone"), "the phone uses the tab bar");
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date(2026, 2, 11, 10, 0)); // the Today page has its evening view after 5 PM
  await startLocal(page);
  await seed(page);

  const places = page.locator("#nav .nav-group");
  await expect(places).toHaveCount(6);
  await expect(page.locator("#nav .nav-group-head .txt")).toHaveText([
    "Plan",
    "Study",
    "Applications",
    "Create",
    "Reflect",
  ]);
  await expect(page.locator("#tabbar")).toBeHidden();

  // G then P opens Plan; only that place is expanded
  await page.locator("body").press("g");
  await page.locator("body").press("p");
  await expect(page.locator("#view h1")).toHaveText("Planner");
  await expect(page.locator("#nav .nav-group-head.open .txt")).toHaveText([
    "Plan",
  ]);

  // Q: quick add with no date lands in the Inbox
  await page.locator("body").press("q");
  await page.locator("#qaInput").fill("Read the Preskill notes");
  await expect(page.locator("#qaHint")).toHaveText("Goes to your Inbox");
  await page.locator("#qaInput").press("Enter");
  await expect(page.locator(".toast").last()).toContainText("Added to Inbox");
  await expect(page.locator('#nav [data-route="inbox"] .nav-badge')).toHaveText(
    "1",
  );

  await page.locator('#nav [data-route="inbox"]').click();
  await expect(page.locator("#view h1")).toHaveText("Inbox");
  await expect(page.locator("#ibList .ib-row")).toHaveCount(1);
  await page
    .locator('#ibList [data-action="ib-date"][data-v="tomorrow"]')
    .click();
  await expect(page.locator("#ibList .ib-row")).toHaveCount(0);
  await expect(
    page.locator('#nav [data-route="inbox"] .nav-badge'),
  ).toHaveCount(0);

  // G then R opens Reflect (Journal); G then T back to Today
  await page.locator("body").press("g");
  await page.locator("body").press("r");
  await expect(page.locator("#view h1")).toHaveText("Journal");
  await page.locator("body").press("g");
  await page.locator("body").press("t");
  await expect(page.locator(".one-thing")).toBeVisible();
  expect(errors).toEqual([]);
});

test("today's one thing: name it, start focus with F, live Focus button", async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date(2026, 2, 11, 10, 0)); // the Today page has its evening view after 5 PM
  await startLocal(page);
  await seed(page);

  const hero = page.locator(".one-thing");
  await hero.locator('[data-action="one-set"]').first().click();
  await page.locator("#otTask").selectOption("pl1");
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(hero.locator("h2")).toHaveText("Draft the Berkeley statement");
  await expect(hero.locator(".eyebrow")).toContainText("Today's one thing");
  const hl = await page.evaluate(() => S.highlights[dayKey()].taskId);
  expect(hl).toBe("pl1");
  // only one "today's one thing" on Today (the old highlight card is gone)
  await expect(
    page.locator(".pd-today h3", { hasText: "highlight" }),
  ).toHaveCount(0);

  await expect(page.locator("#modalRoot .modal")).toHaveCount(0);
  // F opens the start sheet, filled in with today's one thing; Enter starts
  await page.locator("body").press("f");
  await expect(page.locator("#fxWhat")).toHaveValue("t:pl1");
  await page.keyboard.press("Enter");
  await expect(page.locator("#fx")).toBeVisible();
  const live = info.project.name.includes("phone")
    ? page.locator("#tabbar .tab-focus")
    : page.locator(".topbar .tb-focus");
  await expect(live).toHaveClass(/running/);
  await expect(live.locator(".fl-txt")).toHaveText(/^\+?\d\d:\d\d$/);
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("phone: tab bar, the place's pages and the More sheet", async ({
  page,
}, info) => {
  test.skip(!info.project.name.includes("phone"), "phone only");
  const errors = watchErrors(page);
  await startLocal(page);
  await seed(page);

  const tabs = page.locator("#tabbar .tab");
  await expect(tabs).toHaveCount(5);
  await expect(page.locator("#tabbar .tab-txt")).toHaveText([
    "Today",
    "Plan",
    "Focus",
    "Study",
    "More",
  ]);
  await expect(page.locator("#sidebar")).toBeHidden();
  await expect(page.locator("#menuFab")).toBeHidden();

  await page.locator('#tabbar [data-route="planner"]').click();
  await expect(page.locator("#view h1")).toHaveText("Planner");
  await expect(page.locator('#tabbar [data-route="planner"]')).toHaveClass(
    /on/,
  );
  await expect(page.locator("#placeBar .pb-chip")).toHaveCount(5);
  await page.locator('#placeBar [data-route="inbox"]').click();
  await expect(page.locator("#view h1")).toHaveText("Inbox");
  expect(await fits(page)).toBe(true);

  await page.locator('#tabbar [data-action="more-open"]').click();
  const sheet = page.locator("#moreSheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.locator("h3")).toHaveCount(3);
  await sheet.locator('[data-route="apps"]').click();
  await expect(page.locator("#moreBack")).toHaveCount(0);
  await expect(page.locator("#view h1")).toHaveText("Applications");
  await expect(page.locator('#tabbar [data-action="more-open"]')).toHaveClass(
    /on/,
  );

  // Escape closes the sheet and focus returns to More
  await page.locator('#tabbar [data-action="more-open"]').click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#moreBack")).toHaveCount(0);
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});
