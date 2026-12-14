import {
  authenticated,
  body,
  sameOrigin,
  response,
  failure,
  MemberError,
} from "../../../server/member/supabase";
import { z } from "zod";
const price = z
  .string()
  .regex(/^\d{1,14}(\.\d{1,12})?$/)
  .refine((v) => Number(v) > 0);
const fields = {
  trade_date: z.iso
    .date()
    .min(10)
    .refine((v) => !v.startsWith("0000")),
  symbol: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9._:/!-]{0,39}$/),
  side: z.enum(["Long", "Short"]),
  entry: price,
  exit: price.nullable(),
  notes: z.string().max(3000),
};
const key = { id: z.uuid(), version: z.number().int().positive() };
const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), ...fields }),
  z.strictObject({ action: z.literal("update"), ...key, ...fields }),
  z.strictObject({ action: z.literal("delete"), ...key }),
]);
export async function GET(request: Request) {
  try {
    const { client, user } = await authenticated();
    const page = Number(new URL(request.url).searchParams.get("page") || 0);
    if (!Number.isInteger(page) || page < 0 || page > 100000)
      throw new MemberError("Invalid page.", 400);
    const { data, error, count } = await client
      .from("trade_journal")
      .select("id,trade_date,symbol,side,entry,exit,notes,version", {
        count: "exact",
      })
      .eq("user_id", user.id)
      .order("trade_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(page * 10, page * 10 + 9);
    if (error) throw error;
    return response({ rows: data, count });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client, user } = await authenticated();
    const input = schema.safeParse(await body(request, 20000));
    if (!input.success)
      throw new MemberError(
        "Check the date, symbol and positive prices (up to 12 decimal places).",
        400,
      );
    const trade = input.data;
    const table = client.from("trade_journal");
    if (trade.action === "create") {
      const { action, ...values } = trade;
      const { error } = await table.insert({ ...values, user_id: user.id });
      if (error) throw error;
    } else {
      const { action, id, version, ...values } = trade;
      const change =
        action === "delete"
          ? table.delete()
          : table.update({ ...values, version: version + 1 });
      const { data, error } = await change
        .eq("user_id", user.id)
        .eq("id", id)
        .eq("version", version)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data)
        throw new MemberError(
          "This trade changed. Copy your notes and reload before editing.",
          409,
        );
    }
    return response({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
