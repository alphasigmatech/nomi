import {
  parseBls,
  realYields,
  parseTreasury,
  changeAt,
  type Metric,
  type ContextData,
} from "../../../server/official-data";

export const runtime = "nodejs";
const series = [
  {
    id: "LNS14000000",
    label: "Unemployment",
    unit: "%",
    note: "Seasonally adjusted · civilian unemployment rate",
    months: 0,
  },
  {
    id: "CUUR0000SA0",
    label: "CPI inflation",
    unit: "% YoY",
    note: "All urban consumers · all items · not seasonally adjusted · calculated against the same month a year earlier",
    months: 12,
  },
  {
    id: "CES0000000001",
    label: "Nonfarm payroll change",
    unit: "K jobs",
    note: "Seasonally adjusted · change from previous month · thousands of jobs",
    months: 1,
  },
];
async function source(url: string) {
  const response = await fetch(url, {
    next: { revalidate: 21600 },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Official source unavailable");
  return response;
}
export async function GET() {
  const checkedAt = new Date().toISOString();
  const getReal = async (year: number) =>
    realYields(
      await (
        await source(
          "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_real_yield_curve&field_tdr_date_value=" +
            year,
        )
      ).text(),
      checkedAt.slice(0, 10),
    );
  const yearReal = Number(checkedAt.slice(0, 4));
  const pending = getReal(yearReal)
    .then(async (rows) =>
      rows.length < 2
        ? [...rows, ...(await getReal(yearReal - 1).catch(() => []))].slice(
            0,
            2,
          )
        : rows,
    )
    .catch(() => []);
  const errors: string[] = [];
  const metrics: Metric[] = await Promise.all(
    series.map(async (definition) => {
      const metric: Metric = {
        id: definition.id,
        label: definition.label,
        unit: definition.unit,
        note: definition.note,
        source: "U.S. Bureau of Labor Statistics",
        url: `https://data.bls.gov/timeseries/${definition.id}`,
        date: null,
        value: null,
      };
      try {
        const rows = parseBls(
          await (
            await source(
              `https://api.bls.gov/publicAPI/v2/timeseries/data/${definition.id}`,
            )
          ).json(),
          definition.id,
        ).filter((row) => row.date <= checkedAt.slice(0, 7));
        metric.date = rows[0]?.date ?? null;
        metric.value = definition.months
          ? changeAt(rows, definition.months, definition.months === 12)
          : (rows[0]?.value ?? null);
        if (metric.value === null)
          errors.push(
            `${definition.label}: required observations unavailable.`,
          );
      } catch {
        errors.push(`${definition.label}: source unavailable.`);
      }
      return metric;
    }),
  );
  let curves: ContextData["curves"] = [];
  try {
    const year = Number(checkedAt.slice(0, 4));
    const getYear = async (y: number) =>
      parseTreasury(
        await (
          await source(
            `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=${y}`,
          )
        ).text(),
        checkedAt.slice(0, 10),
      );
    curves = await getYear(year);
    if (curves.length < 2) curves = [...curves, ...(await getYear(year - 1))];
    curves = curves.slice(0, 2);
    if (!curves.length) errors.push("Treasury curve unavailable.");
  } catch {
    errors.push("Treasury curve source unavailable.");
  }
  return Response.json(
    {
      checkedAt,
      metrics,
      curves,
      errors,
      real: await pending,
    } satisfies ContextData,
    {
      headers: {
        "Cache-Control": errors.length
          ? "public, s-maxage=60"
          : "public, s-maxage=3600, stale-while-revalidate=3600",
      },
    },
  );
}
