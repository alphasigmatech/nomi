"use client";

import { useEffect, useRef, useState } from "react";

// Explicit venues keep ambiguous demo ticker names out of the widget API.
// These chart feeds are illustrative choices, not the eventual broker/data provider.
export const chartSymbols: Record<string, string> = {
  EURUSD: "FX:EURUSD",
  GBPUSD: "FX:GBPUSD",
  USDJPY: "FX:USDJPY",
  AUDUSD: "FX:AUDUSD",
  XAUUSD: "OANDA:XAUUSD",
  XAGUSD: "OANDA:XAGUSD",
  WTI: "TVC:USOIL",
  NATGAS: "TVC:NATGAS",
  AAPL: "NASDAQ:AAPL",
  MSFT: "NASDAQ:MSFT",
  NVDA: "NASDAQ:NVDA",
  TSLA: "NASDAQ:TSLA",
  BTCUSD: "COINBASE:BTCUSD",
  ETHUSD: "COINBASE:ETHUSD",
  SOLUSD: "COINBASE:SOLUSD",
  LINKUSD: "COINBASE:LINKUSD",
};

export function TradingViewChart({ symbol }: { symbol: string }) {
  // Remount the integration when selecting a ticker, including clearing its status.
  const mapped = chartSymbols[symbol];
  return mapped ? (
    <ChartEmbed key={mapped} symbol={mapped} />
  ) : (
    <p role="status">No TradingView chart is configured for {symbol}.</p>
  );
}

function ChartEmbed({ symbol }: { symbol: string }) {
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
      interval: "D",
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      allow_symbol_change: false,
      hide_side_toolbar: true,
      calendar: false,
      details: false,
      save_image: false,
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
  }, [symbol, attempt]);

  return (
    <section
      className="tv-chart"
      aria-label="TradingView chart"
      data-chart-symbol={symbol}
    >
      <div className="chart-source">CHART FEED / {symbol}</div>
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
          View {symbol} on TradingView →
        </a>
      </div>
      <p className="chart-disclaimer">
        Chart data is supplied by TradingView and may be delayed. The screener
        prices and directions are sample data and will differ. Chart venues are
        provisional.
      </p>
    </section>
  );
}
