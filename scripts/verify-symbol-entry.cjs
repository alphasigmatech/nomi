const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROMIUM_PATH ||
      (require("node:fs").existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined),
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    await page.route("**/api/member", async (route) => {
      await pending;
      await route.continue();
    });
    await page.goto(
      (process.env.BASE_URL || "http://localhost:3000") + "/overview",
    );
    await page.locator("#symbol-input").waitFor();
    assert.ok(await page.locator("#symbol-input").isDisabled());
    assert.ok(await page.locator("#symbol-category").isDisabled());
    release();
    await page.locator("#symbol-input").fill("XAUUSD");
    await page
      .getByRole("button", { name: /Gold \/ US Dollar OANDA:XAUUSD/ })
      .waitFor();
    assert.equal(
      await page.locator("#symbol-category").inputValue(),
      "Commodities",
    );
    assert.match(
      await page.locator(".symbol-match").innerText(),
      /Using OANDA:XAUUSD/,
    );
    // Enter submits the shorthand directly without requiring selection of the match.
    await page.locator("#symbol-input").press("Enter");
    await page.locator('[data-shortcut="OANDA:XAUUSD"]').waitFor();
    await page.locator("#symbol-input").fill(" xauusd ");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    assert.equal(await page.locator("[data-shortcut]").count(), 1);
    assert.match(
      await page.locator(".symbol-notice").innerText(),
      /already starred/,
    );
    await page.locator("#symbol-input").fill("silver");
    await page
      .getByRole("button", { name: /Silver \/ US Dollar OANDA:XAGUSD/ })
      .click();
    assert.equal(
      await page.locator("#symbol-input").inputValue(),
      "OANDA:XAGUSD",
    );
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    await page.locator('[data-shortcut="OANDA:XAGUSD"]').waitFor();
    await page.reload();
    await page.locator('[data-shortcut="OANDA:XAUUSD"]').waitFor();
    await page.locator('[data-shortcut="OANDA:XAUUSD"]').click();
    await page
      .locator('.tv-embed iframe[data-symbol="OANDA:XAUUSD"]')
      .waitFor();
    await page.locator('.nav[data-view="overview"]').click();
    await page.locator("#symbol-input").fill("aapl");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    await page.locator('[data-shortcut="NASDAQ:AAPL"]').waitFor();
    assert.equal(await page.locator("#symbol-category").inputValue(), "Stocks");
    await page.locator("#symbol-input").fill("UNKNOWN");
    assert.match(
      await page.locator(".symbol-match").innerText(),
      /No saved match/,
    );
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    assert.equal(await page.locator("[data-shortcut]").count(), 3);
    await page.locator("#symbol-input").fill("FX_IDC:XAUUSD");
    await page.locator("#symbol-category").selectOption("Commodities");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    await page.locator('[data-shortcut="FX_IDC:XAUUSD"]').waitFor();
    console.log(
      "PASS: XAUUSD suggestions, direct shorthand submit, category inference, aliases deduplicate, name selection, persistence, chart selection, unknown symbol feedback and explicit provider override.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
