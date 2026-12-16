"use client";

import { useEffect, useRef, useState } from "react";

import { legacySymbols, validSymbol } from "./watcher-model";

type ChartProps = {
  symbol: string;
  interval: string;
  style: string;
  timezone: string;
  drawings: boolean;
};
export function TradingViewChart({ symbol, ...options }: ChartProps) {
  // Remount the integration when selecting a ticker, including clearing its status.
  const mapped = validSymbol(symbol) ? symbol : legacySymbols[symbol]?.symbol;
  return mapped ? (
    <ChartEmbed
      key={JSON.stringify([mapped, options])}
      symbol={mapped}
      {...options}
    />
  ) : (
    <p role="status">No TradingView chart is configured for {symbol}.</p>
  );
}

function ChartEmbed({
  symbol,
  interval,
  style,
  timezone,
  drawings,
}: ChartProps) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let disposed = false;
    let frame: HTMLIFrameElement | null = null;
    const ready = () => {
      if (!disposed) {
        setStatus("ready");
        clearTimeout(timeout);
      }
    };
    const failed = () => {
      if (!disposed) setStatus("unavailable");
    };
    const timeout = setTimeout(failed, 15000);
    const observer = new MutationObserver(() => {
      const next = container.querySelector("iframe");
      if (next && next !== frame) {
        frame?.removeEventListener("load", ready);
        frame = next;
        frame.title = `${symbol} interactive TradingView chart`;
        frame.addEventListener("load", ready);
      }
    });
    observer.observe(container, { childList: true, subtree: true });
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.onerror = failed;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone,
      theme: "dark",
      style,
      locale: "en",
      allow_symbol_change: false,
      hide_side_toolbar: !drawings,
      backgroundColor: "#0c1115",
      gridColor: "rgba(42, 52, 60, 0.48)",
      calendar: false,
      details: false,
      save_image: true,
      support_host: "https://www.tradingview.com",
    });
    container.append(widget, script);
    return () => {
      disposed = true;
      clearTimeout(timeout);
      observer.disconnect();
      frame?.removeEventListener("load", ready);
      script.onerror = null;
      container.replaceChildren();
    };
  }, [symbol, attempt, interval, style, timezone, drawings]);

  return (
    <section
      className="tv-chart"
      aria-label="TradingView chart"
      data-chart-symbol={symbol}
    >
      {status === "loading" && (
        <p className="chart-status" role="status">
          Loading TradingView chart…
        </p>
      )}
      {status === "unavailable" && (
        <div className="chart-status" role="status">
          Chart could not load. Check your connection or open TradingView below.{" "}
          <button
            onClick={() => {
              setStatus("loading");
              setAttempt((value) => value + 1);
            }}
          >
            Retry chart
          </button>
        </div>
      )}
      <div className="tv-frame">
        <div ref={host} className="tradingview-widget-container tv-embed" />
      </div>
      <div className="tradingview-widget-copyright">
        <a
          href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`}
          rel="noopener noreferrer"
          target="_blank"
        >
          {symbol} on TradingView ↗
        </a>
      </div>
    </section>
  );
}
