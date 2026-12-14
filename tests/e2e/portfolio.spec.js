/* global Habitus, S */
import { test, expect } from "@playwright/test";
import { startLocal, watchErrors } from "./helpers.js";

const seed = (page) =>
  page.evaluate(() => {
    Habitus.store.commit("seed-pf", () => {
      S.projects.push({
        id: "p1",
        title: "Strain in MoS₂",
        desc: "DFT study",
        progress: 40,
        status: "Active",
        tags: [],
        next: "",
        milestones: [],
      });
      S.calcRuns.push({
        id: "r1",
        projectId: "p1",
        code: "CASTEP",
        structure: "MoS2 2x2",
        kgrid: "12x12x1",
        cutoff: 600,
        status: "converged",
        date: "2026-11-20",
      });
    });
    Habitus.router.go("portfolio");
  });
/* a tiny PNG made in the page */
const png = (page) =>
  page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 200;
    const x = c.getContext("2d");
    x.fillStyle = "#58C4DD";
    x.fillRect(20, 20, 280, 160);
    return c.toDataURL("image/png").split(",")[1];
  });

test("write a story, copy the CV, print a one-page summary", async ({
  page,
  context,
}, info) => {
  const errors = watchErrors(page);
  if (!info.project.name.includes("phone"))
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await startLocal(page);
  await seed(page);
  await expect(page.locator("#view h1")).toHaveText("Research portfolio");
  await page.locator('[data-action="pf-story"][data-id="p1"]').click();
  const f = page.locator("#mForm");
  await f.locator('[name="role"]').fill("Undergraduate researcher");
  await f.locator('[name="supervisor"]').fill("Dr. N. Islam");
  await f.locator('[name="start"]').fill("2025-03");
  await f
    .locator('[name="question"]')
    .fill("How does strain change the band gap of monolayer MoS₂?");
  await f
    .locator('[name="did"]')
    .fill("PBE and HSE06 calculations in CASTEP on 12 strained cells");
  await f.locator('[name="found"]').fill("The gap closes at 9% biaxial strain");
  await expect(page.locator("#pfPreview")).toContainText(
    "Result: The gap closes at 9% biaxial strain.",
  );
  await f.locator('[name="next"]').fill("Add spin-orbit coupling");
  await f
    .locator('[name="quantum"]')
    .fill("Strain-tuned 2D materials can host spin qubits.");
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(page.locator(".pf-row .pf-score").first()).toHaveText(
    "Story 5 of 5",
  );

  await page.locator('[data-action="pf-cv"]').click();
  if (!info.project.name.includes("phone")) {
    await expect(page.locator(".toast").last()).toContainText(
      "CV section copied",
    );
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain("Strain in MoS₂  ·  Mar 2025 – present");
  }

  // the summary fits one A4 page at 11 pt
  await page.evaluate(() => {
    window.print = () => {
      window.__printed = true;
    };
  });
  await page.locator('[data-action="pf-print"][data-id="p1"]').click();
  await page.waitForFunction(() => window.__printed);
  await page.emulateMedia({ media: "print" });
  const h = await page.evaluate(
    () =>
      document.querySelector("#printRoot .pf-sheet").getBoundingClientRect()
        .height,
  );
  expect(h).toBeGreaterThan(300); // it really rendered
  expect(h).toBeLessThan(1000); // A4 (297 mm) minus 2 × 16 mm margins is about 1000 CSS px
  await page.emulateMedia({ media: "screen" });
  expect(errors).toEqual([]);
});

test("figures keep their image, caption and source run", async ({ page }) => {
  const errors = watchErrors(page);
  await startLocal(page);
  await seed(page);
  await page.locator('[data-action="pf-fig-add"]').click();
  const f = page.locator("#mForm");
  await f.locator('[name="title"]').fill("MoS₂ bands at 4% strain");
  await f
    .locator('[name="caption"]')
    .fill("Bands along Γ–M–K–Γ; energy in eV relative to the VBM.");
  await f.locator('[name="runId"]').selectOption("r1");
  await page
    .locator("#pfImg")
    .setInputFiles({
      name: "bands.png",
      mimeType: "image/png",
      buffer: Buffer.from(await png(page), "base64"),
    });
  await expect(page.locator("#pfImgPrev")).toBeVisible();
  await page.locator('#modalRoot button[type="submit"]').click();
  await expect(page.locator(".pf-thumb img")).toHaveCount(1);
  await page.locator(".pf-thumb").click();
  await expect(page.locator(".pf-big")).toBeVisible();
  await expect(
    page.locator(
      '#modalRoot [data-action="record-open"][data-kind="calcRuns"]',
    ),
  ).toContainText("MoS2 2x2");

  // a Visual Lab still lands in the gallery too
  await page.locator('[data-action="m-close"]').first().click();
  await page.evaluate(() => Habitus.router.go("visual/bloch"));
  await page.waitForSelector("#vlCanvas");
  await page.waitForTimeout(300);
  await page.locator('[data-action="vl-portfolio"]').click();
  await page.evaluate(() => Habitus.router.go("portfolio"));
  await expect(page.locator(".pf-thumb img")).toHaveCount(2);
  expect(errors).toEqual([]);
});
