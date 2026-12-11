import {
  authenticated,
  brokerConfig,
  sameOrigin,
  body,
  response,
  failure,
  MemberError,
} from "../../../../server/member/supabase";
export async function GET() {
  try {
    const { client, user } = await authenticated();
    const [request, entitlement, premium] = await Promise.all([
      client
        .from("ib_requests")
        .select(
          "broker_name,account_reference,status,submitted_at,reviewed_at,review_note,version",
        )
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("member_entitlements")
        .select("subscription_status,subscription_expires_at")
        .eq("user_id", user.id)
        .maybeSingle(),
      client.rpc("has_premium_access"),
    ]);
    if (request.error || entitlement.error || premium.error)
      throw new Error("Membership query failed");
    return response({
      request: request.data,
      subscription: entitlement.data ?? {
        subscription_status: "inactive",
        subscription_expires_at: null,
      },
      premiumAccess: premium.data === true,
      broker: brokerConfig(),
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client } = await authenticated();
    const broker = brokerConfig();
    if (!broker.configured)
      throw new MemberError(
        "IB registration opens when the broker is configured.",
        503,
      );
    const input = await body(request);
    if (
      input.consent !== true ||
      typeof input.reference !== "string" ||
      !/^[A-Za-z0-9._-]{3,80}$/.test(input.reference)
    )
      throw new MemberError(
        "Enter your broker account reference and agree to verification.",
        400,
      );
    const { error } = await client.rpc("submit_ib_request", {
      p_broker: broker.name,
      p_reference: input.reference,
    });
    if (error)
      throw new MemberError(
        "Unable to submit. Check whether your request is already pending or verified, then try again.",
        409,
      );
    return response({
      message:
        "Submitted for manual IB verification. Submission does not grant premium access.",
    });
  } catch (error) {
    return failure(error);
  }
}
