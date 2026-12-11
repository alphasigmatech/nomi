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
    const panel = p.locator('[data-dashboard-panel="snapshot"]');
    await panel.waitFor();
    const initial = (await panel.boundingBox()).width;
    const handle = panel.getByRole("button", {
      name: "Resize Market snapshot width",
      exact: true,
    });
    await handle.scrollIntoViewIfNeeded();
    let box = await handle.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + 30);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2 + 160, box.y + 30, { steps: 8 });
    await p.mouse.up();
    await p.waitForTimeout(200);
    assert.ok(Math.abs((await panel.boundingBox()).width - initial - 160) < 2);
    const saved = await panel.boundingBox();
    await p.reload();
    await panel.waitFor();
    assert.ok(Math.abs((await panel.boundingBox()).width - saved.width) < 1);
    await handle.focus();
    await p.keyboard.press("ArrowLeft");
    await p.waitForTimeout(200);
    assert.ok(
      Math.abs((await panel.boundingBox()).width - saved.width + 20) < 2,
    );
    // Independently resize another panel and verify packing at arbitrary widths.
    const second = p.locator('[data-dashboard-panel="heatmap"]');
    const secondHandle = second.getByRole("button", {
      name: "Resize Sector heatmap width",
      exact: true,
    });
    await secondHandle.focus();
    await p.keyboard.press("Home");
    await p.waitForTimeout(200);
    assert.equal(Math.round((await second.boundingBox()).width), 320);
    const rects = await p
      .locator("[data-dashboard-panel]")
      .evaluateAll((nodes) =>
        nodes.map((n) => {
          const r = n.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
        }),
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
          "No overlap",
        );
      }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(200);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.equal(await handle.isVisible(), false);
    await p.setViewportSize({ width: 1440, height: 1100 });
    await p.waitForTimeout(200);
    assert.equal(Math.round((await second.boundingBox()).width), 320);
    await p
      .getByLabel("Market snapshot width", { exact: true })
      .selectOption("standard");
    assert.ok(Math.abs((await panel.boundingBox()).width - initial) < 2);
    await p.getByRole("button", { name: "Reset layout", exact: true }).click();
    assert.ok(Math.abs((await second.boundingBox()).width - initial) < 2);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: continuous width dragging, keyboard adjustment, persistence, independent widths, no overlaps, mobile clamping, preset/reset recovery.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
