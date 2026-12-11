const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1823, height: 1301 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    const url = (process.env.BASE_URL || "http://localhost:3000") + "/overview";
    const order = () =>
      page
        .locator("[data-dashboard-panel]")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.dashboardPanel));
    const ready = () =>
      page.locator('[data-dashboard-panel="shortcuts"]').waitFor();
    await page.goto(url);
    await ready();
    assert.deepEqual(await order(), [
      "snapshot",
      "heatmap",
      "calendar",
      "shortcuts",
      "macro",
      "yield",
      "centralBanks",
      "news",
      "positioning",
      "stress",
    ]);
    await page.locator('[data-overview-widget="snapshot"] iframe').waitFor();
    await page
      .getByRole("button", { name: "Collapse Market snapshot", exact: true })
      .click();
    assert.equal(
      await page.locator('[data-overview-widget="snapshot"] iframe').count(),
      0,
    );
    await page
      .getByRole("button", {
        name: "Move Watcher shortcuts earlier",
        exact: true,
      })
      .focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await order(), [
      "snapshot",
      "heatmap",
      "shortcuts",
      "calendar",
      "macro",
      "yield",
      "centralBanks",
      "news",
      "positioning",
      "stress",
    ]);
    await page.reload();
    await ready();
    assert.deepEqual(await order(), [
      "snapshot",
      "heatmap",
      "shortcuts",
      "calendar",
      "macro",
      "yield",
      "centralBanks",
      "news",
      "positioning",
      "stress",
    ]);
    assert.equal(
      await page
        .getByRole("button", { name: "Expand Market snapshot" })
        .getAttribute("aria-expanded"),
      "false",
    );
    await page.getByRole("button", { name: "Expand Market snapshot" }).click();
    await page.locator('[data-overview-widget="snapshot"] iframe').waitFor();
    await page
      .locator('[data-dashboard-panel="calendar"] .panel-drag-handle')
      .dragTo(
        page.locator(
          '[data-dashboard-panel="snapshot"] .dashboard-panel-header',
        ),
      );
    assert.deepEqual(await order(), [
      "calendar",
      "snapshot",
      "heatmap",
      "shortcuts",
      "macro",
      "yield",
      "centralBanks",
      "news",
      "positioning",
      "stress",
    ]);
    await page
      .getByRole("button", { name: "Reset layout", exact: true })
      .click();
    assert.deepEqual(await order(), [
      "snapshot",
      "heatmap",
      "calendar",
      "shortcuts",
      "macro",
      "yield",
      "centralBanks",
      "news",
      "positioning",
      "stress",
    ]);
    for (const width of [1440, 850, 390]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    for (const raw of [
      "{bad",
      JSON.stringify({
        order: ["unknown", "calendar", "calendar"],
        collapsed: ["snapshot", "invalid"],
      }),
    ]) {
      await page.evaluate(
        (raw) => localStorage.setItem("nomi-dashboard-v1", raw),
        raw,
      );
      await page.reload();
      await ready();
      const values = await order();
      assert.equal(values.length, 10);
      assert.equal(new Set(values).size, 10);
    }
    // Persistence failure must leave interactive controls usable and explain the limitation.
    await page.evaluate(() => {
      Storage.prototype.setItem = function () {
        throw new Error("Storage blocked");
      };
    });
    await page
      .getByRole("button", { name: "Reset layout", exact: true })
      .click();
    assert.match(
      await page.locator(".dashboard-warning").innerText(),
      /could not save/,
    );
    assert.deepEqual(await order(), [
      "snapshot",
      "heatmap",
      "calendar",
      "shortcuts",
      "macro",
      "yield",
      "centralBanks",
      "news",
      "positioning",
      "stress",
    ]);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: collapse/unload/expand, keyboard and drag reorder, persistence, reset, responsive layout, malformed preferences and blocked storage.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
