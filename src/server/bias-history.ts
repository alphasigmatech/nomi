import { createClient } from "@supabase/supabase-js";
import { readLedger } from "../features/intelligence/validation";
import { profiles } from "../features/intelligence/profiles";

async function scheduled() {
  const client = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await client
    .rpc("bias_hours")
    .abortSignal(AbortSignal.timeout(8000));
  if (error) throw error;
  return data;
}
async function github() {
  const r = await fetch(
    "https://raw.githubusercontent.com/alphasigmatech/nomi/bias-history/v1.json",
    { next: { revalidate: 300 }, signal: AbortSignal.timeout(10000) },
  );
  if (!r.ok) throw Error();
  return (await r.json()).rows;
}
export async function fetchHistory() {
  const sources = await Promise.allSettled([github(), scheduled()]);
  const hours = new Map<number, { at: number }>();
  const now = Date.now();
  for (const source of sources) {
    if (source.status !== "fulfilled" || !Array.isArray(source.value)) continue;
    for (const row of source.value) {
      try {
        for (const key of Object.keys(profiles))
          readLedger({ version: 1, rows: [row] }, key, now);
        const hour = Math.floor(row.at / 3600000);
        if ((hours.get(hour)?.at ?? Infinity) > row.at) hours.set(hour, row);
      } catch {
        continue;
      }
    }
  }
  if (!hours.size) throw Error("History unavailable");
  return { version: 1, rows: [...hours.values()].sort((a, b) => a.at - b.at) };
}
