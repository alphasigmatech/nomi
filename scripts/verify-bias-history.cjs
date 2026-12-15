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
    const now = Date.now(),
      hour = 3600000,
      checkedAt = new Date(now).toISOString();
    let outage = false,
      old = false;
    if (!live) {
      const mock = (path, get) =>
        p.route("**/api/" + path, (r) => r.fulfill({ json: get() }));
      await mock("context", () => ({
        checkedAt,
        metrics: [],
        curves: [],
        real: [
          { date: checkedAt.slice(0, 10), value: 2 },
          {
            date: new Date(now - 86400000).toISOString().slice(0, 10),
            value: 2.1,
          },
        ],
      }));
      await mock("news", () => ({
        checkedAt: old ? new Date(now - hour).toISOString() : checkedAt,
        sources: [{ status: "ok" }],
        items: [],
      }));
      await mock("stress", () => ({
        checkedAt,
        status: "ok",
        delivery: "snapshot",
        observations: [{ value: 1, date: checkedAt.slice(0, 10) }],
      }));
      await mock("positioning", () => ({
        checkedAt,
        reports: [
          {
            code: "088691",
            status: "ok",
            reportDate: checkedAt.slice(0, 10),
            weeklyComparison: true,
            groups: [{ name: "Managed money", weeklyChange: 1, net: 1 }],
          },
        ],
      }));
      await p.route("**/api/bias-history?*", (r) =>
        outage
          ? r.fulfill({ status: 503, json: {} })
          : r.fulfill({
              json: {
                rows: [
                  { at: now - 4 * hour, label: "Bearish" },
                  { at: now - 3 * hour, label: "Bullish" },
                  { at: now, label: "Bullish" },
                ],
              },
            }),
      );
    }
    const pulse = p.locator(".pulse"),
      history = pulse.getByRole("button", { name: /Bias history/ });
    for (const width of [1866, 375]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(base + "/overview", { waitUntil: "domcontentloaded" });
      await pulse.getByLabel("Bias instrument").selectOption("XAUUSD");
      await pulse.locator(".bias-meta time").waitFor();
      if (!live) await pulse.getByText("Delayed", { exact: true }).waitFor();
      await history.click();
      await pulse.getByText(/Latest ·/).waitFor();
      if (!live) {
        await pulse.getByText(/2 missing hourly samples/).waitFor();
        await pulse.getByText(/Bearish → Bullish/).waitFor();
      }
      await pulse.getByLabel("Bias instrument").selectOption("EURUSD");
      await pulse.getByText(/EURUSD · Shared/).waitFor();
      await pulse.getByText(/Latest ·/).waitFor();
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await history.click();
      assert.equal(await p.locator(".bias-log").count(), 0);
    }
    if (!live) {
      await pulse.getByLabel("Bias instrument").selectOption("XAUUSD");
      await p.context().setOffline(true);
      await pulse
        .locator(".bias-delivery")
        .filter({ hasText: "Snapshot" })
        .waitFor();
      await p.context().setOffline(false);
      await pulse.getByText("Delayed", { exact: true }).waitFor();
      old = true;
      await p.evaluate(() => window.dispatchEvent(new Event("online")));
      await pulse
        .locator(".bias-delivery")
        .filter({ hasText: "Snapshot" })
        .waitFor();
      outage = true;
      await history.click();
      await pulse.getByText(/History unavailable/).waitFor();
      outage = false;
      await pulse.getByText("Retry", { exact: true }).click();
      await pulse.getByText(/Latest ·/).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS bias metadata, history, instrument switching and responsive layout",
      base,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
