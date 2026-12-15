/* global Habitus, S, openClock, isRestDay, dayKey */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

// A week of reading and focus, so every chart on the page has something to draw.
async function seed(page) {
  await page.evaluate(() => {
    const day = (n, h) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      d.setHours(h, 0, 0, 0);
      return d;
    };
    Habitus.store.commit("test-seed", () => {
      S.books.push({ id: "b-test", title: "Griffiths QM", author: "", status: "reading", progress: 10, totalPages: 400, pagesRead: 40 });
      for (let n = 0; n < 8; n++) {
        const t0 = day(n, 7 + (n % 3)).getTime(),
          mins = 25 + n * 5;
        S.focusSessions.push({
          id: "rs" + n,
          date: dayKey(new Date(t0)),
          type: n % 3 ? "Reading" : "Deep Work",
          subject: n % 3 ? "Griffiths QM" : "Thesis",
          bookId: n % 3 ? "b-test" : null,
          pages: n % 3 ? 8 : 0,
          minutes: mins,
          quality: 4,
          startedAt: t0,
          endedAt: t0 + mins * 60000,
          completed: true,
        });
      }
    });
  });
}

test("Reading & Focus draws its six charts, with tables, and switches filters", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seed(page);
  await page.evaluate(() => Habitus.router.go("reading"));
  await expect(page.locator("#view h1")).toContainText("Reading");
  for (const id of ["rdC1", "rdC2", "rdC3", "rdC4", "rdC5", "rdC6"]) {
    await expect(page.locator(`#${id} svg`), id).toHaveCount(1);
  }
  await expect(page.locator("#view")).toContainText("Griffiths QM");
  await expect(page.locator("#view .rd-t").first()).toContainText("40 / 400");
  await page.getByRole("button", { name: "All focus" }).click();
  await expect(page.locator("#rdS3")).toContainText(/leads with/);
  await page.getByRole("button", { name: "7 days" }).click();
  expect(await page.evaluate(() => S.reading)).toMatchObject({ filter: "all", range: 7 });
  await page.getByRole("button", { name: /rest day/i }).click();
  expect(await page.evaluate(() => isRestDay(dayKey()))).toBe(true);
  const [layout, scrollW] = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  expect(scrollW, "page scrolls sideways").toBeLessThanOrEqual(layout + 1);
  expect(errors).toEqual([]);
});

test("My Clock gets the book list and its sessions land in Habitus", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seed(page);
  await page.evaluate(() => openClock("focus"));
  const frame = page.frameLocator("#fcMyClock");
  await frame.locator("#subjBtn").click();
  await expect(frame.locator("#subjList")).toContainText("Griffiths QM");
  await frame.locator("#subjBtn").click();
  const clock = page.frame({ url: /clock\.html\?embed=1/ });
  const now = Date.now();
  await clock.evaluate(
    (now) =>
      parent.postMessage(
        { type: "habitus-clock", event: "focus-stopped", clockId: "e2e-1", durationMs: 20 * 60000, startedAt: now - 21 * 60000, endedAt: now, bookId: "b-test", pages: 6, done: false },
        location.origin,
      ),
    now,
  );
  await expect.poll(() => page.evaluate(() => S.focusSessions.filter((s) => s.clockId === "e2e-1").length)).toBe(1);
  expect(await page.evaluate(() => S.books.find((b) => b.id === "b-test").pagesRead)).toBe(46);
  await clock.evaluate(() => parent.postMessage({ type: "habitus-clock", event: "add-title", title: "Jackson E&M" }, location.origin));
  await expect.poll(() => page.evaluate(() => S.books.some((b) => b.title === "Jackson E&M"))).toBe(true);
  await clock.evaluate(() => parent.postMessage({ type: "habitus-clock", event: "open-insights" }, location.origin));
  await expect(page.locator("#fcOverlay")).toHaveCount(0);
  await expect(page.locator("#rdC1 svg")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("Today shows countdowns", async ({ page }) => {
  await startLocal(page);
  const d = new Date();
  d.setDate(d.getDate() + 30);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  // on a phone the deadlines sit in the "More about today" fold
  const more = page.locator("details.td-more:not([open]) > summary");
  if (await more.count()) await more.click();
  await page.locator(".td-cd-add summary").click();
  await page.locator("#rdCdTitle").fill("GRE Physics");
  await page.locator("#rdCdDate").fill(iso);
  await page.locator("#rdCdForm button").click();
  const row = page.locator(".td-dl li", { hasText: "GRE Physics" });
  await expect(row).toBeVisible();
  await expect(row.locator("b")).toHaveText("30");
});
