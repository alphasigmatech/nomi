import { periods, levelsValid } from "../../../features/research/forecast";
import { researchTags } from "../../../features/research/tags";
import { z } from "zod";
import { blankCard } from "../../../features/research/card";
import {
  authenticated,
  body,
  failure,
  MemberError,
  response,
  sameOrigin,
} from "../../../server/member/supabase";
import { researchAdmin } from "../../../server/member/research";
export async function GET(request: Request) {
  try {
    const { client } = await authenticated();
    const params = new URL(request.url).searchParams;
    const admin = params.get("admin") === "1";
    if (admin) await researchAdmin();
    else {
      const access = await client.rpc("has_premium_access");
      if (access.error) throw access.error;
      if (access.data !== true)
        throw new MemberError(
          "Research requires verified IB registration and an active, unexpired subscription.",
          403,
        );
    }
    const symbol = params.get("symbol")?.toUpperCase();
    if (symbol && !/^[A-Z0-9._!/-]{1,80}$/.test(symbol))
      throw new MemberError("Invalid instrument.", 400);
    const page = Number(params.get("page") ?? 0);
    const watcher = !admin && params.has("page");
    const tag = params.get("tag");
    if (
      !Number.isSafeInteger(page) ||
      page < 0 ||
      page > 100000 ||
      (tag && !researchTags.some((t) => t === tag))
    )
      throw new MemberError("Invalid research filter.", 400);
    let query = client
      .from("research_posts")
      .select(
        admin
          ? "*,research_cards(revision,summary,sentiment,timeframe,approved,featured,public_chart,has_chart)"
          : "*,has_research_chart",
      )
      .order(symbol || watcher ? "published_at" : "updated_at", {
        ascending: false,
      })
      .order("id", { ascending: false });
    if (watcher) query = query.range(page * 10, page * 10 + 10);
    else query = query.limit(symbol ? 5 : 100);
    if (tag) query = query.contains("tags", [tag]);
    if (symbol)
      query = query.or(
        `instrument.ilike.${symbol},instrument.ilike.*:${symbol}`,
      );
    if (!admin) query = query.eq("status", "published");
    const category = params.get("category");
    const kind = params.get("kind");
    const id = params.get("id");
    if (category && category !== "All") query = query.eq("category", category);
    if (kind && kind !== "All") query = query.eq("kind", kind);
    if (id) {
      if (!/^[0-9a-f-]{36}$/i.test(id))
        throw new MemberError("Invalid research ID.", 400);
      query = query.eq("id", id);
    }
    const { data, error } = await query;
    if (error) throw error;
    if (watcher)
      return response({ posts: data.slice(0, 10), more: data.length > 10 });
    if (!admin) return response({ posts: data });
    return response({
      posts: data.map((row: any) => {
        const { research_cards, ...post } = row;
        const card = Array.isArray(research_cards)
          ? research_cards[0]
          : research_cards;
        return {
          ...post,
          card: card?.revision === post.version ? card : blankCard,
        };
      }),
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client } = await researchAdmin();
    const p = await body(request, 1700000);
    if (
      (p.id !== null && !/^[0-9a-f-]{36}$/i.test(p.id || "")) ||
      !Number.isSafeInteger(p.version) ||
      p.version < 0 ||
      typeof p.title !== "string" ||
      !p.title.trim() ||
      p.title.length > 160 ||
      !["Forex", "Commodities", "Stocks", "Crypto"].includes(p.category) ||
      typeof p.instrument !== "string" ||
      !p.instrument.trim() ||
      p.instrument.length > 80 ||
      !["Analysis", "Signal", "Mapping"].includes(p.kind) ||
      typeof p.content !== "string" ||
      !p.content.trim() ||
      p.content.length > 50000 ||
      !["draft", "published", "archived"].includes(p.status)
    )
      throw new MemberError(
        "Complete all research fields within their limits.",
        400,
      );
    const tags = z
      .array(z.enum(researchTags))
      .min(1)
      .max(7)
      .optional()
      .safeParse(p.tags);
    if (!tags.success) throw new MemberError("Invalid research tags.", 400);
    const price = z.number().positive().finite().optional();
    const call = z
      .strictObject({
        horizon: z.enum(
          Object.keys(periods) as [
            keyof typeof periods,
            ...(keyof typeof periods)[],
          ],
        ),
        direction: z.enum(["Bullish", "Bearish"]),
        entry: price,
        target: price,
        invalidation: price,
      })
      .refine(levelsValid)
      .nullish()
      .safeParse(p.forecast);
    if (
      !call.success ||
      (call.data &&
        (tags.data?.includes("Replay") || /\breplay\b/i.test(p.title)))
    )
      throw new MemberError(
        "Check prediction levels and direction. Replays cannot issue predictions.",
        400,
      );
    const card = z
      .object({
        summary: z.string().trim().max(1600),
        sentiment: z.enum(["Neutral", "Bullish", "Bearish"]),
        timeframe: z.string().trim().max(32),
        approved: z.boolean(),
        featured: z.boolean(),
        public_chart: z.boolean(),
        chart: z
          .string()
          .max(1500000)
          .regex(/^data:image[/]webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/)
          .nullable()
          .optional(),
      })
      .safeParse(p.card ?? blankCard);
    if (!card.success || (card.data.approved && !card.data.summary))
      throw new MemberError(
        "Check the chart and supply a summary before approving a public preview.",
        400,
      );
    const { data, error } = await client.rpc("save_research_card", {
      p_post: {
        id: p.id,
        version: p.version,
        title: p.title,
        category: p.category,
        instrument: p.instrument,
        kind: p.kind,
        forecast: call.data,
        ...(tags.data ? { tags: tags.data } : {}),
        content: p.content,
        status: p.status,
      },
      p_card: card.data,
    });
    if (error)
      throw new MemberError(
        "Could not save. Reload the post; another administrator may have edited it.",
        409,
      );
    return response({ id: data, message: "Research saved." });
  } catch (error) {
    return failure(error);
  }
}
