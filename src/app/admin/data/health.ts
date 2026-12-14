import type { ContextData } from "../../../server/official-data";
import type { NewsData } from "../../../server/news-feeds";
import type { PositionData } from "../../../server/cftc-data";
import type { StressData } from "../../../server/stress-data";
import { banks, codes, type Rates, type Bank } from "../../../server/policy";

type PolicyData = { checkedAt: string; data: Rates; saved: Bank[] };
type Reading = {
  label: string;
  date?: string | null;
  days: number;
  snapshot?: boolean;
};
function group(checkedAt: string, readings: Reading[], errors: string[] = []) {
  const rows = readings.map((r) => ({
    ...r,
    stale: !!r.date && Date.now() - Date.parse(r.date) > r.days * 86400000,
  }));
  const available = rows.filter((r) => r.date).length;
  const state = !available
    ? "Unavailable"
    : rows.some((r) => r.snapshot)
      ? "Snapshot"
      : available < rows.length || errors.length
        ? "Partial"
        : rows.some((r) => r.stale)
          ? "Older data"
          : "Available";
  return { checkedAt, rows, state, errors };
}
export const monitors = [
  {
    name: "US macro & yields",
    path: "context",
    read: (d: ContextData) =>
      group(
        d.checkedAt,
        [
          ...d.metrics.map((m) => ({
            label: m.label,
            date: m.value == null ? null : m.date,
            days: 80,
          })),
          {
            label: "Treasury curve",
            date: d.curves[0]?.points.some((p) => p.value != null)
              ? d.curves[0].date
              : null,
            days: 7,
          },
          { label: "10Y real yield", date: d.real?.[0]?.date, days: 7 },
        ],
        d.errors,
      ),
  },
  {
    name: "Policy rates",
    path: "policy",
    read: (d: PolicyData) =>
      group(
        d.checkedAt,
        codes.map((c) => ({
          label: banks[c][0],
          date: d.data[c]?.[0]?.date,
          days: 14,
          snapshot: d.saved.includes(c),
        })),
        d.saved.length
          ? ["BIS update incomplete. Saved rates shown where marked."]
          : [],
      ),
  },
  {
    name: "Official news",
    path: "news",
    read: (d: NewsData) =>
      group(
        d.checkedAt,
        d.sources.map((s) => ({
          label: s.id.toUpperCase(),
          date:
            s.status === "ok"
              ? d.items
                  .find((i) => i.sourceId === s.id && i.publishedAt)
                  ?.publishedAt?.slice(0, 10)
              : null,
          days: 7,
        })),
        d.sources
          .filter((s) => s.status !== "ok")
          .map((s) => s.name + " feed unavailable."),
      ),
  },
  {
    name: "CFTC positioning",
    path: "positioning",
    read: (d: PositionData) =>
      group(
        d.checkedAt,
        d.reports.map((r) => ({
          label: r.name,
          date: r.status === "ok" ? r.reportDate : null,
          days: 14,
        })),
      ),
  },
  {
    name: "Financial stress",
    path: "stress",
    read: (d: StressData) =>
      group(
        d.checkedAt,
        [
          {
            label: "STLFSI4",
            date:
              d.status === "ok" && d.observations[0]?.value != null
                ? d.observations[0]?.date
                : null,
            days: 21,
            snapshot: d.delivery === "snapshot",
          },
        ],
        d.delivery === "snapshot"
          ? ["FRED refresh failed. Showing the saved series."]
          : !d.sourceUpdatedAt
            ? ["FRED update timestamp unavailable."]
            : [],
      ),
  },
];
export type Health = ReturnType<typeof group>;
