import { readFile, writeFile } from "node:fs/promises";
import { bias } from "../src/features/intelligence/bias.ts";
import { profiles } from "../src/features/intelligence/profiles.ts";
import { analyse } from "../src/features/intelligence/tone.ts";
const file = process.argv[2];
const ledger = JSON.parse(await readFile(file, "utf8"));
if (ledger.version !== 1 || !Array.isArray(ledger.rows))
  throw Error("Invalid history");
const [context, positioning, news] = await Promise.all(
  ["context", "positioning", "news"].map(async (key) => {
    const res = await fetch("https://nomi-pied.vercel.app/api/" + key, {
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw Error(key + " unavailable");
    return res.json();
  }),
);
const at = Date.now(),
  hour = 3600000;
if (Math.floor((ledger.rows.at(-1)?.at || 0) / hour) >= Math.floor(at / hour)) {
  console.log("Hour already recorded");
} else {
  const signals = {};
  for (const [symbol, [, , , , code]] of Object.entries(profiles)) {
    const r = bias(
      symbol,
      code,
      context,
      positioning,
      analyse(news.items, symbol, at),
      at,
    );
    signals[symbol] = r.factors.map((f) => f.sign);
  }
  ledger.rows.push({ at, signals });
  await writeFile(file, JSON.stringify(ledger) + "\n");
  console.log(
    "Recorded",
    new Date(at).toISOString(),
    Object.keys(signals).length,
    "profiles",
  );
}
