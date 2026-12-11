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
      viewport: { width: 1823, height: 1301 },
    });
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    await page.goto(process.env.BASE_URL || "http://localhost:3000");
    await page.waitForFunction(
      () => document.querySelector("header time")?.textContent !== "--:--:--",
    );
    assert.equal(await page.locator("header [data-zone]").count(), 3);
    assert.equal(await page.locator("main [data-zone]").count(), 0);
    const colors = await page
      .locator(".header-clock time")
      .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).color));
    assert.equal(new Set(colors).size, 3);
    for (const zone of [
      "Asia/Kuala_Lumpur",
      "America/New_York",
      "Europe/London",
    ])
      assert.match(
        await page.locator(`[data-zone="${zone}"]`).innerText(),
        /^\d{2}:\d{2}:\d{2}$/,
      );
    await page.locator('.nav[data-view="watcher"]').click();
    await page.locator("#symbol-input").fill("XAUUSD");
    await page.getByRole("button", { name: "Add & star", exact: true }).click();
    await page.locator(".tv-embed iframe").waitFor();
    for (const width of [1823, 1440, 1050, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      const rail = await page
        .locator(".watcher-layout > .workspace-content")
        .boundingBox();
      const chart = await page
        .locator(".watcher-layout > .detail-column")
        .boundingBox();
      if (width > 850) {
        assert.ok(
          chart.width > rail.width,
          `Chart should dominate at ${width}`,
        );
        assert.ok(chart.x > rail.x);
      } else
        assert.ok(
          chart.y < rail.y,
          "Mobile chart should precede management controls",
        );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      assert.equal(await page.locator("#symbol-input").count(), 1);
    }
    await page.locator('.nav[data-view="overview"]').click();
    assert.equal(await page.locator("header [data-zone]").count(), 3);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    console.log(
      "PASS: three distinct header clocks, desktop chart priority, mobile chart ordering, controls preserved and responsive overflow.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
