// Run after next build. A local test feed keeps sample articles out of production.
const { chromium } = require("playwright");
const { createServer } = require("node:http");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const id = "12345678-0000-4000-8000-000000000001";
const code = Buffer.from(id.replaceAll("-", "").slice(0, 12), "hex").toString(
  "base64url",
);
const shortPath = "/r/" + code;
const shareUrl = "https://example.org" + shortPath;
const gold = {
  id,
  category: "Commodities",
  instrument: "XAUUSD",
  title: "Gold outlook — Can the recovery hold after a sharp selloff?",
  kind: "Analysis",
  summary: "Test summary",
  published_at: "2026-12-01T00:00:00Z",
  sentiment: "Neutral",
  timeframe: "4H",
  featured: true,
  has_chart: false,
};
let rows = [
  {
    ...gold,
    id: "ffffffff-ffff-4000-8000-000000000002",
    category: "Forex",
    instrument: "EURUSD",
    title: "Euro test",
    featured: false,
    kind: "Mapping",
  },
  gold,
];
const feed = createServer(async (req, res) => {
  if (req.url === "/rest/v1/rpc/resolve_research_link") {
    let payload = "";
    for await (const chunk of req) payload += chunk;
    const { p_code } = JSON.parse(payload);
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(p_code === code && rows.includes(gold) ? id : null));
    return;
  }
  if (req.url !== "/rest/v1/rpc/list_research_previews") {
    res.writeHead(404);
    return res.end();
  }
  let body = "";
  for await (const chunk of req) body += chunk;
  const { p_id } = JSON.parse(body);
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(rows.filter((p) => !p_id || p.id === p_id)));
});
(async () => {
  feed.listen(0, "127.0.0.1");
  await once(feed, "listening");
  const base = "http://127.0.0.1:3172";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-p",
      "3172",
      "-H",
      "127.0.0.1",
    ],
    {
      env: {
        ...process.env,
        SUPABASE_URL: "http://127.0.0.1:" + feed.address().port,
        SUPABASE_PUBLISHABLE_KEY: "fixture",
        APP_URL: "https://example.org",
      },
      stdio: "inherit",
    },
  );
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.route("**/api/member", (r) =>
      r.fulfill({ json: { user: null, configured: true } }),
    );
    const events = [];
    await page.route("**/api/research/engagement", (r) => {
      events.push(r.request().postDataJSON());
      return r.fulfill({ json: { ok: true } });
    });
    for (let i = 0; i < 30; i++) {
      try {
        await fetch(base);
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    await page.goto(base + "/research");
    await page
      .locator(".lead")
      .getByText("Gold outlook — Can the recovery hold after a sharp selloff?")
      .waitFor();
    await page.getByRole("button", { name: "Forex", exact: true }).click();
    await page.locator(".lead").getByText("Euro test").waitFor();
    await page.getByLabel("Search research").fill("XAUUSD");
    await page.getByText("No matching research.").waitFor();
    await page.getByText("Clear filters").click();
    await page.getByLabel("Research type").selectOption("Analysis");
    assert.equal(await page.getByText("Euro test").count(), 0);
    await page.setViewportSize({ width: 390, height: 844 });
    const fits = async () =>
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await fits();
    await page
      .getByText("Gold outlook — Can the recovery hold after a sharp selloff?")
      .click();
    await page.waitForURL(base + "/research/" + id);
    await page.getByText("IB registration →", { exact: true }).waitFor();
    await fits();
    const path = "/research/" + id + "/card";
    await page.locator(".share-panel img").waitFor();
    const card = await fetch(base + path);
    assert.equal(card.status, 200);
    const bytes = Buffer.from(await card.arrayBuffer());
    assert.equal(bytes.readUInt32BE(16), 1200);
    assert.equal(bytes.readUInt32BE(20), 630);
    if (process.env.CARD_TEST_OUTPUT)
      require("node:fs").writeFileSync(process.env.CARD_TEST_OUTPUT, bytes);
    assert.equal(
      await page.locator('meta[property="og:image"]').getAttribute("content"),
      "https://example.org" + path,
    );
    for (const name of ["WhatsApp", "Telegram", "Facebook"]) {
      const href = await page.getByText(name + " ↗").getAttribute("href");
      assert.ok(decodeURIComponent(href).includes(shareUrl));
    }
    const redirect = await fetch(base + shortPath, { redirect: "manual" });
    assert.equal(redirect.status, 307);
    assert.equal(
      new URL(redirect.headers.get("location"), base).pathname,
      "/research/" + id,
    );
    assert.match(redirect.headers.get("cache-control"), /no-store/);
    assert.equal((await fetch(base + "/r/bad")).status, 404);
    await page.goto(base + shortPath);
    await page.waitForURL(base + "/research/" + id);
    await page
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByText("Copy link").click();
    await page.getByText("Link copied").waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      shareUrl,
    );
    assert.deepEqual(events, [{ id, action: "view" }, { id, action: "copy" }]);
    // Exercise the publisher limits with wide glyphs and a complete first sentence.
    const long = {
      ...gold,
      title: "W".repeat(160),
      instrument: "W".repeat(80),
      timeframe: "W".repeat(32),
      summary: "Gold held. " + "A".repeat(1589),
    };
    rows = [long];
    await page.reload();
    await page.getByRole("heading", { name: long.title }).waitFor();
    await fits();
    const metadata = (selector) =>
      page.locator(selector).getAttribute("content");
    assert.equal(
      await metadata('meta[property="og:description"]'),
      "Gold held.",
    );
    assert.equal(
      await metadata('meta[property="og:title"]'),
      "W".repeat(59) + "…",
    );
    assert.equal(
      await metadata('meta[name="twitter:title"]'),
      "W".repeat(69) + "…",
    );
    const params = async (name) =>
      new URL(await page.getByText(name + " ↗").getAttribute("href"))
        .searchParams;
    const canonical = shareUrl;
    assert.equal(
      (await params("WhatsApp")).get("text"),
      long.title + "\n" + canonical,
    );
    assert.equal((await params("Telegram")).get("url"), canonical);
    assert.equal((await params("Facebook")).get("u"), canonical);
    const wide = await fetch(base + path);
    assert.equal(wide.status, 200);
    const wideBytes = Buffer.from(await wide.arrayBuffer());
    assert.equal(wideBytes.readUInt32BE(20), 630);
    if (process.env.CARD_TEST_OUTPUT)
      require("node:fs").writeFileSync(
        process.env.CARD_TEST_OUTPUT + ".wide.png",
        wideBytes,
      );
    rows = [];
    assert.equal((await fetch(base + shortPath)).status, 404);
    assert.equal((await fetch(base + path)).status, 404);
    await page.reload();
    await page.getByText("This article has no public preview.").waitFor();
    assert.equal(
      await page
        .getByText(
          "Gold outlook — Can the recovery hold after a sharp selloff?",
        )
        .count(),
      0,
    );
    await page.goto(base + "/research");
    await page.getByText("Did the breakout hold?").waitFor();
    await fits();
    console.log(
      "PASS: fixture feed, featured, filters, article, registration, withdrawn preview, empty state and mobile widths",
    );
  } finally {
    await browser?.close();
    server.kill();
    feed.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
