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
    const seed = [
      { symbol: "FX:EURUSD", category: "Forex" },
      { symbol: "FX:GBPUSD", category: "Forex" },
      { symbol: "FX:USDJPY", category: "Forex" },
      { symbol: "OANDA:XAUUSD", category: "Commodities" },
    ];
    await p.evaluate(
      (items) => localStorage.setItem("nomi-watcher-v2", JSON.stringify(items)),
      seed,
    );
    await p.reload();
    await p.locator('[data-view="watcher"]').click();
    const order = () =>
      p
        .locator("[data-reorder-symbol]")
        .evaluateAll((ns) => ns.map((n) => n.dataset.reorderSymbol));
    const saved = () =>
      p.evaluate(() =>
        JSON.parse(localStorage.getItem("nomi-watcher-v2")).map(
          (n) => n.symbol,
        ),
      );
    await p.locator(".watcher-card-grid").waitFor();
    assert.equal(await p.locator(".watcher-card-grid").count(), 1);
    assert.equal(await p.locator(".watcher-category-divider").count(), 2);
    const chart = await p.locator("#detail h2").textContent();
    async function drag(source, target, cancel = false) {
      const a = await p
        .getByRole("button", { name: `Reorder ${source}`, exact: true })
        .boundingBox();
      const z = await p
        .locator(`[data-reorder-symbol="${target}"]`)
        .boundingBox();
      await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await p.mouse.down();
      await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 8 });
      if (cancel) await p.keyboard.press("Escape");
      await p.mouse.up();
    }
    await drag("FX:EURUSD", "FX:USDJPY");
    assert.deepEqual(await order(), [
      "FX:GBPUSD",
      "FX:USDJPY",
      "FX:EURUSD",
      "OANDA:XAUUSD",
    ]);
    assert.deepEqual(await saved(), await order());
    assert.equal(await p.locator("#detail h2").textContent(), chart);
    await p.reload();
    await p.locator('[data-view="watcher"]').click();
    await p.locator(".watcher-card-grid").waitFor();
    assert.deepEqual(await saved(), await order());
    await drag("FX:GBPUSD", "OANDA:XAUUSD");
    assert.deepEqual(await saved(), [
      "FX:GBPUSD",
      "FX:USDJPY",
      "FX:EURUSD",
      "OANDA:XAUUSD",
    ]);
    await p.getByLabel("Find starred symbols").fill("USD");
    await p
      .getByRole("button", { name: "Reorder FX:EURUSD", exact: true })
      .focus();
    await p.keyboard.press("ArrowLeft");
    assert.deepEqual(await saved(), [
      "FX:GBPUSD",
      "FX:EURUSD",
      "FX:USDJPY",
      "OANDA:XAUUSD",
    ]);
    await drag("FX:GBPUSD", "FX:USDJPY", true);
    assert.deepEqual(await saved(), [
      "FX:GBPUSD",
      "FX:EURUSD",
      "FX:USDJPY",
      "OANDA:XAUUSD",
    ]);
    await p
      .getByRole("button", {
        name: "Remove FX:EURUSD from Watcher",
        exact: true,
      })
      .click();
    assert.deepEqual(await saved(), ["FX:GBPUSD", "FX:USDJPY", "OANDA:XAUUSD"]);
    await p.setViewportSize({ width: 390, height: 1000 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(
      "PASS: one grid, category dividers, drag ordering, persistence, keyboard ordering, cancelled/cross-category drops, removal and mobile layout.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
