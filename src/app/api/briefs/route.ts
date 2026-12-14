import { z } from "zod";
import {
  authenticated,
  body,
  response,
  failure,
  sameOrigin,
  MemberError,
} from "../../../server/member/supabase";
import { profiles } from "../../../features/intelligence/profiles";
const symbol = z.string().refine((s) => Object.hasOwn(profiles, s)),
  day = z.iso.date();
const fields = "day,symbol,checklist,thesis,invalidation,version";
const schema = z.union([
  z.strictObject({
    action: z.literal("save"),
    symbol,
    day,
    version: z.uuid().nullable(),
    checklist: z.int().min(0).max(127),
    thesis: z.string().max(1500),
    invalidation: z.string().max(1000),
  }),
  z.strictObject({
    action: z.literal("delete"),
    day,
    symbol,
    version: z.uuid(),
  }),
]);
export async function GET(req: Request) {
  try {
    const { client, user } = await authenticated();
    const p = new URL(req.url).searchParams,
      page = Number(p.get("page"));
    let q = client.from("daily_briefs").select(fields).eq("user_id", user.id);
    if (p.has("day") || p.has("symbol")) {
      if (
        !day.safeParse(p.get("day")).success ||
        !symbol.safeParse(p.get("symbol")).success
      )
        throw new MemberError("Invalid brief.", 400);
      q = q.eq("day", p.get("day")).eq("symbol", p.get("symbol"));
    }
    if (!Number.isInteger(page) || page < 0 || page > 10000)
      throw new MemberError("Invalid page.", 400);
    const { data, error } = await q
      .order("day", { ascending: false })
      .order("symbol")
      .range(page * 10, page * 10 + 10);
    if (error) throw error;
    return response({ rows: data.slice(0, 10), more: data.length > 10 });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const { client, user } = await authenticated();
    const input = schema.safeParse(await body(req, 20000));
    if (!input.success) throw new MemberError("Check brief fields.", 400);
    const { action, version, ...values } = input.data;
    const table = client.from("daily_briefs");
    const change = version
      ? (action === "delete"
          ? table.delete()
          : table.update({ ...values, version: crypto.randomUUID() })
        )
          .eq("user_id", user.id)
          .eq("day", values.day)
          .eq("symbol", values.symbol)
          .eq("version", version)
      : table.insert({ ...values, user_id: user.id });
    const { data, error } = await change.select(fields).maybeSingle();
    if (error && error.code !== "23505") throw error;
    if (!data)
      throw new MemberError(
        "Another device changed this brief. Copy your text and reload.",
        409,
      );
    return response({ row: data });
  } catch (e) {
    return failure(e);
  }
}
