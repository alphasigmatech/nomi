"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  categories,
  legacySymbols,
  parseWatchlist,
  validSymbol,
  knownSymbol,
  watcherKey,
  type Category,
  type WatchItem,
} from "./watcher-model";
import { TradingViewChart } from "./tradingview-chart";
import { WorldClock } from "./world-clock";
import { Screener } from "./screener";
import { Overview } from "./overview";
import { SymbolEntry } from "./symbol-entry";

export default function Terminal() {
  const [view, setView] = useState<"overview" | "screener" | "watcher">(
    "overview",
  );
  const [category, setCategory] = useState<Category>("Forex");
  const [items, setItems] = useState<WatchItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [entry, setEntry] = useState("");
  const [entryCategory, setEntryCategory] = useState<Category>("Forex");
  const [filter, setFilter] = useState("");
  const [watchCategory, setWatchCategory] = useState<Category | "All">("All");
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(watcherKey);
      if (stored !== null) {
        setItems(parseWatchlist(JSON.parse(stored)));
      } else {
        const legacy: unknown = JSON.parse(
          localStorage.getItem("nomi-watchlist") ?? "null",
        );
        const migrated = parseWatchlist(
          Array.isArray(legacy)
            ? legacy
                .filter((s): s is string => typeof s === "string")
                .map((s) => legacySymbols[s])
                .filter(Boolean)
            : [],
        );
        setItems(migrated);
        localStorage.setItem(watcherKey, JSON.stringify(migrated));
      }
    } catch {
      setStorageNotice(
        "Browser storage is unavailable or invalid. New changes will remain in this session unless saving succeeds.",
      );
    }
    setLoaded(true);
  }, []);
  function save(next: WatchItem[]) {
    setItems(next);
    try {
      localStorage.setItem(watcherKey, JSON.stringify(next));
      setStorageNotice("");
    } catch {
      setStorageNotice(
        "Could not save to browser storage. Changes are available in this session only.",
      );
    }
  }
  function add(event: FormEvent) {
    event.preventDefault();
    const match = knownSymbol(entry);
    const symbol = match?.symbol ?? entry.trim().toUpperCase();
    if (!validSymbol(symbol)) {
      setNotice(
        "Use an exchange-qualified symbol, for example NASDAQ:AAPL, FX:EURUSD or COINBASE:BTCUSD.",
      );
      return;
    }
    if (items.some((item) => item.symbol === symbol)) {
      setNotice(`${symbol} is already starred.`);
      setSelected(symbol);
      return;
    }
    save([...items, { symbol, category: match?.category ?? entryCategory }]);
    setSelected(symbol);
    setWatchCategory("All");
    setFilter("");
    setEntry("");
    setNotice(
      `${symbol} added and starred. TradingView will confirm chart availability.`,
    );
  }
  function updateEntry(value: string) {
    setEntry(value);
    setNotice("");
    const match = knownSymbol(value);
    if (match) setEntryCategory(match.category);
  }
  function remove(symbol: string) {
    save(items.filter((item) => item.symbol !== symbol));
    if (selected === symbol) setSelected(null);
    setNotice(`${symbol} unstarred and removed from Watcher.`);
  }
  const visible = items.filter(
    (item) =>
      (watchCategory === "All" || item.category === watchCategory) &&
      item.symbol.toLowerCase().includes(filter.toLowerCase().trim()),
  );
  const openMembership = () => dialog.current?.showModal();
  const symbolEntry = (
    <SymbolEntry
      symbol={entry}
      category={entryCategory}
      loaded={loaded}
      notice={notice}
      storageNotice={storageNotice}
      onSymbolChange={updateEntry}
      onCategoryChange={setEntryCategory}
      onSubmit={add}
    />
  );
  return (
    <>
      <header>
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            setView("overview");
          }}
        >
          NOMI<span> / TERMINAL</span>
        </a>
        <span className="version">v0.5 · WIDGET PROTOTYPE</span>
        <div className="demo">
          <i /> TRADINGVIEW FEEDS
        </div>
        <WorldClock />
        <button id="member" onClick={openMembership}>
          Membership
        </button>
        <button id="research" className="pro-button" onClick={openMembership}>
          Research <span>PRO</span>
        </button>
      </header>
      <div className="toolbar">
        <nav aria-label="Workspace views">
          <button
            className={`nav ${view === "overview" ? "active" : ""}`}
            data-view="overview"
            onClick={() => setView("overview")}
          >
            Overview
          </button>
          <button
            className={`nav ${view === "screener" ? "active" : ""}`}
            data-view="screener"
            onClick={() => setView("screener")}
          >
            Screener
          </button>
          <button
            className={`nav ${view === "watcher" ? "active" : ""}`}
            data-view="watcher"
            onClick={() => setView("watcher")}
          >
            Watcher <small id="saved-count">{items.length}</small>
          </button>
        </nav>
        {view === "screener" ? (
          <div className="tabs" aria-label="Screener categories">
            {categories.map((c) => (
              <button
                key={c}
                className={`tab ${category === c ? "active" : ""}`}
                data-category={c}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        ) : (
          <span className="muted">
            {view === "overview"
              ? "MARKET CONTEXT · YOUR WATCHER"
              : "YOUR STARRED SYMBOLS · SAVED IN THIS BROWSER"}
          </span>
        )}
      </div>
      <div className="statusline">
        <strong>
          {view === "overview"
            ? "MARKET OVERVIEW"
            : view === "screener"
              ? "TRADINGVIEW MARKET EXPLORER"
              : "NOMI WATCHER"}
        </strong>
        <span>
          {view === "overview"
            ? "Snapshot · Sectors · Events · Starred symbols"
            : view === "screener"
              ? "Embedded market data · independent of Nomi Watcher"
              : `${items.length} starred symbols · no automatic imports`}
        </span>
        <span>PROTOTYPE / LICENSING APPLICATION</span>
      </div>
      <main
        className={`terminal explorer-layout ${view === "watcher" ? "watcher-layout" : view === "screener" ? "screener-layout" : "dashboard-layout"}`}
      >
        <aside className="utility-column">
          <section className="panel">
            <h2>
              NOMI WATCHER <span className="hint">LOCAL</span>
            </h2>
            {categories.map((c) => (
              <div className="watcher-count" key={c}>
                <span>{c}</span>
                <b>{items.filter((item) => item.category === c).length}</b>
              </div>
            ))}
            <button className="panel-action" onClick={() => setView("watcher")}>
              Add & star a symbol →
            </button>
          </section>
          <section className="panel">
            <h2>DATA & ACCESS</h2>
            <p className="note">
              Market tables and charts are hosted by TradingView. Nomi does not
              extract their prices or sync their watchlists.
            </p>
            <p className="note">
              Advanced Charts licence application planned. No licence approval
              or broker affiliation is implied.
            </p>
            <p className="note">
              Member accounts, broker verification and billing are planned.
              Watcher currently saves on this browser only.
            </p>
          </section>
        </aside>
        <div className="workspace-content">
          {view === "overview" ? (
            <Overview
              items={items}
              symbolEntry={symbolEntry}
              loaded={loaded}
              onOpenWatcher={() => setView("watcher")}
              onSelect={(symbol) => {
                setSelected(symbol);
                setWatchCategory("All");
                setFilter("");
                setView("watcher");
              }}
            />
          ) : view === "screener" ? (
            <Screener
              category={category}
              items={items}
              loaded={loaded}
              onToggleStar={(item) => {
                if (items.some((existing) => existing.symbol === item.symbol)) {
                  remove(item.symbol);
                } else {
                  save([...items, item]);
                  setNotice(`${item.symbol} added and starred.`);
                }
              }}
              onOpenChart={(symbol) => {
                setSelected(symbol);
                setWatchCategory("All");
                setFilter("");
                setView("watcher");
              }}
            />
          ) : (
            <>
              <section className="panel">
                <h2>
                  STARRED WATCHER <span className="hint">MANUAL SYMBOLS</span>
                </h2>
                <p className="note">
                  Add a TradingView symbol and choose its category. Only starred
                  symbols appear here. Unstarring removes it. Symbols are not
                  verified until you open their TradingView chart.
                </p>
                {symbolEntry}
                <div className="watcher-filters">
                  <label>
                    Find starred symbols
                    <input
                      aria-label="Find starred symbols"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      placeholder="Search your Watcher"
                    />
                  </label>
                  <label>
                    Category
                    <select
                      aria-label="Filter Watcher category"
                      value={watchCategory}
                      onChange={(e) =>
                        setWatchCategory(e.target.value as Category | "All")
                      }
                    >
                      <option>All</option>
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
                {!loaded ? (
                  <p className="empty">Loading your Watcher…</p>
                ) : !visible.length ? (
                  <div className="empty">
                    <b>
                      {items.length
                        ? "No matching starred symbols."
                        : "Your Watcher is empty."}
                    </b>
                    {items.length
                      ? "Change your search or category filter."
                      : "Add and star your first symbol above."}
                  </div>
                ) : (
                  categories.map((c) => {
                    const group = visible.filter((item) => item.category === c);
                    return group.length ? (
                      <section key={c} className="watcher-group">
                        <h3>
                          {c} <span>{group.length} STARRED</span>
                        </h3>
                        {group.map((item) => (
                          <div
                            key={item.symbol}
                            className={`watcher-row ${selected === item.symbol ? "selected" : ""}`}
                          >
                            <button
                              className="star saved"
                              aria-label={`Unstar ${item.symbol}`}
                              aria-pressed="true"
                              onClick={() => remove(item.symbol)}
                            >
                              ★
                            </button>
                            <button
                              className="watcher-symbol"
                              data-symbol={item.symbol}
                              onClick={() => setSelected(item.symbol)}
                            >
                              <strong>{item.symbol}</strong>
                              <small>Open TradingView chart →</small>
                            </button>
                            <span className="muted">{item.category}</span>
                          </div>
                        ))}
                      </section>
                    ) : null;
                  })
                )}
              </section>
              <section className="panel premium-card">
                <h2>
                  PREMIUM RESEARCH <span className="pro">PRO</span>
                </h2>
                <div className="premium-body">
                  <h3>
                    Signals. Mapping.
                    <br />
                    Deeper analysis.
                  </h3>
                  <p>
                    Both verified introducing-broker registration and an active
                    subscription will be required.
                  </p>
                  <button id="unlock" onClick={openMembership}>
                    View requirements →
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
        {view === "watcher" && (
          <aside className="detail-column" aria-label="Watcher chart display">
            <section className="panel">
              <h2>
                INSTRUMENT MONITOR <span className="hint">TRADINGVIEW</span>
              </h2>
              {selected ? (
                <div id="detail">
                  <h2>{selected}</h2>
                  <TradingViewChart symbol={selected} />
                </div>
              ) : (
                <p className="empty">
                  Select a starred symbol to open its chart.
                </p>
              )}
            </section>
          </aside>
        )}
      </main>
      <footer>
        <span>NOMI / COMMUNITY WORKSPACE</span>
        <span>Data supplied in TradingView embeds · May be delayed</span>
        <span>{items.length} STARRED / LOCAL BROWSER</span>
      </footer>
      <dialog ref={dialog} id="membership" aria-labelledby="membership-title">
        <button
          className="close"
          aria-label="Close membership dialog"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        <div className="eyebrow">MEMBERSHIP / PLANNED</div>
        <h2 id="membership-title">Two steps. Deeper insight.</h2>
        <p>
          Premium signals, mapping and analysis require both verified
          introducing-broker registration and an active subscription.
        </p>
        <div className="modal-step">
          <b>01 · Verify IB registration</b>
          <p>[BROKER_NAME] / [IB_PROGRAM] / [BROKER_VERIFICATION_METHOD]</p>
          <span>Not submitted · prototype</span>
        </div>
        <div className="modal-step">
          <b>02 · Activate subscription</b>
          <p>[SUBSCRIPTION_PRICE] / [BILLING_CURRENCY]</p>
          <span>Inactive · prototype</span>
        </div>
        <p>
          No payments or broker details are collected. TradingView licence
          approval is pending application.
        </p>
        <button className="primary" onClick={() => dialog.current?.close()}>
          Back to workspace
        </button>
      </dialog>
    </>
  );
}
