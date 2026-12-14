import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
const member = "11111111-1111-4111-8111-111111111111",
  admin = "22222222-2222-4222-8222-222222222222";
await db.exec(
  `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,created_at timestamptz default now(),raw_app_meta_data jsonb,banned_until timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`,
);
async function migrate(file) {
  await db.exec("reset role");
  await db.exec(await readFile("supabase/migrations/" + file + ".sql", "utf8"));
}
await migrate("202612110001_members");
await migrate("202612110002_research");
await migrate("202612140004_strategy_vault");
await db.query(
  "insert into auth.users(id,email_confirmed_at,raw_app_meta_data) values($1,now(),'{}'),($2,now(),'{\"nomi_role\":\"admin\"}')",
  [member, admin],
);
async function login(id, oauth = false) {
  await db.exec("reset role");
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [id, JSON.stringify(oauth ? { client_id: "external" } : {})],
  );
  await db.exec("set role authenticated");
}
const save = (id) =>
  db.query("insert into vault_saves(user_id,prompt_id) values($1,'macro')", [
    id,
  ]);
const rows = async (table) => (await db.query("select * from " + table)).rows;
await login(member);
await save(member);
await migrate("202612140010_fundamental_prompts");
await login(member);
for (const id of [
  "morning",
  "decoder",
  "divergence",
  "release",
  "gold",
  "narrative",
  "counter",
  "weekly",
])
  await db.query("insert into vault_saves(user_id,prompt_id) values($1,$2)", [
    member,
    id,
  ]);
assert.equal((await rows("vault_saves")).length, 9);
await assert.rejects(
  () =>
    db.query(
      "insert into vault_saves(user_id,prompt_id) values($1,'invalid')",
      [member],
    ),
  /check constraint/,
);
await db.query("delete from vault_saves where prompt_id<>'macro'");
assert.equal((await rows("vault_saves")).length, 1);
await assert.rejects(() => save(admin), /row-level security/);
await login(admin);
assert.equal((await rows("vault_saves")).length, 0);
await login(member, true);
assert.equal((await rows("vault_saves")).length, 0);
await login(member);
await db.query("delete from vault_saves");
assert.equal((await rows("vault_saves")).length, 0);
console.log("PASS private Vault saves");
await migrate("202612140005_trade_journal");
await login(member);
const trade = (id) =>
  db.query(
    "insert into trade_journal(user_id,trade_date,symbol,side,entry) values($1,current_date,'EURUSD','Long','1.08100')",
    [id],
  );
await trade(member);
await assert.rejects(() => trade(admin), /row-level security/);
await assert.rejects(
  () => db.query("update trade_journal set entry='0'"),
  /check constraint/,
);
await login(admin);
assert.equal((await rows("trade_journal")).length, 0);
await db.query("delete from trade_journal");
await login(member, true);
assert.equal((await rows("trade_journal")).length, 0);
await assert.rejects(() => trade(member), /row-level security/);
await login(member);
const update = () =>
  db.query(
    "update trade_journal set version=2,exit='1.1' where version=1 returning id",
  );
assert.equal((await update()).rows.length, 1);
assert.equal((await update()).rows.length, 0);
await db.query("delete from trade_journal");
assert.equal((await rows("trade_journal")).length, 0);
console.log("PASS journal privacy, constraints, edits and deletion");
await migrate("202612140006_community_analytics");
await db.query(
  "insert into public.ib_requests(user_id,broker_name,account_reference,status) values($1,'Test','ABC','verified'),($2,'Test','DEF','pending')",
  [member, admin],
);
await db.query(
  "insert into public.member_entitlements values($1,'active',now()+interval '1 day'),($2,'active',now()-interval '1 day')",
  [member, admin],
);
const summary = async () =>
  (await db.query("select public.community_analytics() as stats")).rows[0]
    .stats;
await login(member);
await assert.rejects(summary, /Administrator/);
await login(admin, true);
await assert.rejects(summary, /Administrator/);
await login(admin);
const { asOf, ...counts } = await summary();
assert.deepEqual(counts, {
  total: 2,
  week: 2,
  month: 2,
  verified: 1,
  pending: 1,
  rejected: 0,
  revoked: 0,
  active: 1,
  eligible: 1,
});
await db.exec("reset role; set role anon");
await assert.rejects(summary, /permission denied/);
console.log("PASS admin-only community totals, expired subscription excluded");
await migrate("202612140007_journal_performance");
await login(member);
await db.query(
  "insert into trade_journal(user_id,trade_date,symbol,side,entry,exit) values($1,current_date,'ABC','Short','10','9'),($1,current_date,'ABC','Short','10','10'),($1,current_date-7,'ABC','Short','10','11'),($1,current_date,'ABC','Short','1',null),($1,current_date+1,'ABC','Short','1','2'),($1,current_date,'XYZ','Long','1','1.000000000001')",
  [member],
);
const report = async (days = 0) =>
  (await db.query("select public.journal_performance($1) as report", [days]))
    .rows[0].report.rows;
assert.deepEqual((await report())[0], {
  symbol: "ABC",
  side: "Short",
  favourable: 1,
  adverse: 1,
  flat: 1,
  open: 1,
});
assert.equal((await report(7))[0].adverse, 0);
assert.equal((await report())[1].favourable, 1);
await login(admin);
assert.deepEqual(await report(), []);
await login(member, true);
assert.deepEqual(await report(), []);
console.log("PASS performance direction, precision, date bounds and privacy");
await migrate("202612140008_community");
const feed = async (tab = "explore", thread = null) =>
  (
    await db.query("select public.community_read($1,0,'',$2) as data", [
      tab,
      thread,
    ])
  ).rows[0].data;
const write = async (op, target = null) =>
  (
    await db.query(
      "select public.community_write($1,$2,'Prompt','My prep','Review the market context') as id",
      [op, target],
    )
  ).rows[0].id;
await login(member);
const post = await write("submit");
assert.equal((await feed("mine"))[0].status, "pending");
assert.deepEqual(await feed(), []);
await assert.rejects(() => write("approve", post), /unavailable/);
await assert.rejects(() => feed("review"), /denied/);
await assert.rejects(() => rows("community_posts"), /permission denied/);
await login(admin, true);
await assert.rejects(() => write("approve", post), /denied/);
await login(admin);
assert.equal((await feed("review")).length, 1);
await write("approve", post);
await write("vote", post);
await write("vote", post);
assert.equal((await feed("leaderboard"))[0].votes, 1);
const reply = await write("submit", post);
assert.deepEqual(await feed("thread", post), []);
await write("approve", reply);
await login("");
await db.exec("set role anon");
const publicFeed = await feed();
assert.equal(publicFeed.length, 1);
assert.ok(!JSON.stringify(publicFeed).includes(member));
assert.equal((await feed("thread", post))[0].kind, "Reply");
await assert.rejects(() => write("submit"), /permission denied/);
await login(member);
await assert.rejects(() => write("vote", post), /unavailable/);
await write("withdraw", post);
assert.deepEqual(await feed("thread", post), []);
assert.deepEqual(await feed("leaderboard"), []);
const rejected = await write("submit");
await login(admin);
await write("hide", rejected);
assert.deepEqual(await feed(), []);
await assert.rejects(() => write("approve", rejected), /unavailable/);
console.log(
  "PASS community moderation, privacy, voting, replies and withdrawal",
);
await db.exec("reset role");
await migrate("202612140009_daily_briefs");
await login(member);
const insertBrief = (id) =>
  db.query(
    "insert into daily_briefs(user_id,day,symbol,checklist,thesis,invalidation) values($1,current_date,'EURUSD',3,'Private','Alternative') returning version",
    [id],
  );
const tokenBrief = (await insertBrief(member)).rows[0].version;
await assert.rejects(() => insertBrief(member), /duplicate key/);
await assert.rejects(() => insertBrief(admin), /row-level security/);
await login(admin);
assert.deepEqual(await rows("daily_briefs"), []);
await login(member, true);
assert.deepEqual(await rows("daily_briefs"), []);
await db.query("delete from daily_briefs");
await login(member);
const reviseBrief = () =>
  db.query(
    "update daily_briefs set checklist=7,version=gen_random_uuid() where version=$1 returning checklist",
    [tokenBrief],
  );
assert.equal((await reviseBrief()).rows[0].checklist, 7);
assert.equal((await reviseBrief()).rows.length, 0);
await db.query("delete from daily_briefs");
assert.equal((await rows("daily_briefs")).length, 0);
await db.exec("reset role");
console.log("PASS private daily brief access and conflict checks");
const backup = await db.dumpDataDir();
await db.close();
const restored = await PGlite.create({ loadDataDir: backup });
assert.equal(
  (await restored.query("select * from trade_journal")).rows.length,
  6,
);
await restored.query(
  "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims','{}',false)",
  [admin],
);
await restored.exec("set role authenticated");
assert.equal(
  (await restored.query("select * from trade_journal")).rows.length,
  0,
);
await restored.query("select set_config('request.jwt.claim.sub',$1,false)", [
  member,
]);
assert.equal(
  (await restored.query("select * from trade_journal")).rows.length,
  6,
);
await restored.close();
console.log("PASS disposable backup and restore with owner isolation");
