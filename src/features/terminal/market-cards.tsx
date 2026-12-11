"use client";

import { useEffect, useRef, useState } from "react";
import type { Category, WatchItem } from "./watcher-model";

type Instrument = { name: string; symbol: string };
const instruments: Record<Category, Instrument[]> = {
  Forex: [
    { name: "Euro / US Dollar", symbol: "FX:EURUSD" },
    { name: "British Pound / US Dollar", symbol: "FX:GBPUSD" },
    { name: "US Dollar / Japanese Yen", symbol: "FX:USDJPY" },
    { name: "Australian Dollar / US Dollar", symbol: "FX:AUDUSD" },
    { name: "US Dollar / Canadian Dollar", symbol: "FX:USDCAD" },
    { name: "US Dollar / Swiss Franc", symbol: "FX:USDCHF" },
    { name: "New Zealand Dollar / US Dollar", symbol: "FX:NZDUSD" },
    { name: "Euro / British Pound", symbol: "FX:EURGBP" },
    { name: "Euro / Japanese Yen", symbol: "FX:EURJPY" },
    { name: "British Pound / Japanese Yen", symbol: "FX:GBPJPY" },
    { name: "Australian Dollar / Japanese Yen", symbol: "FX:AUDJPY" },
    { name: "Euro / Australian Dollar", symbol: "FX:EURAUD" },
    { name: "Euro / Canadian Dollar", symbol: "FX:EURCAD" },
    { name: "Euro / Swiss Franc", symbol: "FX:EURCHF" },
    { name: "British Pound / Australian Dollar", symbol: "FX:GBPAUD" },
    { name: "British Pound / Canadian Dollar", symbol: "FX:GBPCAD" },
    { name: "Canadian Dollar / Japanese Yen", symbol: "FX:CADJPY" },
    { name: "Australian Dollar / New Zealand Dollar", symbol: "FX:AUDNZD" },
  ],
  Commodities: [
    { name: "Gold · spot", symbol: "OANDA:XAUUSD" },
    { name: "Silver · spot", symbol: "OANDA:XAGUSD" },
    { name: "Copper · CFD", symbol: "OANDA:XCUUSD" },
    { name: "Platinum · spot", symbol: "OANDA:XPTUSD" },
    { name: "Palladium · spot", symbol: "OANDA:XPDUSD" },
    { name: "WTI crude · CFD", symbol: "TVC:USOIL" },
    { name: "Brent crude · CFD", symbol: "TVC:UKOIL" },
    { name: "Natural gas · CFD", symbol: "OANDA:NATGASUSD" },
    { name: "Wheat · CFD", symbol: "OANDA:WHEATUSD" },
  ],
  Stocks: [
    { name: "Apple", symbol: "NASDAQ:AAPL" },
    { name: "Microsoft", symbol: "NASDAQ:MSFT" },
    { name: "NVIDIA", symbol: "NASDAQ:NVDA" },
    { name: "Amazon", symbol: "NASDAQ:AMZN" },
    { name: "Alphabet", symbol: "NASDAQ:GOOGL" },
    { name: "Meta", symbol: "NASDAQ:META" },
    { name: "Tesla", symbol: "NASDAQ:TSLA" },
    { name: "JPMorgan Chase", symbol: "NYSE:JPM" },
    { name: "Exxon Mobil", symbol: "NYSE:XOM" },
  ],
  Crypto: [
    { name: "Bitcoin / USD", symbol: "COINBASE:BTCUSD" },
    { name: "Ethereum / USD", symbol: "COINBASE:ETHUSD" },
    { name: "Solana / USD", symbol: "COINBASE:SOLUSD" },
    { name: "XRP / USD", symbol: "COINBASE:XRPUSD" },
    { name: "Cardano / USD", symbol: "COINBASE:ADAUSD" },
    { name: "Dogecoin / USD", symbol: "COINBASE:DOGEUSD" },
    { name: "Avalanche / USD", symbol: "COINBASE:AVAXUSD" },
    { name: "Chainlink / USD", symbol: "COINBASE:LINKUSD" },
    { name: "Litecoin / USD", symbol: "COINBASE:LTCUSD" },
  ],
};

export interface MarketCardActions {
  items: WatchItem[];
  loaded: boolean;
  onToggleStar: (item: WatchItem) => void;
  onOpenChart: (symbol: string) => void;
}

function MarketCard({
  instrument,
  category,
  starred,
  loaded,
  onToggleStar,
  onOpenChart,
  selected = false,
}: {
  instrument: Instrument;
  category: Category;
  starred: boolean;
  selected?: boolean;
} & Omit<MarketCardActions, "items">) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let disposed = false;
    let frame: HTMLIFrameElement | null = null;
    const failed = () => {
      if (!disposed) setStatus("unavailable");
    };
    const timeout = setTimeout(failed, 20000);
    const ready = () => {
      if (!disposed) {
        clearTimeout(timeout);
        setStatus("ready");
      }
    };
    const observer = new MutationObserver(() => {
      const next = container.querySelector("iframe");
      if (next && next !== frame) {
        frame?.removeEventListener("load", ready);
        frame = next;
        frame.title = `${instrument.name} TradingView mini chart`;
        frame.tabIndex = -1;
        frame.addEventListener("load", ready);
      }
    });
    observer.observe(container, { childList: true, subtree: true });
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    script.async = true;
    script.onerror = failed;
    script.textContent = JSON.stringify({
      symbol: instrument.symbol,
      width: "100%",
      height: "100%",
      locale: "en",
      dateRange: "1D",
      colorTheme: "dark",
      isTransparent: true,
      autosize: true,
      chartOnly: false,
      noTimeScale: true,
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
  }, [instrument.symbol, instrument.name, attempt]);
  return (
    <article
      className={`market-card${selected ? " selected" : ""}`}
      data-market-symbol={instrument.symbol}
    >
      <button
        className="market-card-open"
        data-symbol={instrument.symbol}
        aria-current={selected ? "true" : undefined}
        aria-label={`Open ${instrument.symbol} chart`}
        onClick={() => onOpenChart(instrument.symbol)}
      />
      <div className="market-card-heading">
        <h3 title={instrument.name}>{instrument.name}</h3>
        <span>1D</span>
        <button
          className="market-card-star"
          disabled={!loaded}
          aria-pressed={starred}
          aria-label={`${starred ? "Remove" : "Add"} ${instrument.symbol} ${starred ? "from" : "to"} Watcher`}
          title={starred ? "Remove from Watcher" : "Add to Watcher"}
          onClick={() => onToggleStar({ symbol: instrument.symbol, category })}
        >
          {starred ? "★" : "☆"}
        </button>
      </div>
      <div className="market-card-chart">
        <div ref={host} className="tradingview-widget-container" />
      </div>
      {status !== "ready" && (
        <div className="market-card-status" role="status">
          {status === "loading" ? (
            "Loading chart…"
          ) : (
            <>
              Chart unavailable.{" "}
              <button
                onClick={() => {
                  setStatus("loading");
                  setAttempt((v) => v + 1);
                }}
              >
                Retry
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}

export function MarketCards({
  category,
  items,
  ...actions
}: { category: Category } & MarketCardActions) {
  return (
    <>
      <p className="note">
        Selected {category.toLowerCase()} instruments · 1-day charts. Quotes and
        changes are supplied by TradingView and may be delayed or unavailable.
        Use Full screener for broader coverage.
      </p>
      <div className="market-card-grid">
        {instruments[category].map((instrument) => (
          <MarketCard
            key={instrument.symbol}
            instrument={instrument}
            category={category}
            starred={items.some((item) => item.symbol === instrument.symbol)}
            {...actions}
          />
        ))}
      </div>
      <p className="note">
        Cards are a curated snapshot, not an exhaustive symbol universe. To
        follow an instrument, star its card. Click a card to open its chart.
      </p>
    </>
  );
}

export function WatcherCards({
  items,
  selected,
  ...actions
}: MarketCardActions & { selected: string | null }) {
  return (
    <div className="market-card-grid watcher-card-grid">
      {items.map((item) => (
        <MarketCard
          key={item.symbol}
          instrument={
            instruments[item.category].find(
              (instrument) => instrument.symbol === item.symbol,
            ) ?? { symbol: item.symbol, name: item.symbol }
          }
          category={item.category}
          starred={true}
          selected={selected === item.symbol}
          {...actions}
        />
      ))}
    </div>
  );
}
