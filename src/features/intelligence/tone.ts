import type { NewsItem } from "../../server/news-feeds";
export type Profile = keyof typeof import("./profiles").profiles;
const terms: Record<Profile, RegExp> = {
  XAUUSD: /\b(gold|xauusd)\b/,
  EURUSD: /\b(euro|eurusd|ecb)\b/,
  GBPUSD: /\b(sterling|gbp|british pound|gbpusd|bank of england)\b/,
  USDJPY: /\b(yen|jpy|usdjpy|bank of japan)\b/,
  BTCUSD: /\b(bitcoin|btc|btcusd)\b/,
  XAGUSD: /\b(silver|xagusd)\b/,
  USOIL: /\b(wti|crude oil|usoil)\b/,
};
// Only explicit direction immediately following the asset is scored.
const subject =
  /\b(gold|xauusd|eurusd|euro|sterling|gbp|british pound|gbpusd|jpy|yen|usdjpy|bitcoin|btc|btcusd|silver|xagusd|wti|crude oil|usoil|us dollar|u\.s\. dollar|usd|dollar index)\s+(rises?|rose|gains?|gained|strengthens?|strengthened|rallies|rallied|climbs?|climbed|falls?|fell|drops?|dropped|weakens?|weakened|slips?|slipped|declines?|declined)\b/gi;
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
      terms[symbol].test(key) ||
      (symbol !== "USOIL" &&
        (item.sourceId === "fed" ||
          /\b(usd|us dollar|u\.s\. dollar|dollar index|fomc|federal reserve)\b/.test(
            key,
          ))) ||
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
        const dollar = /^(usd|us |u\.|dollar)/.test(name) && name !== "usdjpy";
        if (dollar ? symbol === "USOIL" : !terms[symbol].test(name)) continue;
        const inverse =
          symbol === "USDJPY" ? name === "jpy" || name === "yen" : dollar;
        signs.add((inverse ? -1 : 1) * (down.test(verb) ? -1 : 1));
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
