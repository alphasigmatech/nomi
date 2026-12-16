"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { categories, type Category, type WatchItem } from "./watcher-model";

import { WatchQuoteCells, type WatchQuote } from "./watch-quote";
import { useMember } from "../member/member-provider";

type Instrument = { name: string; symbol: string };
export const instruments: Record<Category, Instrument[]> = {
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
  quote,
  compact = false,
  selected = false,
  reorderHandle,
}: {
  instrument: Instrument;
  category: Category;
  starred: boolean;
  compact?: boolean;
  quote?: WatchQuote;
  selected?: boolean;
  reorderHandle?: ReactNode;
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
  }, [instrument.symbol, instrument.name, attempt, compact]);
  const [, ticker] = instrument.symbol.split(":");
  return (
    <article
      className={`market-card${selected ? " selected" : ""}`}
      data-market-symbol={instrument.symbol}
    >
      <button
        className="market-card-open"
        title={
          compact ? instrument.symbol + " · " + instrument.name : undefined
        }
        data-symbol={instrument.symbol}
        aria-current={selected ? "true" : undefined}
        aria-label={`Open ${instrument.symbol} chart`}
        onClick={() => onOpenChart(instrument.symbol)}
      />
      <div className={compact ? "watch-row" : "market-card-heading"}>
        {reorderHandle}
        {compact ? (
          <>
            <b title={instrument.symbol}>{ticker}</b>
            <WatchQuoteCells quote={quote} />
          </>
        ) : (
          <>
            <h3 title={instrument.name}>{instrument.name}</h3>
            <span>1D</span>
          </>
        )}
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
      {!compact && (
        <div className="market-card-chart">
          <div ref={host} className="tradingview-widget-container" />
        </div>
      )}
      {!compact && status !== "ready" && (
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
  query = "",
  requestedSymbol = "",
  ...actions
}: {
  category: Category;
  query?: string;
  requestedSymbol?: string;
} & MarketCardActions) {
  const catalogue = categories.flatMap((group) =>
    instruments[group].map((instrument) => ({
      ...instrument,
      category: group,
    })),
  );
  for (const item of items) {
    if (!catalogue.some((instrument) => instrument.symbol === item.symbol))
      catalogue.push({ ...item, name: item.symbol });
  }
  const requested =
    requestedSymbol &&
    !catalogue.some((instrument) => instrument.symbol === requestedSymbol);
  if (requested)
    catalogue.push({
      symbol: requestedSymbol,
      name: requestedSymbol,
      category,
    });
  const search = query.trim().toLowerCase();
  const matches = catalogue.filter((instrument) =>
    search
      ? `${instrument.name} ${instrument.symbol}`.toLowerCase().includes(search)
      : instrument.category === category,
  );
  return (
    <>
      <p className="note">
        {search
          ? `${matches.length} matching cards across categories`
          : `Selected ${category.toLowerCase()} instruments`}{" "}
        · 1-day charts. Quotes and changes are supplied by TradingView and may
        be delayed or unavailable. Full screener has broader coverage; its
        results cannot be imported into cards through the current embed.
      </p>
      {requested && (
        <p className="note">
          Requested symbol · category: {category}. This symbol has not been
          verified. If the widget cannot display it, check the exchange and
          ticker in Full screener.
        </p>
      )}
      {matches.length ? (
        <div className="market-card-grid">
          {matches.map((instrument) => (
            <MarketCard
              key={instrument.symbol}
              instrument={instrument}
              category={instrument.category}
              starred={items.some((item) => item.symbol === instrument.symbol)}
              {...actions}
            />
          ))}
        </div>
      ) : (
        <p className="empty" role="status">
          No matching cards. Find the instrument in Full screener, then enter
          its exchange-qualified symbol here and choose Show card. Select the
          appropriate category first.
        </p>
      )}
      <p className="note">
        Cards include selected instruments and your starred symbols, not the
        complete TradingView catalogue. Star a card to keep it in Watcher; click
        it to open its chart.
      </p>
    </>
  );
}

export function WatcherCards({
  items,
  selected,
  onReorder,
  compact,
  quotes,
  ...actions
}: MarketCardActions & {
  compact: boolean;
  quotes?: ReadonlyMap<string, WatchQuote>;
  selected: string | null;
  onReorder: (source: string, target: string) => void;
}) {
  const member = useMember();
  const categoryOrder = member.preferences.categoryOrder;
  const setCategoryOrder = member.setCategoryOrder;
  const visibleCategories = categoryOrder.filter((category) =>
    items.some((item) => item.category === category),
  );
  const moveCategory = (source: Category, destination: Category) => {
    if (source === destination) return;
    const next = [...categoryOrder];
    const from = next.indexOf(source),
      to = next.indexOf(destination);
    next.splice(from, 1);
    next.splice(to, 0, source);
    setCategoryOrder(next);
    setAnnouncement(`${source} category moved.`);
  };
  const [target, setTarget] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const dropTarget = useRef<string | null>(null);
  const activePointer = useRef<number | null>(null);
  const finish = () => {
    activePointer.current = null;
    dropTarget.current = null;
    setTarget(null);
    setDragging(null);
  };
  const move = (source: string, destination: string) => {
    onReorder(source, destination);
    setAnnouncement(`${source} moved.`);
  };
  return (
    <>
      {compact && (
        <div className="watch-row watch-columns">
          <span />
          <span>Symbol</span>
          <span title="Intraday prices">Trend</span>
          <span title="Latest available price">Last</span>
          <span title="Change from previous close">Chg %</span>
        </div>
      )}
      <span className="watcher-order-status" role="status">
        {announcement}
      </span>
      <div
        className="market-card-grid watcher-card-grid"
        data-dragging={dragging || undefined}
      >
        {categoryOrder.flatMap((category) => {
          const group = items.filter((item) => item.category === category);
          if (!group.length) return [];
          return [
            <h3
              className={`watcher-category-divider${target === category ? " category-drop-target" : ""}`}
              key={category}
              data-reorder-category={category}
            >
              <button
                type="button"
                className="watcher-drag-handle"
                aria-label={`Reorder ${category} category`}
                title="Drag category; use up/down arrows"
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  event.currentTarget.focus();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  activePointer.current = event.pointerId;
                  setDragging(category);
                }}
                onPointerMove={(event) => {
                  if (
                    activePointer.current !== event.pointerId ||
                    !event.currentTarget.hasPointerCapture(event.pointerId)
                  )
                    return;
                  const scroll = event.currentTarget.closest(
                    ".watcher-favourites-content",
                  );
                  if (scroll) {
                    const box = scroll.getBoundingClientRect();
                    if (event.clientY < box.top + 40) scroll.scrollBy(0, -20);
                    else if (event.clientY > box.bottom - 40)
                      scroll.scrollBy(0, 20);
                  }
                  const destination = document
                    .elementFromPoint(event.clientX, event.clientY)
                    ?.closest<HTMLElement>("[data-reorder-category]")
                    ?.dataset.reorderCategory;
                  const valid =
                    visibleCategories.find(
                      (value) => value === destination && value !== category,
                    ) ?? null;
                  dropTarget.current = valid;
                  setTarget(valid);
                }}
                onPointerUp={(event) => {
                  if (
                    activePointer.current !== event.pointerId ||
                    !event.currentTarget.hasPointerCapture(event.pointerId)
                  )
                    return;
                  const destination = visibleCategories.find(
                    (value) => value === dropTarget.current,
                  );
                  event.currentTarget.releasePointerCapture(event.pointerId);
                  finish();
                  if (destination) moveCategory(category, destination);
                }}
                onPointerCancel={finish}
                onLostPointerCapture={finish}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    finish();
                    return;
                  }
                  const direction =
                    event.key === "ArrowUp" || event.key === "ArrowLeft"
                      ? -1
                      : event.key === "ArrowDown" || event.key === "ArrowRight"
                        ? 1
                        : 0;
                  if (!direction) return;
                  event.preventDefault();
                  const destination =
                    visibleCategories[
                      visibleCategories.indexOf(category) + direction
                    ];
                  if (destination) moveCategory(category, destination);
                }}
              >
                ⋮⋮
              </button>
              {category}
              <span>{group.length}</span>
            </h3>,
            ...group.map((item, index) => (
              <div
                className={`watcher-card-slot${target === item.symbol ? " drop-target" : ""}`}
                key={item.symbol}
                data-reorder-symbol={item.symbol}
                data-reorder-category={category}
              >
                <MarketCard
                  key={compact ? "list" : "card"}
                  compact={compact}
                  quote={quotes?.get(item.symbol)}
                  instrument={
                    instruments[item.category].find(
                      (instrument) => instrument.symbol === item.symbol,
                    ) ?? { symbol: item.symbol, name: item.symbol }
                  }
                  category={item.category}
                  starred={true}
                  selected={selected === item.symbol}
                  {...actions}
                  reorderHandle={
                    <button
                      type="button"
                      className="watcher-drag-handle"
                      aria-label={`Reorder ${item.symbol}`}
                      title="Drag to reorder; use arrow keys"
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.preventDefault();
                        event.currentTarget.focus();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        activePointer.current = event.pointerId;
                        setDragging(item.symbol);
                      }}
                      onPointerMove={(event) => {
                        if (
                          activePointer.current !== event.pointerId ||
                          !event.currentTarget.hasPointerCapture(
                            event.pointerId,
                          )
                        )
                          return;
                        const scroll = event.currentTarget.closest(
                          ".watcher-favourites-content",
                        );
                        if (scroll) {
                          const box = scroll.getBoundingClientRect();
                          if (event.clientY < box.top + 40)
                            scroll.scrollBy(0, -20);
                          else if (event.clientY > box.bottom - 40)
                            scroll.scrollBy(0, 20);
                        }
                        const symbol = document
                          .elementFromPoint(event.clientX, event.clientY)
                          ?.closest<HTMLElement>("[data-reorder-symbol]")
                          ?.dataset.reorderSymbol;
                        const valid =
                          group.some(
                            (candidate) => candidate.symbol === symbol,
                          ) && symbol !== item.symbol
                            ? symbol!
                            : null;
                        dropTarget.current = valid;
                        setTarget(valid);
                      }}
                      onPointerUp={(event) => {
                        if (
                          activePointer.current !== event.pointerId ||
                          !event.currentTarget.hasPointerCapture(
                            event.pointerId,
                          )
                        )
                          return;
                        const destination = dropTarget.current;
                        event.currentTarget.releasePointerCapture(
                          event.pointerId,
                        );
                        finish();
                        if (destination) move(item.symbol, destination);
                      }}
                      onPointerCancel={finish}
                      onLostPointerCapture={finish}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          finish();
                          return;
                        }
                        const direction = ["ArrowLeft", "ArrowUp"].includes(
                          event.key,
                        )
                          ? -1
                          : ["ArrowRight", "ArrowDown"].includes(event.key)
                            ? 1
                            : 0;
                        if (!direction) return;
                        event.preventDefault();
                        const destination = group[index + direction];
                        if (destination) move(item.symbol, destination.symbol);
                      }}
                    >
                      ⋮⋮
                    </button>
                  }
                />
              </div>
            )),
          ];
        })}
      </div>
      {compact && !quotes && (
        <p className="watch-feed-note">
          — No list feed connected. See Cards for prices.
        </p>
      )}
    </>
  );
}
