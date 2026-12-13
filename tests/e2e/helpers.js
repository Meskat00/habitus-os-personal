// Shared helpers for the browser tests.
// Every request that is not to the local test server is blocked, so the tests
// never touch the live Firebase project or any other site.
export async function isolate(page) {
  await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort());
}

export function watchErrors(page) {
  const errors = [];
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !/net::ERR_FAILED|Failed to load resource/.test(t)) errors.push(t);
    if (/Content Security Policy/i.test(t)) errors.push("CSP: " + t);
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  return errors;
}

// Start in local mode (no cloud sign-in) and get past the first-run wizard.
export async function startLocal(page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "CLOUD_ENABLED", { get: () => false, set() {} });
  });
  await isolate(page);
  await page.goto("/");
  // A fresh profile always opens the setup wizard once the app has loaded.
  const next = page.locator("#obNext");
  await next.waitFor({ state: "visible" });
  for (let i = 0; i < 12 && (await next.count()); i++) {
    await next.click();
  }
  await page.locator("#obBack").waitFor({ state: "detached" });
}
