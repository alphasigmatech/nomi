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
    const go = () =>
      p.goto(base + "/admin/bridge", { waitUntil: "domcontentloaded" });
    await go();
    await p.getByText(/Sign in to continue/).waitFor();
    assert.equal(await p.getByText("Generate pairing code").count(), 0);
    if (!live) {
      let admin = false,
        paired = false,
        offline = false;
      const now = Date.now(),
        date = new Date(now).toISOString();
      await p.route("**/api/member", (r) =>
        r.fulfill({
          json: {
            configured: true,
            user: { id: "test", name: "Test", admin, verified: true },
            broker: { configured: false },
          },
        }),
      );
      await p.route("**/api/member/preferences", (r) =>
        r.fulfill({ json: { preferences: null, version: 0 } }),
      );
      await go();
      await p.getByText("Administrator access required.").waitFor();
      admin = true;
      await p.route("**/api/admin/bridge*", (r) => {
        if (r.request().method() === "POST") {
          if (r.request().postDataJSON().action === "pair")
            return r.fulfill({
              json: {
                paired: false,
                code: "a".repeat(32),
                expires: new Date(now + 600000).toISOString(),
              },
            });
          paired = false;
        }
        return r.fulfill({
          json: paired
            ? {
                paired: true,
                now: date,
                seen: offline ? new Date(now - 60000).toISOString() : date,
                connected: true,
                quotes: { XAUUSD: [Math.floor(now / 1000), 2000, 2001] },
                rows: [
                  {
                    label: "15m → 1h",
                    count: 90,
                    study: {
                      closed: Math.floor(now / 1000) - 200,
                      side: 1,
                      setup: "Trend",
                      support: 1990,
                      resistance: 2002,
                      atr: 3,
                      n: 7,
                      tested: 0,
                      estimate: null,
                    },
                  },
                ],
              }
            : { paired: false },
        });
      });
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      for (const width of [375, 1500]) {
        await p.setViewportSize({ width, height: 890 });
        await go();
        await click("Generate pairing code");
        await p.getByText("a".repeat(32)).waitFor();
        paired = true;
        offline = false;
        await click("Refresh");
        await p.getByText("MT5 connected",{exact:true}).waitFor();
        await p.getByText("Collecting validation data").waitFor();
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        offline = true;
        await click("Refresh");
        await p.getByText("Bridge offline").waitFor();
        await p.getByText("Historical only").waitFor();
        await click("Disconnect…");
        await click("Cancel");
        assert.ok(paired);
        await click("Disconnect…");
        await click("Revoke and delete data");
        await p.getByText("No desktop paired").waitFor();
      }
      await p.route("**/api/validation?*", (r) =>
        r.fulfill({
          json: {
            now,
            last: now,
            latest: 1,
            calls: [],
            total: 1,
            bridge: [[now - 3600000, 2000]],
            online: true,
          },
        }),
      );
      await p.goto(base + "/intelligence/premium", {
        waitUntil: "domcontentloaded",
      });
      await p.getByText(/Private bridge ·/).waitFor();
      await click("Hide bridge prices");
      await click("Use private bridge");
      await p.getByText(/Private bridge ·/).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log("PASS bridge access and interface", base);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
