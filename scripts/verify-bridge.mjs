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
await migrate("202612150001_market_bridge");
await migrate("202612160004_scalping");
const control = async (action) =>
  (await db.query("select nomi_bridge_admin($1) result", [action])).rows[0]
    .result;
const token = "d".repeat(64);
const push = async (data, key = token) =>
  (
    await db.query("select nomi_bridge_push($1,$2) result", [
      key,
      JSON.stringify(data),
    ])
  ).rows[0].result;
const guest = () => db.exec("reset role;set role anon");
await guest();
await assert.rejects(() => control("status"));
await login(member);
await assert.rejects(() => control("pair"));
await login(admin, true);
await assert.rejects(() => control("pair"));
await login(admin);
const prev = await control("pair");
const { code } = await control("pair");
await guest();
await assert.rejects(() => push({ kind: "claim", code: prev.code }));
await push({ kind: "claim", code });
await assert.rejects(() => push({ kind: "claim", code }, "e".repeat(64)));
await assert.rejects(() => push({ kind: "resume" }, "f".repeat(64)));
await assert.rejects(() => db.query("select * from nomi_bridge.bars"));
await push({
  kind: "heartbeat",
  connected: true,
  quotes: { XAUUSD: [100, 2, 3] },
});
const packet = {
  kind: "bars",
  symbol: "XAUUSD",
  period: 3600,
  bars: [[3600, 2, 4, 1, 3, 13]],
};
await push(packet);
await push({...packet,period:300});
await push(packet);
await assert.rejects(() => push({ ...packet, bars: [[3600, 2, 2, 1, 3, 13]] }));
await assert.rejects(() =>
  push({ ...packet, bars: [[Math.floor(Date.now() / 1000), 2, 4, 1, 3, 13]] }),
);
assert.equal((await push({ kind: "resume" }))["XAUUSD:3600"], 3600);
await login(admin);
const status = await control("status");
assert.equal(status.series["3600"].length, 1);
assert.equal(status.quotes.XAUUSD[1], 2);
assert.equal(status.token, undefined);
await assert.rejects(() => control("pair"));
await db.exec(
  'reset role;update auth.users set raw_app_meta_data=\'{"nomi_role":"admin"}\'',
);
await login(member);
assert.equal((await control("status")).paired, false);
await login(admin);
await control("revoke");
await guest();
await assert.rejects(() => push({ kind: "resume" }));
await db.exec("reset role");
assert.equal((await db.query("select * from nomi_bridge.bars")).rows.length, 0);
await db.close();
console.log(
  "PASS bridge SQL, roles, OAuth, isolation, pairing, closed bars, resume and revocation",
);
