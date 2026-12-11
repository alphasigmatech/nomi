import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { appURL } from "../../server/member/supabase";
import {
  authChallenge,
  createNomiMcp,
  mcpSession,
} from "../../server/mcp/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    origin &&
    ![appURL(), "https://chatgpt.com", "https://chat.openai.com"].includes(
      origin,
    )
  )
    return new Response("Origin is not allowed.", { status: 403, headers });
  let session;
  try {
    session = await mcpSession(request);
  } catch {
    return Response.json(
      { error: "OAuth authorization required." },
      {
        status: 401,
        headers: { ...headers, "WWW-Authenticate": authChallenge() },
      },
    );
  }
  if (!request.headers.get("content-type")?.includes("application/json"))
    return new Response("JSON required", { status: 415, headers });
  const text = await request.text();
  if (text.length > 100000)
    return new Response("Request too large", { status: 413, headers });
  let parsedBody;
  try {
    parsedBody = JSON.parse(text);
  } catch {
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      },
      { status: 400, headers },
    );
  }
  const server = createNomiMcp(session.client, session.userId);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } finally {
    await server.close();
  }
}
export async function GET(request: Request) {
  try {
    await mcpSession(request);
  } catch {
    return new Response("OAuth authorization required.", {
      status: 401,
      headers: { ...headers, "WWW-Authenticate": authChallenge() },
    });
  }
  return new Response("Use POST for stateless Streamable HTTP.", {
    status: 405,
    headers: { ...headers, Allow: "POST" },
  });
}
export const DELETE = GET;
