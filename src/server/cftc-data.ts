export const instruments = [
  { code: "13874A", name: "S&P 500 E-mini", family: "financial" },
  { code: "209742", name: "Nasdaq 100 E-mini", family: "financial" },
  { code: "099741", name: "Euro FX", family: "financial" },
  { code: "097741", name: "Japanese yen", family: "financial" },
  { code: "043602", name: "10-year Treasury note", family: "financial" },
  { code: "088691", name: "Gold", family: "commodity" },
  { code: "084691", name: "Silver", family: "commodity" },
  { code: "067651", name: "WTI crude oil", family: "commodity" },
] as const;
export type Instrument = (typeof instruments)[number];
export type PositionGroup = {
  name: string;
  long: number | null;
  short: number | null;
  net: number | null;
  weeklyChange: number | null;
};
export type PositionReport = {
  code: string;
  name: string;
  family: Instrument["family"];
  reportDate: string | null;
  previousDate: string | null;
  weeklyComparison: boolean;
  groups: PositionGroup[];
  sourceUrl: string;
  dataUrl: string;
  status: "ok" | "unavailable";
};
export type PositionData = { checkedAt: string; reports: PositionReport[] };
export function dataUrl(instrument: Instrument, today: string) {
  const dataset = instrument.family === "financial" ? "yw9f-hn96" : "rxbv-e226";
  const query = new URLSearchParams({
    $where: `futonly_or_combined='Combined' AND cftc_contract_market_code='${instrument.code}' AND report_date_as_yyyy_mm_dd <= '${today}T23:59:59'`,
    $order: "report_date_as_yyyy_mm_dd DESC",
    $limit: "3",
  });
  return `https://publicreporting.cftc.gov/resource/${dataset}.json?${query}`;
}
function number(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/,/g, "").trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) ? n : null;
}
const financial = [
  ["Asset managers", "asset_mgr_positions_long", "asset_mgr_positions_short"],
  ["Leveraged funds", "lev_money_positions_long", "lev_money_positions_short"],
  [
    "Dealers / intermediaries",
    "dealer_positions_long_all",
    "dealer_positions_short_all",
  ],
  [
    "Other reportables",
    "other_rept_positions_long",
    "other_rept_positions_short",
  ],
  [
    "Non-reportables",
    "nonrept_positions_long_all",
    "nonrept_positions_short_all",
  ],
];
const commodity = [
  [
    "Managed money",
    "m_money_positions_long_all",
    "m_money_positions_short_all",
  ],
  [
    "Producers / merchants / processors / users",
    "prod_merc_positions_long",
    "prod_merc_positions_short",
  ],
  ["Swap dealers", "swap_positions_long_all", "swap__positions_short_all"],
  [
    "Other reportables",
    "other_rept_positions_long",
    "other_rept_positions_short",
  ],
  [
    "Non-reportables",
    "nonrept_positions_long_all",
    "nonrept_positions_short_all",
  ],
];
export function parsePositions(
  raw: unknown,
  instrument: Instrument,
  today: string,
): PositionReport {
  const dataset = instrument.family === "financial" ? "yw9f-hn96" : "rxbv-e226";
  const report: PositionReport = {
    ...instrument,
    reportDate: null,
    previousDate: null,
    weeklyComparison: false,
    groups: [],
    sourceUrl: `https://publicreporting.cftc.gov/d/${dataset}`,
    dataUrl: dataUrl(instrument, today),
    status: "unavailable",
  };
  if (!Array.isArray(raw)) return report;
  const seen = new Set<string>();
  const rows = raw
    .filter(
      (r): r is Record<string, unknown> =>
        !!r &&
        typeof r === "object" &&
        r.cftc_contract_market_code === instrument.code &&
        r.futonly_or_combined === "Combined",
    )
    .map((row) => ({
      row,
      date:
        typeof row.report_date_as_yyyy_mm_dd === "string"
          ? row.report_date_as_yyyy_mm_dd.slice(0, 10)
          : "",
    }))
    .filter(
      ({ date }) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        Number.isFinite(Date.parse(date)) &&
        date <= today,
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter(({ date }) => {
      if (seen.has(date)) return false;
      seen.add(date);
      return true;
    });
  const current = rows[0];
  if (!current) return report;
  const previous = rows[1];
  report.reportDate = current.date;
  report.previousDate = previous?.date ?? null;
  report.weeklyComparison =
    !!previous &&
    Date.parse(current.date) - Date.parse(previous.date) === 7 * 86400000;
  report.groups = (
    instrument.family === "financial" ? financial : commodity
  ).map(([name, longKey, shortKey]) => {
    const long = number(current.row[longKey]),
      short = number(current.row[shortKey]);
    const net = long !== null && short !== null ? long - short : null;
    const priorLong = number(previous?.row[longKey]),
      priorShort = number(previous?.row[shortKey]);
    return {
      name,
      long,
      short,
      net,
      weeklyChange:
        report.weeklyComparison &&
        net !== null &&
        priorLong !== null &&
        priorShort !== null
          ? net - (priorLong - priorShort)
          : null,
    };
  });
  report.status = report.groups.some((g) => g.net !== null)
    ? "ok"
    : "unavailable";
  return report;
}
