import { fetchHistory } from "../../../server/bias-history";
import { profiles } from "../../../features/intelligence/profiles";
import { observations } from "../../../features/intelligence/validation";
export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get("symbol");
  if (!symbol || !Object.hasOwn(profiles, symbol))
    return Response.json({ error: "Unknown instrument" }, { status: 400 });
  try {
    const rows = observations(await fetchHistory(), symbol, Date.now());
    return Response.json(
      { rows },
      { headers: { "Cache-Control": "public, s-maxage=60" } },
    );
  } catch {
    return Response.json({ error: "History unavailable" }, { status: 503 });
  }
}
