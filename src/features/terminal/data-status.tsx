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

import { codes, type Bank, type Rates } from "../../server/policy";
type Policy = { data: Rates; saved: Bank[]; checkedAt: string };
function degraded(path: string, data: unknown) {
  switch (path) {
    case "/api/context": {
      const d = data as ContextData;
      if (
        !Array.isArray(d.metrics) ||
        !Array.isArray(d.curves) ||
        d.curves.some((c) => !Array.isArray(c.points))
      )
        throw Error();
      return (
        !!d.errors?.length ||
        !d.real?.length ||
        !d.curves.length ||
        d.metrics.some((m) => m.value == null)
      );
    }
    case "/api/news": {
      const d = data as NewsData;
      if (!Array.isArray(d.sources) || !Array.isArray(d.items)) throw Error();
      return !d.sources.length || d.sources.some((s) => s.status !== "ok");
    }
    case "/api/positioning": {
      const d = data as PositionData;
      if (!Array.isArray(d.reports)) throw Error();
      return !d.reports.length || d.reports.some((r) => r.status !== "ok");
    }
    case "/api/stress": {
      const d = data as StressData;
      if (!Array.isArray(d.observations)) throw Error();
      return (
        d.delivery === "snapshot" ||
        d.status !== "ok" ||
        d.observations[0]?.value == null
      );
    }
    case "/api/policy": {
      const d = data as Policy;
      if (
        !Array.isArray(d.saved) ||
        codes.some(
          (c) =>
            !Array.isArray(d.data[c]) || !Number.isFinite(d.data[c][0]?.rate),
        )
      )
        throw Error();
      return !!d.saved.length;
    }
  }
  return false;
}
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
    let due = Date.now() + interval;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      if (document.visibilityState === "visible" && Date.now() >= due) retry();
    };
    const schedule = (ms: number) => {
      due = Date.now() + ms;
      timer = setTimeout(refresh, ms);
    };
    set((s) => ({ ...s, error: false, loading: true }));
    fetch(path, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data: T = await r.json();
        if (controller.signal.aborted) return;
        schedule(degraded(path, data) ? Math.min(300000, interval) : interval);
        set({ data, error: false, loading: false });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        set({ data: null, error: true, loading: false });
        schedule(60000);
      });
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("online", retry);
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
  const policy = useSource<Policy>("/api/policy", 3600000);
  return { context, news, positioning, stress, policy };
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
export function fresh(date: string | null | undefined, days: number) {
  if (!date) return false;
  const age = Date.now() - Date.parse(date);
  return age >= 0 && age <= days * 86400000;
}
export function DataStatus() {
  const { context, news, positioning, stress, policy } = useDashboardData();
  const feeds = [context, news, positioning, stress, policy];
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
      name: "Real yields",
      feed: context,
      count: context.data?.real?.length ? 1 : 0,
      total: 1,
      date: context.data?.real?.[0]?.date,
      days: 7,
    },
    {
      name: "BIS · policy",
      feed: policy,
      count: policy.data ? 4 : 0,
      total: 4,
      date:
        policy.data && codes.map((c) => policy.data!.data[c][0].date).sort()[0],
      days: 14,
      snapshot: !!policy.data?.saved.length,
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
            : !fresh(row.date, row.days)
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
            : rows.length + " groups available"}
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
              {row.feed === stress && row.snapshot ? "Saved" : "Checked"} ·{" "}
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
          load separately and may be delayed. Failed requests retry after one
          minute, partial feeds and snapshots after five minutes while visible.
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
