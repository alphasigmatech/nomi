import {
  authenticated,
  sameOrigin,
  body,
  response,
  failure,
  MemberError,
} from "../../../../../server/member/supabase";
async function admin() {
  const session = await authenticated();
  if (session.user.app_metadata?.nomi_role !== "admin")
    throw new MemberError("Administrator access is required.", 403);
  return session;
}
export async function GET() {
  try {
    const { client } = await admin();
    const { data, error } = await client
      .from("ib_requests")
      .select(
        "user_id,broker_name,account_reference,status,submitted_at,reviewed_at,review_note,version",
      )
      .order("submitted_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return response({ requests: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client } = await admin();
    const input = await body(request);
    if (
      !/^[0-9a-f-]{36}$/i.test(input.userId || "") ||
      !Number.isSafeInteger(input.version) ||
      !["approve", "reject", "revoke"].includes(input.action) ||
      typeof input.note !== "string" ||
      input.note.length > 500 ||
      (input.action !== "approve" && !input.note.trim())
    )
      throw new MemberError(
        "Invalid review. Rejections and revocations require a reason.",
        400,
      );
    const { error } = await client.rpc("review_ib_request", {
      p_user_id: input.userId,
      p_version: input.version,
      p_action: input.action,
      p_note: input.note,
    });
    if (error)
      throw new MemberError(
        "The review could not be saved. Reload the queue; this request may have changed.",
        409,
      );
    return response({ message: "Verification review saved." });
  } catch (error) {
    return failure(error);
  }
}
