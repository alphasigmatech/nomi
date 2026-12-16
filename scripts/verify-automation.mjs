import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import {
  schedule,
  evidence,
  compose,
  localOutlook,
} from "../src/server/research-engine.ts";
const now = Date.parse("2026-07-06T11:15Z");
const release = {
  title: "Consumer Price Index",
  at: "2026-07-06T12:00Z",
  agency: "BLS",
};
const slots = schedule(now, [release], true);
assert(slots.some((s) => s.label === "New York outlook"));
assert(
  schedule(Date.parse("2026-01-05T12:00Z"), [], true).some(
    (s) => s.label === "New York outlook",
  ),
);
assert(
  schedule(now - 23 * 3600000, [release], false)[0].label.includes("Day ahead"),
);
const event = slots.find((s) => s.event);
const ctx = {
  real: [
    { date: "2026-07-03", value: 2 },
    { date: "2026-07-02", value: 1.98 },
  ],
  metrics: [{ label: "CPI inflation", value: 2.1, date: "2026-05", unit: "%" }],
};
const input = evidence(ctx, now);
assert.throws(() => evidence(ctx, now + 86400000 * 6));
assert.equal(
  schedule(now + 3600000, [release], false, input.metrics).length,
  0,
);
assert.ok(
  schedule(now + 3600000, [release], false, [
    { ...input.metrics[0], date: "2026-06" },
  ])[0].actual,
);
const choice = { focus: "policy", yields: "higher", reasoning: "continuation" };
assert.throws(() => compose(event, input, { ...choice, yields: "lower" }, now));
assert.throws(() => compose(event, input, { ...choice, price: 899 }, now));
assert.throws(() => compose(event, input, choice, now + 3600000));
const post = compose(event, input, choice, now);
assert.match(post.content, /Hotter inflation/);
assert.match(post.content, /Cooler inflation/);
assert(!post.summary.includes("AI outlook"));
post.expires = new Date(Date.now() + 300000).toISOString();
const db = new PGlite();
const member = "11111111-1111-4111-8111-111111111111",
  admin = "22222222-2222-4222-8222-222222222222";
await db.exec(
  `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`,
);
for (const name of [
  "202612110001_members.sql",
  "202612110002_research.sql",
  "202612140001_research_hub.sql",
])
  await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
await db.query("insert into auth.users values($1,$2,now()),($3,$4,now())", [
  member,
  "member@example.com",
  admin,
  "admin@example.com",
]);
async function asUser(id, role = "member") {
  await db.exec("reset role");
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [
      id,
      JSON.stringify({
        app_metadata: { nomi_role: role },
        user_metadata: { nomi_role: "admin" },
      }),
    ],
  );
  await db.exec("set role authenticated");
}
await db.exec(
  await readFile(
    "supabase/migrations/202612160001_research_automation.sql",
    "utf8",
  ),
);
await db.exec(
  "create schema net; create schema cron; create function net.http_post(url text,body jsonb,timeout_milliseconds int) returns int language sql as 'select 1';create function cron.schedule(text,text,text) returns int language sql as 'select 1'",
);
await db.exec(
  (
    await readFile(
      "supabase/migrations/202612160002_research_schedule.sql",
      "utf8",
    )
  ).replace(/^create extension.*$/gm, ""),
);
const settings = (enabled) =>
  db.query("select public.research_automation_admin($1) as state", [
    JSON.stringify({ enabled, sessions: true, events: true, previews: true }),
  ]);
await asUser(member);
await assert.rejects(() => settings(true));
await asUser(admin, "admin");
await settings(true);
const claim = async () => {
  await db.exec("reset role;select nomi_editor.dispatch()");
  const { ticket } = (
    await db.query(
      "select ticket from nomi_editor.jobs order by id desc limit 1",
    )
  ).rows[0];
  await db.exec("set role anon");
  await assert.rejects(() => db.query("select * from nomi_editor.jobs"));
  const start = () =>
    db.query("select public.claim_research_job($1) as run", [ticket]);
  const { lease } = (await start()).rows[0].run;
  await assert.rejects(start);
  return lease;
};
const finish = (lease) =>
  db.query("select public.finish_research_job($1,$2) as n", [
    lease,
    JSON.stringify({ message: "ok", posts: [post], readings: [] }),
  ]);
const token = await claim();
assert.equal((await finish(token)).rows[0].n, 1);
await assert.rejects(() => finish(token));
assert.equal((await finish(await claim())).rows[0].n, 0);
assert.equal(
  (await db.query("select * from public.list_research_previews()")).rows.length,
  1,
);
await asUser(member);
assert.equal(
  (await db.query("select * from public.research_posts")).rows.length,
  0,
);
const pending = await claim();
await asUser(admin, "admin");
await settings(false);
await db.exec("reset role;set role anon");
await assert.rejects(() => finish(pending));
await db.close();
console.log(
  "PASS schedule, freshness, scenarios, release verification, role isolation, atomic publication, duplicate and pause guards",
);
const history = Array.from({ length: 120 }, (_, i) => ({
  date: new Date(Date.parse("2026-07-03") - i * 86400000)
    .toISOString()
    .slice(0, 10),
  value: 2 - i * 0.02,
}));
assert.equal(localOutlook(history, input).yields, "higher");
assert.throws(() => localOutlook(history.slice(0, 8), input));
assert.throws(() => localOutlook(history.slice(1), input));
const flat = history.map((r) => ({ ...r, value: 2 }));
assert.equal(
  localOutlook(flat, { latest: flat[0], prior: flat[1], metrics: [] }).yields,
  "uncertain",
);
