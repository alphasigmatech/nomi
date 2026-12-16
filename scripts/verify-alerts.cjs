const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://localhost:3000",
  live = base.startsWith("https:");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
    proxy:
      live && process.env.HTTPS_PROXY
        ? { server: process.env.HTTPS_PROXY }
        : undefined,
  });
  try {
    const p = await b.newPage();
    // The inbox now opens over market pages. Isolate third-party frames only.
    await p.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    p.setDefaultTimeout(live ? 22000 : 7000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const now = Date.now(),
      checkedAt = new Date(now).toISOString();
    let down = false;
    if (!live) {
      await p.route("**/api/alerts", (r) =>
        down
          ? r.fulfill({ status: 503, json: {} })
          : r.fulfill({
              json: {
                posts: [
                  {
                    id: "abc",
                    title: "Sample gold note",
                    instrument: "XAUUSD",
                    published_at: checkedAt,
                  },
                ],
              },
            }),
      );
      await p.route("**/api/events", (r) =>
        r.fulfill({
          json: {
            checkedAt,
            saved: [],
            unavailable: [],
            events: [
              {
                agency: "BLS",
                title: "Sample release",
                at: new Date(now + 7200000).toISOString(),
              },
            ],
          },
        }),
      );
    }
    await p.goto(base + "/alerts", { waitUntil: "domcontentloaded" });
    const popup = p.locator("#alert-inbox");
    const trigger = p.locator("header .alert-link");
    await popup.waitFor();
    assert.equal(new URL(p.url()).pathname, "/overview");
    await p.keyboard.press("Escape");
    await popup.waitFor({ state: "hidden" });
    await p.goto(base + "/overview?view=watcher", {
      waitUntil: "domcontentloaded",
    });
    await p.locator("#detail h2").waitFor();
    const ticker = await p.locator("#detail h2").innerText();
    const current = p.url();
    await trigger.click();
    await popup.waitFor();
    await p.mouse.click(4, 4);
    await popup.waitFor({ state: "hidden" });
    await trigger.click();
    await popup.getByRole("button", { name: "Close alerts" }).click();
    await popup.waitFor({ state: "hidden" });
    assert.equal(p.url(), current);
    assert.equal(await p.locator("#detail h2").innerText(), ticker);
    await trigger.click();
    const click = (name) =>
      popup.getByRole("button", { name, exact: true }).click();
    await p.locator(".alert-options summary").click();
    for (const width of [1440, 375]) {
      await p.setViewportSize({ width, height: 860 });
      await p.getByLabel("Release reminder").selectOption("168");
      await p.locator(".inbox-row").first().waitFor();
      await p.waitForFunction(() => {
        const el = document.querySelector("#alert-inbox"),
          rect = el.getBoundingClientRect();
        return (
          rect.x >= 0 &&
          rect.right <= innerWidth &&
          rect.bottom <= innerHeight &&
          el.scrollWidth <= el.clientWidth
        );
      });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    if (!live) {
      await p.getByText("Sample gold note").waitFor();
      await click("Research");
      assert.equal(await p.getByText("Sample gold note").count(), 0);
      await click("Research");
      await p.getByLabel("Release reminder").selectOption("1");
      assert.equal(await p.getByText("Sample release").count(), 0);
      await p.getByLabel("Release reminder").selectOption("48");
    }
    await p.getByText("Checking for updates…").waitFor({ state: "hidden" });
    await click("Mark all read");
    await p.getByText("0 unread", { exact: true }).waitFor();
    await p.reload({ waitUntil: "domcontentloaded" });
    await trigger.click();
    await p.locator(".inbox-row[data-read=true]").first().waitFor();
    await p.getByText("Checking for updates…").waitFor({ state: "hidden" });
    await click("Unread only");
    await p.getByText("No unread alerts.").waitFor();
    await click("Unread only");
    await p
      .getByRole("button", { name: "Mark unread", exact: true })
      .first()
      .click();
    await p.getByText("1 unread", { exact: true }).waitFor();
    if (!live) {
      down = true;
      await click("Refresh alerts");
      await p.getByText("Research feed unavailable.").waitFor();
      down = false;
      await click("Refresh alerts");
      await p.getByText("Sample gold note").waitFor();
      await click("Mark all read");
      await p.getByText("0 unread", { exact: true }).waitFor();
      const mock = (key, json) =>
        p.route("**/api/" + key, (r) => r.fulfill({ json }));
      await mock("member", {
        configured: true,
        user: { id: "a", name: "Test", verified: true, admin: false },
        broker: { configured: false },
      });
      await mock("member/preferences", { preferences: null, version: 0 });
      await p.reload({ waitUntil: "domcontentloaded" });
      await trigger.click();
      await p
        .locator(".inbox-row[data-read=false]")
        .filter({ hasText: "Sample gold note" })
        .waitFor();
      await p.unroute("**/api/member");
      await p.reload({ waitUntil: "domcontentloaded" });
      await trigger.click();
      await p
        .locator(".inbox-row[data-read=true]")
        .filter({ hasText: "Sample gold note" })
        .waitFor();
      await p.evaluate(() => {
        const key = "nomi-alerts-v1:guest";
        localStorage.setItem(
          key,
          JSON.stringify({
            ...JSON.parse(localStorage.getItem(key)),
            last: { XAUUSD: "Bullish" },
          }),
        );
      });
      await mock("context", {
        metrics: [],
        curves: [],
        errors: [],
        real: [
          { date: checkedAt.slice(0, 10), value: 2.1 },
          {
            date: new Date(now - 86400000).toISOString().slice(0, 10),
            value: 2,
          },
        ],
      });
      await mock("positioning", {
        reports: [
          {
            code: "088691",
            family: "commodity",
            reportDate: checkedAt.slice(0, 10),
            weeklyComparison: true,
            status: "ok",
            groups: [{ name: "Managed money", weeklyChange: -1, net: 1 }],
          },
        ],
      });
      await mock("news", {
        checkedAt,
        sources: [],
        items: ["Gold falls", "Gold drops", "Gold slides"].map((title, i) => ({
          id: String(i),
          title,
          url: "https://example.org/" + i,
          source: "Fixture",
          publishedAt: checkedAt,
          categories: [],
        })),
      });
      await p.goto(base + "/intelligence?symbol=XAUUSD", {
        waitUntil: "domcontentloaded",
      });
      await p.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("nomi-alerts-v1:guest")).last
            .XAUUSD === "Bearish",
      );
      await p.locator("header .alert-link").first().click();
      await p.getByText("XAUUSD · Bullish → Bearish").waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS in-app alerts, mobile, filters, unread counts and persistence",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
