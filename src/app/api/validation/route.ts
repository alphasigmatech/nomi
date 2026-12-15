import { fetchHistory } from "../../../server/bias-history";
import {
  authenticated,
  MemberError,
  response,
  failure,
} from "../../../server/member/supabase";
import { profiles } from "../../../features/intelligence/profiles";
import type { Feed } from "../../../features/bridge/model";
import { readLedger } from "../../../features/intelligence/validation";
export async function GET(request: Request) {
  try {
    const { client, user } = await authenticated();
    const access = await client.rpc("has_premium_access");
    if (access.error) throw access.error;
    if (access.data !== true)
      throw new MemberError("Premium membership required.", 403);
    const symbol = new URL(request.url).searchParams.get("symbol");
    if (!symbol || !Object.hasOwn(profiles, symbol))
      throw new MemberError("Unknown instrument.", 400);
    try {
      const ledger = readLedger(await fetchHistory(), symbol, Date.now());
      if (user.app_metadata?.nomi_role === "admin") {
        const { data } = await client.rpc("nomi_bridge_admin", {
          action: "status",
          instrument: symbol,
        });
        const feed = data as Feed | null;
        if (feed?.paired) {
          const closes = (feed.series[3600] ?? [])
            .filter(
              (b) => b[0] % 3600 === 0 && (b[0] + 3600) * 1000 <= ledger.now,
            )
            .map((b) => [(b[0] + 3600) * 1000, b[4]]);
          return response({
            ...ledger,
            bridge: closes,
            online:
              feed.connected &&
              !!feed.seen &&
              Math.abs(ledger.now - Date.parse(feed.seen)) < 30000,
          });
        }
      }
      return response(ledger);
    } catch {
      throw new MemberError(
        "Forecast history unavailable. Try again later.",
        503,
      );
    }
  } catch (e) {
    return failure(e);
  }
}
