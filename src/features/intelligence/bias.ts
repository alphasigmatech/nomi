import type { Profile } from "./tone";
import type { ContextData } from "../../server/official-data";
import type { PositionData } from "../../server/cftc-data";

export function fresh(
  date: string | null | undefined,
  days: number,
  now = Date.now(),
) {
  if (!date) return false;
  const age = now - Date.parse(date);
  return age >= 0 && age <= days * 86400000;
}
export function bias(
  symbol: Profile,
  code: string,
  context: ContextData | null,
  positioning: PositionData | null,
  tone: { score: number | null; count: number },
  now: number,
) {
  const factors: { name: string; detail: string; sign: number | null }[] = [];
  const inverse = symbol === "USDJPY" ? 1 : -1;
  if (symbol !== "USOIL") {
    const real = ["XAUUSD", "XAGUSD", "BTCUSD"].includes(symbol);
    const yields = real
      ? context?.real
      : context?.curves.map((c) => ({
          date: c.date,
          value: c.points.find((p) => p.label === "2Y")?.value,
        }));
    const [a, b] = yields ?? [];
    const move =
      a?.value != null &&
      b?.value != null &&
      fresh(a.date, 7, now) &&
      fresh(b.date, 14, now) &&
      a.date > b.date &&
      Date.parse(a.date) - Date.parse(b.date) <= 7 * 86400000
        ? Math.round((a.value - b.value) * 100)
        : null;
    factors.push({
      name: real ? "10Y real yield" : "US 2Y yield",
      sign: move == null ? null : Math.sign(move) * inverse,
      detail:
        move == null
          ? "Missing or older comparison"
          : (move > 0 ? "+" : "") + move + " bp · " + b.date + " → " + a.date,
    });
  }
  if (code) {
    const report = positioning?.reports.find((r) => r.code === code);
    const trader =
      report?.family === "financial" ? "Leveraged funds" : "Managed money";
    const change = report?.groups?.find((g) => g.name === trader)?.weeklyChange;
    const valid =
      report?.status === "ok" &&
      report.weeklyComparison &&
      fresh(report.reportDate, 14, now) &&
      change != null;
    factors.push({
      name: "CFTC · " + trader,
      sign: valid ? -inverse * Math.sign(change) : null,
      detail: valid
        ? (change > 0 ? "+" : "") +
          change.toLocaleString("en-US") +
          " net contracts WoW · " +
          report.reportDate
        : "Missing or older weekly comparison",
    });
  }
  factors.push({
    name: "Headline tone",
    sign: tone.score == null ? null : Math.sign(tone.score),
    detail: tone.count + " directional headlines · 48h",
  });
  const up = factors.filter((f) => f.sign === 1).length,
    down = factors.filter((f) => f.sign === -1).length;
  const label =
    up && down
      ? "Mixed"
      : up >= 2
        ? "Bullish"
        : down >= 2
          ? "Bearish"
          : "Insufficient evidence";
  const coverage = factors.filter((f) => f.sign !== null).length;
  const agreement =
    up + down >= 2
      ? Math.round((100 * Math.max(up, down)) / (up + down))
      : null;
  return { label, factors, up, down, coverage, agreement };
}
