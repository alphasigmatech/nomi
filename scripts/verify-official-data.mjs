import assert from "node:assert/strict";
import {
  parseBls,
  monthlyReadings,
  changeAt,
  parseTreasury,
} from "../src/server/official-data.ts";
const data = {
  status: "REQUEST_SUCCEEDED",
  Results: {
    series: [
      {
        seriesID: "test",
        data: [
          { year: "2025", period: "M11", value: "100" },
          { year: "2026", period: "M11", value: "103" },
          { year: "2026", period: "M10", value: "102" },
          { year: "2026", period: "M13", value: "999" },
          { year: "2026", period: "M12", value: "-" },
        ],
      },
    ],
  },
};
const rows = parseBls(data, "test");
assert.equal(rows.length, 3);
assert.equal(monthlyReadings(rows, 0).previous.value, 102);
assert.equal(monthlyReadings(rows.slice(1), 0).previous, undefined);
assert.equal(monthlyReadings(rows, 12).previous, undefined);
assert.equal(
  monthlyReadings(
    [...rows, { date: "2025-10", value: 100 }],
    12,
  ).previous.value.toFixed(1),
  "2.0",
);
assert.equal(
  monthlyReadings([rows[0], rows[1], { date: "2026-09", value: 104 }], 1)
    .previous.value,
  -2,
);
assert.equal(rows[0].date, "2026-11");
assert.ok(Math.abs(changeAt(rows, 12, true) - 3) < 1e-9);
assert.equal(changeAt(rows, 1, false), 1);
assert.equal(changeAt(rows, 2, false), null);
assert.equal(changeAt([], 1, false), null);
assert.throws(() => parseBls({}, "test"));
const xml =
  '<m:properties><d:NEW_DATE>2026-12-10T00:00:00</d:NEW_DATE><d:BC_2YEAR m:type="Edm.Double">3.50</d:BC_2YEAR><d:BC_10YEAR m:null="true"/><d:BC_30YEAR>0</d:BC_30YEAR></m:properties><m:properties><d:NEW_DATE>2027-01-01</d:NEW_DATE><d:BC_2YEAR>9</d:BC_2YEAR></m:properties>';
const curves = parseTreasury(xml, "2026-12-11");
assert.equal(curves.length, 1);
assert.equal(curves[0].points.find((p) => p.label === "2Y").value, 3.5);
assert.equal(curves[0].points.find((p) => p.label === "10Y").value, null);
assert.equal(curves[0].points.find((p) => p.label === "30Y").value, 0);
assert.deepEqual(parseTreasury("<error/>", "2026-12-11"), []);
console.log(
  "PASS: BLS dates, annual-period exclusion, CPI year-over-year, payroll differences, missing comparisons, Treasury null/zero values and future-date exclusion.",
);
