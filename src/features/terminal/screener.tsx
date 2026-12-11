"use client";
import { useEffect, useRef, useState } from "react";
import { MarketCards, type MarketCardActions } from "./market-cards";
import { validSymbol, type Category } from "./watcher-model";

const feeds = {
  Forex: {
    script: "screener",
    config: {
      defaultColumn: "overview",
      defaultScreen: "general",
      market: "forex",
      showToolbar: true,
    },
    url: "https://www.tradingview.com/forex-screener/",
    title: "FOREX SCREENER",
  },
  Stocks: {
    script: "screener",
    config: {
      defaultColumn: "overview",
      defaultScreen: "general",
      market: "america",
      showToolbar: true,
    },
    url: "https://www.tradingview.com/screener/",
    title: "STOCK SCREENER",
  },
  Crypto: {
    script: "screener",
    config: {
      defaultColumn: "overview",
      defaultScreen: "general",
      market: "crypto",
      showToolbar: true,
    },
    url: "https://www.tradingview.com/crypto-coins-screener/",
    title: "CRYPTO SCREENER",
  },
  Commodities: {
    script: "market-quotes",
    config: {
      symbolsGroups: [
        {
          name: "Spot metals",
          symbols: [
            { name: "OANDA:XAUUSD", displayName: "Gold spot" },
            { name: "OANDA:XAGUSD", displayName: "Silver spot" },
          ],
        },
        {
          name: "Energy CFDs",
          symbols: [
            { name: "TVC:USOIL", displayName: "WTI crude CFD" },
            { name: "TVC:UKOIL", displayName: "Brent crude CFD" },
          ],
        },
      ],
      showSymbolLogo: true,
      isTransparent: false,
    },
    url: "https://www.tradingview.com/markets/futures/quotes-all/",
    title: "COMMODITY MARKET QUOTES",
  },
} as const;

export function Screener({
  category,
  ...actions
}: { category: Category } & MarketCardActions) {
  const [mode, setMode] = useState<"cards" | "full">("cards");
  const [query, setQuery] = useState("");
  const [requestedSymbol, setRequestedSymbol] = useState("");
  const [searchNotice, setSearchNotice] = useState("");
  useEffect(() => {
    setQuery("");
    setRequestedSymbol("");
    setSearchNotice("");
  }, [category]);
  return (
    <div className="screener-workspace">
      <section className="panel market-board">
        <h2>
          {category === "Commodities"
            ? "METALS, ENERGY & MATERIALS"
            : `${category.toUpperCase()} MARKETS`}
          <span className="hint">TRADINGVIEW</span>
        </h2>
        <div className="market-board-toolbar" aria-label="Screener display">
          <button
            aria-pressed={mode === "cards"}
            onClick={() => setMode("cards")}
          >
            Market cards
          </button>
          <button
            aria-pressed={mode === "full"}
            onClick={() => setMode("full")}
          >
            Full screener
          </button>
          <form
            className="market-card-search"
            onSubmit={(event) => {
              event.preventDefault();
              setMode("cards");
              const symbol = query.trim().toUpperCase();
              if (validSymbol(symbol)) {
                setRequestedSymbol(symbol);
                setSearchNotice(
                  `Requesting ${symbol} in ${category}. Availability is confirmed by TradingView.`,
                );
              } else {
                setSearchNotice(
                  "Search available cards by name or ticker. For another instrument, enter EXCHANGE:SYMBOL, for example NASDAQ:AMD.",
                );
              }
            }}
          >
            <input
              type="search"
              aria-label="Search market cards"
              placeholder="Search ticker, name or EXCHANGE:SYMBOL"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setRequestedSymbol("");
                setSearchNotice("");
                setMode("cards");
              }}
            />
            <button type="submit">Show card</button>
          </form>
          <span className="muted">
            {mode === "cards"
              ? "SELECTED INSTRUMENTS / 1D"
              : "EXPLORE & FILTER"}
          </span>
        </div>
        {searchNotice && (
          <p className="note" role="status">
            {searchNotice}
          </p>
        )}
        {mode === "cards" && (
          <MarketCards
            key={category}
            category={category}
            query={query}
            requestedSymbol={requestedSymbol}
            {...actions}
          />
        )}
      </section>
      {mode === "full" && (
        <EmbeddedScreener key={category} category={category} />
      )}
    </div>
  );
}
function EmbeddedScreener({ category }: { category: Category }) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const feed = feeds[category];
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
    const timeout = setTimeout(failed, 20000);
    const observer = new MutationObserver(() => {
      const next = container.querySelector("iframe");
      if (next && next !== frame) {
        frame?.removeEventListener("load", ready);
        frame = next;
        frame.title = `TradingView ${category} screener`;
        frame.addEventListener("load", ready);
      }
    });
    observer.observe(container, { childList: true, subtree: true });
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src = `https://s3.tradingview.com/external-embedding/embed-widget-${feed.script}.js`;
    script.async = true;
    script.onerror = failed;
    script.textContent = JSON.stringify({
      width: "100%",
      height: "100%",
      colorTheme: "dark",
      locale: "en",
      ...feed.config,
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
  }, [category, feed, attempt]);
  return (
    <section className="panel screener-panel" data-screener={category}>
      <h2>
        {feed.title}
        <span className="hint">TRADINGVIEW</span>
      </h2>
      <p className="note">
        {category === "Commodities"
          ? "Selected spot-metal and energy CFD feeds, not an exhaustive commodity screener. Open TradingView below for broader futures coverage."
          : category === "Stocks"
            ? "Starts with US equities. Use the embedded market selector and filters to explore supported exchanges."
            : "Browse and filter the symbol universe supported by this TradingView widget."}{" "}
        Data availability and delays depend on TradingView and its providers.
      </p>
      {status === "loading" && (
        <p className="note" role="status">
          Loading TradingView {category}…
        </p>
      )}
      {status === "unavailable" && (
        <div className="note" role="status">
          The embedded feed could not load. Use the TradingView link below or{" "}
          <button
            onClick={() => {
              setStatus("loading");
              setAttempt((v) => v + 1);
            }}
          >
            Retry screener
          </button>
        </div>
      )}
      <div className="screener-frame">
        <div ref={host} className="tradingview-widget-container" />
      </div>
      <div className="tradingview-widget-copyright">
        <a href={feed.url} target="_blank" rel="noopener noreferrer">
          Explore {category} on TradingView →
        </a>
      </div>
      <p className="note">
        TradingView selections and watchlists stay inside TradingView. To track
        a symbol in Nomi, open Watcher and add its exchange-qualified symbol
        manually.
      </p>
    </section>
  );
}
