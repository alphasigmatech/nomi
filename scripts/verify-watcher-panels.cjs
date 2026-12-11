const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1823, height: 1301 },
    });
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    await page.goto(process.env.BASE_URL || "http://localhost:3000");
    const open = () => page.locator('[data-view="watcher"]').click();
    await open();
    assert.equal(await page.locator("#symbol-input").count(), 0);
    assert.equal(
      await page.locator("#detail h2").textContent(),
      "OANDA:XAUUSD",
    );
    const seed = async (items) => {
      await page.evaluate(
        (items) =>
          localStorage.setItem("nomi-watcher-v2", JSON.stringify(items)),
        items,
      );
      await page.reload();
      await open();
    };
    await seed([{ symbol: "FX:EURUSD", category: "Forex" }]);
    assert.equal(await page.locator("#detail h2").textContent(), "FX:EURUSD");
    await seed([
      { symbol: "FX:EURUSD", category: "Forex" },
      { symbol: "OANDA:XAUUSD", category: "Commodities" },
    ]);
    assert.equal(
      await page.locator("#detail h2").textContent(),
      "OANDA:XAUUSD",
    );
    await page
      .getByRole("button", {
        name: "Remove OANDA:XAUUSD from Watcher",
        exact: true,
      })
      .click();
    assert.equal(await page.locator("#detail h2").textContent(), "FX:EURUSD");
    const drag = async (label, x, y) => {
      const box = await page
        .getByRole("button", { name: label, exact: true })
        .boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        box.x + box.width / 2 + x,
        box.y + box.height / 2 + y,
        { steps: 6 },
      );
      await page.mouse.up();
    };
    await drag("Resize Watcher panel widths", 140, 0);
    await drag("Resize favourites height", 0, 70);
    await drag("Resize chart height", 0, 90);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("nomi-watcher-layout-v1")),
    );
    assert.ok(saved.split > 50);
    assert.ok(saved.listHeight > 620);
    assert.ok(saved.chartHeight > 760);
    await page.reload();
    await open();
    assert.equal(
      Math.round(
        (await page.locator(".watcher-favourites").boundingBox()).height,
      ),
      saved.listHeight,
    );
    assert.equal(
      Math.round((await page.locator(".watcher-monitor").boundingBox()).height),
      saved.chartHeight,
    );
    await page
      .getByRole("button", { name: "Resize chart height", exact: true })
      .focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(
      Math.round((await page.locator(".watcher-monitor").boundingBox()).height),
      saved.chartHeight + 20,
    );
    await page
      .getByRole("button", { name: "Reset sizes", exact: true })
      .click();
    assert.equal(
      Math.round(
        (await page.locator(".watcher-favourites").boundingBox()).height,
      ),
      620,
    );
    for (const width of [1000, 850, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    console.log(
      "PASS: simplified Watcher, gold/default favourite selection, removal fallback, width/height dragging, persistence, keyboard resize, reset and mobile layout.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
