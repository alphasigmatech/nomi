import assert from "node:assert/strict";
import {
  evaluate,
  calibrate,
  hour,
  readLedger,
  priceSeries,
  horizons,
} from "../src/features/intelligence/validation.ts";
import { bias } from "../src/features/intelligence/bias.ts";
const t = hour * 500000;
const rows = [
  [1, 1, null],
  [1, -1, 1],
  [-1, -1, 0],
  [0, null, 1],
].map((votes, i) => ({ at: t + i * hour, signals: { XAUUSD: votes } }));
const ledger = readLedger({ version: 1, rows }, "XAUUSD", t + 4 * hour);
assert.deepEqual(ledger.calls, [
  { at: t, side: 1 },
  { at: t + 2 * hour, side: -1 },
]);
assert.equal(ledger.latest, 0);
for (const bad of [
  [rows[0], rows[0]],
  rows.slice().reverse(),
  [{ at: t, signals: { XAUUSD: [2, 1] } }],
])
  assert.throws(() =>
    readLedger({ version: 1, rows: bad }, "XAUUSD", t + 4 * hour),
  );
const date = new Date(t).toISOString().slice(0, 10);
const b = bias(
  "XAUUSD",
  "test",
  {
    real: [
      { date, value: 2 },
      { date: new Date(t - 86400000).toISOString().slice(0, 10), value: 3 },
    ],
  },
  null,
  { score: 1, count: 3 },
  t,
);
assert.equal(b.agreement, 100);
assert.equal(b.coverage, 2);
assert.equal(b.factors.length, 3);
const file = {
  format: "nomi-hourly-v1",
  symbol: "XAUUSD",
  closes: [
    [t, 1],
    [t + hour, 2],
  ],
};
assert.throws(() => priceSeries(file, "USOIL", t + hour));
assert.throws(() => priceSeries(file, "XAUUSD", t));
assert.throws(() =>
  priceSeries(
    {
      ...file,
      closes: [
        [t, 1],
        [t, 3],
      ],
    },
    "XAUUSD",
    t,
  ),
);
for (const [h, n] of Object.entries(horizons)) {
  const prices = [
    [t, 500],
    [t + hour, 2],
    [t + hour * (n + 1), 3],
  ];
  const one = [{ at: t + 123, side: 1 }];
  assert.equal(evaluate(one, prices, h, t + hour * n).pending, 1);
  assert.equal(evaluate(one, prices.slice(1, 2), h, t + hour * 200).missing, 1);
  assert.equal(evaluate(one, prices, h, t + hour * 200).hits, 1);
}
const calls = Array.from({ length: 100 }, (_, i) => ({
  at: t + i * hour,
  side: 1,
}));
const test = (fn) =>
  evaluate(
    calls,
    Array.from({ length: 101 }, (_, i) => [t + (i + 1) * hour, fn(i)]),
    "1H",
    t + 200 * hour,
  );
const good = test((i) => 100 + i);
assert.equal(good.regimes.trend.n, 75);
assert.equal(calibrate(good.results.slice(0, 99), 1).estimate, null);
assert.equal(calibrate(good.results, 1).tested, 39);
assert.equal(calibrate(good.results, 1).estimate, null);
assert.ok(
  calibrate(
    good.results.map((r, i) => ({
      ...r,
      at: r.at + i * hour,
      entry: r.entry + i * hour,
      end: r.end + i * hour,
    })),
    1,
  ).estimate > 0.9,
);
assert.equal(calibrate(good.results, -1).estimate, null);
assert.equal(
  calibrate(test((i) => (i < 60 ? 100 + i : 200 - i)).results, 1).estimate,
  null,
);
assert.equal(test(() => 1).flat, 100);
assert.equal(test((i) => (i ? 50 : 100)).drawdown, 0.5);
assert.equal(
  evaluate(
    calls,
    Array.from({ length: 105 }, (_, i) => [t + i * hour, 10 + i]),
    "4H",
    t + 200 * hour,
  ).sample,
  25,
);
console.log(
  "PASS coverage, timestamps, mixed calls, all horizons, flat and missing bars, overlap, regimes, drawdown and forecast gates",
);
