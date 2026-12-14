import assert from "node:assert/strict";
import { bias } from "../src/features/intelligence/bias.ts";
const now = Date.parse("2026-12-14"),
  date = "2026-12-11";
const real = [
  { date, value: 2 },
  { date: "2026-12-10", value: 2.1 },
];
const result = (symbol, delta, score = null, asOf = date) =>
  bias(
    symbol,
    "test",
    {
      real,
      curves: real.map((r) => ({
        date: r.date,
        points: [{ label: "2Y", value: r.value }],
      })),
    },
    {
      reports: [
        {
          code: "test",
          status: "ok",
          reportDate: asOf,
          weeklyComparison: true,
          groups: [{ name: "Managed money", weeklyChange: delta }],
        },
      ],
    },
    { score, count: 3 },
    now,
  ).label;
assert.equal(result("XAUUSD", 10), "Bullish");
assert.equal(result("XAUUSD", -10), "Mixed");
assert.equal(result("XAUUSD", 10, null, "2025-11-01"), "Insufficient evidence");
assert.equal(result("USDJPY", 10), "Bearish");
assert.equal(result("USOIL", 10), "Insufficient evidence");
assert.equal(result("USOIL", 10, 1), "Bullish");
assert.equal(result("XAUUSD", 10, -1), "Mixed");
console.log(
  "PASS bias direction, minimum evidence, stale data, opposing factors and yen inversion",
);
