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
      const r = await fetch(
        "https://raw.githubusercontent.com/alphasigmatech/nomi/bias-history/v1.json",
        { next: { revalidate: 300 }, signal: AbortSignal.timeout(10000) },
      );
      if (!r.ok) throw Error();
      return response(readLedger(await r.json(), symbol, Date.now()));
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
