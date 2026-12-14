import { z } from "zod";
export const periods = ["1H", "4H", "1D"] as const;
const pairs = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
] as const;
export const seconds = { "1H": 3600, "4H": 14400, "1D": 86400 };
const file = z.strictObject({
  format: z.literal("nomi-candles-v1"),
  captured: z.iso.datetime(),
  series: z
    .array(
      z.strictObject({
        symbol: z.enum([...pairs, "XAUUSD", "BTCUSD", "XAGUSD", "USOIL"]),
        period: z.enum(periods),
        bars: z
          .array(
            z.tuple([
              z.int().positive(),
              z.number().positive().max(1e9).min(1e-10),
            ]),
          )
          .length(41),
      }),
    )
    .min(1)
    .max(33),
});
export type History = z.infer<typeof file>;
type Series = History["series"][number];
export function parseHistory(json: unknown) {
  const data = file.parse(json);
  const keys = new Set<string>(),
    capture = Date.parse(data.captured);
  if (capture > Date.now() + 30000) throw Error();
  for (const { period, symbol, bars } of data.series) {
    const key = symbol + period;
    if (
      keys.has(key) ||
      bars.some(
        ([t], i) => t * 1000 > capture || (i > 0 && t <= bars[i - 1][0]),
      )
    )
      throw Error();
    keys.add(key);
  }
  return data;
}
export function strength(data: History, period: Series["period"]) {
  const series = data.series.filter(
    (s) => s.period === period && pairs.some((pair) => pair === s.symbol),
  );
  if (series.length !== pairs.length) return null;
  const first = series[0].bars;
  if (
    !series.every(
      (s) => s.bars[40][0] === first[40][0] && s.bars[20][0] === first[20][0],
    )
  )
    return null;
  const values = [
    { name: "USD", value: 0 },
    ...series.map((s) => {
      const reverse = s.symbol.startsWith("USD");
      return {
        name: s.symbol.replace("USD", ""),
        value: Math.log(s.bars[40][1] / s.bars[20][1]) * (reverse ? -1 : 1),
      };
    }),
  ];
  const mean = values.reduce((sum, r) => sum + r.value, 0) / values.length;
  return {
    start: first[20][0],
    end: first[40][0],
    rows: values
      .map((r) => ({ name: r.name, value: 100 * Math.expm1(r.value - mean) }))
      .sort((a, b) => b.value - a.value),
  };
}
export function classify(s: Series) {
  const changes = s.bars.slice(1).map(([, v], i) => Math.log(v / s.bars[i][1]));
  const meanAbs = (values: number[]) =>
    values.reduce((sum, v) => sum + Math.abs(v), 0) / values.length;
  const previous = meanAbs(changes.slice(0, 20)),
    recent = meanAbs(changes.slice(20));
  const net = Math.log(s.bars[40][1] / s.bars[20][1]);
  const efficiency = recent ? Math.abs(net) / (20 * recent) : 0;
  const label =
    previous > 0 && recent >= previous * 1.75
      ? "Volatile"
      : efficiency >= 0.5
        ? net > 0
          ? "Uptrend"
          : "Downtrend"
        : "Range";
  return { label, efficiency, change: 100 * Math.expm1(net) };
}
