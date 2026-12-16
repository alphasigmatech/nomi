import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  periods,
  expiry,
  levelsValid,
} from "../src/features/research/forecast.ts";
for (const [horizon, mins] of Object.entries({
  M5: 5,
  M15: 15,
  "1H": 60,
  "4H": 240,
  "1D": 1440,
  "1W": 10080,
})) {
  assert.equal(periods[horizon], mins * 60);
  assert.equal(expiry({ horizon }, "1970-01-01T00:00:00Z"), mins * 60000);
}
assert(
  levelsValid({
    direction: "Bearish",
    entry: 100,
    target: 95,
    invalidation: 110,
  }),
);
assert(!levelsValid({ direction: "Bullish", entry: 100, target: 95 }));
assert(!levelsValid({ direction: "Bullish", invalidation: 99 }));
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create schema nomi_editor;create schema net;create schema cron;
create table net._http_response(id bigint,status_code int,content text);
create function net.http_get(url text,timeout_milliseconds int) returns bigint language sql as $$select 10::bigint$$;
create function cron.schedule(text,text,text) returns int language sql as $$select 1$$;`);
await db.exec(
  await readFile("supabase/migrations/202612160006_bias_collector.sql", "utf8"),
);
await db.exec(
  "select nomi_editor.collect_bias();select nomi_editor.collect_bias()",
);
assert.equal(
  (await db.query("select * from nomi_editor.bias_hours")).rows.length,
  1,
);
await db.exec(`insert into net._http_response values(10,200,jsonb_build_object('at',floor(extract(epoch from now())*1000),'signals','{"BTCUSD":[],"XAUUSD":[],"XAGUSD":[],"EURUSD":[],"USOIL":[],"GBPUSD":[],"USDJPY":[]}'::jsonb)::text);
select nomi_editor.collect_bias();set role anon`);
assert.equal(
  (await db.query("select public.bias_hours() as history")).rows[0].history
    .length,
  1,
);
await assert.rejects(() => db.query("select nomi_editor.collect_bias()"));
await db.close();
console.log(
  "PASS horizon expiry, directional levels, hourly deduplication and protected collector",
);
