const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await p.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    await p.goto(
      (process.env.BASE_URL || "http://localhost:3000") + "/overview",
    );
    const panel = p.locator('[data-dashboard-panel="yield"]');
    await panel.locator(".yield-chart").waitFor({ timeout: 45000 });
    assert.match(await panel.innerText(), /Data updated: \d{4}-\d{2}-\d{2}/);
    const macro = p.locator('[data-dashboard-panel="macro"]');
    assert.equal(await macro.locator("a").count(), 0);
    assert.equal(await panel.locator("a").count(), 0);
    assert.match(await macro.innerText(), /Last checked:/);
    await p
      .getByLabel("Yield curve width", { exact: true })
      .selectOption("wide");
    await p
      .getByLabel("Yield curve height", { exact: true })
      .selectOption("720");
    assert.equal(await panel.getAttribute("data-wide"), "true");
    assert.equal(
      Math.round(
        (await panel.locator(".resizable-panel-body").boundingBox()).height,
      ),
      720,
    );
    await p.reload();
    await panel.waitFor();
    assert.equal(
      await p.getByLabel("Yield curve height", { exact: true }).inputValue(),
      "720",
    );
    assert.equal(await panel.getAttribute("data-wide"), "true");
    const handle = panel.locator(".panel-resize-grip");
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 100, {
      steps: 5,
    });
    await p.mouse.up();
    assert.equal(
      await p.getByLabel("Yield curve height", { exact: true }).inputValue(),
      "620",
    );
    await p.reload();
    await panel.waitFor();
    assert.equal(
      await p.getByLabel("Yield curve height", { exact: true }).inputValue(),
      "620",
    );
    await p.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.getByRole("button", { name: "Reset layout", exact: true }).click();
    assert.equal(
      await p.getByLabel("Yield curve height", { exact: true }).inputValue(),
      "auto",
    );
    // Partial source outage stays visible as unavailable; values are never fabricated.
    await p.route("**/api/context", (r) =>
      r.fulfill({
        json: {
          checkedAt: "2026-12-11T03:00:00Z",
          curves: [],
          metrics: [
            {
              id: "test",
              label: "Unemployment",
              value: null,
              date: null,
              unit: "%",
              source: "BLS",
              url: "https://www.bls.gov/",
              note: "Unavailable test",
            },
          ],
          errors: ["Source unavailable"],
        },
      }),
    );
    await p.reload();
    await p.getByRole("button", { name: "Retry data" }).first().waitFor();
    assert.equal(await panel.locator(".yield-chart").count(), 0);
    assert.match(await p.locator(".macro-tiles").innerText(), /Unavailable/);
    console.log(
      "PASS: live official observations, compact footers, width/height and drag resize persistence, mobile overflow, reset and partial outages.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
