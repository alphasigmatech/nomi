import { fetchHistory } from "../../../server/bias-history";
import {
  authenticated,
  MemberError,
  response,
  failure,
} from "../../../server/member/supabase";
import { profiles } from "../../../features/intelligence/profiles";
import { readLedger } from "../../../features/intelligence/validation";
export async function GET(request: Request) {
  try {
    const { client } = await authenticated();
    const access = await client.rpc("has_premium_access");
    if (access.error) throw access.error;
    if (access.data !== true)
      throw new MemberError("Premium membership required.", 403);
    const symbol = new URL(request.url).searchParams.get("symbol");
    if (!symbol || !Object.hasOwn(profiles, symbol))
      throw new MemberError("Unknown instrument.", 400);
    try {
      return response(readLedger(await fetchHistory(), symbol, Date.now()));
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
