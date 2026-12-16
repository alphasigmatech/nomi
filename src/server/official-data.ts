export type Observation = { date: string; value: number };
export type Metric = {
  previous?: Observation;
  id: string;
  label: string;
  value: number | null;
  unit: string;
  date: string | null;
  source: string;
  note: string;
};
export type CurvePoint = { label: string; value: number | null };
export type Curve = { date: string; points: CurvePoint[] };
export type ContextData = {
  real?: Observation[];
  checkedAt: string;
  metrics: Metric[];
  curves: Curve[];
  errors: string[];
};

export function parseBls(raw: unknown, seriesId: string): Observation[] {
  const data = raw as {
    status?: string;
    Results?: {
      series?: {
        seriesID: string;
        data: { year: string; period: string; value: string }[];
      }[];
    };
  };
  if (data?.status !== "REQUEST_SUCCEEDED") throw new Error("BLS unavailable");
  const series = data.Results?.series?.find((s) => s.seriesID === seriesId);
  if (!series || !Array.isArray(series.data))
    throw new Error("Missing BLS series");
  return series.data
    .filter(
      (r) =>
        /^M(0[1-9]|1[0-2])$/.test(r.period) &&
        /^\d{4}$/.test(r.year) &&
        r.value.trim() !== "" &&
        Number.isFinite(Number(r.value)),
    )
    .map((r) => ({
      date: `${r.year}-${r.period.slice(1)}`,
      value: Number(r.value),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function changeAt(
  rows: Observation[],
  months: number,
  percent: boolean,
): number | null {
  if (!rows.length) return null;
  const [year, month] = rows[0].date.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 - months, 1))
    .toISOString()
    .slice(0, 7);
  const prior = rows.find((r) => r.date === date);
  if (!prior || (percent && prior.value === 0)) return null;
  return percent
    ? (rows[0].value / prior.value - 1) * 100
    : rows[0].value - prior.value;
}
export function monthlyReadings(rows: Observation[], months: number) {
  const read = (series: Observation[]) =>
    months
      ? changeAt(series, months, months === 12)
      : (series[0]?.value ?? null);
  const value = read(rows);
  if (!rows.length) return { value };
  const [year, month] = rows[0].date.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
  const prior = rows[1]?.date === date ? read(rows.slice(1)) : null;
  return {
    value,
    previous: prior == null ? undefined : { date, value: prior },
  };
}
const tenors = [
  ["1M", "BC_1MONTH"],
  ["3M", "BC_3MONTH"],
  ["6M", "BC_6MONTH"],
  ["1Y", "BC_1YEAR"],
  ["2Y", "BC_2YEAR"],
  ["3Y", "BC_3YEAR"],
  ["5Y", "BC_5YEAR"],
  ["7Y", "BC_7YEAR"],
  ["10Y", "BC_10YEAR"],
  ["20Y", "BC_20YEAR"],
  ["30Y", "BC_30YEAR"],
] as const;
export function parseTreasury(xml: string, today: string): Curve[] {
  const curves: Curve[] = [];
  for (const entry of xml.matchAll(
    /<m:properties>([\s\S]*?)<\/m:properties>/g,
  )) {
    const date = entry[1].match(/<d:NEW_DATE[^>]*>(\d{4}-\d{2}-\d{2})/)?.[1];
    if (!date || date > today) continue;
    const points = tenors.map(([label, tag]) => {
      const raw = entry[1].match(
        new RegExp(`<d:${tag}(?:\\s[^>]*)?>([^<]+)</d:${tag}>`),
      )?.[1];
      return {
        label,
        value:
          raw && raw.trim() && Number.isFinite(Number(raw))
            ? Number(raw)
            : null,
      };
    });
    if (points.some((p) => p.value !== null)) curves.push({ date, points });
  }
  return curves.sort((a, b) => b.date.localeCompare(a.date));
}

export function realYields(xml: string, today: string, limit = 2) {
  const rows = new Map<string, number>();
  for (const rec of xml.split("<entry>").slice(1)) {
    const date = rec.match(/<d:NEW_DATE[^>]*>(\d{4}-\d\d-\d\d)T/)?.[1];
    const value = rec.match(
      /<d:TC_10YEAR[^>]*>(-?\d+(?:\.\d+)?)<\/d:TC_10YEAR>/,
    )?.[1];
    if (
      date &&
      date <= today &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date &&
      value !== undefined &&
      Math.abs(Number(value)) <= 100
    )
      rows.set(date, Number(value));
  }
  return [...rows]
    .map(([date, value]) => ({ date, value }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}
