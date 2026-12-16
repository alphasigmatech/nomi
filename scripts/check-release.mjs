// Read-only, anonymous production smoke checks. Never log response bodies or cookies.
import assert from "node:assert/strict";
const origin = "https://nomi-pied.vercel.app";
const checks = [
  ["/alerts", 307],
  ...[
    "/",
    "/trust",
    "/overview",
    "/intelligence",
    "/intelligence/premium",
    "/community",
    "/research",
    "/journal",
    "/performance",
    "/mt5",
  ].map((p) => [p, 200]),
  ...[
    "member/preferences",
    "validation?symbol=XAUUSD",
    "briefs",
    "member/ib",
    "research",
    "research?admin=1",
    "journal",
    "performance",
    "vault",
    "community?tab=mine",
    "community?tab=review",
    "admin/analytics",
    "admin/data",
    "admin/bridge",
  ].map((p) => ["/api/" + p, 401]),
  [
    "/api/community",
    200,
    (d) =>
      Array.isArray(d.rows) &&
      d.rows.every(
        (row) => row.status === "published" && !row.author && !row.reviewer,
      ),
  ],
  [
    "/api/context",
    200,
    (d) => d.metrics?.length > 0 && fresh(d.curves?.[0]?.date, 10),
  ],
  [
    "/api/positioning",
    200,
    (d) =>
      d.reports?.length > 0 && d.reports.every((r) => fresh(r.reportDate, 21)),
  ],
  [
    "/api/news",
    200,
    (d) => d.sources?.length > 0 && d.sources.every((s) => s.status === "ok"),
  ],
  [
    "/api/stress",
    200,
    (d) =>
      fresh(d.observations?.[0]?.date, 21) &&
      Number.isFinite(d.observations[0].value),
  ],
];
function fresh(date, days) {
  const age = Date.now() - Date.parse(date);
  return age >= 0 && age <= days * 86400000;
}
async function check([path, status, validate]) {
  const r = await fetch(origin + path, {
    signal: AbortSignal.timeout(30000),
    redirect: "manual",
  });
  assert.equal(r.status, status);
  if (status === 401)
    assert.match(r.headers.get("cache-control") || "", /no-store/);
  if (validate) {
    const d = await r.json();
    assert.ok(validate(d));
    if (d.delivery === "snapshot") console.log("Snapshot fallback", path);
  } else if (status === 200) {
    const html = await r.text();
    assert.match(html, /<main[ >]/);
    assert.doesNotMatch(html, /NEXT_HTTP_ERROR_FALLBACK/);
  }
  console.log("PASS", path, status);
}
for (let i = 0; i < checks.length; i += 4)
  await Promise.all(
    checks.slice(i, i + 4).map(async (c) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await check(c);
          return;
        } catch {
          if (attempt === 0)
            await new Promise((resolve) => setTimeout(resolve, 1500));
          else {
            console.error(
              "FAIL",
              c[0],
              "Check status, access, content and source freshness",
            );
            process.exitCode = 1;
          }
        }
      }
    }),
  );
