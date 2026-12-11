import { writeFile } from "node:fs/promises";
import {
  stressSource,
  stressDownload,
  parseStressCsv,
  parseStressUpdated,
} from "../src/server/stress-data.ts";
const checkedAt = new Date().toISOString();
const read = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Error(`FRED returned ${r.status}`);
  return r.text();
};
const [csv, html] = await Promise.all([
  read(stressDownload),
  read(stressSource),
]);
const observations = parseStressCsv(csv, checkedAt.slice(0, 10));
if (observations[0]?.value == null)
  throw Error("No valid latest official reading; preserving existing snapshot");
const sourceUpdatedAt = parseStressUpdated(html);
await writeFile(
  new URL("../src/data/stress-snapshot.json", import.meta.url),
  JSON.stringify(
    { checkedAt, sourceUpdatedAt, observations, status: "ok" },
    null,
    2,
  ) + "\n",
);
console.log(`Saved official STLFSI4 observation ${observations[0].date}`);
