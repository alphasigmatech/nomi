const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://localhost:3000";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 920 },
      deviceScaleFactor: 0.75,
    });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let user = null;
    const check = async (name) => {
      for (const width of [1440, 375]) {
        await p.setViewportSize({ width, height: 930 });
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          name + " overflow " + width,
        );
        if (process.env.SAVE_NOMI_SHOTS)
          await p.screenshot({
            path: "/tmp/nomi-" + name + width + ".png",
            fullPage: true,
          });
      }
    };
    const step = (name) => !process.argv[2] || process.argv[2] === name;
    const visible = (text) =>
      p.getByText(text, { exact: true }).first().waitFor();
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const mock = (route, json) =>
      p.route("**" + route, (r) =>
        r.fulfill({ json: typeof json === "function" ? json() : json }),
      );
    await mock("/api/member", () => ({
      user,
      configured: true,
      broker: { configured: false },
    }));
    const settings = new Map();
    await p.route("**/api/member/preferences", (r) => {
      const previous = settings.get(user?.id) ?? {
        preferences: null,
        version: 0,
      };
      if (r.request().method() === "PUT")
        settings.set(user.id, {
          preferences: r.request().postDataJSON().preferences,
          version: previous.version + 1,
        });
      return r.fulfill({ json: settings.get(user?.id) ?? previous });
    });
    await mock("/api/research/engagement", { rows: [] });
    await mock("/api/member/ib", {
      request: null,
      premiumAccess: false,
      subscription: { subscription_status: "inactive" },
    });
    await p.route("https://s3.tradingview.com/**", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: require("./tradingview-stub.cjs"),
      }),
    );
    await mock("/api/context", {
      metrics: [],
      errors: [],
      curves: [0, 1].map((i) => ({
        date: "2026-12-1" + (1 - i),
        points: [
          "1M",
          "3M",
          "6M",
          "1Y",
          "2Y",
          "3Y",
          "5Y",
          "7Y",
          "10Y",
          "20Y",
        ].map((label, j) => ({
          label,
          value: 3.25 + i / 10 + Math.sin(j) * 0.1 + j * 0.048,
        })),
      })),
    });
    await mock("/api/positioning", { reports: [] });
    await mock("/api/news", { sources: [], items: [] });
    await mock("/api/stress", { status: "unavailable", observations: [] });
    const member = {
      id: "11111111-1111-4111-8111-111111111111",
      verified: true,
      admin: false,
      name: "Jamie",
      email: "jamie@example.test",
    };
    if (step("home")) {
      await p.goto(base);
      await visible("2026-12-11");
      await click("Previous");
      await visible("2026-12-10");
      await click("Latest");
      await check("home");
      await p.getByText("Open terminal →").click();
      await p.locator(".dashboard").waitFor();
      await p.goto(base + "/?view=watcher");
      await p.locator(".watcher-monitor").waitFor();
      console.log("PASS home, yields, terminal and legacy links");
    }
    if (step("dashboard")) {
      user = null;
      await p.goto(base + "/dashboard");
      await visible("Sign in to continue →");
      user = member;
      await p.reload();
      await visible("Standard access");
      await visible("Choose your symbols");
      await check("dashboard");
      assert.equal(await p.locator(".desk a[href='/account/ib']").count(), 0);
      console.log("PASS dashboard guest, member and registration closed");
    }
    if (step("vault")) {
      let saved = [];
      await p.route("**/api/vault", (r) => {
        if (r.request().method() === "POST") {
          const { id, save } = r.request().postDataJSON();
          saved = save ? [id] : [];
        }
        return r.fulfill({ json: { saved } });
      });
      user = null;
      await p.goto(base + "/vault");
      await visible("Sign in to save →");
      user = member;
      await p.reload();
      await p.getByLabel("Instrument", { exact: true }).fill("eurusd");
      await click("Analysis");
      await visible("Three scenarios");
      await click("Save");
      await visible("Unsave");
      await p.context().grantPermissions(["clipboard-write", "clipboard-read"]);
      await click("Copy prompt");
      await visible("Copied · Three scenarios");
      assert.match(
        await p.evaluate(() => navigator.clipboard.readText()),
        /EURUSD/,
      );
      await p.reload();
      await click("Saved");
      await visible("Three scenarios");
      await check("vault");
      await click("Unsave");
      await visible("No matching prompts.");
      await p.goto(base + "/vault?category=fundamentals&symbol=GBPUSD");
      await visible("Central bank decoder");
      await p
        .locator("button[aria-pressed=true]")
        .filter({ hasText: "Fundamentals" })
        .waitFor();
      assert.equal(await p.locator(".desk article").count(), 8);
      await click("Copy prompt");
      await visible("Copied · Morning market brief");
      assert.match(
        await p.evaluate(() => navigator.clipboard.readText()),
        /GBPUSD/,
      );
      await click("Save");
      await visible("Unsave");
      await p.reload();
      await click("Saved");
      await visible("Morning market brief");
      await check("fundamentals");
      console.log("PASS vault filters, copy and save across refresh");
    }
    if (step("journal")) {
      let rows = [];
      await p.route("**/api/journal**", (r) => {
        if (r.request().method() === "POST") {
          const data = r.request().postDataJSON();
          rows =
            data.action === "delete"
              ? []
              : [{ ...data, id: member.id, version: 1 }];
        }
        return r.fulfill({ json: { rows, count: rows.length } });
      });
      user = null;
      await p.goto(base + "/journal");
      await visible("Sign in to continue →");
      user = member;
      await p.reload();
      await visible("No trades recorded.");
      await p.locator("[name=symbol]").fill("XAUUSD");
      await p.getByLabel("Entry price").fill("2300.15");
      await click("Save trade");
      await visible("Trade saved.");
      await p.reload();
      await visible("XAUUSD");
      await click("Edit");
      await p.getByLabel("Notes").fill("Reviewed setup");
      await click("Update trade");
      await visible("Reviewed setup");
      await check("journal");
      p.once("dialog", (d) => d.accept());
      await click("Delete");
      await visible("Trade deleted.");
      await visible("No trades recorded.");
      console.log("PASS journal create, refresh, edit, delete");
    }
    if (step("analytics")) {
      let reads = 0;
      await mock("/api/admin/analytics", () => {
        reads++;
        return {
          total: 28,
          week: 5,
          month: 16,
          pending: 3,
          verified: 10,
          rejected: 1,
          revoked: 0,
          active: 8,
          eligible: 7,
          asOf: new Date().toISOString(),
        };
      });
      user = null;
      await p.goto(base + "/admin/analytics");
      await visible("Sign in to continue →");
      user = member;
      await p.reload();
      await visible("Administrator access required.");
      assert.equal(reads, 0);
      user = { ...member, admin: true };
      await p.reload();
      await visible("28");
      await check("analytics");
      await click("Refresh");
      await visible("28");
      assert.equal(reads, 2);
      console.log("PASS admin permissions and refresh");
    }
    if (step("data")) {
      let reads = 0,
        deny = false,
        down = false;
      await p.route("**/api/admin/data", (r) => {
        reads++;
        return deny
          ? r.fulfill({ status: 403, json: { error: "Denied" } })
          : r.fulfill({
              json: { references: [["Series", "https://example.org/"]] },
            });
      });
      const checkedAt = new Date().toISOString();
      await mock("/api/policy", {
        checkedAt,
        saved: ["GB"],
        data: { US: [{ date: "2020-01-01" }], GB: [{ date: "2020-01-01" }] },
      });
      await mock("/api/stress", {
        checkedAt,
        delivery: "snapshot",
        status: "ok",
        observations: [{ date: "2020-01-01", value: 0 }],
      });
      await p.route("**/api/news", (r) =>
        down
          ? r.fulfill({ status: 503, json: {} })
          : r.fulfill({
              json: {
                checkedAt,
                sources: [{ status: "ok", id: "fed" }],
                items: [{ sourceId: "fed", publishedAt: checkedAt }],
              },
            }),
      );
      user = null;
      await p.goto(base + "/admin/data");
      await visible("Sign in to continue →");
      user = member;
      await p.reload();
      await visible("Administrator access required.");
      assert.equal(reads, 0);
      user = { ...member, admin: true };
      await p.reload();
      await visible("Market data references");
      await p
        .locator("summary")
        .filter({ hasText: "Market data references" })
        .click();
      await visible("Series ↗");
      await visible("Available");
      await p.locator('.feed-card[data-state="Snapshot"]').nth(1).waitFor();
      await check("data");
      down = true;
      await click("Refresh checks");
      await visible("Nomi API returned HTTP 503");
      const news = p.locator(".feed-card").filter({ hasText: "Official news" });
      await news.getByText(/Last complete check · [0-9]/).waitFor();
      deny = true;
      await click("Refresh checks");
      await visible("Retry");
      assert.equal(await p.locator(".feed-card,.feed-links").count(), 0);
      console.log(
        "PASS admin feed checks, snapshots, previous success, outages and revoked access",
      );
      await p.unroute("**/api/news");
      await mock("/api/news", { sources: [], items: [] });
    }
    if (step("performance")) {
      user = null;
      await p.goto(base + "/performance");
      await visible("Sign in to continue →");
      await p.route("**/api/performance?*", (r) =>
        r.fulfill({
          json: {
            date: "2026-12-14",
            rows: r.request().url().endsWith("=0")
              ? [
                  {
                    symbol: "EURUSD",
                    side: "Long",
                    favourable: 2,
                    adverse: 0,
                    flat: 1,
                    open: 1,
                  },
                  {
                    symbol: "XAUUSD",
                    side: "Short",
                    favourable: 1,
                    adverse: 1,
                    flat: 0,
                    open: 0,
                  },
                ]
              : [],
          },
        }),
      );
      user = member;
      await p.reload();
      await visible("60.0%");
      await check("performance");
      await p
        .getByRole("combobox", { name: "Instrument", exact: true })
        .selectOption("EURUSD");
      await visible("66.7%");
      await p
        .getByRole("combobox", { name: "Direction", exact: true })
        .selectOption("Short");
      await visible("No matching trades.");
      await click("7 days");
      await visible("No trades in this period");
      console.log("PASS private performance filters, rates and empty states");
    }
    if (step("community")) {
      let post = null;
      await p.route("**/api/community?*", (r) => {
        const tab = new URL(r.request().url()).searchParams.get("tab");
        const rows =
          tab === "leaderboard" && post?.votes
            ? [post]
            : tab === "thread"
              ? []
              : post &&
                  (tab === "review"
                    ? post.status === "pending"
                    : tab === "mine" || post.status === "published")
                ? [{ ...post, mine: !user?.admin && !!user }]
                : [];
        return r.fulfill({ json: { rows, more: false } });
      });
      await p.route("**/api/community", (r) => {
        const { op, heading, category, message } = r.request().postDataJSON();
        if (op === "submit")
          post = {
            id: member.id,
            alias: "Member-test",
            status: "pending",
            votes: 0,
            replies: 0,
            created: new Date().toISOString(),
            title: heading,
            kind: category,
            content: message,
          };
        if (op === "approve") post.status = "published";
        if (op === "vote") {
          post.votes++;
          post.voted = true;
        }
        if (op === "withdraw") post = null;
        return r.fulfill({ json: { ok: true } });
      });
      user = null;
      await p.goto(base + "/community");
      await visible("Sign in to contribute →");
      await visible("No approved posts yet.");
      user = member;
      await p.reload();
      await click("Create post");
      await p.locator("[name=category]").selectOption("Prompt");
      await p.locator("[name=heading]").fill("Review notes");
      await p.locator("[name=message]").fill("Summarise my session.");
      await click("Submit for review");
      await visible("Submitted for review. Track it in My posts.");
      await p.goto(base + "/community/mine");
      await visible("Review notes");
      await p.goto(base + "/community/review");
      await visible("Administrator access required.");
      user = { ...member, admin: true };
      await p.reload();
      await visible("Review notes");
      await check("review");
      p.once("dialog", (d) => d.accept());
      await click("Approve and publish");
      await visible("Review queue is empty.");
      await p.goto(base + "/community");
      await visible("Review notes");
      await click("Helpful · 0");
      await visible("Helpful · 1");
      await click("Replies · 0");
      await visible("No approved replies yet.");
      await check("community");
      await p.goto(base + "/community/leaderboard");
      await visible("1 · Member-test");
      await visible("1 helpful");
      user = member;
      await p.goto(base + "/community/mine");
      p.once("dialog", (d) => d.accept());
      await click("Withdraw");
      await visible("You have no submissions.");
      console.log(
        "PASS community submission, approval, feedback, discussion, ranking and withdrawal",
      );
    }
    if (step("mt5")) {
      user = null;
      await p.goto(base + "/mt5");
      await visible("Sign in to continue →");
      user = member;
      const d = {
        format: "nomi-mt5-v1",
        captured: "2020-11-22T00:00:00Z",
        currency: "USD",
        balance: 1000,
        equity: 1010,
        profit: 10,
        freeMargin: 950,
        positions: [
          {
            symbol: "XAUUSD",
            side: "Short",
            lots: 0.1,
            entry: 2300,
            current: 2299,
            profit: 10,
          },
        ],
      };
      await p.addInitScript((data) => {
        let n = 0;
        window.showOpenFilePicker = async () => [
          {
            getFile: async () =>
              new File(
                [JSON.stringify({ ...data, balance: ++n + 1000 })],
                "watch.json",
              ),
          },
        ];
      }, d);
      await p.reload();
      await visible("No snapshot loaded.");
      const upload = (data) =>
        p.locator("input[type=file]").setInputFiles({
          name: "nomi-mt5.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(data)),
        });
      await upload(d);
      await visible("XAUUSD · Short");
      await visible(
        "Stale snapshot · Check your terminal and refresh the file.",
      );
      await check("mt5");
      await upload({ ...d, login: "private" });
      await p.locator(".desk [role=alert]").waitFor();
      assert.equal(await p.locator(".desk article").count(), 0);
      await click("Follow local file");
      await visible("1,001.00");
      await p
        .getByText("1,002.00", { exact: true })
        .waitFor({ timeout: 15000 });
      await click("Clear and stop");
      await visible("No snapshot loaded.");
      console.log(
        "PASS MT5 gate, snapshot, stale and malformed files, simulated follow and clear",
      );
    }
    if (step("trust")) {
      user = null;
      await p.goto(base);
      await p.locator("a[href='/trust']").first().click();
      await visible("Trust & access");
      await visible("Control what you share");
      await check("trust");
      await p.getByText("Manage connections →", { exact: true }).click();
      await p.waitForURL("**/account/connections");
      console.log("PASS disclosure navigation and account controls");
    }
    if (step("brief")) {
      let rows = [],
        conflict = false;
      await p.route("**/api/briefs**", (r) => {
        if (r.request().method() === "POST") {
          const { action, ...row } = r.request().postDataJSON();
          if (conflict)
            return r.fulfill({
              status: 409,
              json: { error: "Brief changed elsewhere." },
            });
          rows = action === "delete" ? [] : [{ ...row, version: member.id }];
          return r.fulfill({ json: { row: rows[0] } });
        }
        return r.fulfill({ json: { rows, more: false } });
      });
      await mock("/api/policy", {
        data: Object.fromEntries(
          ["US", "XM", "JP", "GB"].map((k) => [
            k,
            [{ rate: 1, date: "2026-01-01" }],
          ]),
        ),
        saved: [],
      });
      user = null;
      await p.goto(base + "/journal/briefs");
      await visible("Sign in to continue →");
      user = member;
      await p.goto(base + "/intelligence");
      await visible("Save brief to Journal");
      await click("Collapse Market regime");
      await p
        .locator(".member-sync")
        .filter({ hasText: "Cloud saved" })
        .waitFor();
      user = { ...member, id: "22222222-2222-4222-8222-222222222222" };
      await p.reload();
      await visible("Save brief to Journal");
      await p
        .getByRole("button", { name: "Collapse Market regime", exact: true })
        .waitFor();
      user = member;
      await p.goto(base + "/intelligence#daily-brief");
      await p.reload();
      await p
        .getByRole("button", { name: "Expand Market regime", exact: true })
        .waitFor();
      console.log("PASS separate member layouts");
      await p.getByLabel("Review central bank priorities").check();
      await p.getByLabel("Market thesis").fill("Private scenario");
      await click("Save brief to Journal");
      await visible("Saved to your private Journal.");
      await p.reload();
      await p.getByLabel("Market thesis").waitFor();
      assert.equal(
        await p.getByLabel("Market thesis").inputValue(),
        "Private scenario",
      );
      conflict = true;
      await click("Save brief to Journal");
      await visible("Brief changed elsewhere.");
      conflict = false;
      await p.getByText("Brief history →").click();
      await visible("Private scenario");
      await check("brief");
      p.once("dialog", (d) => d.accept());
      await click("Delete brief");
      await visible("No saved briefs.");
      console.log("PASS Daily Brief cloud UI, conflict and Journal history");
    }
    // NEXT
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
