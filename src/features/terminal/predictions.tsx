import Link from "next/link";
import { useEffect, useState } from "react";
import { memberAPI } from "../member/member-provider";
import {
  periods,
  expiry,
  type Period,
  type Forecast,
} from "../research/forecast";
import { ForecastView } from "../research/forecast-view";

type Row = {
  horizon: Period;
  call: null | {
    title: string;
    id: string;
    published_at: string;
    forecast: Forecast;
  };
  model: null | {
    side: number;
    setup: string;
    n: number;
    tested: number;
    estimate: number | null;
    closed: number;
  };
};
type Outlook = { rows: Row[]; now: number; online: boolean };
function MacroReading({ symbol }: { symbol: string }) {
  const [reading, set] = useState<{ at: number; label: string }>();
  useEffect(() => {
    let active = true;
    async function update() {
      try {
        const r = await fetch(
          "/api/bias-history?symbol=" + encodeURIComponent(symbol),
          { signal: AbortSignal.timeout(15000) },
        );
        const row = r.ok ? (await r.json()).rows.at(-1) : undefined;
        if (active) set(row);
      } catch {
        if (active) set(undefined);
      }
    }
    void update();
    const timer = setInterval(update, 300000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [symbol]);
  if (!reading) return null;
  return (
    <div>
      <small>
        Macro bias ·{" "}
        {Date.now() - reading.at > 7200000 ? "Stale" : reading.label} ·{" "}
        {new Date(reading.at).toUTCString()}
      </small>
    </div>
  );
}
export function Predictions({ symbol }: { symbol: string }) {
  const [data, setData] = useState<Outlook | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Period | null>(null);
  const [refresh, retry] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    let active = true,
      fetching = false,
      start = performance.now();
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const next = await memberAPI(
          "/api/predictions?symbol=" + encodeURIComponent(symbol),
        );
        if (active) {
          start = performance.now();
          setElapsed(0);
          setFailed(false);
          setData(next);
        }
      } catch {
        if (active) {
          setFailed(true);
          setData(null);
        }
      } finally {
        fetching = false;
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 30000);
    const tick = setInterval(() => setElapsed(performance.now() - start), 1000);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      clearInterval(timer);
      clearInterval(tick);
      window.removeEventListener("focus", load);
    };
  }, [symbol, refresh]);
  if (failed)
    return (
      <p>
        Predictions unavailable.{" "}
        <button onClick={() => retry((n) => n + 1)}>Retry</button>
      </p>
    );
  if (!data) return <p>Checking predictions…</p>;
  const now = data.now + elapsed;
  return (
    <section className="outlook-grid" aria-label="Prediction outlook">
      <strong>{symbol} · Prediction outlook</strong>
      <MacroReading symbol={symbol} />
      <div className="prediction-row">
        <span>Horizon</span>
        <span>Research</span>
        <span>MT5 trend</span>
        <span>Model %</span>
      </div>
      {data.rows.map(({ horizon, call, model }) => {
        const live =
          call && expiry(call.forecast, call.published_at) > now ? call : null;
        const fresh =
          model &&
          elapsed < 60000 &&
          now / 1000 - model.closed <
            Math.min(3600, periods[horizon] === 3600 ? 900 : periods[horizon])
            ? model
            : null;
        const dir = live?.forecast.direction;
        return (
          <div key={horizon}>
            <button
              className="prediction-row"
              aria-expanded={selected === horizon}
              onClick={() => setSelected(selected === horizon ? null : horizon)}
            >
              <b>
                {selected === horizon ? "−" : "+"} {horizon}
              </b>
              <span
                className={
                  dir ? (dir === "Bullish" ? "call-up" : "call-down") : ""
                }
              >
                {dir ?? "—"}
              </span>
              <span
                className={
                  fresh?.side ? (fresh.side > 0 ? "call-up" : "call-down") : ""
                }
              >
                {fresh
                  ? fresh.side > 0
                    ? "Bullish"
                    : fresh.side < 0
                      ? "Bearish"
                      : "Mixed"
                  : "—"}
              </span>
              <span>
                {fresh?.estimate != null
                  ? (100 * fresh.estimate).toFixed(1) + "%"
                  : "—"}
              </span>
            </button>
            {selected === horizon && (
              <div className="prediction-detail">
                {live ? (
                  <>
                    <Link href={"/research/library?id=" + live.id}>
                      {live.title} ↗
                    </Link>
                    <ForecastView
                      call={live.forecast}
                      issued={live.published_at}
                    />
                  </>
                ) : (
                  <p>No active research call for {horizon}.</p>
                )}
                {fresh ? (
                  <p>
                    {fresh.setup} · {fresh.n} comparable cases · {fresh.tested}{" "}
                    forward tests · Close{" "}
                    {new Date(fresh.closed * 1000).toUTCString()}
                    {fresh.estimate == null ? " · Validation pending" : ""}
                  </p>
                ) : (
                  <p>Waiting for fresh closed candles.</p>
                )}
              </div>
            )}
          </div>
        );
      })}
      <small>
        {data.online
          ? "Model % estimates trend continuation from validated historical matches."
          : "MT5 estimates unavailable. Research calls expire automatically."}
      </small>
    </section>
  );
}
