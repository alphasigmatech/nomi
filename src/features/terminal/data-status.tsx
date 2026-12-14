"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import type { ContextData } from "../../server/official-data";
import type { NewsData } from "../../server/news-feeds";
import type { PositionData } from "../../server/cftc-data";
import type { StressData } from "../../server/stress-data";

// Each panel and the status strip use the same response, including on retries.
function useSource<T>(path: string, interval: number) {
  const [state, set] = useState<{
    data: T | null;
    error: boolean;
    loading: boolean;
  }>({ data: null, error: false, loading: true });
  const [attempt, increment] = useState(0);
  const retry = useCallback(() => increment((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    const started = Date.now();
    set((s) => ({ ...s, error: false, loading: true }));
    fetch(path, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data: T = await r.json();
        if (!controller.signal.aborted)
          set({ data, error: false, loading: false });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          set({ data: null, error: true, loading: false });
      });
    const refresh = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - started >= interval
      )
        retry();
    };
    const timer = setInterval(refresh, interval);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path, interval, attempt, retry]);
  return { ...state, retry };
}

function useSources() {
  const context = useSource<ContextData>("/api/context", 3600000);
  const news = useSource<NewsData>("/api/news", 300000);
  const positioning = useSource<PositionData>("/api/positioning", 3600000);
  const stress = useSource<StressData>("/api/stress", 3600000);
  return { context, news, positioning, stress };
}
const Sources = createContext<ReturnType<typeof useSources> | null>(null);
export function DashboardSources({ children }: { children: ReactNode }) {
  const sources = useSources();
  return <Sources.Provider value={sources}>{children}</Sources.Provider>;
}
export function useDashboardData() {
  const data = useContext(Sources);
  if (!data) throw Error("Missing DashboardSources");
  return data;
}
const older = (date: string, days: number) =>
  Date.now() - Date.parse(date) > days * 86400000;
export function DataStatus() {
  const { context, news, positioning, stress } = useDashboardData();
  const feeds = [context, news, positioning, stress];
  const loading = feeds.some((feed) => feed.loading);
  const metrics = context.data?.metrics.filter((m) => m.value != null) ?? [];
  const curve = context.data?.curves[0];
  const reports =
    positioning.data?.reports.filter(
      (r) => r.status === "ok" && r.reportDate,
    ) ?? [];
  const publishers = news.data?.sources.filter((s) => s.status === "ok") ?? [];
  const reading =
    stress.data?.status === "ok" ? stress.data.observations[0] : undefined;
  const rows = [
    {
      name: "BLS · macro",
      feed: context,
      count: metrics.length,
      total: 3,
      date: metrics.map((m) => m.date).sort()[0],
      days: 80,
    },
    {
      name: "Treasury · yields",
      feed: context,
      count: curve?.points.some((p) => p.value != null) ? 1 : 0,
      total: 1,
      date: curve?.date,
      days: 7,
    },
    {
      name: "Official news",
      feed: news,
      count: publishers.length,
      total: 4,
      date: news.data?.items[0]?.publishedAt?.slice(0, 10),
      days: 7,
    },
    {
      name: "CFTC · positioning",
      feed: positioning,
      count: reports.length,
      total: 8,
      date: reports.map((r) => r.reportDate).sort()[0],
      days: 14,
    },
    {
      name: "FRED · stress",
      feed: stress,
      count: reading?.value != null ? 1 : 0,
      total: 1,
      date: reading?.date,
      days: 21,
      snapshot: stress.data?.delivery === "snapshot",
    },
  ].map((row) => {
    const state = row.feed.loading
      ? "Checking"
      : !row.count
        ? "Unavailable"
        : row.count < row.total
          ? "Partial"
          : !row.date
            ? "Undated"
            : older(row.date, row.days)
              ? "Older data"
              : row.snapshot
                ? "Snapshot"
                : "Available";
    return { ...row, state };
  });
  const attention = rows.filter(
    (r) => r.state !== "Available" && r.state !== "Checking",
  );
  return (
    <details className="data-status" data-warning={!!attention.length}>
      <summary>
        Data status ·{" "}
        {loading
          ? "Checking…"
          : attention.length
            ? attention
                .map((r) => r.name.split(" ")[0] + " " + r.state.toLowerCase())
                .join(" · ")
            : "5 groups available"}
      </summary>
      <div className="source-grid">
        {rows.map((row) => (
          <div key={row.name}>
            <b>{row.name}</b>
            <strong data-state={row.state}>
              {row.state}
              {row.total > 1 ? " · " + row.count + "/" + row.total : ""}
              {row.snapshot && row.state !== "Snapshot" ? " · snapshot" : ""}
            </strong>
            <span>
              {row.feed === news ? "Latest headline" : "Observation"} ·{" "}
              {row.date || "—"}
            </span>
            <span>
              {row.snapshot ? "Saved" : "Checked"} ·{" "}
              {row.feed.data?.checkedAt
                ? row.feed.data.checkedAt.slice(0, 16).replace("T", " ") +
                  " UTC"
                : "—"}
            </span>
          </div>
        ))}
      </div>
      <div className="source-caption">
        <span>
          Dates show the oldest available observation across series or the
          latest headline. Checks may use cached releases. TradingView widgets
          load separately and may be delayed.
        </span>
        <button
          disabled={loading}
          onClick={() => feeds.forEach((f) => f.retry())}
        >
          Refresh data
        </button>
      </div>
    </details>
  );
}
