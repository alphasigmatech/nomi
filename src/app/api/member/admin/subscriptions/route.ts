import { researchAdmin } from "../../../../../server/member/research";
import {
  body,
  failure,
  MemberError,
  response,
  sameOrigin,
} from "../../../../../server/member/supabase";
export async function GET(request: Request) {
  try {
    const { client } = await researchAdmin();
    const email = new URL(request.url).searchParams.get("email") || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      throw new MemberError("Enter the member’s exact email address.", 400);
    const { data, error } = await client.rpc("search_research_members", {
      p_email: email,
    });
    if (error) throw error;
    const audit = data?.[0]
      ? await client
          .from("subscription_audit")
          .select("id,new_status,expires_at,note,created_at")
          .eq("user_id", data[0].user_id)
          .order("created_at", { ascending: false })
          .limit(20)
      : null;
    if (audit?.error) throw audit.error;
    return response({ members: data, audit: audit?.data ?? [] });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client } = await researchAdmin();
    const p = await body(request);
    if (
      !/^[0-9a-f-]{36}$/i.test(p.userId || "") ||
      !Number.isSafeInteger(p.version) ||
      p.version < 0 ||
      typeof p.active !== "boolean" ||
      typeof p.note !== "string" ||
      !p.note.trim() ||
      p.note.length > 500 ||
      (p.active &&
        (typeof p.expiresAt !== "string" ||
          !Number.isFinite(Date.parse(p.expiresAt)) ||
          Date.parse(p.expiresAt) <= Date.now()))
    )
      throw new MemberError(
        "Choose a future expiry and provide a reason for this change.",
        400,
      );
    const { error } = await client.rpc("set_manual_subscription", {
      p_user_id: p.userId,
      p_version: p.version,
      p_active: p.active,
      p_expires_at: p.active ? p.expiresAt : null,
      p_note: p.note,
    });
    if (error)
      throw new MemberError(
        "Subscription changed or could not be saved. Look up the member again.",
        409,
      );
    return response({
      message:
        "Manual subscription updated. IB verification is still required.",
    });
  } catch (error) {
    return failure(error);
  }
}
