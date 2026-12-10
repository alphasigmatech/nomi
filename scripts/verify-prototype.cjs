const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROMIUM_PATH ||
      (require("node:fs").existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined),
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  await page.route(
    "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js",
    (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
  );
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:3000");
  await page.locator("tbody tr").first().waitFor();
  assert.equal(await page.locator("tbody tr").count(), 16);
  for (const c of ["Forex", "Commodities", "Stocks", "Crypto"]) {
    await page.locator(`.tab[data-category="${c}"]`).click();
    assert.equal(await page.locator("tbody tr").count(), 4);
  }
  await page.locator('.tab[data-category="All"]').click();
  await page.locator("#search").fill("gold");
  assert.equal(await page.locator("tbody tr").count(), 1);
  assert.match(await page.locator("#detail").innerText(), /XAUUSD/);
  await page.locator("#search").fill("no such instrument");
  assert.match(await page.locator("#results").innerText(), /No instruments/);
  await page.locator("#search").fill("");
  await page.locator("#direction").selectOption("Bearish");
  assert.equal(await page.locator("tbody tr").count(), 4);
  await page.locator("#direction").selectOption("All");
  await page.locator('[data-symbol="GBPUSD"]').click();
  assert.match(await page.locator("#detail").innerText(), /GBPUSD/);
  await page.getByRole("button", { name: "Save GBPUSD", exact: true }).click();
  await page.reload();
  await page.waitForFunction(
    () => document.querySelector("#saved-count")?.textContent === "5",
  );
  assert.equal(await page.locator("#saved-count").innerText(), "5");
  await page.locator('.nav[data-view="watcher"]').click();
  assert.equal(await page.locator(".group-title").count(), 4);
  assert.equal(await page.locator("tbody tr").count(), 5);
  await page
    .getByRole("button", { name: "Remove GBPUSD", exact: true })
    .click();
  assert.equal(await page.locator("tbody tr").count(), 4);
  await page.waitForFunction(
    () =>
      document.querySelector("#toast").textContent === "" &&
      getComputedStyle(document.querySelector("#toast")).opacity === "0",
  );
  if (process.env.UPDATE_SCREENSHOTS === "1")
    await page.screenshot({
      path: path.join(__dirname, "../docs/design/watcher-desktop.png"),
      fullPage: true,
    });
  await page.locator("#unlock").click();
  assert.equal(await page.locator("dialog").isVisible(), true);
  assert.match(
    await page.locator("dialog").innerText(),
    /both verified introducing-broker/,
  );
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);
  await page.locator('.nav[data-view="screener"]').click();
  if (process.env.UPDATE_SCREENSHOTS === "1")
    await page.screenshot({
      path: path.join(__dirname, "../docs/design/screener-desktop.png"),
      fullPage: true,
    });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  if (process.env.UPDATE_SCREENSHOTS === "1")
    await page.screenshot({
      path: path.join(__dirname, "../docs/design/screener-mobile.png"),
      fullPage: true,
    });
  await page.locator('.nav[data-view="watcher"]').click();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  for (const s of ["EURUSD", "XAUUSD", "AAPL", "BTCUSD"])
    await page
      .getByRole("button", { name: `Remove ${s}`, exact: true })
      .click();
  assert.match(await page.locator("#results").innerText(), /Save a ticker/);
  await page.locator('.nav[data-view="screener"]').click();
  for (const width of [1920, 1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      `Page overflow at ${width}px`,
    );
  }
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(
    "PASS: categories, search, direction, detail, saved persistence, grouped watcher, empty states, membership dialog, mobile overflow; no page errors.",
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
