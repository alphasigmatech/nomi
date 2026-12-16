import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  body,
  response,
  failure,
  MemberError,
  memberConfigured,
} from "../../../server/member/supabase";
import { symbols } from "../../../features/bridge/model";
const price = z.number().positive().max(1e9);
const stamp = z.int().positive();
const schema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("claim"),
    code: z.string().regex(/^[a-f0-9]{32}$/),
  }),
  z.strictObject({ kind: z.literal("resume") }),
  z.strictObject({
    kind: z.literal("heartbeat"),
    connected: z.boolean(),
    quotes: z.partialRecord(z.enum(symbols), z.tuple([stamp, price, price])),
  }),
  z.strictObject({
    kind: z.literal("bars"),
    symbol: z.enum(symbols),
    period: z.union([
      z.literal(300),
      z.literal(900),
      z.literal(3600),
      z.literal(14400),
      z.literal(86400),
      z.literal(604800),
    ]),
    bars: z
      .array(
        z.tuple([stamp, price, price, price, price, z.int().nonnegative()]),
      )
      .min(1)
      .max(500),
  }),
]);
export async function POST(request: Request) {
  try {
    const secret = request.headers
      .get("authorization")
      ?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    if (!secret) throw new MemberError("Device authorization required.", 401);
    const packet = schema.safeParse(await body(request, 85000));
    if (!packet.success) throw new MemberError("Invalid market data.", 400);
    if (!memberConfigured()) throw Error();
    const client = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await client.rpc("nomi_bridge_push", {
      secret,
      payload: packet.data,
    });
    if (error) {
      if (error.code === "42501")
        throw new MemberError("Device access denied.", 401);
      if (/^(22|23|P0001)/.test(error.code))
        throw new MemberError("Check candle data and broker clock.", 400);
      throw Error();
    }
    return response(data);
  } catch (e) {
    return failure(e);
  }
}
