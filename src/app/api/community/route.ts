import { z } from "zod";
import {
  authenticated,
  memberClient,
  sameOrigin,
  body,
  MemberError,
  failure,
  response,
} from "../../../server/member/supabase";
import { researchAdmin } from "../../../server/member/research";
const id = z.uuid();
const submission = z.union([
  z.strictObject({
    op: z.literal("submit"),
    category: z.enum(["Prompt", "Strategy", "Discussion"]),
    heading: z.string().trim().min(3).max(110),
    message: z.string().trim().min(10).max(3000),
  }),
  z.strictObject({
    op: z.literal("submit"),
    target: id,
    message: z.string().trim().min(10).max(3000),
  }),
  z.strictObject({
    op: z.enum(["approve", "hide", "withdraw", "vote", "unvote"]),
    target: id,
  }),
]);
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const tab = params.get("tab") || "explore",
      page_no = Number(params.get("page")),
      thread = params.get("thread"),
      term = (params.get("q") || "").trim();
    if (
      ![
        "explore",
        "Strategy",
        "Prompt",
        "Discussion",
        "mine",
        "review",
        "leaderboard",
        "thread",
      ].includes(tab) ||
      !Number.isInteger(page_no) ||
      page_no < 0 ||
      page_no > 10000 ||
      term.length > 80 ||
      (tab === "thread" && !id.safeParse(thread).success)
    )
      throw new MemberError("Invalid filter.", 400);
    const client =
      tab === "review"
        ? (await researchAdmin()).client
        : tab === "mine"
          ? (await authenticated()).client
          : await memberClient();
    const { data, error } = await client.rpc("community_read", {
      tab,
      page_no,
      term,
      thread: tab === "thread" ? thread : null,
    });
    if (error || !Array.isArray(data)) throw new Error("Feed unavailable");
    return response({
      rows: tab === "leaderboard" ? data : data.slice(0, 10),
      more: tab !== "leaderboard" && data.length > 10,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const parsed = submission.safeParse(await body(request, 20000));
    if (!parsed.success)
      throw new MemberError(
        "Enter a title of 3–110 characters and text of 10–3,000 characters.",
        400,
      );
    const input = parsed.data;
    const { client } = await (input.op === "approve" || input.op === "hide"
      ? researchAdmin()
      : authenticated());
    const { error } = await client.rpc("community_write", input);
    if (error?.code === "P0002")
      throw new MemberError(
        "Submission limit reached. Try again in an hour.",
        429,
      );
    if (error)
      throw new MemberError(
        "Action unavailable. Refresh the feed and try again.",
        409,
      );
    return response({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
