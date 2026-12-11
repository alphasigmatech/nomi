export const stressSource = "https://fred.stlouisfed.org/series/STLFSI4";
export const stressDownload =
  "https://fred.stlouisfed.org/graph/fredgraph.csv?id=STLFSI4";
export type StressObservation = { date: string; value: number | null };
export type StressData = {
  checkedAt: string;
  delivery?: "live" | "snapshot";
  sourceUpdatedAt: string | null;
  observations: StressObservation[];
  status: "ok" | "unavailable";
};
export function parseStressCsv(
  csv: string,
  today: string,
): StressObservation[] {
  const lines = csv.trim().split(/\r?\n/);
  const header = lines
    .shift()
    ?.replace(/^\uFEFF/, "")
    .split(",");
  if (!header || header[0] !== "observation_date" || header[1] !== "STLFSI4")
    throw Error("Unexpected FRED series");
  const unique = new Map<string, StressObservation>();
  for (const line of lines) {
    const [date, raw] = line.split(",");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date > today
    )
      continue;
    const text = raw?.trim() ?? "";
    const value =
      /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) &&
      Number.isFinite(Number(text))
        ? Number(text)
        : null;
    unique.set(date, { date, value });
  }
  return [...unique.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 13);
}
export function parseStressUpdated(html: string): string | null {
  for (const match of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const d = JSON.parse(match[1]);
      if (
        d["@type"] === "Dataset" &&
        d.alternateName === "STLFSI4" &&
        typeof d.dateModified === "string" &&
        /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(d.dateModified) &&
        Number.isFinite(Date.parse(d.dateModified))
      )
        return new Date(d.dateModified).toISOString();
    } catch {
      /* Metadata is optional; never guess a publication time. */
    }
  }
  return null;
}
export function stressMeaning(value: number) {
  return value > 0
    ? "Above-average financial stress"
    : value < 0
      ? "Below-average financial stress"
      : "Normal financial conditions (zero baseline)";
}
export function stressWeeklyChange(
  observations: StressObservation[],
): number | null {
  const [latest, prior] = observations;
  return latest?.value != null &&
    prior?.value != null &&
    Date.parse(latest.date) - Date.parse(prior.date) === 7 * 86400000
    ? latest.value - prior.value
    : null;
}
