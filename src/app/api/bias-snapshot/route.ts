import { GET as context } from "../context/route";
import { GET as positioning } from "../positioning/route";
import { GET as news } from "../news/route";
import { bias } from "../../../features/intelligence/bias";
import { profiles } from "../../../features/intelligence/profiles";
import { analyse, type Profile } from "../../../features/intelligence/tone";

export const maxDuration = 60;
export async function GET() {
  const [macro, cot, headlines] = await Promise.all(
    [context(), positioning(), news()].map(async (task) => {
      const res = await task;
      if (!res.ok) throw Error("Snapshot unavailable");
      return res.json();
    }),
  );
  const at = Date.now();
  const signals = Object.fromEntries(
    (Object.keys(profiles) as Profile[]).map((symbol) => {
      const r = bias(
        symbol,
        profiles[symbol][4],
        macro,
        cot,
        analyse(headlines.items, symbol, at),
        at,
      );
      return [symbol, r.factors.map((f) => f.sign)];
    }),
  );
  if (
    !Object.values(signals)
      .flat()
      .some((v) => v !== null)
  )
    return Response.json({ error: "No observations" }, { status: 503 });
  return Response.json(
    { at, signals },
    { headers: { "Cache-Control": "public, s-maxage=60" } },
  );
}
