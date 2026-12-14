/* global Habitus, S, QP_BANK, normStudioPiece */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const words = (n) => Array.from({ length: n }, (_, i) => "word" + i).join(" ");

test.describe("Quantum path", () => {
  test("four tabs, the current stage and its next action above the fold", async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page);
    await page.evaluate(() => Habitus.router.go("learn/quantum"));
    const tabs = page.locator(".q-tabs [role=tab]");
    await expect(tabs).toHaveText(["Path", "Practice", "Build", "Papers"]);
    const now = page.locator(".qp-now");
    await expect(now).toContainText("Stage 1 of 6, Foundations");
    await expect(now.locator(".qp-now-t")).toContainText("Read Nielsen & Chuang, chapter 2");
    const box = await now.locator(".btn-primary").boundingBox();
    expect(box.y + box.height).toBeLessThan(page.viewportSize().height);
    await expect(page.locator(".qp-st.is-cur .qp-here")).toHaveText("You are here");

    // mark both readings; the next action becomes the checkpoint
    await now.locator(".btn-primary").click();
    await page.locator(".qp-now .btn-primary").click();
    await expect(page.locator(".qp-now-t")).toHaveText("Take the 10-question checkpoint");

    // take it: all correct
    await page.locator(".qp-now .btn-primary").click();
    await expect(page.locator(".qp-q")).toHaveCount(10);
    await expect(page.locator(".qp-q .katex").first()).toBeVisible();
    const answers = await page.evaluate(() => QP_BANK.filter((q) => q.area === "s1").map((q) => q.answer));
    for (let i = 0; i < answers.length; i++) await page.locator(`input[name="q${i}"][value="${answers[i]}"]`).check();
    await page.locator("#mForm button[type=submit]").click();
    await expect(page.locator(".modal h2")).toHaveText("Passed: 10 of 10");
    await page.locator(".modal [data-action=m-close]").last().click();
    await expect(page.locator(".qp-now-t")).toContainText("Build a statevector simulator in NumPy");

    // link the build, add it to the portfolio
    await page.locator(".qp-now .btn-primary").click();
    await page.locator('#mForm input[name="title"]').fill("numpy-statevector");
    await page.locator('#mForm input[name="url"]').fill("https://github.com/me/numpy-statevector");
    await page.locator('#mForm [data-action=st-pick][data-v="done"]').click();
    await page.locator("#mForm button[type=submit]").click();
    await page.locator('.qp-st.open [data-action="qp-pf"]').click();
    await expect(page.locator(".qp-st.open")).toContainText("In your portfolio");
    expect(await page.evaluate(() => S.portfolio.outputs.map((o) => [o.kind, o.link]))).toEqual([["code", "https://github.com/me/numpy-statevector"]]);

    // the explainer goes to Studio; stage 1 is done and stage 2 is current
    await page.locator(".qp-now .btn-primary").click();
    await expect(page.locator(".qp-now")).toContainText("Stage 2 of 6, Qubits and circuits");
    await expect(page.locator(".qp-st").first()).toHaveClass(/is-done/);
    expect(await page.evaluate(() => S.studioItems.map((s) => [s.title, s.stage, s.qStage]))).toEqual([["Why a qubit is not a probabilistic bit", "idea", "s1"]]);
    expect(errors).toEqual([]);
  });

  test("a paper note from an arXiv ID, badged with its professor", async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page);
    await page.evaluate(() => {
      Habitus.store.commit("seed", () => {
        S.grad.profs.push({ id: "pr1", name: "Prof. A. Rahman", school: "UC Berkeley", lab: "", match: 4, papers: "", emailed: "", reply: "", next: "", notes: "" });
      });
      Habitus.router.go("learn/quantum");
    });
    await page.locator('.q-tabs [role=tab]:has-text("Papers")').click();
    await expect(page.locator(".q-subtabs .chip.sel")).toHaveText("Notes");
    await page.locator('.view-head [data-action="qp-note"]').click();
    await page.locator('#mForm input[name="arxiv"]').fill("https://arxiv.org/abs/2301.12345v2");
    await page.locator('#mForm input[name="claim"]').fill("A 2-qubit VQE reaches chemical accuracy for H2");
    await page.locator('#mForm input[name="openQ"]').fill("Does it hold for LiH?");
    await page.locator('#mForm select[name="profId"]').selectOption("pr1");
    await page.locator("#mForm button[type=submit]").click();
    const note = page.locator(".qp-note");
    await expect(note.locator(".qp-ax")).toHaveText("arXiv:2301.12345v2");
    await expect(note.locator(".qp-ax")).toHaveAttribute("href", "https://arxiv.org/abs/2301.12345v2");
    await expect(note.locator(".qp-prof")).toContainText("Prof. A. Rahman");
    await page.evaluate(() => Habitus.router.go("apps"));
    await page.locator('[data-action="ga-tab"][data-v="profs"]').click();
    await expect(page.locator(".ga-prof .ga-pn")).toHaveText("1 paper note");
    expect(errors).toEqual([]);
  });
});

test.describe("Content Studio piece page", () => {
  test("brief, script timing as you type, storyboard links, publish and outreach", async ({ page, context }) => {
    const errors = watchErrors(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await startLocal(page);
    await page.evaluate(() => {
      Habitus.store.commit("seed", () => {
        S.studioItems.push(normStudioPiece({ id: "st1", title: "Why bands form", kind: "video", stage: "script", goalId: null, notes: "", updated: "2026-12-14" }));
      });
      Habitus.router.go("studio");
    });
    // the card opens the piece; empty stages are thin columns
    await expect(page.locator(".st-col.is-empty").first()).toBeVisible();
    await expect(page.locator('.st-card[data-id="st1"] .st-next')).toHaveText("Write the script");
    await page.locator('.st-card[data-id="st1"] .st-title').click();
    await expect(page.locator(".st-tabs [role=tab]")).toHaveText(["Brief", "Script", "Storyboard", "Publish 0/5"]);

    // brief: the hook hint reacts as you type
    await page.locator('[data-stf="hook"]').fill("Why is copper shiny but diamond clear?");
    await expect(page.locator("#stHookHint")).toContainText("Asks a question");
    await page.locator('[data-stf="qStage"]').selectOption("s5");
    expect(await page.evaluate(() => S.studioItems[0].qStage)).toBe("s5");

    // script: the spoken length updates while typing
    await page.locator('.st-tabs [data-v="script"]').click();
    await page.locator("#stScript").fill(`## Hook\n${words(25)}\n[cue words not timed here at all]\n## Bands\n${words(150)}`);
    await expect(page.locator("#stTotal")).toHaveText("1:10");
    await expect(page.locator(".st-scenes li")).toHaveCount(2);
    await expect(page.locator('.st-tabs [data-v="script"] .st-tb')).toHaveText("1:10");
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => S.studioItems[0].script.startsWith("## Hook"))).toBe(true);

    // storyboard: one frame per scene; each links to what makes it
    await page.locator('.st-tabs [data-v="board"]').click();
    await expect(page.locator(".sb-frame")).toHaveCount(2);
    await expect(page.locator(".st-board-sum")).toHaveText("0 of 2 frames link to their source");
    const f1 = page.locator(".sb-frame").nth(0);
    await f1.locator('[data-stframe="src"]').selectOption("vlab");
    await page.locator(".sb-frame").nth(0).locator('[data-stframe="ref"]').selectOption("bands");
    await expect(page.locator(".sb-frame").nth(0).locator('[data-route="visual/bands"]')).toBeVisible();
    const f2 = page.locator(".sb-frame").nth(1);
    await f2.locator('[data-stframe="src"]').selectOption("manim");
    await page.locator(".sb-frame").nth(1).locator('[data-stframe="ref"]').selectOption("__new");
    await page.locator('#mForm input[name="cls"]').fill("BandFormation");
    await page.locator('#mForm input[name="tags"]').fill("bands, solids");
    await page.locator("#mForm button[type=submit]").click();
    await expect(page.locator(".st-board-sum")).toContainText("Every frame links to the scene or clip that makes it");
    await expect(page.locator(".sb-frame").nth(1).locator('[data-action="st-scene-edit"]')).toContainText("BandFormation");

    // publish: checklist, title options, chapters, metrics
    await page.locator('.st-tabs [data-v="publish"]').click();
    for (const k of ["hook", "one", "visual", "eq", "sources"]) await page.locator(`[data-action="st-check"][data-k="${k}"]`).click();
    await expect(page.locator('.st-tabs [data-v="publish"] .st-tb')).toHaveText("5/5");
    await page.locator('[data-stt="1"]').fill("Why copper shines and diamond doesn't");
    await page.locator('[data-action="st-title-use"][data-i="1"]').click();
    await expect(page.locator("#view h1, #view .view-head h1").first()).toContainText("Why copper shines");
    await page.locator('.st-tabs [data-v="publish"]').click();
    await expect(page.locator(".st-chapters")).toHaveText("0:00 Hook\n0:10 Bands");
    await page.locator('[data-action="st-link-add"]').click();
    await page.locator('[data-stl="0"][data-lf="label"]').fill("YouTube");
    await page.locator('[data-stl="0"][data-lf="url"]').fill("https://youtu.be/abc");
    await page.waitForTimeout(600);
    await page.locator('[data-action="st-publish"]').click();
    await page.locator('.st-tabs [data-v="publish"]').click();
    await page.locator('[data-stm="m7.views"]').fill("900");
    await page.locator('[data-stm="m7.views"]').press("Tab");
    await page.locator('[data-stm="m7.avd"]').fill("0:42");
    await page.locator('[data-stm="m7.avd"]').press("Tab");
    await expect(page.locator(".st-mrow").first().locator(".st-ret b")).toHaveText("60%");

    // repurpose into a Short, then the outreach list in one press
    await page.locator('.st-tabs [data-v="brief"]').click();
    await page.locator('[data-action="st-child"][data-k="short"]').click();
    await expect(page.locator(".st-kid")).toHaveCount(1);
    await page.locator('.st-crumb [data-route="studio"]').click();
    await page.locator('[data-action="st-outreach"]').click();
    await expect(page.locator(".st-out").first()).toContainText("Why copper shines and diamond doesn't. Video, Dec 2026. 900 views. https://youtu.be/abc");
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain("Teaching and outreach");
    expect(clip).not.toContain("Short:");
    await page.locator(".modal [data-action=m-close]").last().click();

    // what holds attention, and the scene library
    await page.locator('[data-action="st-view"][data-v="insights"]').click();
    await expect(page.locator(".st-irow").first()).toContainText("60%");
    await page.locator('[data-action="st-view"][data-v="scenes"]').click();
    await expect(page.locator(".st-scene")).toContainText("Used in Why copper shines");
    expect(errors).toEqual([]);
  });
});
