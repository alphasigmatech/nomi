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
    if (!live) {
      const date = new Date().toISOString(),
        mock = (key, json) =>
          p.route("**/api/" + key, (r) => r.fulfill({ json }));
      await mock("context", {
        metrics: [],
        curves: [
          { date: date.slice(0, 10), points: [{ label: "10Y", value: 4.2 }] },
        ],
      });
      await mock("stress", { status: "unavailable", observations: [] });
      await mock("positioning", { reports: [] });
      await mock("news", {
        checkedAt: date,
        sources: [],
        items: ["Gold falls", "Gold drops", "Gold slides"].map((title, i) => ({
          id: String(i),
          title,
          url: "https://example.org/" + i,
          source: "Fixture",
          publishedAt: date,
          categories: [],
        })),
      });
    }
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const overflow = async () =>
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        p.url(),
      );
    for (const width of [1440, 375]) {
      await p.setViewportSize({ width, height: 940 });
      await p.goto(base + "/intelligence", { waitUntil: "domcontentloaded" });
      await p.locator(".intel-story, .intel-body details").first().waitFor();
      await button("EURUSD").click();
      await p.getByText("EURO / US DOLLAR", { exact: true }).waitFor();
      await overflow();
      await p
        .locator(".intel-nav a")
        .getByText("Premium", { exact: true })
        .click();
      await p.locator(".premium-teaser").first().waitFor();
      assert.equal(await p.locator(".premium-teaser").count(), 4);
      assert.equal(await p.locator(".premium-teaser button").count(), 0);
      await overflow();
      await p.goto(base + "/overview", { waitUntil: "domcontentloaded" });
      const picker = p.locator("[aria-controls=choose-panels]");
      await picker.click();
      const toggle = (name) => p.getByRole("checkbox", { name, exact: true });
      await toggle("Market snapshot").uncheck();
      await toggle("Fundamental drivers").check();
      await toggle("News sentiment").check();
      await button("Done").click();
      await p
        .locator("#panel-body-drivers")
        .getByText("EURO / US DOLLAR")
        .waitFor();
      await button("Move News sentiment earlier").click();
      await p.reload({ waitUntil: "domcontentloaded" });
      await p.locator("#panel-body-sentiment").waitFor();
      assert.equal(await p.locator("#panel-body-snapshot").count(), 0);
      const order = await p
        .locator("[data-dashboard-panel]")
        .evaluateAll((ns) => ns.map((n) => n.dataset.dashboardPanel));
      assert.ok(order.indexOf("sentiment") < order.indexOf("drivers"));
      await p
        .locator("#panel-body-sentiment")
        .getByRole("button", { name: "XAUUSD" })
        .click();
      await p
        .locator("#panel-body-drivers")
        .getByText("GOLD / US DOLLAR")
        .waitFor();
      await overflow();
      await button("Reset layout").click();
      await p.locator("#panel-body-snapshot").waitFor();
      assert.equal(await p.locator("#panel-body-sentiment").count(), 0);
      console.log(
        "PASS profiles, Premium previews, Overview selection, hidden-panel ordering and reset",
        width,
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
