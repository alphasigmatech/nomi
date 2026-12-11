import {
  authenticated,
  body,
  failure,
  MemberError,
  response,
  sameOrigin,
} from "../../../../server/member/supabase";
const validId = (id: unknown) =>
  typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
function allowedRedirect(url: string) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      ["chatgpt.com", "chat.openai.com"].includes(u.hostname) &&
      !u.username &&
      !u.password &&
      !u.port
    );
  } catch {
    return false;
  }
}
async function details(id: string) {
  const session = await authenticated();
  const claims = await session.client.auth.getClaims();
  if (claims.data?.claims.client_id)
    throw new MemberError("Use your Nomi web session.", 403);
  const { data, error } =
    await session.client.auth.oauth.getAuthorizationDetails(id);
  if (error || !data)
    throw new MemberError(
      "This connection request expired or is invalid. Start again in ChatGPT.",
      400,
    );
  if ("redirect_url" in data) {
    if (!allowedRedirect(data.redirect_url))
      throw new MemberError("Only ChatGPT connections are supported.", 400);
    return { session, data };
  }
  const registered = await session.client.rpc("is_nomi_mcp_client", {
    p_client_id: data.client.id,
  });
  if (registered.error || registered.data !== true)
    throw new MemberError(
      "This ChatGPT client is not registered with Nomi.",
      403,
    );
  if (!allowedRedirect(data.redirect_uri))
    throw new MemberError(
      "Only ChatGPT callback addresses are supported.",
      400,
    );
  return { session, data };
}
export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("authorization_id");
    if (!validId(id))
      throw new MemberError("Start the connection from ChatGPT.", 400);
    const { session, data } = await details(id!);
    if ("redirect_url" in data)
      return response({ redirectURL: data.redirect_url });
    return response({
      authorizationId: data.authorization_id,
      clientId: data.client.id,
      clientName: data.client.name,
      redirectURI: data.redirect_uri,
      scopes: data.scope,
      canDraft: session.user.app_metadata?.nomi_role === "admin",
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const p = await body(request);
    if (
      !validId(p.authorizationId) ||
      !["approve", "deny"].includes(p.action) ||
      typeof p.allowDrafts !== "boolean"
    )
      throw new MemberError("Invalid consent request.", 400);
    const { session, data } = await details(p.authorizationId);
    if ("redirect_url" in data)
      return response({ redirectURL: data.redirect_url });
    if (p.action === "approve") {
      const grant = await session.client.rpc("set_mcp_connection", {
        p_client_id: data.client.id,
        p_client_name: data.client.name || "ChatGPT",
        p_drafts: p.allowDrafts,
        p_revoke: false,
      });
      if (grant.error)
        throw new MemberError("Unable to save connection permissions.", 403);
    }
    const decision =
      p.action === "approve"
        ? await session.client.auth.oauth.approveAuthorization(
            p.authorizationId,
            { skipBrowserRedirect: true },
          )
        : await session.client.auth.oauth.denyAuthorization(p.authorizationId, {
            skipBrowserRedirect: true,
          });
    if (decision.error || !decision.data?.redirect_url)
      throw new MemberError(
        "Unable to finish authorization. Start again from ChatGPT.",
        400,
      );
    return response({ redirectURL: decision.data.redirect_url });
  } catch (e) {
    return failure(e);
  }
}
