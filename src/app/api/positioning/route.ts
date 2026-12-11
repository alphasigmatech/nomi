import {
  instruments,
  dataUrl,
  parsePositions,
  type PositionData,
} from "../../../server/cftc-data";
export const runtime = "nodejs";
export async function GET() {
  const checkedAt = new Date().toISOString();
  const today = checkedAt.slice(0, 10);
  const reports = await Promise.all(
    instruments.map(async (instrument) => {
      try {
        const response = await fetch(dataUrl(instrument, today), {
          next: { revalidate: 21600 },
          signal: AbortSignal.timeout(12000),
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw Error("CFTC source unavailable");
        return parsePositions(await response.json(), instrument, today);
      } catch {
        return parsePositions(null, instrument, today);
      }
    }),
  );
  return Response.json({ checkedAt, reports } satisfies PositionData, {
    headers: {
      "Cache-Control": reports.some((r) => r.status === "unavailable")
        ? "public, s-maxage=60"
        : "public, s-maxage=3600, stale-while-revalidate=3600",
    },
  });
}
