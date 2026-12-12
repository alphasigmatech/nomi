"use client";
import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  LineSeries,
  CandlestickSeries,
  type UTCTimestamp,
} from "lightweight-charts";

type Sample = { time: UTCTimestamp; value: number };
const seconds = (ms: number) => Math.floor(ms / 1000) as UTCTimestamp;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
function valid(p: Sample) {
  return (
    Number.isSafeInteger(p?.time) &&
    p.time > 0 &&
    p.time <= Date.now() / 1000 + 60 &&
    Number.isFinite(p.value) &&
    p.value > 0
  );
}
function candles(points: Sample[], period: number) {
  const result: {
    time: UTCTimestamp;
    open: number;
    high: number;
    low: number;
    close: number;
  }[] = [];
  for (const { time, value } of points) {
    const start = (Math.floor(time / period) * period) as UTCTimestamp;
    const last = result.at(-1);
    if (!last || last.time !== start)
      result.push({
        time: start,
        open: value,
        high: value,
        low: value,
        close: value,
      });
    else {
      last.high = Math.max(last.high, value);
      last.low = Math.min(last.low, value);
      last.close = value;
    }
  }
  return result;
}

async function fetchSamples(
  ticker: string,
  daily: boolean,
  signal: AbortSignal,
): Promise<Sample[]> {
  const base = ticker.slice(0, 3),
    quote = ticker.slice(3);
  const url = daily
    ? `https://api.frankfurter.dev/v2/rates?base=${base}&quotes=${quote}&from=${day(Date.now() - 180 * 86400000)}&to=${day(Date.now())}`
    : `https://api.gold-api.com/price/${base}`;
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!daily) {
    const point = {
      time: seconds(Date.parse(data.updatedAt)),
      value: data.price,
    };
    if (data.symbol !== base || data.currency !== "USD" || !valid(point))
      throw Error();
    return [point];
  }
  const rows: Sample[] = [];
  for (const row of data) {
    const point = { time: seconds(Date.parse(row.date)), value: row.rate };
    if (row.base === base && row.quote === quote && valid(point))
      rows.push(point);
  }
  if (!rows.length) throw Error();
  return rows;
}

export default function LightweightChart({
  ticker,
  daily,
}: {
  ticker: string;
  daily: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState(0);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);
  const precision = daily ? (ticker.endsWith("JPY") ? 3 : 5) : 2;
  useEffect(() => {
    const abort = new AbortController();
    const key = "nomi-gold-api-v1-" + ticker;
    let points: Sample[] = [];
    if (!daily) {
      try {
        const stored = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(stored)) points = stored.filter(valid).slice(-1440);
      } catch {}
    }
    const update = async () => {
      if (document.hidden) return;
      try {
        const incoming = await fetchSamples(ticker, daily, abort.signal);
        if (abort.signal.aborted) return;
        const byTime = new Map(
          [...points, ...incoming].map((p) => [p.time, p]),
        );
        points = [...byTime.values()]
          .sort((a, b) => a.time - b.time)
          .slice(-1440);
        if (!daily)
          try {
            localStorage.setItem(key, JSON.stringify(points));
          } catch {}
        setSamples(points);
        setError(false);
      } catch {
        if (!abort.signal.aborted) {
          setError(true);
          setSamples(points);
        }
      }
      if (!abort.signal.aborted) setNow(Date.now());
    };
    void update();
    const timer = setInterval(update, daily ? 3600000 : 30000);
    return () => {
      abort.abort();
      clearInterval(timer);
    };
  }, [ticker, daily]);

  const render = useRef<(points: Sample[]) => void>(() => {});
  useEffect(() => {
    const chart = createChart(host.current!, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0b0e10" },
        textColor: "#a5b1b8",
      },
      grid: {
        vertLines: { color: "#171e21" },
        horzLines: { color: "#171e21" },
      },
      timeScale: {
        timeVisible: !daily,
        secondsVisible: !period,
        rightOffset: 4,
      },
    });
    const priceFormat = {
      type: "price" as const,
      precision,
      minMove: 10 ** -precision,
    };
    const bars = period
      ? chart.addSeries(CandlestickSeries, {
          priceFormat,
          upColor: "#39e58c",
          downColor: "#f15b64",
          wickUpColor: "#39e58c",
          wickDownColor: "#f15b64",
          borderVisible: false,
        })
      : null;
    const line = period
      ? null
      : chart.addSeries(LineSeries, {
          priceFormat,
          color: "#39e58c",
          lineWidth: 2,
          pointMarkersVisible: true,
          pointMarkersRadius: 2,
        });
    let initial = true;
    render.current = (points) => {
      if (!points.length) return;
      if (bars) bars.setData(candles(points, period));
      else line?.setData(points);
      if (initial) {
        if (points.length > 1) chart.timeScale().fitContent();
        initial = false;
      }
    };
    return () => chart.remove();
  }, [daily, period, precision]);
  useEffect(() => render.current(samples), [samples, period]);
  const latest = samples.at(-1);
  const stale = latest && !daily && now - latest.time * 1000 > 120000;
  return (
    <>
      <div className="chart-views">
        <a
          href={daily ? "https://frankfurter.dev/" : "https://gold-api.com/"}
          target="_blank"
          rel="noreferrer"
        >
          {daily ? "Frankfurter · Daily reference" : "Gold API · 30s samples"} ↗
        </a>
        {!daily &&
          [0, 60, 300].map((n) => (
            <button
              key={n}
              aria-pressed={period === n}
              onClick={() => setPeriod(n)}
            >
              {n ? "M" + n / 60 : "Line"}
            </button>
          ))}
      </div>
      <div className="quote-readout" role="status">
        {latest ? (
          <>
            <strong>
              {ticker} {latest.value.toFixed(precision)}
            </strong>{" "}
            ·{" "}
            {new Date(latest.time * 1000)
              .toISOString()
              .slice(0, daily ? 10 : 19)
              .replace("T", " ")}{" "}
            UTC {stale && "· Stale"}
          </>
        ) : (
          !error && "Fetching prices…"
        )}
        {error &&
          " Feed unavailable. Switch to TradingView or wait for refresh."}
      </div>
      <div className="native-chart" ref={host} />
      <div className="note">
        {daily
          ? "Daily reference rates, refreshed hourly."
          : "History builds while open in this browser. Candles use sampled quotes and can miss highs and lows. Gaps between observations are omitted."}{" "}
        <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
          TradingView Lightweight Charts™ © 2025 TradingView, Inc. ↗
        </a>
      </div>
    </>
  );
}
