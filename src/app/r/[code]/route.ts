import { memberClient } from "../../../server/member/supabase";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(
  _: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  if (!/^[\w-]{8}$/.test(code))
    return new Response(null, { status: 404, headers });
  const client = await memberClient();
  const { data: id, error } = await client.rpc("resolve_research_link", {
    p_code: code,
  });
  if (error)
    return new Response("Research unavailable. Please try again.", {
      status: 503,
      headers,
    });
  if (!id)
    return new Response(
      '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nomi Research</title><body style="background:#101619;color:white;font:16px monospace;padding:5%"><h1>NOMI / RESEARCH</h1><p>This link is unavailable or requires member access.</p><a style="color:#57ebae" href="/account">Sign in</a> · <a style="color:#57ebae" href="/research">Research Hub</a></body></html>',
      {
        status: 404,
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
      },
    );
  return new Response(null, {
    status: 307,
    headers: { ...headers, Location: "/research/" + id },
  });
}
