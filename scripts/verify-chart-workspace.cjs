const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://localhost:3000",
  live = base.startsWith("https:");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
    proxy:
      live && process.env.HTTPS_PROXY
        ? { server: process.env.HTTPS_PROXY }
        : undefined,
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(live ? 20000 : 8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const charts = async (symbol, n) => {
      await p
        .locator(`.tv-embed iframe[data-symbol="${symbol}"]`)
        .nth(n - 1)
        .waitFor();
      const configs = await p
        .locator(".tv-embed script")
        .evaluateAll((nodes) =>
          nodes.map((node) => JSON.parse(node.textContent)),
        );
      assert.equal(configs.length, n);
      assert(configs.every((c) => c.symbol === symbol));
      return configs;
    };
    const search = async (q) => {
      const field = p.getByLabel("Search instruments");
      await field.fill(q);
      await field.press("Enter");
    };
    await p.goto(base + "/overview?view=watcher", {
      waitUntil: "domcontentloaded",
    });
    await charts("OANDA:XAUUSD", 1);
    await p.locator(".chart-pick").click();
    await search("EURUSD");
    await charts("FX:EURUSD", 1);
    await click("Star active chart");
    await p.locator('[data-reorder-symbol="FX:EURUSD"]').waitFor();
    await click("2 charts");
    await p.getByLabel("Pane 2 interval").selectOption("5");
    assert.deepEqual(
      (await charts("FX:EURUSD", 2)).map((c) => c.interval),
      ["D", "5"],
    );
    await click("4 charts");
    await click("4h");
    await p.getByLabel("Chart style").selectOption("2");
    await p.getByLabel("Chart time zone").selectOption("Asia/Kuala_Lumpur");
    await click("Drawing tools");
    await click("Focus chart");
    assert.equal(
      (await p.locator("#detail").boundingBox()).width,
      p.viewportSize().width,
    );
    await p.keyboard.press("Escape");
    await p.locator('#detail[data-focus="false"]').waitFor();
    await p.reload({ waitUntil: "domcontentloaded" });
    const panes = await charts("FX:EURUSD", 4);
    assert.deepEqual(
      panes.map((c) => c.interval),
      ["240", "5", "240", "15"],
    );
    assert(
      panes.every(
        (c) =>
          c.hide_side_toolbar &&
          c.timezone === "Asia/Kuala_Lumpur" &&
          c.style === "2",
      ),
    );
    await p.keyboard.press("/");
    await search("OANDA:XAUUSD");
    await charts("OANDA:XAUUSD", 4);
    for (const width of [375, 390, 850, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        String(width),
      );
    }
    await click("Reset chart");
    assert.equal((await charts("OANDA:XAUUSD", 1))[0].interval, "D");
    await p
      .locator('[data-reorder-symbol="FX:EURUSD"] .market-card-open')
      .click();
    await charts("FX:EURUSD", 1);
    await click("Unstar active chart");
    await charts("OANDA:XAUUSD", 1);
    assert.deepEqual(errors, []);
    console.log("PASS Watcher workspace with fixture widgets", base);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
