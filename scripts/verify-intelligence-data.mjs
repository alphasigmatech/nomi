import assert from "node:assert/strict";
import { analyse } from "../src/features/intelligence/tone.ts";
const now = Date.now();
const headline = (title, hours = 0) => ({
  title,
  url: title,
  publishedAt: new Date(now - hours * 3600000).toISOString(),
});
const news = [
  headline("Gold rises as US dollar falls"),
  headline("Gold rises as US dollar falls"),
  headline("Gold fell", 6),
  headline("Gold gains", 0),
  headline("Gold may rise"),
  headline("Gold rises and USD strengthens"),
  headline("Gold rose", 49),
  headline("Gold falls", -1),
  { title: "Gold drops", publishedAt: null },
];
const result = analyse(news, "XAUUSD", now);
assert.equal(result.count, 3);
assert.equal(result.result.length, 5);
assert.equal(result.score, 60);
assert.equal(
  analyse([headline("Euro rises as US dollar falls")], "EURUSD", now).score,
  null,
);
assert.equal(
  analyse([headline("Euro falls as US dollar rises")], "EURUSD", now).result[0]
    .sign,
  -1,
);
assert.equal(analyse([], "EURUSD", now).score, null);
console.log(
  "PASS time decay, deduplication, age, currency direction and evidence minimum",
);
import {
  classify,
  parseHistory,
  strength,
} from "../src/features/intelligence/candles.ts";
const prices = (symbol, slope) => ({
  symbol,
  period: "1H",
  bars: Array.from({ length: 41 }, (_, i) => [
    1600000000 + i * 3600,
    100 + i * slope,
  ]),
});
const file = {
  format: "nomi-candles-v1",
  captured: new Date().toISOString(),
  series: [
    "EURUSD",
    "USDJPY",
    "USDCAD",
    "GBPUSD",
    "USDCHF",
    "NZDUSD",
    "AUDUSD",
    "XAUUSD",
  ].map((s, i) => prices(s, i < 2 ? 1 : 0)),
};
const data = parseHistory(file);
const ranking = strength(data, "1H");
assert.equal(ranking.rows[0].name, "EUR");
assert.equal(ranking.rows.at(-1).name, "JPY");
assert.equal(strength(data, "4H"), null);
assert.equal(classify(data.series[0]).label, "Uptrend");
assert.equal(classify(prices("EURUSD", -1)).label, "Downtrend");
assert.equal(classify(data.series[3]).label, "Range");
const vol = prices("EURUSD", 0.1);
vol.bars[40][1] = 200;
assert.equal(classify(vol).label, "Volatile");
data.series[1].bars[40][0]--;
assert.equal(strength(data, "1H"), null);
assert.throws(() =>
  parseHistory({ ...file, series: [file.series[0], file.series[0]] }),
);
assert.throws(() => parseHistory({ ...file, login: "test" }));
file.series[0].bars.reverse();
assert.throws(() => parseHistory(file));
console.log(
  "PASS basket inversion, missing history, timing, regime and input validation",
);
for (const [symbol, title, sign] of [
  ["USDJPY", "Yen falls", 1],
  ["USDJPY", "USD rises", 1],
  ["USDJPY", "USDJPY falls", -1],
  ["BTCUSD", "Bitcoin falls", -1],
  ["USOIL", "WTI rises", 1],
  ["XAGUSD", "Silver falls", -1],
  ["GBPUSD", "Sterling rises", 1],
])
  assert.equal(analyse([headline(title)], symbol, now).result[0].sign, sign);
assert.equal(analyse([headline("Gold rises")], "GBPUSD", now).result.length, 0);
import { parsePolicy } from "../src/server/policy.ts";
const head =
  "FREQ,REF_AREA,UNIT_MEASURE,UNIT_MULT,NOTE,TIME_PERIOD,OBS_VALUE,OBS_STATUS,OBS_CONF,OBS_PRE_BREAK";
const csv =
  head +
  '\nD,US,368,0,"a,b",2026-01-05,3.875,A,F,\nD,JP,368,0,x,2026-01-06,0,A,F,\nD,XM,368,0,x,2026-01-04,,A,F,';
assert.deepEqual(parsePolicy(csv, "2026-01-05"), {
  US: [{ date: "2026-01-05", rate: 3.875 }],
  JP: [],
  XM: [],
  GB: [],
});
import { realYields } from "../src/server/official-data.ts";
import { spread } from "../src/server/policy.ts";
assert.deepEqual(
  realYields(
    "<entry><d:NEW_DATE>2026-01-04T00:00</d:NEW_DATE><d:TC_10YEAR>-0.5</d:TC_10YEAR></entry>",
    "2026-01-05",
  ),
  [{ date: "2026-01-04", value: -0.5 }],
);
const rates = {
  XM: [{ date: "2026-01-02", rate: 2 }],
  US: [
    { date: "2026-01-03", rate: 4 },
    { date: "2026-01-02", rate: 3.875 },
  ],
  JP: [],
};
assert.equal(spread(rates, "XM", "US").bp, -187.5);
assert.equal(spread(rates, "US", "JP"), null);
