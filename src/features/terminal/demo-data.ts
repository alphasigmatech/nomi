export const categories = ["Forex", "Commodities", "Stocks", "Crypto"] as const;
export type Category = (typeof categories)[number];
export type Direction = "Bullish" | "Neutral" | "Bearish";
export interface Instrument {
  symbol: string;
  name: string;
  category: Category;
  price: string;
  change: number;
  trend: Direction;
  currency: string;
  i: number;
}
export const defaultWatchlist = ["EURUSD", "XAUUSD", "AAPL", "BTCUSD"];
export const instruments: Instrument[] = [
  {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    category: "Forex",
    price: "1.0842",
    change: 0.34,
    trend: "Bullish",
    currency: "USD",
    i: 0,
  },
  {
    symbol: "GBPUSD",
    name: "British Pound / US Dollar",
    category: "Forex",
    price: "1.2716",
    change: 0.22,
    trend: "Bullish",
    currency: "USD",
    i: 1,
  },
  {
    symbol: "USDJPY",
    name: "US Dollar / Japanese Yen",
    category: "Forex",
    price: "149.82",
    change: -0.41,
    trend: "Bearish",
    currency: "JPY",
    i: 2,
  },
  {
    symbol: "AUDUSD",
    name: "Australian Dollar / US Dollar",
    category: "Forex",
    price: "0.6583",
    change: 0.05,
    trend: "Neutral",
    currency: "USD",
    i: 3,
  },
  {
    symbol: "XAUUSD",
    name: "Gold \u00b7 Spot",
    category: "Commodities",
    price: "2,342.80",
    change: 0.86,
    trend: "Bullish",
    currency: "USD",
    i: 4,
  },
  {
    symbol: "XAGUSD",
    name: "Silver \u00b7 Spot",
    category: "Commodities",
    price: "28.14",
    change: 0.63,
    trend: "Bullish",
    currency: "USD",
    i: 5,
  },
  {
    symbol: "WTI",
    name: "Crude Oil \u00b7 Illustrative contract",
    category: "Commodities",
    price: "78.62",
    change: -0.72,
    trend: "Bearish",
    currency: "USD",
    i: 6,
  },
  {
    symbol: "NATGAS",
    name: "Natural Gas \u00b7 Illustrative contract",
    category: "Commodities",
    price: "2.48",
    change: 0.08,
    trend: "Neutral",
    currency: "USD",
    i: 7,
  },
  {
    symbol: "AAPL",
    name: "Apple \u00b7 NASDAQ",
    category: "Stocks",
    price: "189.98",
    change: 0.47,
    trend: "Bullish",
    currency: "USD",
    i: 8,
  },
  {
    symbol: "MSFT",
    name: "Microsoft \u00b7 NASDAQ",
    category: "Stocks",
    price: "420.21",
    change: 0.11,
    trend: "Neutral",
    currency: "USD",
    i: 9,
  },
  {
    symbol: "NVDA",
    name: "NVIDIA \u00b7 NASDAQ",
    category: "Stocks",
    price: "118.42",
    change: 1.28,
    trend: "Bullish",
    currency: "USD",
    i: 10,
  },
  {
    symbol: "TSLA",
    name: "Tesla \u00b7 NASDAQ",
    category: "Stocks",
    price: "176.34",
    change: -1.16,
    trend: "Bearish",
    currency: "USD",
    i: 11,
  },
  {
    symbol: "BTCUSD",
    name: "Bitcoin / US Dollar \u00b7 Demo venue",
    category: "Crypto",
    price: "67,420.00",
    change: 1.42,
    trend: "Bullish",
    currency: "USD",
    i: 12,
  },
  {
    symbol: "ETHUSD",
    name: "Ethereum / US Dollar \u00b7 Demo venue",
    category: "Crypto",
    price: "3,512.60",
    change: 0.92,
    trend: "Bullish",
    currency: "USD",
    i: 13,
  },
  {
    symbol: "SOLUSD",
    name: "Solana / US Dollar \u00b7 Demo venue",
    category: "Crypto",
    price: "148.32",
    change: -0.63,
    trend: "Bearish",
    currency: "USD",
    i: 14,
  },
  {
    symbol: "LINKUSD",
    name: "Chainlink / US Dollar \u00b7 Demo venue",
    category: "Crypto",
    price: "15.24",
    change: 0.04,
    trend: "Neutral",
    currency: "USD",
    i: 15,
  },
];
export const formatChange = (instrument: Instrument) =>
  `${instrument.change > 0 ? "+" : ""}${instrument.change.toFixed(2)}%`;
export const categoryNotes: Record<Category, string> = {
  Forex:
    "Track currency pairs and their daily direction. Prices are quoted in each pair’s second currency.",
  Commodities:
    "Follow metals and energy. Contract specifications and venues remain placeholders.",
  Stocks:
    "Scan equity direction. Exchange coverage and launch universe are still to be selected.",
  Crypto:
    "Watch digital assets. Venue selection and real-time feeds remain unconfigured.",
};
