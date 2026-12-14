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
        metrics: [
          {
            id: "CUUR0000SA0",
            previous: { date: "2026-09", value: 3 },
            label: "Test CPI",
            value: 3.2,
            unit: "% YoY",
            date: "2026-10",
            url: "https://www.bls.gov/",
          },
        ],
        curves: [
          { date: date.slice(0, 10), points: [{ label: "10Y", value: 4.2 }] },
        ],
      });
      const data = require("../src/data/bis-policy.json");
      await mock("policy", { data, saved: Object.keys(data) });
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
    const file = {
      format: "nomi-candles-v1",
      captured: "2021-01-01T00:00:00Z",
      series: [
        "EURUSD",
        "USDJPY",
        "USDCAD",
        "GBPUSD",
        "USDCHF",
        "NZDUSD",
        "AUDUSD",
        "XAUUSD",
      ].map((symbol) => ({
        symbol,
        period: "1H",
        bars: Array.from({ length: 41 }, (_, i) => [
          1600000000 + i * 3600,
          100 + i,
        ]),
      })),
    };
    const load = async (data) =>
      p
        .locator(".file-action input")
        .first()
        .setInputFiles({
          name: "fixture.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(data)),
        });
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const overflow = async () =>
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        p.url(),
      );
    const bounds = (selector) =>
      p.locator(selector).evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return [rect.left, document.documentElement.clientWidth - rect.right];
      });
    for (const width of [1440, 375]) {
      await p.setViewportSize({ width, height: 940 });
      await p.goto(base + "/intelligence", { waitUntil: "domcontentloaded" });
      await p
        .locator(
          ".intel-story, [data-dashboard-panel=sentiment] .intel-body details",
        )
        .first()
        .waitFor();
      const panel = (id) => p.locator('[data-dashboard-panel="' + id + '"]');
      const margins = await bounds("[data-markets] .packed-panels");
      assert.deepEqual(margins, [5, 5]);
      assert.deepEqual(await bounds(".market-picker"), margins);
      const overviewLayout = () =>
        p.evaluate(() => localStorage.getItem("nomi-dashboard-v1"));
      const before = await overviewLayout();
      const firstPanel = () =>
        p
          .locator("[data-dashboard-panel]:visible")
          .first()
          .getAttribute("data-dashboard-panel");
      const chooseMarkets = p.locator(
        "[data-markets] [aria-controls=choose-panels]",
      );
      assert.equal(await firstPanel(), "drivers");
      if (width > 850) {
        await panel("sentiment")
          .locator(".panel-drag-handle")
          .dragTo(panel("drivers").locator(".dashboard-panel-header"));
        await button("Resize News sentiment width").press("Home");
        assert.equal((await panel("sentiment").boundingBox()).width, 320);
      } else {
        await button("Move News sentiment earlier").click();
      }
      assert.equal(await firstPanel(), "sentiment");
      await p
        .getByLabel("News sentiment height", { exact: true })
        .selectOption("360");
      await button("Collapse Rates and risk").click();
      await chooseMarkets.click();
      await p
        .getByRole("checkbox", { name: "Market regime", exact: true })
        .uncheck();
      await button("Done").click();
      await p.reload({ waitUntil: "domcontentloaded" });
      await button("Expand Rates and risk").waitFor();
      assert.equal(await firstPanel(), "sentiment");
      assert.equal(await panel("regime").count(), 0);
      assert.equal(
        (await p.locator("#panel-body-sentiment").boundingBox()).height,
        360,
      );
      if (width > 850)
        assert.equal((await panel("sentiment").boundingBox()).width, 320);
      await p.getByLabel("Market thesis").fill("Unsaved test");
      await button("Collapse Daily Brief").click();
      await chooseMarkets.click();
      await p
        .getByRole("checkbox", { name: "Daily Brief", exact: true })
        .uncheck();
      await button("Done").click();
      assert.equal(await panel("brief").isVisible(), false);
      await p.locator('[aria-controls="section-Intelligence"]').click();
      await p.locator('a[href="/intelligence#daily-brief"]').click();
      await p.getByLabel("Market thesis").waitFor();
      assert.equal(
        await p.getByLabel("Market thesis").inputValue(),
        "Unsaved test",
      );
      await p.evaluate(() => window.scrollTo(0, 900));
      assert.equal((await p.locator(".market-picker").boundingBox()).y, 0);
      await button("Reset layout").click();
      assert.equal(await firstPanel(), "drivers");
      assert.equal(
        await p.locator("[data-dashboard-panel]:visible").count(),
        8,
      );
      assert.equal(await overviewLayout(), before);
      await overflow();
      console.log(
        "PASS independent Intelligence layout, restore, sticky selector and unsaved brief",
        width,
      );
      for (const [symbol, title] of Object.entries({
        GBPUSD: "STERLING / US DOLLAR",
        USDJPY: "US DOLLAR / JAPANESE YEN",
        XAGUSD: "SILVER / US DOLLAR",
        USOIL: "WTI CRUDE / US DOLLAR",
        BTCUSD: "BITCOIN / US DOLLAR",
      })) {
        await button(symbol).click();
        await p.getByText(title, { exact: true }).waitFor();
        await overflow();
      }
      const release = p
        .locator("[data-dashboard-panel=surprise]")
        .filter({ hasText: "Economic surprise" });
      assert.equal(
        await p
          .locator(
            '[data-dashboard-panel=drivers] a, a[href="/overview#choose-panels"]',
          )
          .count(),
        0,
      );
      await button("XAUUSD").click();
      await release.getByText("XAUUSD · RELEASE OUTLOOK").waitFor();
      const comparison = release.locator("summary");
      assert.equal(await release.locator("details[open]").count(), 0);
      if (!live) {
        await release
          .locator("strong")
          .filter({ hasText: /Gold could fall/ })
          .waitFor();
        await button("USDJPY").click();
        await release
          .locator("strong")
          .filter({ hasText: /USDJPY could rise/ })
          .waitFor();
      }
      await comparison.click();
      if (!live) {
        await release.getByLabel("Consensus", { exact: true }).fill("3.5");
        await release
          .locator("strong")
          .filter({ hasText: /USDJPY could fall/ })
          .waitFor();
        await release.getByLabel("Consensus", { exact: true }).fill("3.2");
        await release.getByText(/No clear rate signal/).waitFor();
      }
      await release.getByLabel("Consensus", { exact: true }).fill("0");
      await release.getByLabel("Prior", { exact: true }).fill("2.5");
      await release.getByLabel("Revised prior", { exact: true }).fill("2.4");
      await release.getByText("-0.1 pp", { exact: true }).waitFor();
      if (!live) await release.getByText("+3.2 pp", { exact: true }).waitFor();
      await release.getByLabel("Forecast source").fill("Test input");
      await release.getByLabel("Forecast date").fill("2026-01-01");
      await button("Save inputs").click();
      await release.getByText(/Inputs saved/).waitFor();
      await p.reload({ waitUntil: "domcontentloaded" });
      await release.getByText(/your consensus/).waitFor();
      await comparison.click();
      await release.getByText("-0.1 pp", { exact: true }).waitFor();
      await button("Clear inputs").click();
      await release.getByText("Awaiting consensus").waitFor();
      await p.getByLabel("Review central bank priorities").check();
      await p
        .locator("#daily-brief")
        .getByText(/1 of 7 complete/)
        .waitFor();
      await button("EURUSD").click();
      await p.getByText(/ECB minus Fed/).waitFor();
      await p.getByText(/10Y real Treasury yield/).waitFor();
      await p
        .locator("[data-markets] .intel-row")
        .getByText("ECB", { exact: true })
        .waitFor();
      assert.equal(
        await p
          .locator(
            '[data-markets] .intel-row a, [data-markets] .intel-switch a, [data-markets] a[href*="bis.org"]',
          )
          .count(),
        0,
      );
      await p.getByText("EURO / US DOLLAR", { exact: true }).waitFor();
      await overflow();
      await p
        .locator(".intel-nav a")
        .getByText("Premium", { exact: true })
        .click();
      await p.locator(".premium-teaser").first().waitFor();
      await p.getByText("PREMIUM PREVIEW · EURUSD", { exact: true }).waitFor();
      await button("Scenario analysis").click();
      await p.getByText("ALTERNATIVE OUTCOME", { exact: true }).waitFor();
      await button("USDJPY").click();
      await p.getByText(/temporary intervention move/).waitFor();
      await button("Personalised brief").click();
      await p.getByText(/reads no private notes/).waitFor();
      await button("Policy divergence").click();
      await p
        .locator(".intel-preview")
        .getByText(/Fed vs BoJ/)
        .waitFor();
      await button("Weekly outlook").click();
      await p.getByText("FRIDAY REVIEW", { exact: true }).waitFor();
      await button("EURUSD").click();
      assert.deepEqual(await bounds(".intel-grid"), margins);
      assert.equal(await p.locator(".premium-teaser").count(), 4);
      assert.equal(await p.locator(".premium-teaser button").count(), 0);
      await overflow();
      await p.goto(
        base + (width === 375 ? "/overview#choose-panels" : "/overview"),
        { waitUntil: "domcontentloaded" },
      );
      await p.locator("[data-overview] .packed-panels").waitFor();
      assert.deepEqual(await bounds("[data-overview] .packed-panels"), margins);
      console.log(
        "PASS equal Overview and Intelligence gutters",
        width,
        margins,
      );
      const pulse = p.locator(".pulse");
      await pulse.getByLabel("Bias instrument").selectOption("USDJPY");
      await pulse.locator("summary").click();
      await pulse.getByText(/Yen positioning is inverted/).waitFor();
      await overflow();
      await pulse.locator("summary").click();
      await pulse.getByLabel("Bias instrument").selectOption("EURUSD");
      const picker = p.locator("[aria-controls=choose-panels]");
      if (width === 375) await p.locator("#choose-panels").waitFor();
      else await picker.click();
      const toggle = (name) => p.getByRole("checkbox", { name, exact: true });
      await toggle("Market snapshot").uncheck();
      await toggle("Fundamental drivers").check();
      await toggle("News sentiment").check();
      await toggle("Central bank monitor").check();
      await toggle("Rates and risk").check();
      await toggle("Economic surprise").check();
      await toggle("Daily Brief").check();
      await toggle("Premium scenarios").check();
      await toggle("Currency strength").check();
      await toggle("Market regime").check();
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
      await load({ format: "nomi-mt5-v1" });
      await p
        .getByText(/Invalid candle file/)
        .first()
        .waitFor();
      await load(file);
      await p.getByText("1H · Uptrend", { exact: true }).waitFor();
      await p
        .getByText(/Older snapshot/)
        .first()
        .waitFor();
      assert.equal(await p.locator(".fx-line").count(), 8);
      await overflow();
      await button("4H").click();
      await p.getByText(/Incomplete or misaligned/).waitFor();
      await button("1H").click();
      await p.locator(".fx-line").first().waitFor();
      await button("Clear candles").click();
      assert.equal(await p.locator(".fx-line").count(), 0);
      assert.equal(
        await p.getByText("1H · Uptrend", { exact: true }).count(),
        0,
      );
      await button("Reset layout").click();
      await p.locator("#panel-body-snapshot").waitFor();
      assert.equal(await p.locator("#panel-body-sentiment").count(), 0);
      console.log(
        "PASS profiles, Premium previews, Overview selection, hidden-panel ordering and reset",
        width,
      );
    }
    await p.goto(base + "/vault?category=fundamentals&symbol=GBPUSD", {
      waitUntil: "domcontentloaded",
    });
    await p
      .locator("button[aria-pressed=true]")
      .filter({ hasText: "Fundamentals" })
      .waitFor();
    assert.equal(await p.locator(".desk article").count(), 8);
    await p.getByLabel("Search prompts").fill("central bank decoder");
    await p
      .locator(".desk article")
      .getByText(/GBPUSD/)
      .first()
      .waitFor();
    await overflow();
    console.log("PASS public fundamental prompts and profile handoff");
    assert.equal(await p.locator('a[href="/sofia-license.txt"]').count(), 0);
    await p.goto(base + "/trust", { waitUntil: "domcontentloaded" });
    await p.getByText("Check data status →").waitFor();
    assert.equal(await p.getByText("Market data references").count(), 0);
    assert.equal(await p.locator('.desk a[href^="https://"]').count(), 0);
    await overflow();
    await p.setViewportSize({ width: 1440, height: 940 });
    await overflow();
    await p.goto(base + "/", { waitUntil: "domcontentloaded" });
    assert.equal(await p.locator('a[href*="treasury.gov"]').count(), 0);
    await p.goto(base + "/admin/data", { waitUntil: "domcontentloaded" });
    await p.getByText("Sign in to continue →").waitFor();
    assert.equal(await p.locator(".feed-links,.feed-card").count(), 0);
    console.log("PASS public Trust cleanup, Vault and home cleanup");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
