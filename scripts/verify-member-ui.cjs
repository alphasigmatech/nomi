const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
const base = process.env.BASE_URL || "http://localhost:3000";
const defaults = {
  items: [{ symbol: "FX:EURUSD", category: "Forex" }],
  categoryOrder: ["Forex", "Commodities", "Stocks", "Crypto"],
  layout: { split: 50, listHeight: 620, chartHeight: 760 },
};
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let cloud = structuredClone(defaults),
      version = 1;
    const broker = {
      name: "[BROKER_NAME]",
      program: "[IB_PROGRAM]",
      registrationURL: null,
      configured: false,
    };
    const member = {
      id: "11111111-1111-4111-8111-111111111111",
      email: "member@example.test",
      name: "Test member",
      verified: true,
      admin: false,
    };
    async function setup() {
      const context = await browser.newContext({
        viewport: { width: 1500, height: 1000 },
      });
      let signedIn = true;
      await context.route(
        "https://s3.tradingview.com/external-embedding/*",
        (r) => r.fulfill({ contentType: "application/javascript", body: stub }),
      );
      await context.route("**/api/member**", async (route) => {
        const req = route.request(),
          path = new URL(req.url()).pathname;
        let data,
          status = 200;
        if (path === "/api/member")
          data = { configured: true, user: signedIn ? member : null, broker };
        else if (path === "/api/member/preferences") {
          if (req.method() === "GET") data = { preferences: cloud, version };
          else {
            const body = req.postDataJSON();
            if (body.version !== version) {
              status = 409;
              data = { error: "Cloud Watcher changed on another device." };
            } else {
              cloud = body.preferences;
              version++;
              data = { version };
            }
          }
        } else if (path === "/api/member/auth") {
          signedIn = req.postDataJSON().action !== "signout";
          data = { message: signedIn ? "Signed in." : "Signed out." };
        } else if (path === "/api/member/ib")
          data = {
            request: null,
            subscription: { subscription_status: "inactive" },
            premiumAccess: false,
            broker,
          };
        else {
          status = 403;
          data = { error: "Administrator access is required." };
        }
        await route.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify(data),
        });
      });
      const page = await context.newPage();
      return { page, context };
    }
    const first = await setup();
    const p = first.page;
    await p.goto(base + "/overview");
    await p.locator('[data-view="watcher"]').click();
    await p.locator('[data-market-symbol="FX:EURUSD"]').waitFor();
    assert.equal(
      await p.locator('[data-market-symbol="OANDA:XAUUSD"]').count(),
      0,
    );
    await p.evaluate(() =>
      localStorage.setItem(
        "nomi-watcher-v2",
        JSON.stringify([{ symbol: "OANDA:XAUUSD", category: "Commodities" }]),
      ),
    );
    await p.goto(base + "/account");
    await p
      .getByRole("button", { name: "Import browser favourites", exact: true })
      .click();
    await p.waitForFunction(() =>
      document
        .querySelector(".member-sync")
        ?.textContent.includes("Cloud saved"),
    );
    assert.equal(cloud.items.length, 2);
    assert.equal(
      await p
        .getByRole("button", { name: "Submit for verification", exact: true })
        .count(),
      0,
    );
    assert.equal(
      await p
        .getByRole("link", { name: "IB review queue →", exact: true })
        .count(),
      0,
    );
    const saved = () =>
      p.locator(".member-sync").filter({ hasText: "Cloud saved" }).waitFor();
    await p.goto(base + "/overview");
    await p
      .getByLabel("Market snapshot height", { exact: true })
      .selectOption("720");
    await saved();
    await p.goto(base + "/intelligence");
    await p
      .getByRole("button", { name: "Collapse Market regime", exact: true })
      .click();
    await saved();
    assert.equal(cloud.boards.overview.sizes.snapshot.height, 720);
    assert.ok(cloud.boards.intelligence.collapsed.includes("regime"));
    const second = await setup();
    const q = second.page;
    await q.goto(base + "/intelligence");
    await q
      .getByRole("button", { name: "Expand Market regime", exact: true })
      .waitFor();
    await q.goto(base + "/overview");
    assert.equal(
      await q
        .getByLabel("Market snapshot height", { exact: true })
        .inputValue(),
      "720",
    );
    await q.locator('[data-view="watcher"]').click();
    await q.locator('[data-market-symbol="OANDA:XAUUSD"]').waitFor();
    await p.goto(base + "/overview");
    await p.locator('[data-view="screener"]').click();
    await p.locator('[data-category="Stocks"]').click();
    await p
      .getByRole("button", { name: "Add NASDAQ:AAPL to Watcher", exact: true })
      .click();
    await p.waitForFunction(() =>
      document
        .querySelector(".member-sync")
        ?.textContent.includes("Cloud saved"),
    );
    await q.locator('[data-view="screener"]').click();
    await q.locator('[data-category="Crypto"]').click();
    await q
      .getByRole("button", {
        name: "Add COINBASE:BTCUSD to Watcher",
        exact: true,
      })
      .click();
    await q
      .getByRole("button", {
        name: "Load cloud version (discard unsaved changes)",
        exact: true,
      })
      .waitFor();
    assert.equal(
      cloud.items.some((item) => item.symbol === "COINBASE:BTCUSD"),
      false,
    );
    await q
      .getByRole("button", {
        name: "Load cloud version (discard unsaved changes)",
        exact: true,
      })
      .click();
    await q.waitForFunction(() =>
      document
        .querySelector(".member-sync")
        ?.textContent.includes("Cloud saved"),
    );
    await q.locator('[data-view="watcher"]').click();
    await q.locator('[data-market-symbol="NASDAQ:AAPL"]').waitFor();
    await p.goto(base + "/account");
    await p.getByText(/Registration is closed/).waitFor();
    assert.equal(await p.getByLabel("Broker account reference").count(), 0);
    assert.doesNotMatch(await p.locator("main").innerText(), /\[BROKER_NAME\]/);
    await p.getByRole("button", { name: "Sign out", exact: true }).click();
    await p
      .getByRole("button", { name: "Sign in", exact: true })
      .first()
      .waitFor();
    await p.goto(base + "/overview");
    await p.locator('[data-view="watcher"]').click();
    await p.locator('[data-market-symbol="OANDA:XAUUSD"]').waitFor();
    assert.equal(
      await p.locator('[data-market-symbol="NASDAQ:AAPL"]').count(),
      0,
    );
    assert.equal(
      await p.locator('[data-market-symbol="FX:EURUSD"]').count(),
      0,
    );
    await p.goto(base + "/account");
    await p.getByLabel("Email", { exact: true }).fill("member@example.test");
    await p
      .getByLabel("Password", { exact: true })
      .fill("example-test-password");
    await p
      .getByRole("button", { name: "Sign in", exact: true })
      .last()
      .click();
    await p.getByRole("button", { name: "Sign out", exact: true }).waitFor();
    await p.setViewportSize({ width: 390, height: 1000 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await first.context.close();
    await second.context.close();
    // Real unconfigured server must fail closed, not accept a spoofed member id.
    const anonymous = await browser.newPage();
    const unauth = await anonymous.request.get(
      base + "/api/member/preferences",
    );
    assert.ok([401, 503].includes(unauth.status()));
    const csrf = await anonymous.request.post(
      base + "/api/member/preferences",
      {
        headers: { Origin: "https://not-nomi.example" },
        data: { userId: member.id, preferences: defaults, version: 0 },
      },
    );
    assert.equal(csrf.status(), 405);
    const blocked = await anonymous.request.put(
      base + "/api/member/preferences",
      {
        headers: { Origin: "https://not-nomi.example" },
        data: { userId: member.id, preferences: defaults, version: 0 },
      },
    );
    assert.equal(blocked.status(), 403);
    console.log(
      "PASS: member cloud preferences, explicit guest import, cross-device loading, conflict protection, signout isolation, sign-in flow, broker placeholders, mobile layout and unauthenticated/origin checks. Auth/data services mocked for UI; SQL isolation tested separately.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
