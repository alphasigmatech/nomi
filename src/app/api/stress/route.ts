import {
  stressSource,
  stressDownload,
  parseStressCsv,
  parseStressUpdated,
  type StressData,
} from "../../../server/stress-data";
import snapshot from "../../../data/stress-snapshot.json";
export const runtime = "nodejs";
async function read(url: string) {
  const r = await fetch(url, {
    next: { revalidate: 21600 },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error("FRED unavailable");
  return r.text();
}
export async function GET() {
  const checkedAt = new Date().toISOString();
  const [csv, metadata] = await Promise.allSettled([
    read(stressDownload),
    read(stressSource),
  ]);
  let observations: StressData["observations"] = [];
  if (csv.status === "fulfilled") {
    try {
      observations = parseStressCsv(csv.value, checkedAt.slice(0, 10));
    } catch {
      /* Invalid feed stays unavailable. */
    }
  }
  const sourceUpdatedAt =
    metadata.status === "fulfilled" ? parseStressUpdated(metadata.value) : null;
  const status =
    observations[0]?.date >= snapshot.observations[0].date &&
    observations[0]?.value != null
      ? "ok"
      : "unavailable";
  const fallback =
    status === "unavailable" && snapshot.observations[0]?.value != null;
  const result: StressData = fallback
    ? { ...snapshot, status: "ok", delivery: "snapshot" }
    : { checkedAt, sourceUpdatedAt, observations, status, delivery: "live" };
  return Response.json(result, {
    headers: {
      "Cache-Control":
        status === "ok"
          ? "public, s-maxage=3600, stale-while-revalidate=3600"
          : "public, s-maxage=60",
    },
  });
}
