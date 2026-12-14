/* global Habitus, S, dayKey */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

test("sidebar highlight glides to the open page and a checked task pops", async ({
  page,
}, info) => {
  test.skip(
    info.project.name.includes("phone"),
    "the sidebar is a drawer on phones",
  );
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => {
    Habitus.store.commit("seed-design", () => {
      S.tasks.push({
        id: "dz1",
        title: "Write methods section",
        priority: "high",
        due: dayKey(),
        done: false,
        doneDate: "",
        createdAt: dayKey(),
      });
    });
    Habitus.router.go("today");
  });
  await page.evaluate(() => Habitus.router.go("planner"));
  const ind = page.locator("#nav .nav-ind");
  await expect(ind).toHaveCount(1);
  /* once the glide ends, the highlight sits exactly on the Planner button */
  await expect
    .poll(() =>
      page.evaluate(() => {
        const i = document.querySelector("#nav .nav-ind"),
          a = document.querySelector("#nav .nav-btn.active");
        return Math.abs(
          Math.round(
            i.getBoundingClientRect().top - a.getBoundingClientRect().top,
          ),
        );
      }),
    )
    .toBe(0);

  await page.evaluate(() => Habitus.router.go("tasks"));
  await page
    .locator('#taskList [data-action="toggle-task"][data-id="dz1"]')
    .click();
  await expect(page.locator('#taskList .check.on[data-id="dz1"]')).toHaveClass(
    /just/,
  );

  /* titles match the sidebar, and labels are no longer forced to capitals */
  await expect(page.locator("#view h1")).toHaveText("Tasks");
  const caps = await page.evaluate(
    () =>
      getComputedStyle(document.querySelector(".nav-group-head")).textTransform,
  );
  expect(caps).toBe("none");
  expect(errors).toEqual([]);
});

test("Settings jump links scroll to their section", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("settings"));
  await expect(page.locator("#view h1")).toHaveText("Settings");
  await page.locator('.set-index [data-v="danger"]').click();
  await expect(page.locator("#setAnchor-danger")).toBeInViewport();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
