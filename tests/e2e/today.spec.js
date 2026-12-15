/* global Habitus, S, dayKey, addDays, FOCUS */
// v5.19 Today: the Now card follows the clock, one notice at most, the
// evening shutdown, "this evening" tasks, the quote toggle, and the phone order.
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

async function seed(page) {
  await page.evaluate(() => {
    const d = dayKey(new Date());
    Habitus.store.commit("seed", () => {
      const B = (id, title, start, dur, extra) =>
        S.timelineBlocks.push(
          Object.assign(
            {
              id,
              date: d,
              title,
              start,
              dur,
              done: false,
              domain: "General",
              taskId: null,
              projectId: null,
              intention: "",
              buffer: false,
              status: "planned",
              actualStart: null,
              actualEnd: null,
              varianceReason: "",
              outcome: "",
              sessionIds: [],
            },
            extra || {},
          ),
        );
      B("b1", "GRE drill: electromagnetism", 8 * 60, 60, {
        done: true,
        status: "done",
        actualStart: 8 * 60 + 5,
        actualEnd: 9 * 60 + 2,
        domain: "Study",
      });
      B("b2", "Statement of purpose: Berkeley paragraph", 9 * 60 + 30, 90, {
        domain: "Applications",
      });
      B("b3", "Lunch", 12 * 60 + 30, 45, { buffer: true });
      B("b4", "CASTEP band structure run", 13 * 60 + 30, 90, {
        domain: "Research",
      });
      B("b5", "Nielsen & Chuang ch. 4", 17 * 60, 60, { domain: "Study" });
      const T = (id, title, extra) =>
        S.tasks.push(
          Object.assign(
            {
              id,
              title,
              priority: "med",
              top: false,
              mustWin: false,
              due: d,
              done: false,
              doneDate: "",
              createdAt: d,
            },
            extra || {},
          ),
        );
      T("t1", "Email Prof. Rahman about spin qubits", { priority: "high" });
      T("t2", "Fill Berkeley fee waiver");
      T("t3", "Review 10 GRE mistakes", { done: true, doneDate: d });
      S.focusSessions.push({
        id: "s1",
        date: d,
        minutes: 55,
        type: "Study",
        subject: "GRE",
        blockId: "b1",
        quality: 4,
        distractions: 1,
      });
      S.grad.programs.push({
        id: "g1",
        school: "UC Berkeley",
        name: "PhD Physics",
        deadline: dayKey(addDays(new Date(), 2)),
        status: "preparing",
        docs: {},
      });
      S.highlights[d] = {
        taskId: "t1",
        title: "Email Prof. Rahman about spin qubits",
        done: false,
        planned: true,
      };
    });
  });
}

async function openAt(page, hh, mm) {
  const t = new Date();
  t.setHours(hh, mm, 0, 0);
  await page.clock.setFixedTime(t);
  await startLocal(page);
  await seed(page);
  await page.evaluate(() => Habitus.router.go("today"));
}

test("the Now card shows the running block with minutes left, and Start focus runs it", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await openAt(page, 10, 20);
  const hero = page.locator("#view .one-thing");
  await expect(hero).toHaveClass(/is-running/);
  await expect(hero.locator("h2")).toHaveText(
    "Statement of purpose: Berkeley paragraph",
  );
  await expect(hero.locator("[data-nc-left]")).toHaveText("40");
  await expect(hero).toContainText("not started yet");
  await expect(hero).toContainText("Then: CASTEP band structure run");
  // one deadline chip, the nearest
  await expect(hero.locator(".ga-hero-chip")).toHaveCount(1);
  await expect(hero.locator(".ga-hero-chip")).toContainText("UC Berkeley");
  // the plan strip draws progress on the running row only
  await expect(page.locator(".td-plan .td-bar")).toHaveCount(1);
  await expect(page.locator(".td-plan .td-row.is-run")).toContainText(
    "Statement of purpose",
  );
  // the tab title follows the running block
  await expect(page).toHaveTitle(/^40 min · Statement of purpose/);
  await hero.getByRole("button", { name: "Start focus" }).click();
  await expect
    .poll(() => page.evaluate(() => FOCUS && FOCUS.link && FOCUS.link.blockId))
    .toBe("b2");
  expect(
    await page.evaluate(() => Math.round((FOCUS.endsAt - Date.now()) / 60000)),
  ).toBe(40);
  expect(errors).toEqual([]);
});

test("between blocks it offers the next one early, with one notice for the missed block", async ({
  page,
}) => {
  await openAt(page, 12, 50);
  const hero = page.locator("#view .one-thing");
  await expect(hero).toHaveClass(/is-next/);
  await expect(hero).toContainText("starts in 40 min");
  await expect(hero.getByRole("button", { name: "Start early" })).toBeVisible();
  await expect(page.locator(".td-notice")).toHaveCount(1);
  await expect(page.locator(".td-notice")).toContainText(
    "9:30 AM block was missed",
  );
});

test("the evening opens with the shutdown: save the journal, then close the day", async ({
  page,
}) => {
  await openAt(page, 21, 30);
  const shut = page.locator("#tdShut");
  await expect(shut).toBeVisible();
  await expect(page.locator(".td-notice")).toHaveCount(0);
  const draft = page.locator("#tdDraft");
  await expect(draft).toHaveValue(
    /Focused 55m in 1 session: GRE drill: electromagnetism \(55m\)\./,
  );
  await expect(draft).toHaveValue(
    /Today's one thing is still open: Email Prof\. Rahman about spin qubits\./,
  );
  await shut.getByRole("button", { name: "Save to journal" }).click();
  expect(
    await page.evaluate(
      () =>
        (S.journalEntries.find((j) => j.date === dayKey()) || {})
          .accomplished || "",
    ),
  ).toContain("Focused 55m");
  await page.getByRole("button", { name: "Done for today" }).click();
  expect(await page.evaluate(() => S.dayClosed.includes(dayKey()))).toBe(true);
  await expect(shut).toHaveCount(0);
  await expect(page.locator("#view .one-thing")).toHaveClass(/is-closed/);
  // reopening brings the shutdown back
  await page
    .locator("#view .one-thing")
    .getByRole("button", { name: /Reopen/ })
    .click();
  await expect(page.locator("#tdShut")).toBeVisible();
});

test("'tonight' saves a task for this evening, out of Due today until then", async ({
  page,
}) => {
  await openAt(page, 10, 20);
  await page.locator("#quickAdd input").fill("Call home tonight");
  await page.locator("#quickAdd").press("Enter");
  await expect
    .poll(() =>
      page.evaluate(
        () => (S.tasks.find((x) => x.title === "Call home") || {}).evening,
      ),
    )
    .toBe(true);
  const due = page.locator("#dashToday");
  await expect(due.locator("#dashTodayTasks")).not.toContainText("Call home");
  await expect(due.locator("details.td-eve summary")).toHaveText(
    /1 waiting for this evening/,
  );
});

test("the quote can be switched off in Settings", async ({ page }) => {
  await openAt(page, 10, 20);
  await expect(page.locator("#physQuote")).toHaveCount(1);
  await page.evaluate(() => Habitus.router.go("settings"));
  await page.locator('input[data-set="showQuote"]').uncheck();
  expect(await page.evaluate(() => S.showQuote)).toBe(false);
  await page.evaluate(() => Habitus.router.go("today"));
  await expect(page.locator("#view .one-thing")).toBeVisible();
  await expect(page.locator("#physQuote")).toHaveCount(0);
});

test("on a phone the plan comes first, the extras fold away, and nothing scrolls sideways", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await openAt(page, 10, 20);
  await expect(page.locator(".td-plan-card")).toBeVisible();
  const y = async (sel) => (await page.locator(sel).first().boundingBox()).y;
  const plan = await y(".td-plan-card"),
    due = await y("#dashToday"),
    habits = await y("#todayHabits");
  expect(plan).toBeLessThan(due);
  expect(due).toBeLessThan(habits);
  const more = page.locator("details.td-more");
  await expect(more).not.toHaveAttribute("open", "");
  await expect(more.locator(":scope > summary")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});
