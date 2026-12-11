export type NewsCategory = "Forex" | "Commodities" | "Stocks" | "Crypto";
export type Feed = {
  id: string;
  name: string;
  url: string;
  home: string;
  kind: "bank" | "market";
  base: NewsCategory;
};
export const feeds: Feed[] = [
  {
    id: "ecb",
    name: "European Central Bank",
    url: "https://www.ecb.europa.eu/rss/press.html",
    home: "https://www.ecb.europa.eu/",
    kind: "bank",
    base: "Forex",
  },
  {
    id: "fed",
    name: "Federal Reserve",
    url: "https://www.federalreserve.gov/feeds/press_all.xml",
    home: "https://www.federalreserve.gov/",
    kind: "bank",
    base: "Forex",
  },
  {
    id: "sec",
    name: "U.S. Securities and Exchange Commission",
    url: "https://www.sec.gov/news/pressreleases.rss",
    home: "https://www.sec.gov/",
    kind: "market",
    base: "Stocks",
  },
  {
    id: "eia",
    name: "U.S. Energy Information Administration",
    url: "https://www.eia.gov/rss/todayinenergy.xml",
    home: "https://www.eia.gov/",
    kind: "market",
    base: "Commodities",
  },
];
export type NewsItem = {
  id: string;
  title: string;
  url: string;
  publishedAt: string | null;
  source: string;
  sourceId: string;
  kind: Feed["kind"];
  categories: NewsCategory[];
};
export type FeedResult = {
  id: string;
  name: string;
  url: string;
  kind: Feed["kind"];
  status: "ok" | "unavailable";
  count: number;
};
export type NewsData = {
  checkedAt: string;
  items: NewsItem[];
  sources: FeedResult[];
};
function decode(text: string) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(
      /&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,
      (_, entity: string) => {
        const named: Record<string, string> = {
          amp: "&",
          lt: "<",
          gt: ">",
          quot: '"',
          apos: "'",
        };
        if (named[entity]) return named[entity];
        const n = entity.toLowerCase().startsWith("#x")
          ? parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));
        return Number.isInteger(n) && n > 0 && n <= 0x10ffff
          ? String.fromCodePoint(n)
          : "";
      },
    );
}
function field(xml: string, tag: string) {
  return decode(
    xml.match(
      new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"),
    )?.[1] ?? "",
  ).trim();
}
export function parseFeed(
  xml: string,
  feed: Feed,
  now = Date.now(),
): NewsItem[] {
  if (!/<(?:rss|rdf:RDF)\b/i.test(xml)) throw new Error("Invalid RSS");
  const output: NewsItem[] = [];
  const seen = new Set<string>();
  for (const match of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const title = field(match[1], "title")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 500);
    let url: URL;
    try {
      url = new URL(field(match[1], "link"));
    } catch {
      continue;
    }
    if (
      url.protocol !== "https:" ||
      url.hostname !== new URL(feed.home).hostname ||
      !title ||
      seen.has(url.href)
    )
      continue;
    const date = Date.parse(
      field(match[1], "pubDate") || field(match[1], "dc:date"),
    );
    if (Number.isFinite(date) && date > now + 300000) continue;
    const text =
      title + " " + field(match[1], "description").replace(/<[^>]*>/g, "");
    const categories = new Set<NewsCategory>([feed.base]);
    if (
      /\b(crypto(?:currency)?|bitcoin|ethereum|tokenized|digital assets?|stablecoins?|blockchain)\b/i.test(
        text,
      )
    )
      categories.add("Crypto");
    if (/\b(commodit(?:y|ies)|oil|energy|gas|gold|metals?)\b/i.test(text))
      categories.add("Commodities");
    if (
      /\b(stocks?|equities|securities|capital markets?|banking|banks?)\b/i.test(
        text,
      )
    )
      categories.add("Stocks");
    seen.add(url.href);
    output.push({
      id: url.href,
      title,
      url: url.href,
      publishedAt: Number.isFinite(date) ? new Date(date).toISOString() : null,
      source: feed.name,
      sourceId: feed.id,
      kind: feed.kind,
      categories: [...categories],
    });
  }
  return output
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .slice(0, 40);
}
