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
    await p.goto(base + "/overview?view=watcher", {
      waitUntil: "domcontentloaded",
    });
    const filter = p.getByLabel("Find starred symbols");
    const rows = p.locator(".market-card .watch-row");
    const add = async (symbol) => {
      await filter.fill(symbol);
      await click("Add to Watchlist");
      const search = p.getByLabel("Search instruments");
      assert.equal(await search.inputValue(), symbol);
      await search.press("Enter");
    };
    await add("XAUUSD");
    await add("GBPUSD");
    await rows.nth(1).waitFor();
    assert.equal(await rows.count(), 2);
    const headers = p.locator(".watch-columns span");
    assert.deepEqual(await headers.allTextContents(), [
      "",
      "Symbol",
      "Instrument",
      "Feed",
    ]);
    assert.deepEqual(
      await rows.first().locator("b,span,small").allTextContents(),
      ["GBPUSD", "British Pound / US Dollar", "FX"],
    );
    assert.equal(await p.locator(".watch-feed-note").count(), 0);
    const active = p.locator(".market-card.selected");
    assert.equal(await active.getAttribute("data-market-symbol"), "FX:GBPUSD");
    assert.equal(await p.locator(".watcher-card-grid iframe").count(), 0);
    for (const width of [1440, 1024, 375, 320]) {
      await p.setViewportSize({ width, height: 880 });
      const columns = await headers.evaluateAll((nodes) =>
        nodes.slice(1).map((n) => n.getBoundingClientRect().left),
      );
      const cells = await rows
        .first()
        .locator("b,span,small")
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().left),
        );
      assert.deepEqual(cells, columns);
      assert.ok((await rows.first().boundingBox()).height <= 46);
      assert(
        await p
          .locator("#favourite-cards")
          .evaluate((n) => n.scrollWidth <= n.clientWidth),
      );
    }
    await click("Open OANDA:XAUUSD chart");
    await p.locator('[data-chart-symbol="OANDA:XAUUSD"]').waitFor();
    await click("Cards");
    assert.equal(await headers.count(), 0);
    await p.locator(".watcher-card-grid iframe").nth(1).waitFor();
    assert.equal(
      await active.getAttribute("data-market-symbol"),
      "OANDA:XAUUSD",
    );
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.locator(".watcher-card-grid iframe").nth(1).waitFor();
    await click("List");
    await rows.nth(1).waitFor();
    await click("Remove FX:GBPUSD from Watcher");
    assert.equal(await rows.count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS compact rows, mobile controls, adding favourites and card preference using fixture widgets",
      base,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
