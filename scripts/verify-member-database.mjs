import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
const alice = "11111111-1111-4111-8111-111111111111",
  bob = "22222222-2222-4222-8222-222222222222",
  admin = "33333333-3333-4333-8333-333333333333";
await db.exec(
  `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$; grant usage on schema auth to authenticated, anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`,
);
await db.exec(
  await readFile("supabase/migrations/202612110001_members.sql", "utf8"),
);
await db.query("insert into auth.users values ($1),($2),($3)", [
  alice,
  bob,
  admin,
]);
async function asUser(id, role = "member", userRole = "") {
  await db.exec("reset role");
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [
      id,
      JSON.stringify({
        app_metadata: { nomi_role: role },
        user_metadata: { nomi_role: userRole },
      }),
    ],
  );
  await db.exec("set role authenticated");
}
const prefs = {
  boards: {
    overview: { order: ["macro"] },
    intelligence: { collapsed: ["regime"] },
  },
  items: [{ symbol: "OANDA:XAUUSD", category: "Commodities" }],
  categoryOrder: ["Forex", "Commodities", "Stocks", "Crypto"],
  layout: { split: 50, listHeight: 620, chartHeight: 760 },
};
await asUser(alice);
await db.query(
  "insert into public.member_preferences(user_id,preferences) values($1,$2)",
  [alice, prefs],
);
await assert.rejects(() =>
  db.query(
    "insert into public.member_preferences(user_id,preferences) values($1,$2)",
    [bob, prefs],
  ),
);
await asUser(bob);
assert.equal(
  (await db.query("select * from public.member_preferences")).rows.length,
  0,
);
assert.equal(
  (
    await db.query(
      "update public.member_preferences set version=version+1 where user_id=$1 returning *",
      [alice],
    )
  ).rows.length,
  0,
);
await assert.rejects(() =>
  db.query(
    "insert into public.member_preferences(user_id,preferences) values($1,$2)",
    [bob, { layout: prefs.layout }],
  ),
);
await asUser(alice);
assert.equal(
  (
    await db.query(
      "update public.member_preferences set version=2 where user_id=$1 and version=1 returning version",
      [alice],
    )
  ).rows.length,
  1,
);
assert.equal(
  (
    await db.query(
      "update public.member_preferences set version=2 where user_id=$1 and version=1 returning version",
      [alice],
    )
  ).rows.length,
  0,
);
await assert.rejects(() =>
  db.query("update public.member_preferences set version=99 where user_id=$1", [
    alice,
  ]),
);
await db.query("select public.submit_ib_request($1,$2)", [
  "Test broker",
  "ACCT-123",
]);
await assert.rejects(() =>
  db.query("select public.submit_ib_request($1,$2)", [
    "Test broker",
    "ACCT-123",
  ]),
);
await assert.rejects(() =>
  db.query("update public.ib_requests set status='verified' where user_id=$1", [
    alice,
  ]),
);
await asUser(alice, "member", "admin");
await assert.rejects(() =>
  db.query("select public.review_ib_request($1,1,$2,$3)", [
    alice,
    "approve",
    "fake self approval",
  ]),
);
assert.equal(
  (await db.query("select public.has_premium_access() as access")).rows[0]
    .access,
  false,
);
await asUser(bob);
assert.equal(
  (await db.query("select * from public.ib_requests")).rows.length,
  0,
);
await asUser(admin, "admin");
assert.equal(
  (await db.query("select * from public.ib_requests")).rows.length,
  1,
);
await db.query("select public.review_ib_request($1,1,$2,$3)", [
  alice,
  "approve",
  "Confirmed against broker records",
]);
await assert.rejects(() =>
  db.query("select public.review_ib_request($1,1,$2,$3)", [
    alice,
    "approve",
    "Duplicate stale review",
  ]),
);
await asUser(alice);
assert.equal(
  (await db.query("select public.has_premium_access() as access")).rows[0]
    .access,
  false,
);
await assert.rejects(() =>
  db.query(
    "insert into public.member_entitlements values($1,'active',now()+interval '1 day')",
    [alice],
  ),
);
await db.exec("reset role");
await db.query(
  "insert into public.member_entitlements values($1,'active',now()+interval '1 day')",
  [alice],
);
await asUser(alice);
assert.equal(
  (await db.query("select public.has_premium_access() as access")).rows[0]
    .access,
  true,
);
await db.exec("reset role");
await db.query(
  "update public.member_entitlements set subscription_expires_at=now()-interval '1 day' where user_id=$1",
  [alice],
);
await asUser(alice);
assert.equal(
  (await db.query("select public.has_premium_access() as access")).rows[0]
    .access,
  false,
);
await asUser(admin, "admin");
await db.query("select public.review_ib_request($1,2,$2,$3)", [
  alice,
  "revoke",
  "Broker affiliation ended",
]);
assert.equal(
  (await db.query("select * from public.ib_review_audit")).rows.length,
  3,
);
await asUser(alice);
await db.query("select public.submit_ib_request($1,$2)", [
  "Test broker",
  "NEW-123",
]);
assert.equal(
  (await db.query("select status,version from public.ib_requests")).rows[0]
    .status,
  "pending",
);
await db.exec("reset role; set role anon");
await assert.rejects(() => db.query("select * from public.member_preferences"));
await assert.rejects(() =>
  db.query("select public.submit_ib_request($1,$2)", ["Test broker", "X-1"]),
);
await db.close();
console.log(
  "PASS: Postgres migration, owner isolation, revision conflicts, strict payloads, IB state transitions, admin-only reviews, audit trail and subscription + IB access gating.",
);
