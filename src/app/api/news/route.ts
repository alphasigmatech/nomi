import {
  feeds,
  parseFeed,
  type NewsData,
  type NewsItem,
  type FeedResult,
} from "../../../server/news-feeds";
export const runtime = "nodejs";
export async function GET() {
  const checkedAt = new Date().toISOString();
  const results = await Promise.all(
    feeds.map(async (feed) => {
      let items: NewsItem[] = [];
      let status: FeedResult["status"] = "unavailable";
      try {
        const response = await fetch(feed.url, {
          next: { revalidate: 1800 },
          signal: AbortSignal.timeout(10000),
          headers: { Accept: "application/rss+xml, application/xml, text/xml" },
        });
        if (!response.ok) throw new Error("Feed unavailable");
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength > 2000000) throw new Error("Feed too large");
        const bytes = new Uint8Array(buffer);
        const header = new TextDecoder().decode(bytes.slice(0, 200));
        const encoding = /encoding=["']ISO-8859-1/i.test(header)
          ? "windows-1252"
          : "utf-8";
        items = parseFeed(new TextDecoder(encoding).decode(bytes), feed);
        status = items.length ? "ok" : "unavailable";
      } catch {
        /* Each publisher fails independently; no invented headline fallback. */
      }
      return {
        items,
        source: {
          id: feed.id,
          name: feed.name,
          url: feed.url,
          kind: feed.kind,
          status,
          count: items.length,
        } satisfies FeedResult,
      };
    }),
  );
  const items = results
    .flatMap((r) => r.items)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  return Response.json(
    {
      checkedAt,
      items,
      sources: results.map((r) => r.source),
    } satisfies NewsData,
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300",
      },
    },
  );
}
