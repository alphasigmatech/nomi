import {
  authenticated,
  body,
  failure,
  MemberError,
  response,
  sameOrigin,
} from "../../../../server/member/supabase";
export async function GET() {
  try {
    const { client } = await authenticated();
    const { data, error } = await client
      .from("mcp_connections")
      .select("client_id,client_name,allow_drafts,granted_at,revoked_at")
      .is("revoked_at", null);
    if (error) throw error;
    return response({ connections: data });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client } = await authenticated();
    const p = await body(request);
    if (typeof p.clientId !== "string" || p.clientId.length > 200)
      throw new MemberError("Invalid connection.", 400);
    const { error } = await client.rpc("set_mcp_connection", {
      p_client_id: p.clientId,
      p_client_name: "",
      p_drafts: false,
      p_revoke: true,
    });
    if (error) throw error;
    // Local grant revocation blocks MCP immediately even if upstream revocation fails.
    const upstream = await client.auth.oauth.revokeGrant({
      clientId: p.clientId,
    });
    return response({
      message: upstream.error
        ? "Nomi access revoked. Also disconnect the app in ChatGPT."
        : "Connection revoked.",
    });
  } catch (e) {
    return failure(e);
  }
}
