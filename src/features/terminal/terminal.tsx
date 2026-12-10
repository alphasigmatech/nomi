"use client";
import { useEffect, useRef, useState } from "react";
import {
  categories,
  defaultWatchlist,
  instruments,
  type Category,
  type Direction,
} from "./demo-data";
import { MarketPanel, InstrumentDetail } from "./market-panels";
import { WorldClock } from "./world-clock";
const storageKey = "nomi-watchlist";
export default function Terminal() {
  const [saved, setSaved] = useState<string[]>(defaultWatchlist);
  const [view, setView] = useState<"screener" | "watcher">("screener");
  const [category, setCategory] = useState<Category | "All">("All");
  const [direction, setDirection] = useState<Direction | "All">("All");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("EURUSD");
  const [toast, setToast] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(
        localStorage.getItem(storageKey) ?? "null",
      );
      if (Array.isArray(parsed))
        setSaved([
          ...new Set(
            parsed.filter(
              (item): item is string =>
                typeof item === "string" &&
                instruments.some((d) => d.symbol === item),
            ),
          ),
        ]);
    } catch {
      /* Keep defaults when storage is unavailable. */
    }
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 1800);
    return () => clearTimeout(timer);
  }, [toast]);
  function changeView(next: "screener" | "watcher") {
    setView(next);
    setCategory("All");
    setDirection("All");
    setQuery("");
  }
  function toggleSaved(symbol: string) {
    const added = !saved.includes(symbol);
    const next = added
      ? [...saved, symbol]
      : saved.filter((item) => item !== symbol);
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* The watchlist remains usable in memory. */
    }
    setToast(`${symbol} ${added ? "added to" : "removed from"} Watcher`);
  }
  function openMembership() {
    dialog.current?.showModal();
  }
  const search = query.toLowerCase().trim();
  const rows = instruments.filter(
    (d) =>
      (view !== "watcher" || saved.includes(d.symbol)) &&
      (category === "All" || d.category === category) &&
      (direction === "All" || d.trend === direction) &&
      (d.symbol.toLowerCase().includes(search) ||
        d.name.toLowerCase().includes(search)),
  );
  const current =
    rows.find((d) => d.symbol === selected) ??
    rows[0] ??
    instruments.find((d) => d.symbol === selected) ??
    instruments[0];
  return (
    <>
      <header>
        <a
          href="#"
          className="brand"
          onClick={(event) => {
            event.preventDefault();
            changeView("screener");
          }}
        >
          NOMI<span> / TERMINAL</span>
        </a>
        <span className="version">v0.3 · NEXT.JS</span>
        <div className="demo">
          <i></i> SAMPLE DATA
        </div>
        <label className="search">
          <span>⌕</span>
          <input
            id="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ticker or market…"
            aria-label="Search symbol or name"
          />
        </label>
        <button id="member" onClick={openMembership}>
          Membership
        </button>
        <button id="research" onClick={openMembership} className="pro-button">
          Research <span>PRO</span>
        </button>
      </header>
      <div className="toolbar">
        <nav>
          <button
            className={`nav ${view === "screener" ? "active" : ""}`}
            data-view="screener"
            onClick={() => changeView("screener")}
          >
            Screener
          </button>
          <button
            className={`nav ${view === "watcher" ? "active" : ""}`}
            data-view="watcher"
            onClick={() => changeView("watcher")}
          >
            Watcher <small id="saved-count">{saved.length}</small>
          </button>
        </nav>
        <div id="tabs" className="tabs" aria-label="Category filter">
          {(["All", ...categories] as const).map((item) => (
            <button
              key={item}
              className={`tab ${category === item ? "active" : ""}`}
              data-category={item}
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item === "All" ? "All markets" : item}
            </button>
          ))}
        </div>
        <select
          id="direction"
          value={direction}
          onChange={(event) =>
            setDirection(event.target.value as Direction | "All")
          }
          aria-label="Filter direction"
        >
          <option value="All">All directions</option>
          <option>Bullish</option>
          <option>Neutral</option>
          <option>Bearish</option>
        </select>
        <span className="timeframe">
          TIMEFRAME <b>1D</b>
        </span>
      </div>
      <div className="statusline">
        <span>
          <strong id="title">
            {view === "watcher" ? "PERSONAL WATCHER" : "MARKET SCREENER"}
          </strong>{" "}
          <span id="result-count">{rows.length} instruments</span>
        </span>
        <span id="subtitle">
          {view === "watcher"
            ? "Saved in this browser · grouped by category"
            : "Public direction · four-category demo universe"}
        </span>
        <span className="snapshot">SNAPSHOT 10 DEC 2026 / 08:00 UTC</span>
      </div>
      <main className="terminal">
        <aside className="utility-column">
          <WorldClock />
          <section className="panel">
            <h2>
              WATCHER <span className="hint">LOCAL</span>
            </h2>
            <div id="watcher-summary">
              {categories.map((item) => (
                <div key={item} className="watcher-count">
                  <span>{item}</span>
                  <b>
                    {
                      instruments.filter(
                        (d) => d.category === item && saved.includes(d.symbol),
                      ).length
                    }
                  </b>
                </div>
              ))}
            </div>
            <button
              className="panel-action"
              data-view="watcher"
              onClick={() => changeView("watcher")}
            >
              Open saved instruments →
            </button>
          </section>
          <section className="panel">
            <h2>
              DATA STATUS <span className="amber">DEMO</span>
            </h2>
            <div className="metadata">
              <div>
                <span>Provider</span>
                <b>[DATA_PROVIDER]</b>
              </div>
              <div>
                <span>Launch market</span>
                <b>[LAUNCH_MARKET]</b>
              </div>
              <div>
                <span>Feed</span>
                <b className="amber">NOT CONNECTED</b>
              </div>
              <div>
                <span>Chart</span>
                <b>TRADINGVIEW WIDGET</b>
              </div>
            </div>
            <p className="note">
              Screener quotes and direction are fabricated. The instrument
              monitor uses a separate TradingView chart feed.
            </p>
          </section>
        </aside>
        <div
          id="results"
          className={`market-grid ${category !== "All" ? "filtered" : ""}`}
        >
          {!rows.length ? (
            <div className="empty panel">
              <b>No instruments here yet.</b>
              {view === "watcher" && !saved.length
                ? "Save a ticker with the star in Screener to build your watcher."
                : "Try another category, direction or search term."}
            </div>
          ) : (
            categories.map((item) => {
              const group = rows.filter((d) => d.category === item);
              return group.length ? (
                <MarketPanel
                  key={item}
                  category={item}
                  rows={group}
                  saved={saved}
                  selected={current.symbol}
                  watcher={view === "watcher"}
                  onToggle={toggleSaved}
                  onSelect={setSelected}
                />
              ) : null;
            })
          )}
        </div>
        <aside className="detail-column">
          <section className="panel">
            <h2>
              INSTRUMENT MONITOR <span className="hint">TRADINGVIEW</span>
            </h2>
            <InstrumentDetail instrument={current} />
          </section>
          <section className="panel premium-card">
            <h2>
              RESEARCH ACCESS <span className="pro">PRO</span>
            </h2>
            <div className="premium-body">
              <div className="locked-label">[ LOCKED ]</div>
              <h3>
                Signals. Mapping.
                <br />
                Deeper analysis.
              </h3>
              <p>Complete both requirements to access premium research.</p>
              <div className="requirement">
                <span>01 / IB REGISTRATION</span>
                <b>NOT VERIFIED</b>
              </div>
              <div className="requirement">
                <span>02 / SUBSCRIPTION</span>
                <b>INACTIVE</b>
              </div>
              <button id="unlock" onClick={openMembership}>
                View requirements →
              </button>
              <small>Broker and pricing to be confirmed.</small>
            </div>
          </section>
          <section className="panel">
            <h2>READING THE TERMINAL</h2>
            <p className="note">
              <span className="up">BULLISH</span> /{" "}
              <span className="neutral">NEUTRAL</span> /{" "}
              <span className="down">BEARISH</span>
              <br />
              <br />
              Direction is public context, not an entry signal. Daily change and
              direction are separate measures.
            </p>
            <button
              id="access"
              onClick={openMembership}
              className="panel-action"
            >
              Membership details →
            </button>
          </section>
        </aside>
      </main>
      <footer>
        <span>
          <i></i> NOMI WORKSPACE <b id="breadcrumb">{view}</b>
        </span>
        <span>
          Sample screener · TradingView charts · No trading recommendations
        </span>
        <span>
          LOCAL WATCHLIST / <span id="footer-count">{saved.length}</span> SAVED
        </span>
      </footer>
      <dialog id="membership" ref={dialog} aria-labelledby="membership-title">
        <button
          className="close"
          onClick={() => dialog.current?.close()}
          aria-label="Close membership dialog"
        >
          ×
        </button>
        <div className="eyebrow">MEMBERSHIP</div>
        <h2 id="membership-title">Two steps. Deeper insight.</h2>
        <p>
          Premium signals, mapping and analysis require both verified
          introducing-broker registration and an active subscription.
        </p>
        <div className="modal-step">
          <b>01 · Verify IB registration</b>
          <p>
            Register with [BROKER_NAME] through [IB_PROGRAM]. Verification is
            completed using [BROKER_VERIFICATION_METHOD].
          </p>
          <span>Not submitted · demo</span>
        </div>
        <div className="modal-step">
          <b>02 · Activate your subscription</b>
          <p>
            After approval, subscribe at [SUBSCRIPTION_PRICE] /
            [BILLING_CURRENCY].
          </p>
          <span>Inactive · demo</span>
        </div>
        <p className="muted">
          This prototype does not collect broker references or take payments.
          Public screening and saved demo watchlists remain available.
        </p>
        <button
          className="primary close-action"
          onClick={() => dialog.current?.close()}
        >
          Back to workspace
        </button>
      </dialog>
      <div
        id="toast"
        className={toast ? "show" : ""}
        role="status"
        aria-live="polite"
      >
        {toast}
      </div>
    </>
  );
}
