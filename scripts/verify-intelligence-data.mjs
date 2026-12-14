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
