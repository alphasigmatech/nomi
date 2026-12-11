import { resourceURL } from "../../../../server/mcp/server";
export async function GET() {
  return Response.json(
    {
      resource: resourceURL(),
      authorization_servers: [`${process.env.SUPABASE_URL}/auth/v1`],
      scopes_supported: ["email"],
      bearer_methods_supported: ["header"],
      resource_name: "Nomi Terminal",
      resource_documentation:
        "https://github.com/alphasigmatech/nomi/blob/main/docs/setup/chatgpt-mcp.md",
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}
