export const horizons = { "1H": 1, "4H": 4, "1D": 24, "1W": 168 } as const;
export type Horizon = keyof typeof horizons;
export const hour = 3600000;
export type Call = { at: number; side: 1 | -1 };
export type Prices = [number, number][];
export function priceSeries(raw: unknown, symbol: string, now: number): Prices {
  const data = raw as { format: string; symbol: string; closes: Prices };
  if (
    data?.format !== "nomi-hourly-v1" ||
    data.symbol !== symbol ||
    !Array.isArray(data.closes) ||
    data.closes.length < 2 ||
    data.closes.length > 30000
  )
    throw Error();
  let prev = 0;
  for (const pair of data.closes) {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error();
    const [t, p] = pair;
    if (
      !Number.isSafeInteger(t) ||
      t % hour !== 0 ||
      t <= prev ||
      t > now ||
      !Number.isFinite(p) ||
      p <= 0 ||
      p > 1e10
    )
      throw Error();
    prev = t;
  }
  return data.closes;
}
export function evaluate(
  calls: Call[],
  prices: Prices,
  horizon: Horizon,
  now: number,
) {
  const quotes = new Map(prices);
  let missing = 0,
    pending = 0,
    overlap = 0,
    until = 0,
    hits = 0,
    flat = 0;
  const results: {
    at: number;
    side: number;
    entry: number;
    end: number;
    move: number;
    hit: boolean;
  }[] = [];
  for (const { at, side } of calls) {
    const entry = (Math.floor(at / hour) + 1) * hour,
      end = entry + horizons[horizon] * hour;
    if (end > now) {
      pending++;
      continue;
    }
    const a = quotes.get(entry),
      b = quotes.get(end);
    if (a === undefined || b === undefined) {
      missing++;
      continue;
    }
    const move = (b / a - 1) * side,
      hit = move > 0;
    results.push({ at, side, entry, end, move, hit });
    if (entry < until) {
      overlap++;
      continue;
    }
    until = end;
    if (hit) hits++;
    if (move === 0) flat++;
  }
  let equity = 1,
    peak = 1,
    drawdown = 0;
  const regimes = { trend: { n: 0, hits: 0 }, range: { n: 0, hits: 0 } };
  until = 0;
  for (const r of results) {
    if (r.entry < until) continue;
    until = r.end;
    equity *= Math.max(0, 1 + r.move);
    peak = Math.max(peak, equity);
    drawdown = Math.max(drawdown, 1 - equity / peak);
    const path = Array.from({ length: 25 }, (_, i) =>
      quotes.get(r.entry - (25 - i) * hour),
    );
    if (path.some((x) => x === undefined)) continue;
    const distance = path
      .slice(1)
      .reduce<number>((sum, x, i) => sum + Math.abs(x! - path[i]!), 0);
    const group =
      distance && Math.abs(path[24]! - path[0]!) / distance >= 0.4
        ? regimes.trend
        : regimes.range;
    group.n++;
    if (r.hit) group.hits++;
  }
  const sample = results.length - overlap;
  return {
    drawdown,
    regimes,
    sample,
    hits,
    flat,
    missing,
    pending,
    overlap,
    results,
  };
}
// Fit on past outcomes only. Evaluation is prequential and specific to one direction.
export function calibrate(
  results: ReturnType<typeof evaluate>["results"],
  side: number,
) {
  let until = 0,
    n = 0,
    wins = 0,
    brier = 0,
    expected = 0,
    actual = 0,
    tested = 0,
    previousHit = 0;
  for (const r of results) {
    if (r.side !== side || r.entry < until) continue;
    // Only the immediately preceding non-overlapping outcome can still be open.
    const open = Number(until > r.at);
    const known = n - open;
    const knownWins = wins - open * previousHit;
    until = r.end;
    const hit = Number(r.hit);
    if (known >= 60) {
      tested++;
      const forecast = (knownWins + 1) / (known + 2);
      brier += (hit - forecast) ** 2;
      expected += forecast;
      actual += hit;
    }
    n++;
    wins += hit;
    previousHit = hit;
  }

  const error = tested ? brier / tested : null;
  const gap = tested ? Math.abs(expected - actual) / tested : null;
  const rate = tested ? actual / tested : 0;
  const z = 1.96;
  const lower = tested
    ? (rate +
        (z * z) / (2 * tested) -
        z * Math.sqrt((rate * (1 - rate) + (z * z) / (4 * tested)) / tested)) /
      (1 + (z * z) / tested)
    : 0;
  const pass =
    tested >= 40 &&
    lower > 0.5 &&
    error !== null &&
    error < 0.25 &&
    gap !== null &&
    gap <= 0.1;
  return {
    n,
    tested,
    error,
    gap,
    estimate: pass ? (wins + 1) / (n + 2) : null,
  };
}
export function observations(raw: unknown, symbol: string, now: number) {
  const readings: { at: number; label: string }[] = [];
  readLedger(raw, symbol, now, (at, label) => {
    if (now - at <= 7 * 24 * hour) readings.push({ at, label });
  });
  return readings;
}
export function readLedger(
  raw: unknown,
  symbol: string,
  now: number,
  observe?: (at: number, label: string) => void,
) {
  const d = raw as {
    version: number;
    rows: { at: number; signals: Record<string, (null | number)[]> }[];
  };
  if (d?.version !== 1 || !Array.isArray(d.rows) || !d.rows.length)
    throw Error();
  let last = 0,
    latest = 0;
  const calls: Call[] = [];
  for (const { at, signals } of d.rows) {
    const votes = signals[symbol];
    if (
      !Number.isSafeInteger(at) ||
      at > now ||
      Math.floor(at / hour) <= Math.floor(last / hour) ||
      !Array.isArray(votes) ||
      votes.length < 2 ||
      votes.length > 3 ||
      votes.some((v) => v !== null && v !== 0 && v !== 1 && v !== -1)
    )
      throw Error();
    const up = votes.filter((v) => v === 1).length,
      down = votes.filter((v) => v === -1).length;
    latest = up >= 2 && !down ? 1 : down >= 2 && !up ? -1 : 0;
    observe?.(
      at,
      latest === 1
        ? "Bullish"
        : latest === -1
          ? "Bearish"
          : up && down
            ? "Mixed"
            : "Insufficient evidence",
    );
    if (latest === 1 || latest === -1) calls.push({ at, side: latest });
    last = at;
  }
  return { last, latest, calls, total: d.rows.length, now };
}
