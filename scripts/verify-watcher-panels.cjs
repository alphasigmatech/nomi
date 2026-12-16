const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const stub = require("./tradingview-stub.cjs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1823, height: 1301 },
    });
    await page.route("https://s3.tradingview.com/external-embedding/*", (r) =>
      r.fulfill({ contentType: "application/javascript", body: stub }),
    );
    await page.goto(
      (process.env.BASE_URL || "http://localhost:3000") + "/overview",
    );
    const open = () => page.locator('[data-view="watcher"]').click();
    await open();
    assert.equal(await page.locator("#symbol-input").count(), 0);
    assert.equal(
      await page.locator("#detail h2").textContent(),
      "OANDA:XAUUSD",
    );
    const seed = async (items) => {
      await page.evaluate(
        (items) =>
          localStorage.setItem("nomi-watcher-v2", JSON.stringify(items)),
        items,
      );
      await page.reload();
      await open();
      await page.locator(".watcher-card-grid").waitFor();
    };
    await seed([{ symbol: "FX:EURUSD", category: "Forex" }]);
    assert.equal(await page.locator("#detail h2").textContent(), "FX:EURUSD");
    await seed([
      { symbol: "FX:EURUSD", category: "Forex" },
      { symbol: "OANDA:XAUUSD", category: "Commodities" },
    ]);
    assert.equal(
      await page.locator("#detail h2").textContent(),
      "OANDA:XAUUSD",
    );
    await page
      .getByRole("button", {
        name: "Remove OANDA:XAUUSD from Watcher",
        exact: true,
      })
      .click();
    assert.equal(await page.locator("#detail h2").textContent(), "FX:EURUSD");
    await page.getByRole("button", { name: "Minimize favourites" }).click();
    assert.ok(!(await page.locator("#favourite-cards").isVisible()));
    await page.reload();
    await open();
    await page.getByRole("button", { name: "Expand favourites" }).click();
    assert.ok(await page.locator("#favourite-cards").isVisible());
    await page.getByRole("button", { name: "Chat with AI" }).click();
    await page.getByText("Sign in to chat", { exact: false }).waitFor();
    await page.getByRole("button", { name: "Research", exact: true }).click();
    await page.locator("#unlock").waitFor();
    const drag = async (label, x, y) => {
      const box = await page
        .getByRole("button", { name: label, exact: true })
        .boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        box.x + box.width / 2 + x,
        box.y + box.height / 2 + y,
        { steps: 6 },
      );
      await page.mouse.up();
    };
    await drag("Resize Watcher panel widths", 140, 0);
    await drag("Resize favourites height", 0, 70);
    await drag("Resize chart height", 0, 90);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("nomi-watcher-layout-v1")),
    );
    assert.ok(saved.split > 50);
    assert.ok(saved.listHeight > 620);
    assert.ok(saved.chartHeight > 760);
    await page.reload();
    await open();
    assert.equal(
      Math.round(
        (await page.locator(".watcher-favourites").boundingBox()).height,
      ),
      saved.listHeight,
    );
    assert.equal(
      Math.round((await page.locator(".watcher-monitor").boundingBox()).height),
      saved.chartHeight,
    );
    await page
      .getByRole("button", { name: "Resize chart height", exact: true })
      .focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(
      Math.round((await page.locator(".watcher-monitor").boundingBox()).height),
      saved.chartHeight + 20,
    );
    await page
      .getByRole("button", { name: "Reset sizes", exact: true })
      .click();
    assert.equal(
      Math.round(
        (await page.locator(".watcher-favourites").boundingBox()).height,
      ),
      620,
    );
    for (const width of [1000, 850, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.route("**/api/member", (r) =>
      r.fulfill({
        json: {
          configured: true,
          broker: { configured: false },
          user: {
            id: "test",
            email: "member@example.com",
            verified: true,
            admin: true,
          },
        },
      }),
    );
    await page.route("**/api/member/preferences", (r) =>
      r.fulfill({ json: { preferences: null, version: 0 } }),
    );
    await page.route("**/api/predictions?symbol=XAUUSD", (r) =>
      r.fulfill({
        json: {
          now: Date.now(),
          online: false,
          rows: ["M5", "M15", "1H", "4H", "1D", "1W"].map((horizon) => ({
            horizon,
            model: null,
            call:
              horizon === "M5"
                ? {
                    title: "Gold forecast",
                    id: "test",
                    published_at: new Date().toISOString(),
                    forecast: {
                      direction: "Bullish",
                      horizon,
                      entry: 100,
                      target: 105,
                      invalidation: 95,
                    },
                  }
                : null,
          })),
        },
      }),
    );
    let locked = false;
    await page.route("**/api/research?page=0&symbol=XAUUSD", (r) =>
      locked
        ? r.fulfill({ status: 403, json: { error: "Locked" } })
        : r.fulfill({
            json: {
              posts: [
                {
                  id: "gold",
                  instrument: "XAUUSD",
                  tags: ["Fundamental"],
                  title: "Gold note",
                  kind: "Analysis",
                  published_at: new Date().toISOString(),
                  content: "Member text",
                },
              ],
            },
          }),
    );
    await page.reload();
    await open();
    await page.getByText("Gold note", { exact: false }).click();
    await page.getByText("Member text").waitFor();
    const panel = page.locator(".watcher-tools");
    await panel.getByRole("button", { name: /M5 Bullish/ }).click();
    await panel.getByText("Target 105").waitFor();
    await panel.getByRole("button", { name: /M15/ }).click();
    await panel.getByText("No active research call for M15.").waitFor();
    assert.equal(await panel.locator("button.prediction-row").count(), 6);
    const filter = panel.getByLabel("Filter by research tag");
    await page.route("**/api/research?page=0", (r) =>
      r.fulfill({ json: { posts: [] } }),
    );
    await page.route("**/api/research?page=0&tag=Replay", (r) =>
      r.fulfill({
        json: {
          posts: [
            {
              id: "btc",
              instrument: "BTCUSD",
              title: "Historical test",
              kind: "Mapping",
              tags: ["Technical", "Replay"],
              content: "Replay body",
              published_at: new Date().toISOString(),
              version: 2,
              has_research_chart: true,
            },
          ],
        },
      }),
    );
    await page.route("**/api/research/chart/btc?v=2", (r) =>
      r.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"/>',
      }),
    );
    await panel.getByRole("button", { name: "All Research" }).click();
    await panel.getByText("No published research yet.").waitFor();
    await filter.selectOption("Replay");
    await panel.getByText("Historical test", { exact: false }).click();
    assert.deepEqual(await panel.locator("[data-tag]").allTextContents(), [
      "Technical",
      "Replay",
    ]);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      await panel.getByRole("button", { name: /Expand chart/ }).click();
      await panel
        .getByRole("dialog")
        .locator("img")
        .evaluate((img) => img.decode());
      await page.keyboard.press("Escape");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await filter.selectOption("");
    await panel.getByRole("button", { name: "Selected Symbol" }).click();
    await panel.getByText("Gold note", { exact: false }).waitFor();
    const chats = [];
    let needsVerification = true;
    await page.route("**/api/watcher/chat", (r) => {
      const payload = r.request().postDataJSON();
      if (payload.action === "connect") {
        assert.deepEqual(payload, { action: "connect" });
        if (needsVerification)
          return r.fulfill({
            status: 424,
            json: { error: "Verification required" },
          });
        return r.fulfill({ json: { connected: true } });
      }
      chats.push(payload);
      return r.fulfill({
        json: { answer: "Reply " + chats.length, source: null },
      });
    });
    await page.getByRole("button", { name: "Chat with AI" }).click();
    const box = page.getByLabel("Ask about OANDA:XAUUSD");
    await box.fill("Check support");
    await page.getByRole("button", { name: "Connect AI" }).click();
    await page.getByRole("link", { name: /Verify billing/ }).waitFor();
    assert.equal(await box.inputValue(), "Check support");
    needsVerification = false;
    await page.getByRole("button", { name: "Connect AI" }).click();
    await page.getByText("AI connected", { exact: false }).waitFor();
    assert.equal(await box.inputValue(), "Check support");
    await box.press("Enter");
    await page.getByText("Reply 1").waitFor();
    await box.fill("Explain");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await page.getByText("Reply 2").waitFor();
    assert.equal(chats[1].symbol, "OANDA:XAUUSD");
    assert.deepEqual(chats[1].history, [
      { question: "Check support", answer: "Reply 1" },
    ]);
    assert.equal(page.context().pages().length, 1);
    await page.getByRole("button", { name: "Research", exact: true }).click();
    locked = true;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.locator("#unlock").waitFor();
    assert.equal(await page.getByText("Member text").count(), 0);
    console.log(
      "PASS: simplified Watcher, gold/default favourite selection, removal fallback, width/height dragging, persistence, keyboard resize, reset and mobile layout.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
