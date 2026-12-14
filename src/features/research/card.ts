export type Card = {
  summary: string;
  sentiment: "Neutral" | "Bullish" | "Bearish";
  timeframe: string;
  approved: boolean;
  featured: boolean;
  public_chart: boolean;
  has_chart?: boolean;
  chart?: string | null;
};
export const blankCard: Card = {
  summary: "",
  sentiment: "Neutral",
  timeframe: "",
  approved: false,
  featured: false,
  public_chart: false,
};
export type Preview = Pick<
  Card,
  "summary" | "sentiment" | "timeframe" | "featured" | "has_chart"
> & {
  id: string;
  title: string;
  instrument: string;
  kind: string;
  category: string;
  published_at: string;
};
