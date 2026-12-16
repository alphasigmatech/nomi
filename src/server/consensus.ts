import { DomUtils, parseDocument } from "htmlparser2";
import type { Release } from "./event-calendar";

const url = "https://www.myfxbook.com/forex-economic-calendar";
const series = [
  ["Census", "Advance Retail Sales", "retail-sales-mom", "Retail sales MoM"],
  ["BLS", "Consumer Price Index", "inflation-rate-yoy", "CPI YoY"],
  ["BLS", "Producer Price Index", "ppi-mom", "PPI MoM"],
  ["BLS", "Employment Situation", "non-farm-payrolls", "Payrolls"],
  [
    "BLS",
    "U.S. Import and Export Price Indexes",
    "import-prices-mom",
    "Import prices MoM",
  ],
  [
    "BEA",
    "Personal Income and Outlays",
    "core-pce-price-index-mom",
    "Core PCE MoM",
  ],
  ["BEA", "GDP (", "gdp-growth-rate-qoq", "GDP QoQ"],
  ["BEA", "Gross Domestic Product", "gdp-growth-rate-qoq", "GDP QoQ"],
] as const;
export type Consensus = {
  label: string;
  forecast: string;
  previous?: string;
  checked: number;
};
function value(raw: string, payrolls: boolean) {
  const match = raw.match(/^([+-]?\d{1,5}(?:\.\d{1,3})?)(%|K)$/);
  if (!match || match[2] !== (payrolls ? "K" : "%")) return;
  const n = Number(match[1]);
  if (Math.abs(n) > (payrolls ? 10000 : 100)) return;
  return (
    (n > 0 ? "+" : "") +
    (Number.isInteger(n) && !payrolls ? n.toFixed(1) : String(n)) +
    match[2]
  );
}
export function indicator(event: Release) {
  return series.find(
    ([agency, title]) =>
      event.agency === agency && event.title.startsWith(title),
  );
}

// Match the exact US series and UTC instant, never row order or a fuzzy title.
export function parseForecasts(
  html: string,
  events: Release[],
  checked: number,
) {
  const rows = DomUtils.findAll(
    (e) => e.name === "tr" && !!e.attribs["data-row-id"],
    parseDocument(html).children,
  );
  const result = new Map<Release, Consensus>();
  for (const event of events) {
    const definition = indicator(event);
    if (!definition || Date.parse(event.at) <= checked) continue;
    const [, , slug, label] = definition;
    const matched = rows.filter(
      (row) =>
        DomUtils.findOne(
          (e) =>
            e.name === "a" && e.attribs.href === url + "/united-states/" + slug,
          row.children,
        ) &&
        DomUtils.findOne(
          (e) =>
            e.attribs.name === "calendarLeft" &&
            e.attribs.time === String(Date.parse(event.at)),
          row.children,
        ),
    );
    if (matched.length !== 1) continue;
    const row = matched[0],
      id = row.attribs["data-row-id"];
    const cells = DomUtils.getChildren(row).filter(
      (c) => DomUtils.isTag(c) && c.name === "td",
    );
    if (!cells.some((c) => DomUtils.textContent(c).trim() === "USD")) continue;
    function cell(field: string) {
      const found = cells.filter(
        (c) => DomUtils.isTag(c) && c.attribs["data-" + field] === id,
      );
      return found.length === 1
        ? DomUtils.textContent(found[0]).trim()
        : undefined;
    }
    // Myfxbook spells this HTML attribute "concensus".
    if (cell("actual") !== "") continue;
    const payrolls = label === "Payrolls";
    const forecast = value(cell("concensus") ?? "", payrolls);
    if (forecast)
      result.set(event, {
        label,
        forecast,
        previous: value(cell("previous") ?? "", payrolls),
        checked,
      });
  }
  return result;
}
export async function loadForecasts(events: Release[]) {
  if (!events.some(indicator)) return new Map<Release, Consensus>();
  const r = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok || !r.headers.get("content-type")?.includes("text/html"))
    throw Error("Calendar unavailable");
  const html = await r.text();
  const now = Date.now(),
    stamp = Date.parse(r.headers.get("date") ?? "");
  if (
    html.length > 6000000 ||
    !Number.isFinite(stamp) ||
    Math.abs(now - stamp) > 900000 ||
    Number(r.headers.get("age")) > 900
  )
    throw Error("Stale calendar");
  return parseForecasts(html, events, now);
}
