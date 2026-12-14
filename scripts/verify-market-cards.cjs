const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1823, height: 1301 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    await page.goto((process.env.BASE_URL || "http://localhost:3000")+"/overview");
    await page.locator('[data-view="screener"]').click();
    for (const category of ["Forex", "Commodities", "Stocks", "Crypto"]) {
      await page.locator(`[data-category="${category}"]`).click();
      const count = category === "Forex" ? 18 : 9;
      await page.waitForFunction(
        (count) =>
          document.querySelectorAll(".market-card iframe").length === count,
        count,
      );
      assert.equal(await page.locator(".market-card").count(), count);
      assert.equal(await page.locator(".screener-frame").count(), 0);
      const symbols = await page
        .locator(".market-card")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.marketSymbol));
      assert.equal(new Set(symbols).size, count);
    }
    for (const [width, columns] of [
      [1823, 6],
      [1400, 4],
      [1000, 3],
      [800, 2],
      [390, 1],
    ]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(
        await page
          .locator(".market-card-grid")
          .evaluate(
            (n) => getComputedStyle(n).gridTemplateColumns.split(" ").length,
          ),
        columns,
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page
      .getByRole("button", { name: "Full screener", exact: true })
      .click();
    await page.locator(".screener-frame iframe").waitFor();
    assert.equal(await page.locator(".market-card").count(), 0);
    await page
      .getByRole("button", { name: "Market cards", exact: true })
      .click();
    await page.waitForFunction(
      () => document.querySelectorAll(".market-card iframe").length === 9,
    );
    await page.locator('[data-view="watcher"]').click();
    assert.equal(await page.locator(".market-card iframe").count(), 0);
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      0,
    );
    await page.setViewportSize({ width: 1823, height: 1301 });
    await page.locator('[data-view="screener"]').click();
    await page.locator('[data-category="Commodities"]').click();
    const gold = page.locator('[data-market-symbol="OANDA:XAUUSD"]');
    await gold
      .getByRole("button", { name: "Add OANDA:XAUUSD to Watcher", exact: true })
      .click();
    assert.equal(
      await gold.locator(".market-card-star").getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(await page.locator(".market-card-grid").count(), 1);
    await page.reload();
    await page.locator('[data-view="screener"]').click();
    await page.locator('[data-category="Commodities"]').click();
    assert.equal(
      await gold.locator(".market-card-star").getAttribute("aria-pressed"),
      "true",
    );
    await gold
      .locator(".market-card-open")
      .click({ position: { x: 30, y: 95 } });
    assert.equal(
      await page.locator("#detail h2").textContent(),
      "OANDA:XAUUSD",
    );
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      1,
    );
    await page.locator('[data-view="screener"]').click();
    await gold
      .getByRole("button", {
        name: "Remove OANDA:XAUUSD from Watcher",
        exact: true,
      })
      .click();
    assert.equal(
      await gold.locator(".market-card-star").getAttribute("aria-pressed"),
      "false",
    );
    await gold.locator(".market-card-open").focus();
    await page.keyboard.press("Enter");
    assert.equal(
      await page.locator("#detail h2").textContent(),
      "OANDA:XAUUSD",
    );
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      0,
    );
    assert.deepEqual(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("nomi-watcher-v2")),
      ),
      [],
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS: all four card categories, responsive columns, full screener toggle, widget cleanup and independent Watcher.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
