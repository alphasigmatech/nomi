import type { NewsItem } from "../../server/news-feeds";
export type Profile = "XAUUSD" | "EURUSD";
// Only explicit direction immediately following the asset is scored.
const subject =
  /\b(gold|xauusd|eurusd|euro|us dollar|u\.s\. dollar|usd|dollar index)\s+(rises?|rose|gains?|gained|strengthens?|strengthened|rallies|rallied|climbs?|climbed|falls?|fell|drops?|dropped|weakens?|weakened|slips?|slipped|declines?|declined)\b/gi;
const down = /^(fall|fell|drop|weaken|slip|declin)/i;
export function analyse(items: NewsItem[], symbol: Profile, now: number) {
  const seen = new Set<string>();
  const result = [];
  for (const item of [...items].sort((a, b) =>
    (b.publishedAt || "").localeCompare(a.publishedAt || ""),
  )) {
    const age = (now - Date.parse(item.publishedAt ?? "")) / 3600000;
    const key = item.title.trim().replace(/\s+/g, " ").toLowerCase();
    if (
      !Number.isFinite(age) ||
      age < 0 ||
      age > 48 ||
      seen.has(key) ||
      seen.has(item.url)
    )
      continue;
    const relevant =
      (symbol === "XAUUSD"
        ? /\b(gold|xauusd)\b/i
        : /\b(euro|eurusd|ECB)\b/i
      ).test(key) ||
      /\b(usd|us dollar|u\.s\. dollar|dollar index|fomc|federal reserve)\b/i.test(
        key,
      ) ||
      item.sourceId === "fed" ||
      (symbol === "EURUSD" && item.sourceId === "ecb");
    if (!relevant) continue;
    seen.add(key);
    seen.add(item.url);
    const signs = new Set<number>();
    if (
      !/\b(if|could|may|would|might|not|expected|forecast|will|didn't|why|can|should)\b|\?/.test(
        key,
      )
    ) {
      for (const [, name, verb] of key.matchAll(subject)) {
        const dollar = /^(usd|us |u\.|dollar)/.test(name);
        if (
          !dollar &&
          !(symbol === "EURUSD"
            ? name.startsWith("eur")
            : name === "gold" || name === "xauusd")
        )
          continue;
        signs.add((dollar ? -1 : 1) * (down.test(verb) ? -1 : 1));
      }
    }
    result.push({
      item,
      sign: signs.size === 1 ? [...signs][0] : 0,
      weight: 2 ** (-age / 6),
    });
  }
  const directional = result.filter((r) => r.sign !== 0);
  const weight = directional.reduce((n, r) => n + r.weight, 0);
  const score =
    directional.length >= 3 && weight > 0
      ? Math.round(
          (100 * directional.reduce((n, r) => n + r.sign * r.weight, 0)) /
            weight,
        )
      : null;
  return { result, score, count: directional.length };
}
