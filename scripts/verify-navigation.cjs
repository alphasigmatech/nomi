const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://localhost:3160";
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
    proxy:
      base.startsWith("https:") && process.env.HTTPS_PROXY
        ? { server: process.env.HTTPS_PROXY }
        : undefined,
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(6500);
    await page.route("https://s3.tradingview.com/**", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    const nav = page.getByRole("navigation", { name: "Nomi sections" });
    const group = (name) =>
      nav.getByRole("button", { name, exact: true }).click();
    const go = async (label, name) => {
      await group(label);
      await nav.getByRole("link", { name, exact: true }).click();
    };
    await page.goto(base + "/overview", { waitUntil: "domcontentloaded" });
    await page.locator(".radar summary").click();
    await page.locator(".radar-hours span").first().waitFor();
    assert.equal(await page.locator(".radar-hours span").count(), 4);
    await go("Markets", "Watcher");
    await page.locator(".watcher-monitor").waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(".watcher-monitor").waitFor();
    await go("Markets", "Screener");
    await page.locator(".market-board").waitFor();
    await page.goBack();
    await page.locator(".watcher-monitor").waitFor();
    await group("Trading");
    assert.equal(
      await nav.locator("#section-Trading").getByText("Planned").count(),
      0,
    );
    await page.keyboard.press("Escape");
    assert.equal(await nav.locator("button[aria-expanded=true]").count(), 0);
    await page.setViewportSize({ width: 375, height: 810 });
    for (const [section, name, selector] of [
      ["Intelligence", "Economic Calendar", ".overview-calendar iframe"],
      ["Account", "Settings", "h1"],
      ["Account", "IB Registration", "h1"],
      ["Intelligence", "Research Hub", "h1"],
    ]) {
      await go(section, name);
      await page.locator(selector).first().waitFor();
      if (name === "Economic Calendar")
        await page.locator(".radar details[open] .radar-hours").waitFor();
      if (selector === "h1")
        await page.getByRole("heading", { name, exact: true }).waitFor();
      await page.locator("header .header-clocks").waitFor();
      await page.locator('header a[href="/overview"]').waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
    }
    console.log(
      "PASS: section links, deep links, Back, Escape, mobile layout and calendar",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
