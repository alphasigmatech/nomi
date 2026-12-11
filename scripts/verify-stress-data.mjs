import assert from "node:assert/strict";
import {
  parseStressCsv,
  parseStressUpdated,
  stressMeaning,
  stressWeeklyChange,
} from "../src/server/stress-data.ts";
let rows = parseStressCsv(
  "observation_date,STLFSI4\n2026-11-20,0\n2026-11-27,-0.1419\n2026-12-04,-0.4519\n2027-01-01,3",
  "2026-12-11",
);
assert.equal(rows.length, 3);
assert.equal(rows[0].value, -0.4519);
assert.equal(rows[2].value, 0);
assert.ok(Math.abs(stressWeeklyChange(rows) + 0.31) < 1e-10);
assert.match(stressMeaning(-1), /Below-average/);
assert.match(stressMeaning(1), /Above-average/);
assert.match(stressMeaning(0), /Normal/);
assert.equal(
  stressWeeklyChange([
    { date: "2026-12-04", value: 1 },
    { date: "2026-11-20", value: 0 },
  ]),
  null,
);
rows = parseStressCsv(
  "observation_date,STLFSI4\n2026-12-04,.\n2026-11-27,-1",
  "2026-12-11",
);
assert.equal(rows[0].value, null);
assert.equal(stressWeeklyChange(rows), null);
assert.throws(() =>
  parseStressCsv("observation_date,OTHER\n2026-12-04,5", "2026-12-11"),
);
assert.equal(
  parseStressUpdated(
    '<script type="application/ld+json">{"@type":"Dataset","alternateName":"STLFSI4","dateModified":"2026-12-09T11:42:00-06:00"}</script>',
  ),
  "2026-12-09T17:42:00.000Z",
);
assert.equal(parseStressUpdated("<html/>"), null);
console.log(
  "PASS: official series identity, negative/zero/missing values, dates, weekly change, baseline interpretation and source-update metadata.",
);
