"use client";
import { Radar } from "./radar";
import { Pulse } from "../intelligence/pulse";
import { Preview } from "../intelligence/preview";
import { Brief } from "../intelligence/brief";

import { Surprise } from "../intelligence/surprise";

import { Risk } from "../intelligence/risk";

import { Policy } from "../intelligence/policy";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { OfficialPanel } from "./macro-panels";
import { NewsPanel } from "./news-panel";
import { PositioningPanel } from "./positioning-panel";
import { StressPanel } from "./stress-panel";
import {
  Drivers,
  Sentiment,
  useProfile,
  ProfilePicker,
} from "../intelligence/panels";
import { LocalCandles, Strength, Regime } from "../intelligence/technical";
import { Dashboard } from "./dashboard";
import type { WatchItem } from "./watcher-model";

type WidgetDefinition = {
  id: string;
  title: string;
  script: string;
  link: string;
  linkText: string;
  note: string;
  config: Record<string, unknown>;
};
const widgets: WidgetDefinition[] = [
  {
    id: "snapshot",
    title: "MARKET SNAPSHOT",
    script: "market-overview",
    link: "https://www.tradingview.com/markets/",
    linkText: "Markets by TradingView",
    note: "Selected benchmarks, currency pairs, commodities and crypto. Use the tabs to explore each group.",
    config: {
      colorTheme: "dark",
      dateRange: "1D",
      showChart: true,
      locale: "en",
      isTransparent: false,
      showSymbolLogo: true,
      showFloatingTooltip: true,
      tabs: [
        {
          title: "Indices",
          symbols: [
            { s: "FOREXCOM:SPXUSD", d: "S&P 500 CFD" },
            { s: "FOREXCOM:NSXUSD", d: "Nasdaq 100 CFD" },
          ],
        },
        {
          title: "Forex",
          symbols: [
            { s: "FX:EURUSD", d: "EUR / USD" },
            { s: "FX:GBPUSD", d: "GBP / USD" },
            { s: "FX:USDJPY", d: "USD / JPY" },
            { s: "FX:AUDUSD", d: "AUD / USD" },
          ],
        },
        {
          title: "Commodities",
          symbols: [
            { s: "OANDA:XAUUSD", d: "Gold spot" },
            { s: "OANDA:XAGUSD", d: "Silver spot" },
            { s: "TVC:USOIL", d: "WTI crude CFD" },
            { s: "TVC:UKOIL", d: "Brent crude CFD" },
          ],
        },
        {
          title: "Crypto",
          symbols: [
            { s: "COINBASE:BTCUSD", d: "Bitcoin / USD" },
            { s: "COINBASE:ETHUSD", d: "Ethereum / USD" },
            { s: "COINBASE:SOLUSD", d: "Solana / USD" },
          ],
        },
      ],
    },
  },
  {
    id: "heatmap",
    title: "SECTOR HEATMAP",
    script: "stock-heatmap",
    link: "https://www.tradingview.com/heatmap/stock/",
    linkText: "Stock heatmap by TradingView",
    note: "S&P 500 stocks grouped by sector. Tile size reflects market capitalisation; colour reflects price change. Not a global market heatmap.",
    config: {
      dataSource: "SPX",
      grouping: "sector",
      blockSize: "market_cap_basic",
      blockColor: "change",
      locale: "en",
      symbolUrl: "",
      colorTheme: "dark",
      hasTopBar: true,
      isDataSetEnabled: true,
      isZoomEnabled: true,
      hasSymbolTooltip: true,
    },
  },
  {
    id: "calendar",
    title: "ECONOMIC CALENDAR",
    script: "events",
    link: "https://www.tradingview.com/economic-calendar/",
    linkText: "Economic calendar by TradingView",
    note: "Upcoming releases and events. Dates, times, importance and filters are shown inside the TradingView calendar.",
    config: {
      colorTheme: "dark",
      isTransparent: false,
      locale: "en",
      importanceFilter: "-1,0,1",
    },
  },
];

function OverviewWidget({ definition }: { definition: WidgetDefinition }) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let disposed = false;
    let frame: HTMLIFrameElement | null = null;
    const ready = () => {
      if (!disposed) {
        clearTimeout(timeout);
        setStatus("ready");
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
        frame.title = `TradingView ${definition.title.toLowerCase()}`;
        frame.addEventListener("load", ready);
      }
    });
    observer.observe(container, { childList: true, subtree: true });
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src = `https://s3.tradingview.com/external-embedding/embed-widget-${definition.script}.js`;
    script.async = true;
    script.onerror = failed;
    script.textContent = JSON.stringify({
      width: "100%",
      height: "100%",
      ...definition.config,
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
  }, [definition, attempt]);
  return (
    <section
      className={`panel overview-${definition.id}`}
      data-overview-widget={definition.id}
    >
      <p className="note">{definition.note}</p>
      {status === "loading" && (
        <p className="widget-status" role="status">
          Loading {definition.title.toLowerCase()}…
        </p>
      )}
      {status === "unavailable" && (
        <div className="widget-status" role="status">
          This widget could not load. Open TradingView below, or{" "}
          <button
            aria-label={`Retry ${definition.title.toLowerCase()}`}
            onClick={() => {
              setStatus("loading");
              setAttempt((v) => v + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      <div className="overview-widget-frame">
        <div ref={host} className="tradingview-widget-container" />
      </div>
      <div className="tradingview-widget-copyright">
        <a href={definition.link} target="_blank" rel="noopener noreferrer">
          {definition.linkText} →
        </a>
      </div>
    </section>
  );
}

export function EconomicCalendar() {
  return <OverviewWidget definition={widgets[2]} />;
}

export function Overview({
  items,
  loaded,
  onOpenWatcher,
  onBrowse,
  onSelect,
  symbolEntry,
}: {
  symbolEntry: ReactNode;
  items: WatchItem[];
  loaded: boolean;
  onOpenWatcher: () => void;
  onBrowse: () => void;
  onSelect: (symbol: string) => void;
}) {
  const profile = useProfile();
  const shortcuts = (
    <section className="panel overview-shortcuts">
      <div className="dashboard-source">
        {items.length} STARRED / NOMI WATCHER
      </div>
      <p className="note">Select a favourite to open its chart in Watcher.</p>
      {symbolEntry}
      {!loaded ? (
        <p className="empty">Loading saved symbols…</p>
      ) : !items.length ? (
        <div className="empty">
          <b>No starred symbols yet.</b>
          <p>Add your first symbol to build a personal Watcher.</p>
          <button className="add-star" onClick={onBrowse}>
            Browse Screener to add favourites →
          </button>
        </div>
      ) : (
        <>
          <div className="shortcut-list">
            {items.slice(0, 8).map((item) => (
              <button
                key={item.symbol}
                data-shortcut={item.symbol}
                className="watcher-shortcut"
                onClick={() => onSelect(item.symbol)}
              >
                <span className="shortcut-star" aria-hidden="true">
                  ★
                </span>
                <span>
                  <strong>{item.symbol}</strong>
                  <small>{item.category}</small>
                </span>
                <span aria-hidden="true">→</span>
              </button>
            ))}
          </div>
          {items.length > 8 && (
            <p className="note">Showing 8 of {items.length} starred symbols.</p>
          )}
        </>
      )}
      <button className="panel-action" onClick={onOpenWatcher}>
        Open Nomi Watcher →
      </button>
      <p className="note">
        TradingView widgets do not add or remove Nomi stars. Quotes may be
        delayed. The bias uses separate public data.
      </p>
    </section>
  );
  return (
    <LocalCandles>
      <Pulse {...profile} />
      <Radar />
      <Dashboard
        panels={{
          policy: {
            title: "Central bank monitor",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Policy symbol={profile.symbol} />
              </>
            ),
          },
          risk: {
            title: "Rates and risk",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Risk symbol={profile.symbol} />
              </>
            ),
          },
          surprise: {
            title: "Economic surprise",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Surprise symbol={profile.symbol} />
              </>
            ),
          },
          brief: {
            title: "Daily Brief",
            summary: "Private Journal",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Brief symbol={profile.symbol} />
              </>
            ),
          },
          premiumPreview: {
            title: "Premium scenarios",
            summary: "Illustration only",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Preview symbol={profile.symbol} />
              </>
            ),
          },
          strength: {
            title: "Currency strength",
            summary: "Local MT5 candles",
            content: <Strength />,
          },
          regime: {
            title: "Market regime",
            summary: "Local MT5 candles",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Regime symbol={profile.symbol} />
              </>
            ),
          },
          drivers: {
            title: "Fundamental drivers",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Drivers symbol={profile.symbol} />
              </>
            ),
          },
          sentiment: {
            title: "News sentiment",
            content: (
              <>
                <ProfilePicker {...profile} />
                <Sentiment symbol={profile.symbol} />
              </>
            ),
          },
          stress: {
            title: "Financial stress",
            content: <StressPanel />,
          },
          positioning: {
            title: "CFTC positioning",
            content: <PositioningPanel />,
          },
          centralBanks: {
            title: "Central bank announcements",
            content: <NewsPanel kind="bank" />,
          },
          news: {
            title: "Market news",
            content: <NewsPanel kind="market" />,
          },
          macro: {
            title: "Macro indicators",
            content: <OfficialPanel kind="macro" />,
          },
          yield: {
            title: "Yield curve",
            content: <OfficialPanel kind="yield" />,
          },
          snapshot: {
            title: "Market snapshot",
            content: <OverviewWidget definition={widgets[0]} />,
          },
          heatmap: {
            title: "Sector heatmap",
            content: <OverviewWidget definition={widgets[1]} />,
          },
          calendar: {
            title: "Economic calendar",
            content: <EconomicCalendar />,
          },
          shortcuts: {
            title: "Watcher shortcuts",
            summary: `${items.length} starred symbols`,
            content: shortcuts,
          },
        }}
      />
    </LocalCandles>
  );
}
