const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let request = null;
    const broker = {
      name: "Test broker",
      program: "Test IB program",
      registrationURL: "https://broker.example/register",
      configured: true,
    };
    async function actor(admin) {
      const context = await browser.newContext();
      await context.route("**/api/member**", async (r) => {
        const path = new URL(r.request().url()).pathname;
        let data;
        if (path === "/api/member")
          data = {
            configured: true,
            user: {
              id: admin ? "reviewer" : "member",
              email: admin ? "admin@example.test" : "member@example.test",
              name: "Test",
              verified: true,
              admin,
            },
            broker,
          };
        else if (path === "/api/member/oauth")
          data = { providers: { google: true, github: true } };
        else if (path === "/api/member/preferences")
          data = { preferences: null, version: 0 };
        else if (path === "/api/member/ib") {
          if (r.request().method() === "POST") {
            const body = r.request().postDataJSON();
            assert.equal(body.consent, true);
            request = {
              user_id: "member",
              broker_name: broker.name,
              account_reference: body.reference,
              status: "pending",
              submitted_at: new Date().toISOString(),
              reviewed_at: null,
              review_note: "",
              version: (request?.version || 0) + 1,
            };
            data = { message: "Submitted for manual IB verification." };
          } else
            data = {
              request,
              subscription: { subscription_status: "inactive" },
              premiumAccess: false,
              broker,
            };
        } else if (path === "/api/member/admin/ib") {
          assert.ok(admin);
          if (r.request().method() === "POST") {
            const body = r.request().postDataJSON();
            assert.equal(body.version, request.version);
            request = {
              ...request,
              status: body.action === "approve" ? "verified" : "rejected",
              review_note: body.note,
              reviewed_at: new Date().toISOString(),
              version: request.version + 1,
            };
            data = { message: "Verification review saved." };
          } else data = { requests: request ? [request] : [] };
        } else throw Error(path);
        await r.fulfill({
          contentType: "application/json",
          body: JSON.stringify(data),
        });
      });
      return { context, page: await context.newPage() };
    }
    const member = await actor(false);
    const p = member.page;
    const base = process.env.BASE_URL || "http://localhost:3000";
    await p.goto(base + "/account");
    await p
      .getByLabel("Broker account reference", { exact: true })
      .fill("ACCT-123");
    await p.getByRole("checkbox").check();
    await p
      .getByRole("button", { name: "Submit for verification", exact: true })
      .click();
    await p
      .getByText(
        "Your request is awaiting review. Registration alone does not grant premium access.",
        { exact: true },
      )
      .waitFor();
    assert.equal(request.status, "pending");
    const reviewer = await actor(true);
    const q = reviewer.page;
    await q.goto(base + "/account/admin");
    await q
      .getByLabel("Review note", { exact: true })
      .fill("Confirmed with broker");
    await q
      .getByRole("button", { name: "Approve IB verification", exact: true })
      .click();
    await q.getByText("Verification review saved.", { exact: true }).waitFor();
    assert.equal(request.status, "verified");
    await p.reload();
    await p.getByText("Status: verified", { exact: true }).waitFor();
    assert.match(
      await p.locator(".account-status-list").innerText(),
      /locked/i,
    );
    assert.match(
      await p.locator(".ib-current").innerText(),
      /Confirmed with broker/,
    );
    await member.context.close();
    await reviewer.context.close();
    console.log(
      "PASS: member IB submission/consent, pending state, admin approval/note, member review status and subscription gate. UI transport mocked; database permissions tested separately.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
