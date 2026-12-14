/* global Habitus, S, greQ */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const fits = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth <=
      1,
  );
/* position on screen of the right choice for the current question */
const rightPos = (page) =>
  page.evaluate(() => {
    const s = S.greSession,
      id = s.qids[s.i];
    return s.order[id].indexOf(greQ(id).answer);
  });

test("a drill starts from Today in one press and records every answer", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("today"));
  await page.locator('.gre-today [data-action="gre-start"]').click();
  await expect(page.locator(".gre-session")).toBeVisible();
  await expect(page.locator(".gre-top-n")).toHaveText(/^1 \/ \d+$/);
  // maths is typeset by KaTeX once it loads (questions are shuffled, so the
  // first one may have no maths; then only check that KaTeX is there)
  await page.waitForFunction(() => !!window.katex);
  const hasMath = await page.evaluate(() => {
    const q = greQ(S.greSession.qids[0]);
    return /\$/.test(q.stem + q.choices.join(""));
  });
  if (hasMath)
    await expect(page.locator(".gre-session .katex").first()).toBeVisible();

  const n = await page.evaluate(() => S.greSession.qids.length);
  for (let i = 0; i < n; i++) {
    const pos = await rightPos(page);
    const pick = i === 0 ? (pos + 1) % 5 : pos; // the first one wrong on purpose
    await page.keyboard.press(String(pick + 1));
    await expect(page.locator(".gre-choice.sel")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(page.locator(".gre-explain")).toBeVisible();
    if (i === 0) {
      await expect(page.locator(".gre-choice.is-wrong")).toHaveCount(1);
      await page.locator('.gre-why [data-v="algebra"]').click();
      await expect(page.locator('.gre-why [data-v="algebra"]')).toHaveClass(
        /sel/,
      );
    } else await expect(page.locator(".gre-choice.is-right")).toHaveCount(1);
    await page.keyboard.press("Enter");
  }
  await expect(page.locator(".gre-score b")).toHaveText(
    `${Math.round(((n - 1) / n) * 100)}%`,
  );
  const st = await page.evaluate(() => ({
    answers: S.gre.answers.length,
    why: S.gre.answers[0].why,
    cards: Object.keys(S.gre.cards).length,
  }));
  expect(st).toEqual({ answers: n, why: "algebra", cards: 1 });

  await page.locator('[data-action="gre-home"]').click();
  await expect(page.locator("#view h1")).toHaveText("GRE trainer");
  await expect(page.locator(".gre-arow .mono").first()).not.toHaveText("");
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("a full mock survives a reload with its answers and clock", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await page.evaluate(() => Habitus.router.go("gre"));
  await page.locator('.gre-modes [data-v="mock"]').click();
  await expect(page.locator(".gre-top-n")).toHaveText("1 / 70");
  await expect(page.locator(".gre-pal-b")).toHaveCount(70);
  await page.keyboard.press("3");
  await page.keyboard.press("Enter");
  await page.keyboard.press("f");
  await expect(page.locator(".gre-pal-b.flag")).toHaveCount(1);
  await page.keyboard.press("5");
  const before = await page.evaluate(() => ({
    endsAt: S.greSession.endsAt,
    picks: Object.keys(S.greSession.picks).length,
  }));
  expect(before.picks).toBe(2);

  await page.reload();
  // the top-bar clock starts once loading has finished
  await expect(page.locator("#clock")).not.toHaveText("--:--");
  const after = await page.evaluate(() => ({
    endsAt: S.greSession && S.greSession.endsAt,
    picks: S.greSession && Object.keys(S.greSession.picks).length,
    i: S.greSession && S.greSession.i,
  }));
  expect(after).toEqual({ endsAt: before.endsAt, picks: 2, i: 1 });
  await page.evaluate(() => Habitus.router.go("gre"));
  await page.locator('.gre-resume [data-action="gre-resume"]').click();
  await expect(page.locator(".gre-top-n")).toHaveText("2 / 70");
  await expect(page.locator(".gre-timer")).toContainText("left");
  await expect(page.locator(".gre-pal-b.ans")).toHaveCount(2);
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});
