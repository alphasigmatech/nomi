import { researchAdmin } from "../../../../server/member/research";
import {
  body,
  sameOrigin,
  response,
  failure,
  MemberError,
} from "../../../../server/member/supabase";
import {
  symbols,
  windows,
  analyse,
  type Feed,
} from "../../../../features/bridge/model";
async function run(request: Request, write: boolean) {
  try {
    if (write) sameOrigin(request);
    const { client } = await researchAdmin();
    const action = write
      ? (await body(request, 512)).action
      : new URL(request.url).searchParams.has("health")
        ? "health"
        : "status";
    if (write && action !== "pair" && action !== "revoke")
      throw new MemberError("Invalid command.", 400);
    const instrument =
      new URL(request.url).searchParams.get("symbol") ?? "XAUUSD";
    if (!symbols.some((s) => s === instrument))
      throw new MemberError("Unsupported symbol.", 400);
    const { data, error } = await client.rpc("nomi_bridge_admin", {
      action,
      instrument,
    });
    if (error || !data)
      throw new MemberError(
        "Bridge unavailable. Refresh to check pairing status.",
        503,
      );
    if (action === "status" && data.paired) {
      const feed = data as Feed;
      const rows = windows.map(([period, steps, label]) => {
        const bars = feed.series[period] ?? [];
        return {
          label,
          count: bars.length,
          study: analyse(bars, period, steps, Date.parse(feed.now) / 1000),
        };
      });
      return response({ ...data, series: undefined, rows });
    }
    return response(data);
  } catch (e) {
    return failure(e);
  }
}
export const GET = (request: Request) => run(request, false);
export const POST = (request: Request) => run(request, true);
