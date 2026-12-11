const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1100 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    const url = (process.env.BASE_URL || "http://localhost:3000") + "/overview";
    await p.goto(url);
    const panel = p.locator('[data-dashboard-panel="stress"]');
    await panel.locator(".stress-reading").waitFor({ timeout: 40000 });
    assert.match(
      await panel.innerText(),
      /Observation: week ending \d{4}-\d{2}-\d{2}/,
    );
    assert.match(await panel.innerText(), /FRED last updated: \d/);
    assert.equal(
      await panel
        .locator('a[href="https://fred.stlouisfed.org/series/STLFSI4"]')
        .count(),
      1,
    );
    await panel.locator("summary").click();
    assert.ok((await panel.locator("tbody tr").count()) > 1);
    await p
      .getByLabel("Financial stress width", { exact: true })
      .selectOption("wide");
    await p
      .getByRole("button", { name: "Collapse Financial stress", exact: true })
      .click();
    assert.equal(await panel.locator(".stress-reading").count(), 0);
    await p
      .getByRole("button", { name: "Expand Financial stress", exact: true })
      .click();
    await panel.locator(".stress-reading").waitFor();
    await p.setViewportSize({ width: 390, height: 1000 });
    await p.waitForTimeout(200);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (const [value, label] of [
      [1, "Above-average"],
      [-1, "Below-average"],
      [0, "Normal"],
    ]) {
      await p.route("**/api/stress", (r) =>
        r.fulfill({
          json: {
            checkedAt: "2026-12-11T00:00:00Z",
            sourceUpdatedAt: null,
            delivery: "snapshot",
            status: "ok",
            observations: [
              { date: "2026-12-04", value },
              { date: "2026-11-27", value: 0 },
            ],
          },
        }),
      );
      await p.reload();
      await panel.locator(".stress-reading").waitFor();
      assert.match(await panel.innerText(), /Saved official snapshot/);
      assert.match(
        await panel.locator(".stress-reading").innerText(),
        new RegExp(label),
      );
    }
    await p.route("**/api/stress", (r) =>
      r.fulfill({
        json: {
          checkedAt: "2026-12-11T00:00:00Z",
          sourceUpdatedAt: null,
          status: "unavailable",
          observations: [],
        },
      }),
    );
    await p.reload();
    await panel.getByRole("button", { name: "Retry stress data" }).waitFor();
    assert.equal(await panel.locator(".stress-reading").count(), 0);
    assert.equal(await panel.locator(".stress-chart").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: live FRED reading, source-update and observation dates, source link, history, dashboard controls, mobile, all baseline states and outages.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
