import {
  authenticated,
  MemberError,
  response,
  failure,
} from "../../../server/member/supabase";
import { analyse, symbols, type Feed } from "../../../features/bridge/model";
import {
  periods,
  expiry,
  type Period,
} from "../../../features/research/forecast";

export async function GET(request: Request) {
  try {
    const { client, user } = await authenticated();
    const access = await client.rpc("has_premium_access");
    if (access.error) throw access.error;
    if (access.data !== true) throw new MemberError("Premium required.", 403);
    const symbol = new URL(request.url).searchParams
      .get("symbol")
      ?.toUpperCase();
    if (!symbol || !/^[A-Z0-9.!/-]{1,80}$/.test(symbol))
      throw new MemberError("Invalid symbol.", 400);
    const { data, error } = await client
      .from("research_posts")
      .select("id,title,forecast,published_at")
      .eq("status", "published")
      .not("forecast", "is", null)
      .not("tags", "cs", "{Replay}")
      .or(`instrument.ilike.${symbol},instrument.ilike.*:${symbol}`)
      .gte("published_at", new Date(Date.now() - 604800000).toISOString())
      .order("published_at", { ascending: false });
    if (error) throw error;
    let feed: Feed | null = null;
    if (
      user.app_metadata?.nomi_role === "admin" &&
      symbols.some((s) => s === symbol)
    ) {
      const result = await client.rpc("nomi_bridge_admin", {
        action: "status",
        instrument: symbol,
      });
      if (!result.error) feed = result.data;
    }
    const now = Date.now();
    const online = !!(
      feed?.connected &&
      feed.seen &&
      Math.abs(now - Date.parse(feed.seen)) < 30000
    );
    const rows = (Object.keys(periods) as Period[]).map((horizon) => {
      const call = data.find(
        (p) =>
          p.forecast.horizon === horizon &&
          Date.parse(p.published_at) <= now &&
          expiry(p.forecast, p.published_at) > now,
      );
      const seconds = periods[horizon];
      const period = seconds <= 900 ? seconds : seconds === 3600 ? 900 : 3600;
      const bars = (online ? (feed?.series?.[period] ?? []) : []).filter(
        (b) => b[0] + period <= now / 1000,
      );
      const model = analyse(bars, period, seconds / period, now / 1000);
      const fresh = model && !model.stale && now / 1000 - model.closed < period;
      return {
        horizon,
        call: call ?? null,
        model: fresh
          ? {
              side: model.side,
              setup: model.setup,
              n: model.n,
              tested: model.tested,
              estimate: model.estimate,
              closed: model.closed,
            }
          : null,
      };
    });
    return response({ rows, now, online });
  } catch (e) {
    return failure(e);
  }
}
