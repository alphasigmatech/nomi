import assert from "node:assert/strict";
import { instruments, parsePositions } from "../src/server/cftc-data.ts";
const gold = instruments.find((i) => i.name === "Gold");
const row = (date, long, short) => ({
  cftc_contract_market_code: gold.code,
  futonly_or_combined: "Combined",
  report_date_as_yyyy_mm_dd: date,
  m_money_positions_long_all: long,
  m_money_positions_short_all: short,
});
let result = parsePositions(
  [row("2026-12-01", "1,000", "400"), row("2026-11-24", "900", "500")],
  gold,
  "2026-12-11",
);
assert.equal(result.groups[0].net, 600);
assert.equal(result.groups[0].weeklyChange, 200);
assert.equal(result.groups[1].net, null);
assert.equal(result.weeklyComparison, true);
result = parsePositions(
  [row("2026-12-01", "0", "0"), row("2026-11-17", "900", "500")],
  gold,
  "2026-12-11",
);
assert.equal(result.groups[0].net, 0);
assert.equal(result.groups[0].weeklyChange, null);
assert.equal(result.weeklyComparison, false);
result = parsePositions(
  [row("2026-12-01", "-", "500"), row("2026-11-24", "900", "500")],
  gold,
  "2026-12-11",
);
assert.equal(result.groups[0].net, null);
assert.equal(result.groups[0].weeklyChange, null);
result = parsePositions(
  [
    { ...row("2026-12-01", "100", "50"), futonly_or_combined: "FutOnly" },
    row("2027-01-01", "10", "1"),
  ],
  gold,
  "2026-12-11",
);
assert.equal(result.status, "unavailable");
const financial = instruments[0];
result = parsePositions(
  [
    {
      cftc_contract_market_code: financial.code,
      futonly_or_combined: "Combined",
      report_date_as_yyyy_mm_dd: "2026-12-01",
      asset_mgr_positions_long: "100",
      asset_mgr_positions_short: "120",
    },
  ],
  financial,
  "2026-12-11",
);
assert.equal(result.groups[0].name, "Asset managers");
assert.equal(result.groups[0].net, -20);
assert.equal(result.groups[0].weeklyChange, null);
assert.equal(
  parsePositions({ error: "failed" }, gold, "2026-12-11").status,
  "unavailable",
);
console.log(
  "PASS: net and weekly delta calculations, missing/zero values, exact-week comparisons, contract/report-type isolation, future dates and trader labels.",
);
