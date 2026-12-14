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
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    const url = (process.env.BASE_URL || "http://localhost:3000")+"/overview";
    await page.goto(url);
    await page.locator('.nav[data-view="screener"]').click();
    await page
      .getByRole("button", { name: "Full screener", exact: true })
      .click();
    for (const c of ["Forex", "Stocks", "Crypto", "Commodities"]) {
      await page.locator(`[data-category="${c}"]`).click();
      await page.locator(`[data-screener="${c}"] iframe`).waitFor();
      assert.equal(await page.locator(".screener-frame iframe").count(), 1);
    }
    assert.match(
      await page.locator(".screener-panel").innerText(),
      /not an exhaustive/,
    );
    await page.locator('.nav[data-view="watcher"]').click();
    await page.getByText("Your Watcher is empty.", { exact: true }).waitFor();
    let lastNotice = "";
    const add = async (s, c) => {
      await page.locator('.nav[data-view="overview"]').click();
      await page.locator("#symbol-input").fill(s);
      await page.locator("#symbol-category").selectOption(c);
      await page
        .getByRole("button", { name: "Add & star", exact: true })
        .click();
      lastNotice = await page.locator("main").innerText();
      await page.locator('.nav[data-view="watcher"]').click();
    };
    await add("UNKNOWN", "Stocks");
    assert.match(lastNotice, /exchange-qualified/);
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      0,
    );
    await add(" nasdaq:aapl ", "Stocks");
    await page.locator('button[data-symbol="NASDAQ:AAPL"]').waitFor();
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      1,
    );
    await add("NASDAQ:AAPL", "Stocks");
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      1,
    );
    assert.match(lastNotice, /already starred/);
    await add("FX:EURUSD", "Forex");
    await add("COINBASE:BTCUSD", "Crypto");
    await add("COMEX:GC1!", "Commodities");
    assert.equal(await page.locator(".watcher-category-divider").count(), 4);
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector("#saved-count").textContent === "4",
    );
    await page.locator('.nav[data-view="watcher"]').click();
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      4,
    );
    await page.getByLabel("Find starred symbols").fill("btc");
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      1,
    );
    await page.getByLabel("Find starred symbols").fill("");
    await page.getByLabel("Filter Watcher category").selectOption("Stocks");
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      1,
    );
    await page.getByLabel("Filter Watcher category").selectOption("All");
    await page.locator('button[data-symbol="COINBASE:BTCUSD"]').click();
    await page
      .locator('.tv-embed iframe[data-symbol="COINBASE:BTCUSD"]')
      .waitFor();
    await page
      .getByRole("button", {
        name: "Remove COINBASE:BTCUSD from Watcher",
        exact: true,
      })
      .click();
    assert.equal(
      await page.locator(".watcher-card-grid .market-card").count(),
      3,
    );
    assert.equal(await page.locator("#detail h2").textContent(), "NASDAQ:AAPL");
    await page.locator("#unlock").click();
    assert.equal(await page.locator("dialog").isVisible(), true);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("dialog").isVisible(), false);
    for (const width of [1920, 1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `Watcher overflow ${width}`,
      );
      await page.locator('.nav[data-view="screener"]').click();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `Screener overflow ${width}`,
      );
      await page.locator('.nav[data-view="watcher"]').click();
    }
    // Existing stars migrate once; deliberately empty new lists must not resurrect them.
    await page.evaluate(() => {
      localStorage.removeItem("nomi-watcher-v2");
      localStorage.setItem(
        "nomi-watchlist",
        JSON.stringify(["AAPL", "BTCUSD"]),
      );
    });
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector("#saved-count").textContent === "2",
    );
    await page.locator('.nav[data-view="watcher"]').click();
    for (const symbol of ["NASDAQ:AAPL", "COINBASE:BTCUSD"])
      await page
        .getByRole("button", {
          name: `Remove ${symbol} from Watcher`,
          exact: true,
        })
        .click();
    await page.reload();
    await page.locator('.nav[data-view="watcher"]').click();
    await page.getByText("Your Watcher is empty.", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS: screener categories, empty Watcher, manual symbols, validation, duplicate handling, category/search filters, chart selection, unstar, persistence, legacy migration, membership and responsive layouts.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
