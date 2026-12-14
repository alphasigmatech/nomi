import { previews } from "../../../server/member/previews";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY)
    return Response.json({ configured: false, posts: null });
  const posts = await previews().catch(() => null);
  if (!posts)
    return Response.json({ error: "Research unavailable" }, { status: 503 });
  const now = Date.now();
  return Response.json(
    {
      posts: posts
        .filter((p) => {
          const age = now - Date.parse(p.published_at);
          return age >= 0 && age <= 30 * 86400000;
        })
        .slice(0, 30)
        .map(({ id, title, published_at, instrument }) => ({
          id,
          title,
          published_at,
          instrument,
        })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
