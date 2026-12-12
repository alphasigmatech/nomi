"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { TradingViewChart } from "./tradingview-chart";

const Quotes = dynamic(() => import("./lightweight-chart"), {
  ssr: false,
  loading: () => <p className="note">Loading chart…</p>,
});

export function WatcherChart({ symbol }: { symbol: string }) {
  const [native, setNative] = useState(false);
  const ticker = symbol.split(":")[1] ?? "";
  const spot = /^(XAU|XAG|XPT|XPD|BTC|ETH)USD$/.test(ticker);
  const fx = /^(?:USD|EUR|GBP|CHF|JPY|CAD|NZD|AUD){2}$/.test(ticker);
  const supported = spot || fx;
  const active = native && supported;
  return (
    <>
      <div className="chart-views">
        <button aria-pressed={!active} onClick={() => setNative(false)}>
          TradingView
        </button>
        <button
          aria-pressed={active}
          disabled={!supported}
          onClick={() => setNative(true)}
        >
          Lightweight
        </button>
        {!supported && <span>Widget only for {ticker}</span>}
      </div>
      {active ? (
        <Quotes key={ticker} ticker={ticker} daily={fx} />
      ) : (
        <TradingViewChart symbol={symbol} />
      )}
    </>
  );
}
