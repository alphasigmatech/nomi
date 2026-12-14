const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://localhost:3000";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 880 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const now = new Date().toISOString(),
      date = now.slice(0, 10);
    let recovery = false;
    const calls = {};
    await page.route("https://s3.tradingview.com/**", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    await page.route(
      /\/api\/(context|news|stress|positioning|policy)$/,
      (r) => {
        const endpoint = r.request().url().split("/").at(-1);
        calls[endpoint] = (calls[endpoint] || 0) + 1;
        if (endpoint === "positioning" && !recovery)
          return r.fulfill({ status: 503, json: {} });
        const responses = {
          policy: {
            data: Object.fromEntries(
              ["US", "XM", "GB", "JP"].map((c) => [c, [{ date, rate: 0 }]]),
            ),
            saved: recovery ? [] : ["GB"],
          },
          context: {
            real: [{ value: 1, date: recovery ? date : "2021-01-01" }],
            metrics: ["A", "B", "C"].map((id) => ({
              id,
              date: date.slice(0, 7),
              value: 0,
              label: id,
            })),
            curves: [],
            errors: ["Unavailable"],
          },
          news: {
            sources: ["fed", "ecb", "sec", "eia"].map((id) => ({
              id,
              status: id === "sec" && !recovery ? "unavailable" : "ok",
              kind: "bank",
              count: 1,
            })),
            items: [
              {
                id: "1",
                title: "Headline",
                publishedAt: now,
                categories: [],
                kind: "bank",
              },
            ],
          },
          stress: {
            observations: [{ date, value: 0 }],
            delivery: recovery ? "live" : "snapshot",
            status: "ok",
          },
          positioning: {
            reports: Array.from({ length: 8 }, (_, i) => ({
              code: i ? "test" + i : "088691",
              status: "ok",
              reportDate: date,
              groups: [],
            })),
          },
        };
        return r.fulfill({ json: { checkedAt: now, ...responses[endpoint] } });
      },
    );
    await page.goto(base + "/overview");
    const status = page.locator(".data-status");
    const picker = page.getByRole("button", { name: /^Choose panels/ });
    assert.equal(await status.isVisible(), false);
    await picker.click();
    await status.locator("summary").click();
    const button = status.getByRole("button", { name: "Refresh data" });
    await page.locator(".data-status button:enabled").waitFor();
    assert.match(await status.innerText(), /Snapshot/);
    assert.match(await status.innerText(), /Partial · 3\/4/);
    assert.match(await status.innerText(), /CFTC unavailable/i);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.match(await status.innerText(), /Real older data/i);
    assert.match(await status.innerText(), /BIS snapshot/i);
    recovery = true;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await status.getByText("Available · 8/8", { exact: true }).waitFor();
    await page.locator(".data-status button:enabled").waitFor();
    await button.click();
    await status.getByText("Available · 8/8", { exact: true }).waitFor();
    assert.doesNotMatch(await status.innerText(), /Snapshot|Partial/);
    await page.waitForFunction(
      () => !document.querySelector(".data-status button").disabled,
    );
    assert.deepEqual(calls, {
      context: 3,
      positioning: 3,
      news: 3,
      stress: 3,
      policy: 3,
    });
    await page.getByRole("button", { name: "Done", exact: true }).click();
    assert.equal(await status.isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: shared feed requests, partial data, snapshot, outages, manual recovery and mobile width",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
