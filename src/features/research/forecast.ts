export const periods = {
  M5: 300,
  M15: 900,
  "1H": 3600,
  "4H": 14400,
  "1D": 86400,
  "1W": 604800,
} as const;
export type Period = keyof typeof periods;
export type Forecast = {
  horizon: Period;
  direction: "Bullish" | "Bearish";
  entry?: number;
  target?: number;
  invalidation?: number;
};
export function levelsValid(f: Forecast) {
  const sign = f.direction === "Bullish" ? 1 : -1;
  if (f.entry == null) return f.target == null && f.invalidation == null;
  return (
    (f.target == null || (f.target - f.entry) * sign > 0) &&
    (f.invalidation == null || (f.entry - f.invalidation) * sign > 0)
  );
}
export function expiry(f: Forecast, issued: string) {
  return Date.parse(issued) + periods[f.horizon] * 1000;
}
