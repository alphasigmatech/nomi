import { calibrate } from "../intelligence/validation.ts";
export const symbols = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "XAGUSD",
  "USOIL",
] as const;
export type Bar = [number, number, number, number, number, number];
export type Feed = {
  paired: boolean;
  now: string;
  seen: string | null;
  connected: boolean;
  quotes: Record<string, [number, number, number]>;
  series: Record<string, Bar[]>;
};
export const windows = [
  [300, 1, "5m → 5m"],
  [900, 1, "15m → 15m"],
  [900, 4, "15m → 1h"],
  [3600, 4, "1h → 4h"],
  [14400, 6, "4h → 1d"],
  [86400, 5, "1d → 5 sessions"],
  [604800, 4, "1w → 4 weeks"],
  [604800, 13, "1w → 13 weeks"],
  [604800, 26, "1w → 26 weeks"],
] as const;
function state(bars: Bar[], i: number) {
  const prior = bars.slice(i - 20, i);
  const resistance = Math.max(...prior.map((b) => b[2])),
    support = Math.min(...prior.map((b) => b[3]));
  const mean = (n: number) =>
    bars.slice(i - n + 1, i + 1).reduce((s, b) => s + b[4], 0) / n;
  const fast = mean(20),
    slow = mean(50),
    close = bars[i][4];
  const side =
    fast > slow && close > slow ? 1 : fast < slow && close < slow ? -1 : 0;
  const atr =
    prior
      .slice(-14)
      .reduce(
        (s, b, k) =>
          s +
          Math.max(
            b[2] - b[3],
            Math.abs(b[2] - prior[k + 5][4]),
            Math.abs(b[3] - prior[k + 5][4]),
          ),
        0,
      ) / 14;
  const momentum = (close - bars[i - 5][4]) * side;
  const volume = bars[i][5] > prior.reduce((s, b) => s + b[5], 0) / 20;
  const setup =
    !side || !atr
      ? "Wait"
      : (close - fast) * side > 2 * atr
        ? "Extended"
        : momentum <= 0 || (close - fast) * side < 0
          ? "Pullback"
          : (side > 0 ? close > resistance : close < support) && volume
            ? "Breakout"
            : (bars[i - 1][4] - fast) * side <= 0
              ? "Reclaim"
              : "Trend";
  return { side, setup, support, resistance, atr };
}
export function analyse(
  bars: Bar[],
  period: number,
  steps: number,
  now: number,
) {
  const i = bars.length - 1;
  if (i < 49) return null;
  const current = state(bars, i),
    closed = bars[i][0] + period;
  const stale = closed > now || now - closed > period + 120;
  const cases = [];
  for (let j = 49; current.side && j + steps <= i; j++) {
    const match = state(bars, j);
    if (match.side !== current.side || match.setup !== current.setup) continue;
    const entry = bars[j][0] + period,
      end = bars[j + steps][0] + period;
    if (period < 86400 && end - entry !== steps * period) continue;
    const move = current.side * (bars[j + steps][4] / bars[j][4] - 1);
    cases.push({
      entry,
      end,
      at: entry,
      side: match.side,
      move,
      hit: move > 0,
    });
  }
  const stats = calibrate(cases, current.side);
  return {
    ...current,
    closed,
    stale,
    n: stats.n,
    tested: stats.tested,
    estimate: stale ? null : stats.estimate,
  };
}
