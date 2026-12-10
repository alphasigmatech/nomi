const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    let fail = false;
    await page.route(
      "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js",
      (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: fail
            ? `document.currentScript.dispatchEvent(new Event('error'));`
            : stub,
        }),
    );
    await page.goto(process.env.BASE_URL || "http://localhost:3000");
    for (const [symbol, mapped] of Object.entries({
      EURUSD: "FX:EURUSD",
      GBPUSD: "FX:GBPUSD",
      USDJPY: "FX:USDJPY",
      AUDUSD: "FX:AUDUSD",
      XAUUSD: "OANDA:XAUUSD",
      XAGUSD: "OANDA:XAGUSD",
      WTI: "TVC:USOIL",
      NATGAS: "TVC:NATGAS",
      AAPL: "NASDAQ:AAPL",
      MSFT: "NASDAQ:MSFT",
      NVDA: "NASDAQ:NVDA",
      TSLA: "NASDAQ:TSLA",
      BTCUSD: "COINBASE:BTCUSD",
      ETHUSD: "COINBASE:ETHUSD",
      SOLUSD: "COINBASE:SOLUSD",
      LINKUSD: "COINBASE:LINKUSD",
    })) {
      await page.locator(`[data-symbol="${symbol}"]`).click();
      await page.locator(`iframe[data-symbol="${mapped}"]`).waitFor();
      assert.equal(await page.locator(".tv-embed iframe").count(), 1);
      assert.match(
        await page
          .locator(".tradingview-widget-copyright a")
          .getAttribute("href"),
        new RegExp(encodeURIComponent(mapped)),
      );
    }
    fail = true;
    await page.locator('[data-symbol="EURUSD"]').click();
    await page.getByRole("button", { name: "Retry chart" }).waitFor();
    fail = false;
    await page.getByRole("button", { name: "Retry chart" }).click();
    await page.locator('iframe[data-symbol="FX:EURUSD"]').waitFor();
    console.log(
      "PASS: 16 chart mappings, ticker changes, widget cleanup, external links, failure message and retry.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
