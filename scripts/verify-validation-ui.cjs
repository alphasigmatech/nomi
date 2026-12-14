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
    await p.route("https://s3.tradingview.com/**", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    for (const width of [1866, 375]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(base + "/overview", { waitUntil: "domcontentloaded" });
      await p.getByText("Signal agreement", { exact: true }).waitFor();
      await p.locator(".pulse summary").first().click();
      await p.getByText("Prediction validation →").click();
      await p.getByText(/Sign in with Premium access/).waitFor();
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    if (!live) {
      const now = Date.now(),
        hour = 3600000,
        start = Math.floor(now / hour) * hour - 102 * hour;
      const calls = Array.from({ length: 103 }, (_, i) => ({
        at: start + i * hour,
        side: 1,
      }));
      let denied = true;
      await p.route("**/api/member", (r) =>
        r.fulfill({
          json: {
            configured: true,
            user: { id: "fixture", verified: true, name: "Demo" },
            broker: { configured: false },
          },
        }),
      );
      await p.route("**/api/member/preferences", (r) =>
        r.fulfill({ json: { preferences: null, version: 0 } }),
      );
      await p.route("**/api/validation?*", (r) =>
        denied
          ? r.fulfill({ status: 403, json: {} })
          : r.fulfill({
              json: {
                last: start + 102 * hour,
                now,
                latest: 1,
                calls,
                total: 103,
              },
            }),
      );
      await p.goto(base + "/intelligence/premium?symbol=XAUUSD", {
        waitUntil: "domcontentloaded",
      });
      await p.getByText(/Requires verified IB/).waitFor();
      denied = false;
      const panel = p.locator('[aria-label="Prediction validation"]');
      await panel.getByText("Retry").click();
      await panel.getByText("Collecting validation data").waitFor();
      const file = (symbol) =>
        panel
          .locator("input")
          .setInputFiles({
            name: "test.json",
            mimeType: "application/json",
            buffer: Buffer.from(
              JSON.stringify({
                symbol,
                format: "nomi-hourly-v1",
                closes: Array.from({ length: 102 }, (_, i) => [
                  start + (i + 1) * hour,
                  100 + i,
                ]),
              }),
            ),
          });
      await file("BTCUSD");
      await panel.getByText(/Check the instrument/).waitFor();
      await file("XAUUSD");
      await panel.getByText("99.0%", { exact: true }).waitFor();
      for (const label of ["4H", "1D", "1W"]) {
        await panel.getByText(label, { exact: true }).click();
        await panel.getByText("Collecting validation data").waitFor();
      }
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await panel.getByText("Clear prices").click();
      await panel.getByText(/Waiting for private/).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS validation interface, public agreement and Premium access",
      base,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
