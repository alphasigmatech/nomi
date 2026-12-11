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
    await p.goto(
      (process.env.BASE_URL || "http://localhost:3000") + "/overview",
    );
    const news = p.locator('[data-dashboard-panel="news"]');
    const banks = p.locator('[data-dashboard-panel="centralBanks"]');
    await news.locator(".news-list li").first().waitFor({ timeout: 35000 });
    for (const category of ["Forex", "Commodities", "Stocks", "Crypto"]) {
      await news.getByRole("button", { name: category, exact: true }).click();
      const tags = await news.locator(".news-tags").allTextContents();
      assert.ok(tags.length > 0, category + " has official feed coverage");
      assert.ok(tags.every((t) => t.includes(category)));
    }
    assert.ok((await banks.locator(".news-list li").count()) > 0);
    for (const link of await news
      .locator(".news-list li > a")
      .evaluateAll((nodes) => nodes.map((n) => n.href)))
      assert.ok(link.startsWith("https://"));
    assert.match(await news.locator("time").first().innerText(), /UTC$/);
    await p
      .getByRole("button", { name: "Collapse Market snapshot", exact: true })
      .click();
    await p.waitForTimeout(300);
    async function geometry() {
      return p.locator("[data-dashboard-panel]").evaluateAll((nodes) =>
        nodes.map((n) => {
          const r = n.getBoundingClientRect();
          return {
            id: n.dataset.dashboardPanel,
            x: r.x,
            y: r.y,
            bottom: r.bottom,
            right: r.right,
          };
        }),
      );
    }
    let rects = await geometry();
    const first = rects.find((r) => r.id === "snapshot");
    const below = rects
      .filter((r) => Math.abs(r.x - first.x) < 2 && r.y > first.y)
      .sort((a, b) => a.y - b.y)[0];
    assert.ok(
      Math.abs(below.y - first.bottom - 8) < 2,
      "No tall-row gap under collapsed panel",
    );
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i],
          c = rects[j];
        assert.ok(
          a.right <= c.x + 1 ||
            c.right <= a.x + 1 ||
            a.bottom <= c.y + 1 ||
            c.bottom <= a.y + 1,
          "Panels do not overlap",
        );
      }
    await p
      .getByLabel("Market news width", { exact: true })
      .selectOption("wide");
    await p.waitForTimeout(200);
    assert.ok((await news.boundingBox()).width > 1300);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(200);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    rects = await geometry();
    for (let i = 1; i < rects.length; i++)
      assert.ok(Math.abs(rects[i].y - rects[i - 1].bottom - 8) < 2);
    await p.route("**/api/news", (r) =>
      r.fulfill({
        json: {
          checkedAt: "2026-12-11T00:00:00Z",
          items: [],
          sources: [
            {
              id: "ecb",
              name: "ECB",
              url: "https://www.ecb.europa.eu/rss/press.html",
              kind: "bank",
              status: "unavailable",
              count: 0,
            },
          ],
        },
      }),
    );
    await p.reload();
    await news.getByText(/No matching announcements/).waitFor();
    assert.match(await news.innerText(), /unavailable/);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: live official news, all category filters, source links and timestamps, feed failures, compact stacking, no overlaps, full-width and mobile layouts.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
