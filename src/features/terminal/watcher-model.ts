export const categories = ["Forex", "Commodities", "Stocks", "Crypto"] as const;
export type Category = (typeof categories)[number];
export interface WatchItem {
  symbol: string;
  category: Category;
}
export const watcherKey = "nomi-watcher-v2";
export const legacySymbols: Record<
  string,
  { symbol: string; category: Category }
> = {
  EURUSD: { symbol: "FX:EURUSD", category: "Forex" },
  GBPUSD: { symbol: "FX:GBPUSD", category: "Forex" },
  USDJPY: { symbol: "FX:USDJPY", category: "Forex" },
  AUDUSD: { symbol: "FX:AUDUSD", category: "Forex" },
  XAUUSD: { symbol: "OANDA:XAUUSD", category: "Commodities" },
  XAGUSD: { symbol: "OANDA:XAGUSD", category: "Commodities" },
  WTI: { symbol: "TVC:USOIL", category: "Commodities" },
  NATGAS: { symbol: "TVC:NATGAS", category: "Commodities" },
  AAPL: { symbol: "NASDAQ:AAPL", category: "Stocks" },
  MSFT: { symbol: "NASDAQ:MSFT", category: "Stocks" },
  NVDA: { symbol: "NASDAQ:NVDA", category: "Stocks" },
  TSLA: { symbol: "NASDAQ:TSLA", category: "Stocks" },
  BTCUSD: { symbol: "COINBASE:BTCUSD", category: "Crypto" },
  ETHUSD: { symbol: "COINBASE:ETHUSD", category: "Crypto" },
  SOLUSD: { symbol: "COINBASE:SOLUSD", category: "Crypto" },
  LINKUSD: { symbol: "COINBASE:LINKUSD", category: "Crypto" },
};
export function validSymbol(symbol: string) {
  return symbol.length <= 80 && /^[A-Z0-9_]+:[A-Z0-9._!/-]+$/.test(symbol);
}
export function parseWatchlist(value: unknown): WatchItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .filter((item): item is WatchItem => {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.symbol !== "string" ||
        !validSymbol(item.symbol) ||
        !categories.includes(item.category) ||
        seen.has(item.symbol)
      )
        return false;
      seen.add(item.symbol);
      return true;
    })
    .map(({ symbol, category }) => ({ symbol, category }));
}

// Curated suggestions only; this is not a query of TradingView's symbol catalogue.
export const symbolSuggestions = Object.entries(legacySymbols).map(
  ([alias, item]) => ({
    ...item,
    alias,
    name:
      alias === "XAUUSD"
        ? "Gold / US Dollar"
        : alias === "XAGUSD"
          ? "Silver / US Dollar"
          : alias,
  }),
);
export function knownSymbol(input: string) {
  const query = input.trim().toUpperCase();
  return symbolSuggestions.find(
    (item) => item.alias === query || item.symbol === query,
  );
}

export function reorderWatchlist(
  items: WatchItem[],
  source: string,
  target: string,
): WatchItem[] {
  const from = items.findIndex((item) => item.symbol === source);
  const to = items.findIndex((item) => item.symbol === target);
  if (
    from < 0 ||
    to < 0 ||
    from === to ||
    items[from].category !== items[to].category
  )
    return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
