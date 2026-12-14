import { parsePolicy, codes } from "../../../server/policy";
import backup from "../../../data/bis-policy.json";
export async function GET() {
  const now = Date.now(),
    from = new Date(now - 90 * 86400000).toISOString().slice(0, 10);
  const saved: string[] = [];
  let data = structuredClone(backup);
  try {
    const r = await fetch(
      "https://stats.bis.org/api/v1/data/WS_CBPOL/D.US+XM+GB+JP?format=csv&startPeriod=" +
        from,
      { signal: AbortSignal.timeout(12000), next: { revalidate: 21600 } },
    );
    if (!r.ok) throw Error();
    const fresh = parsePolicy(
      await r.text(),
      new Date(now).toISOString().slice(0, 10),
    );
    for (const c of codes) {
      if (fresh[c].length && fresh[c][0].date >= data[c][0].date)
        data[c] = fresh[c];
      else saved.push(c);
    }
  } catch {
    saved.push(...codes);
  }
  return Response.json(
    { data, saved, checkedAt: new Date(now).toISOString() },
    {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=600",
      },
    },
  );
}
