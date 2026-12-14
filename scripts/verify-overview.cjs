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
    const page = await browser.newPage({
      viewport: { width: 1600, height: 1000 },
    });
    let failSnapshot = false;
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body:
          failSnapshot && r.request().url().includes("market-overview")
            ? `document.currentScript.dispatchEvent(new Event('error'));`
            : stub,
      }),
    );
    const base = process.env.BASE_URL || "http://localhost:3000";
    await page.goto(base + "/overview");
    await page.locator('[data-overview-widget="calendar"] iframe').waitFor();
    assert.equal(
      await page.locator("[data-overview-widget] iframe").count(),
      3,
    );
    await page.getByText("No starred symbols yet.", { exact: true }).waitFor();
    // Add directly from Overview, both with no stars and with existing stars.
    await page.locator("#symbol-input").fill("INVALID");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    assert.match(
      await page.locator(".overview-shortcuts").innerText(),
      /exchange-qualified/,
    );
    for (const [symbol, category] of [
      ["FX:EURUSD", "Forex"],
      ["COINBASE:BTCUSD", "Crypto"],
    ]) {
      await page.locator("#symbol-input").fill(symbol);
      await page.locator("#symbol-category").selectOption(category);
      await page
        .getByRole("button", { name: "Add & star", exact: true })
        .click();
      await page.locator(`[data-shortcut="${symbol}"]`).waitFor();
      assert.equal(
        await page.locator('.nav[data-view="overview"]').getAttribute("class"),
        "nav active",
      );
    }
    await page.locator("#symbol-input").fill("COINBASE:BTCUSD");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    assert.equal(await page.locator("[data-shortcut]").count(), 2);
    assert.match(
      await page.locator(".overview-shortcuts").innerText(),
      /already starred/,
    );
    await page.reload();
    await page.locator('[data-shortcut="FX:EURUSD"]').waitFor();
    assert.equal(await page.locator("[data-shortcut]").count(), 2);
    await page.locator('.nav[data-view="watcher"]').click();
    for (const symbol of ["FX:EURUSD", "COINBASE:BTCUSD"])
      await page
        .getByRole("button", {
          name: `Remove ${symbol} from Watcher`,
          exact: true,
        })
        .click();
    await page.locator('.nav[data-view="overview"]').click();
    await page
      .getByRole("button", { name: /Browse Screener to add favourites/ })
      .click();
    await page.locator('.nav[data-view="screener"].active').waitFor();
    await page.locator('.nav[data-view="overview"]').click();
    await page.locator("#symbol-input").fill("NASDAQ:AAPL");
    await page.locator("#symbol-category").selectOption("Stocks");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    await page.locator('.nav[data-view="watcher"]').click();
    await page.getByLabel("Find starred symbols").fill("no match");
    await page.getByLabel("Filter Watcher category").selectOption("Forex");
    await page.locator('.nav[data-view="overview"]').click();
    await page.locator('[data-shortcut="NASDAQ:AAPL"]').click();
    assert.equal(
      await page.getByLabel("Find starred symbols").inputValue(),
      "",
    );
    assert.equal(
      await page.getByLabel("Filter Watcher category").inputValue(),
      "All",
    );
    await page.locator('.tv-embed iframe[data-symbol="NASDAQ:AAPL"]').waitFor();
    await page.locator('.nav[data-view="overview"]').click();
    await page.reload();
    await page.locator('[data-shortcut="NASDAQ:AAPL"]').waitFor();
    await page.locator('[data-shortcut="NASDAQ:AAPL"]').click();
    await page
      .getByRole("button", {
        name: "Remove NASDAQ:AAPL from Watcher",
        exact: true,
      })
      .click();
    await page.locator('.nav[data-view="overview"]').click();
    await page.getByText("No starred symbols yet.", { exact: true }).waitFor();
    for (let i = 0; i < 3; i++) {
      await page.locator('.nav[data-view="screener"]').click();
      assert.equal(await page.locator("[data-overview-widget]").count(), 0);
      await page.locator('.nav[data-view="overview"]').click();
      await page.locator('[data-overview-widget="calendar"] iframe').waitFor();
      assert.equal(
        await page.locator("[data-overview-widget] iframe").count(),
        3,
      );
    }
    for (const width of [1920, 1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `Overflow ${width}`,
      );
    }
    failSnapshot = true;
    await page.reload();
    await page.getByRole("button", { name: "Retry market snapshot" }).waitFor();
    assert.equal(
      await page.locator('[data-overview-widget="calendar"] iframe').count(),
      1,
    );
    failSnapshot = false;
    await page.getByRole("button", { name: "Retry market snapshot" }).click();
    await page.locator('[data-overview-widget="snapshot"] iframe').waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS: /overview, three widgets, empty and saved shortcuts, chart navigation, filter reset, persistence, unstar updates, cleanup, responsive layout and independent widget retry.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
