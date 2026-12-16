const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1823, height: 1301 } });
    await p.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    await p.goto((process.env.BASE_URL || "http://localhost:3000")+"/overview");
    const items = [
      { symbol: "FX:GBPUSD", category: "Forex" },
      { symbol: "FX:EURUSD", category: "Forex" },
      { symbol: "OANDA:XAUUSD", category: "Commodities" },
      { symbol: "NASDAQ:AAPL", category: "Stocks" },
    ];
    await p.evaluate((items) => {
      localStorage.setItem("nomi-watcher-v2", JSON.stringify(items));
      localStorage.setItem(
        "nomi-watcher-layout-v1",
        JSON.stringify({ split: 50, listHeight: 1050, chartHeight: 760 }),
      );
    }, items);
    const reopen = async () => {
      await p.reload();
      await p.locator('[data-view="watcher"]').click();
      await p.locator(".watcher-card-grid").waitFor();
    };
    await reopen();
    const order = () =>
      p
        .locator(".watcher-category-divider")
        .evaluateAll((ns) => ns.map((n) => n.dataset.reorderCategory));
    const cardOrder = () =>
      p
        .locator("[data-reorder-symbol]")
        .evaluateAll((ns) => ns.map((n) => n.dataset.reorderSymbol));
    const drag = async (source, target, cancel = false) => {
      const a = await p
        .getByRole("button", {
          name: `Reorder ${source} category`,
          exact: true,
        })
        .boundingBox();
      const z = await p
        .locator(`h3[data-reorder-category="${target}"]`)
        .boundingBox();
      await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await p.mouse.down();
      await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 8 });
      if (cancel) await p.keyboard.press("Escape");
      await p.mouse.up();
    };
    await drag("Commodities", "Forex");
    assert.deepEqual(await order(), ["Commodities", "Forex", "Stocks"]);
    assert.deepEqual(await cardOrder(), [
      "OANDA:XAUUSD",
      "FX:GBPUSD",
      "FX:EURUSD",
      "NASDAQ:AAPL",
    ]);
    await reopen();
    assert.deepEqual(await order(), ["Commodities", "Forex", "Stocks"]);
    await p
      .getByRole("button", { name: "Reorder Stocks category", exact: true })
      .focus();
    await p.keyboard.press("ArrowUp");
    assert.deepEqual(await order(), ["Commodities", "Stocks", "Forex"]);
    await drag("Forex", "Commodities", true);
    assert.deepEqual(await order(), ["Commodities", "Stocks", "Forex"]);
    await p.getByLabel("Find starred symbols").fill("USD");
    assert.deepEqual(await order(), ["Commodities", "Forex"]);
    await p
      .getByRole("button", { name: "Reorder Forex category", exact: true })
      .focus();
    await p.keyboard.press("ArrowUp");
    await p.getByLabel("Find starred symbols").fill("");
    assert.deepEqual(await order(), ["Forex", "Commodities", "Stocks"]);
    await p
      .getByRole("button", {
        name: "Remove OANDA:XAUUSD from Watcher",
        exact: true,
      })
      .click();
    await p.locator('[data-view="screener"]').click();
    await p.locator('[data-category="Commodities"]').click();
    await p
      .getByRole("button", { name: "Add OANDA:XAUUSD to Watcher", exact: true })
      .click();
    await p.locator('[data-view="watcher"]').click();
    assert.deepEqual(await order(), ["Forex", "Commodities", "Stocks"]);
    await p.evaluate(() =>
      localStorage.setItem(
        "nomi-watcher-categories-v1",
        JSON.stringify(["Crypto", "Crypto", "invalid", "Stocks"]),
      ),
    );
    await reopen();
    assert.deepEqual(await order(), ["Stocks", "Forex", "Commodities"]);
    await p.setViewportSize({ width: 390, height: 1000 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(
      "PASS: category drag/keyboard reorder, persistence, card order preservation, cancellation, filtered reorder, restored categories, invalid saved values and mobile layout.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
