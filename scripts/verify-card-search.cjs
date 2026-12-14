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
    await p.locator('[data-view="screener"]').click();
    const search = p.getByRole("searchbox", { name: "Search market cards" });
    await search.fill("gold");
    assert.equal(
      await p.locator('[data-market-symbol="OANDA:XAUUSD"]').count(),
      1,
    );
    await search.fill("eurusd");
    assert.equal(await p.locator(".market-card").count(), 1);
    await search.fill("unknown");
    assert.equal(await p.locator(".market-card").count(), 0);
    await search.press("Enter");
    assert.match(await p.locator("main").innerText(), /EXCHANGE:SYMBOL/);
    await p.locator('[data-category="Stocks"]').click();
    assert.equal(await search.inputValue(), "");
    await search.fill(" nasdaq:amd ");
    await search.press("Enter");
    await p.locator('[data-market-symbol="NASDAQ:AMD"] iframe').waitFor();
    await p
      .getByRole("button", { name: "Add NASDAQ:AMD to Watcher", exact: true })
      .click();
    await p
      .locator('[data-market-symbol="NASDAQ:AMD"] .market-card-open')
      .click();
    assert.equal(await p.locator("#detail h2").textContent(), "NASDAQ:AMD");
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("nomi-watcher-v2"))[0].category,
      ),
      "Stocks",
    );
    await p.reload();
    await p.locator('[data-view="screener"]').click();
    await search.fill("amd");
    assert.equal(
      await p.locator('[data-market-symbol="NASDAQ:AMD"]').count(),
      1,
    );
    await p.getByRole("button", { name: "Full screener", exact: true }).click();
    await p.locator(".screener-frame iframe").waitFor();
    await search.fill("bitcoin");
    assert.equal(await p.locator(".screener-frame").count(), 0);
    assert.equal(
      await p.locator('[data-market-symbol="COINBASE:BTCUSD"]').count(),
      1,
    );
    await p.setViewportSize({ width: 390, height: 1000 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(
      "PASS: ticker/name search, cross-category matches, unknown input, requested symbols, star/category persistence, chart selection, full screener switch and mobile layout.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
