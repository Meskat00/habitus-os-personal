/* global Habitus, S, dayKey */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const running = (page) =>
  page.evaluate(
    () =>
      document
        .getElementById("nav")
        .getAnimations({ subtree: true })
        .filter(
          (a) =>
            a.effect &&
            a.effect.getComputedTiming().endTime !== Infinity &&
            a.playState === "running" &&
            !(a instanceof CSSTransition),
        ).length,
  );

test.describe("Sidebar motion", () => {
  test("a place opens with motion, the page you pick glows once, and the folding place leaves nothing behind", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name === "phone",
      "the sidebar is a desktop surface",
    );
    const errors = watchErrors(page);
    await startLocal(page);
    await page.evaluate(() => Habitus.router.go("today"));
    await page.locator('.nav-group-head[data-g="Plan"]').click();
    expect(await running(page)).toBeGreaterThan(0);
    await page.locator('#nav [data-route="planner"]').click();
    await expect(page.locator("#nav .nav-btn.active .nav-ring")).toHaveCount(1);
    await expect(page.locator("#nav .nav-ring")).toHaveCount(0, {
      timeout: 2000,
    });
    await expect(page.locator("#nav .nav-ind")).toHaveCount(1);

    // opening Study folds Plan: the fold is a picture with no routes, gone when done
    await page.locator('.nav-group-head[data-g="Study"]').click();
    await expect(page.locator("#nav .nav-ghost")).toHaveCount(1);
    expect(await page.locator("#nav .nav-ghost [data-route]").count()).toBe(0);
    await expect(page.locator("#nav .nav-ghost")).toHaveCount(0, {
      timeout: 2000,
    });
    // the highlight rests, dimmer, on the folded place that holds the page
    await expect(page.locator("#nav .nav-ind.on-head")).toHaveCount(1);
    await page.locator('#nav [data-route="gre"]').click();
    await expect(page.locator("#nav .nav-ind.on-head")).toHaveCount(0);
    await expect(
      page.locator('#nav .nav-btn.active[data-route="gre"]'),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("with reduced motion nothing moves", async ({ page }, info) => {
    test.skip(
      info.project.name === "phone",
      "the sidebar is a desktop surface",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await startLocal(page);
    await page.evaluate(() => Habitus.router.go("today"));
    await page.locator('.nav-group-head[data-g="Plan"]').click();
    await page.locator('#nav [data-route="planner"]').click();
    expect(await running(page)).toBe(0);
    await expect(page.locator("#nav .nav-ring")).toHaveCount(0);
  });
});

test.describe("Phone", () => {
  test("a pill marks the chosen tab and slides to the next one", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "phone layout");
    await startLocal(page);
    await page.evaluate(() => Habitus.router.go("today"));
    const pill = page.locator("#tabbar .tab-ind");
    await expect(pill).toHaveCount(1);
    const a = await pill.boundingBox();
    await page.locator('#tabbar [data-route="planner"]').click();
    await expect(page.locator("#tabbar .tab-ind")).toHaveCount(1);
    await page.waitForTimeout(400);
    const b = await page.locator("#tabbar .tab-ind").boundingBox();
    const tab = await page.locator("#tabbar .tab.on").boundingBox();
    expect(b.x).not.toBe(a.x);
    expect(Math.abs(b.x + b.width / 2 - (tab.x + tab.width / 2))).toBeLessThan(
      2,
    );
  });

  test("the Planner never scrolls sideways, even with long block titles", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "phone", "phone layout");
    await startLocal(page);
    await page.evaluate(() => {
      const d = dayKey(new Date());
      Habitus.store.commit("seed", () => {
        for (const [id, title, start] of [
          ["b1", "Statement of purpose: Berkeley paragraph", 9 * 60],
          [
            "b2",
            "CASTEP band structure run for graphene under strain",
            13 * 60,
          ],
        ])
          S.timelineBlocks.push({
            id,
            date: d,
            title,
            start,
            dur: 90,
            done: false,
            domain: "Applications",
            status: "planned",
            sessionIds: [],
          });
      });
      Habitus.router.go("planner");
    });
    await expect(page.locator(".tl-card-head")).toBeVisible();
    const [sw, cw] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(sw).toBeLessThanOrEqual(cw);
  });
});
