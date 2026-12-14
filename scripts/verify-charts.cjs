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
    let fail = false;
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: fail
          ? `document.currentScript.dispatchEvent(new Event('error'));`
          : stub,
      }),
    );
    await page.goto((process.env.BASE_URL || "http://localhost:3000")+"/overview");
    await page.locator('.nav[data-view="watcher"]').click();
    for (const symbol of [
      "NASDAQ:AAPL",
      "FX:EURUSD",
      "COMEX:GC1!",
      "COINBASE:BTCUSD",
      "NASDAQ:GOOGL",
    ]) {
      await page.locator('.nav[data-view="overview"]').click();
      await page.locator("#symbol-input").fill(symbol);
      await page
        .getByRole("button", { name: "Add & star", exact: true })
        .click();
      await page.locator('.nav[data-view="watcher"]').click();
      await page.locator(`.tv-embed iframe[data-symbol="${symbol}"]`).waitFor();
      assert.equal(await page.locator(".tv-embed iframe").count(), 1);
      assert.ok(
        (await page.locator(".tv-chart a").getAttribute("href")).includes(
          encodeURIComponent(symbol),
        ),
      );
    }
    fail = true;
    await page.locator('button[data-symbol="NASDAQ:AAPL"]').click();
    await page.getByRole("button", { name: "Retry chart" }).waitFor();
    fail = false;
    await page.getByRole("button", { name: "Retry chart" }).click();
    await page.locator('.tv-embed iframe[data-symbol="NASDAQ:AAPL"]').waitFor();
    fail = true;
    await page.locator('.nav[data-view="screener"]').click();
    await page
      .getByRole("button", { name: "Full screener", exact: true })
      .click();
    await page.getByRole("button", { name: "Retry screener" }).waitFor();
    fail = false;
    await page.getByRole("button", { name: "Retry screener" }).click();
    await page.locator(".screener-frame iframe").waitFor();
    console.log(
      "PASS: arbitrary qualified symbols, one chart per selection, links, chart failure/retry and screener failure/retry.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
