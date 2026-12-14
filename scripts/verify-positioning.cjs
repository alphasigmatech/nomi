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
    // Optional public Nomi response captured for environments where CFTC is unreachable.
    if (process.env.NOMI_POSITIONING_FIXTURE) {
      const data = JSON.parse(
        require("node:fs").readFileSync(
          process.env.NOMI_POSITIONING_FIXTURE,
          "utf8",
        ),
      );
      await p.route("**/api/positioning", (r) => r.fulfill({ json: data }));
    }
    await p.goto(
      (process.env.BASE_URL || "http://localhost:3000") + "/overview",
    );
    const panel = p.locator('[data-dashboard-panel="positioning"]');
    await panel.locator("tbody tr").first().waitFor({ timeout: 40000 });
    const options = await p
      .locator("#cftc-instrument option")
      .evaluateAll((nodes) => nodes.map((n) => n.value));
    assert.equal(options.length, 8);
    for (const code of options) {
      await p.getByLabel("Instrument", { exact: true }).selectOption(code);
      await panel.locator("tbody tr").first().waitFor();
      assert.equal(await panel.locator("tbody tr").count(), 5);
      assert.match(
        await panel.locator(".position-report-meta").innerText(),
        /Positions as of: \d{4}-\d{2}-\d{2}/,
      );
      const text = await panel.locator("tbody tr").first().innerText();
      assert.match(
        text,
        ["088691", "084691", "067651"].includes(code)
          ? /Managed money/
          : /Asset managers/,
      );
    }
    assert.equal(
      await panel
        .locator('a[href^="https://publicreporting.cftc.gov/"]')
        .count(),
      2,
    );
    await p
      .getByLabel("CFTC positioning width", { exact: true })
      .selectOption("wide");
    await p
      .getByRole("button", { name: "Collapse CFTC positioning", exact: true })
      .click();
    assert.equal(await panel.locator("table").count(), 0);
    await p
      .getByRole("button", { name: "Expand CFTC positioning", exact: true })
      .click();
    await panel.locator("table").waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(200);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.route("**/api/positioning", (r) =>
      r.fulfill({
        json: {
          checkedAt: "2026-12-11T00:00:00Z",
          reports: [
            {
              code: "088691",
              name: "Gold",
              family: "commodity",
              reportDate: null,
              previousDate: null,
              weeklyComparison: false,
              groups: [],
              sourceUrl: "https://publicreporting.cftc.gov/d/rxbv-e226",
              dataUrl:
                "https://publicreporting.cftc.gov/resource/rxbv-e226.json",
              status: "unavailable",
            },
          ],
        },
      }),
    );
    await p.reload();
    await panel.getByRole("button", { name: "Retry positioning" }).waitFor();
    assert.equal(await panel.locator("table").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: eight CFTC instruments, report dates, distinct trader labels, source links, resize/collapse, mobile and unavailable-source states.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
