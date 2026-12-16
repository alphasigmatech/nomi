"use client";
import { type MarketView } from "../navigation";
import { TerminalHeader } from "../terminal-header";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  categories,
  reorderWatchlist,
  validSymbol,
  knownSymbol,
  type Category,
  type WatchItem,
} from "./watcher-model";
import { ChartWorkspace } from "./chart-workspace";

import { Screener } from "./screener";
import { useWatcherSizing, WatcherResizeHandle } from "./watcher-sizing";
import { WatcherTools } from "./watcher-tools";
import { WatcherCards } from "./market-cards";
import { DashboardSources } from "./data-status";
import { Overview } from "./overview";
import { SymbolEntry } from "./symbol-entry";
import { useMember } from "../member/member-provider";

export default function Terminal() {
  const { size, setSize, reset } = useWatcherSizing();
  const [view, showView] = useState<MarketView>("overview");
  useEffect(() => {
    function restore() {
      const value = new URLSearchParams(window.location.search).get("view");
      showView(
        value === "screener" || value === "watcher" ? value : "overview",
      );
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function setView(next: MarketView) {
    if (view === next) return;
    window.history.pushState(
      null,
      "",
      next === "overview" ? "/overview" : "/overview?view=" + next,
    );
    showView(next);
  }
  const [category, setCategory] = useState<Category>("Forex");
  const member = useMember();
  const items = member.preferences.items;
  const loaded = member.ready;
  const save = member.setItems;
  const storageNotice = member.error;
  const [entry, setEntry] = useState("");
  const [entryCategory, setEntryCategory] = useState<Category>("Forex");
  const [filter, setFilter] = useState("");
  const [watchCategory, setWatchCategory] = useState<Category | "All">("All");
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const addPicker = useRef<((query: string) => void) | null>(null);
  const [compact, setCompact] = useState(true);
  useEffect(() => {
    try {
      setCompact(localStorage.getItem("nomi-watch-view") !== "cards");
    } catch {
      /* Optional preference. */
    }
  }, []);
  function changeView(list: boolean) {
    setCompact(list);
    try {
      localStorage.setItem("nomi-watch-view", list ? "list" : "cards");
    } catch {
      /* Session only. */
    }
  }
  const [minimized, setMinimized] = useState(false);
  useEffect(() => {
    try {
      setMinimized(localStorage.getItem("nomi-favourites-minimized") === "1");
    } catch {
      /* Storage is optional. */
    }
  }, []);
  function toggleFavourites() {
    setMinimized(!minimized);
    try {
      localStorage.setItem("nomi-favourites-minimized", minimized ? "0" : "1");
    } catch {
      /* Keep the current session usable. */
    }
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setSelected(null);
  }, [member.user?.id]);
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
  const activeSymbol =
    selected ??
    items.find((item) => item.symbol.split(":")[1] === "XAUUSD")?.symbol ??
    items[0]?.symbol ??
    "OANDA:XAUUSD";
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
      <TerminalHeader view={view} onView={setView} />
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
              : "WATCHER  /  CHART WORKSPACE"}
          </span>
        )}
      </div>
      {view !== "watcher" && (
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
          <span>PREVIEW · DATA MAY BE DELAYED</span>
        </div>
      )}
      <main
        style={
          {
            "--watcher-split": `${size.split + 25}%`,
            "--watcher-list-height": `${size.listHeight}px`,
            "--watcher-chart-height": `${size.chartHeight}px`,
          } as CSSProperties
        }
        className={`terminal explorer-layout ${view === "watcher" ? "watcher-layout" : view === "screener" ? "screener-layout" : "dashboard-layout"}`}
      >
        <aside className="utility-column">
          <section className="panel">
            <h2>
              NOMI WATCHER{" "}
              <span className="hint">{member.user ? "CLOUD" : "LOCAL"}</span>
            </h2>
            {categories.map((c) => (
              <div className="watcher-count" key={c}>
                <span>{c}</span>
                <b>{items.filter((item) => item.category === c).length}</b>
              </div>
            ))}
            <button className="panel-action" onClick={() => setView("watcher")}>
              View favourites →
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
              Sign in to sync your Watcher across devices. Premium research
              requires both an active subscription and verified IB registration.
            </p>
          </section>
        </aside>
        {view === "watcher" && (
          <aside className="detail-column" aria-label="Watcher chart display">
            <section className="panel watcher-monitor">
              <ChartWorkspace
                addPicker={addPicker}
                key={member.user?.id ?? "guest"}
                owner={member.user?.id ?? "guest"}
                symbol={activeSymbol}
                items={items}
                select={setSelected}
                loaded={loaded}
                toggle={({ symbol, category }) => {
                  if (items.some((i) => i.symbol === symbol)) remove(symbol);
                  else {
                    save([...items, { symbol, category }]);
                    setFilter("");
                    setWatchCategory("All");
                  }
                }}
              />
              <WatcherResizeHandle
                axis="height"
                label="Resize chart height"
                value={size.chartHeight}
                min={420}
                max={1600}
                onChange={(chartHeight) =>
                  setSize((old) => ({ ...old, chartHeight }))
                }
              />
            </section>
          </aside>
        )}
        <div className="workspace-content">
          {view === "overview" ? (
            <DashboardSources>
              <Overview
                items={items}
                symbolEntry={symbolEntry}
                loaded={loaded}
                onOpenWatcher={() => setView("watcher")}
                onBrowse={() => setView("screener")}
                onSelect={(symbol) => {
                  setSelected(symbol);
                  setWatchCategory("All");
                  setFilter("");
                  setView("watcher");
                }}
              />
            </DashboardSources>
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
              <section
                className="panel watcher-favourites"
                data-minimized={minimized}
                data-compact={compact}
              >
                <h2>
                  <button
                    className="favourites-toggle"
                    aria-expanded={!minimized}
                    aria-controls="favourite-cards"
                    onClick={toggleFavourites}
                    aria-label={
                      minimized ? "Expand favourites" : "Minimize favourites"
                    }
                  >
                    <span aria-hidden="true">{minimized ? "+" : "−"}</span>{" "}
                    WATCHLIST <span>{items.length}</span>
                  </button>
                  <div className="watch-switch">
                    <button
                      aria-pressed={compact}
                      onClick={() => changeView(true)}
                    >
                      List
                    </button>
                    <button
                      aria-pressed={!compact}
                      onClick={() => changeView(false)}
                    >
                      Cards
                    </button>
                  </div>
                  <button
                    className="watch-reset"
                    aria-label="Reset sizes"
                    title="Reset sizes"
                    onClick={reset}
                  >
                    ↺
                  </button>
                </h2>
                <div
                  id="favourite-cards"
                  hidden={minimized}
                  className="watcher-favourites-content"
                >
                  {storageNotice && (
                    <p className="note" role="status">
                      {storageNotice}
                    </p>
                  )}
                  <div className="watcher-filters">
                    <label>
                      Find starred symbols
                      <input
                        aria-label="Find starred symbols"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        type="search"
                        placeholder="Find or add symbol"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && loaded)
                            addPicker.current?.(filter);
                        }}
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
                    <button
                      className="watch-add"
                      disabled={!loaded}
                      aria-label="Add to Watchlist"
                      title="Add symbol"
                      onClick={() => addPicker.current?.(filter)}
                    >
                      +
                    </button>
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
                        : "Use + to add a symbol or star a market in Screener."}
                      {!items.length && (
                        <button
                          className="panel-action"
                          onClick={() => setView("screener")}
                        >
                          Browse Screener →
                        </button>
                      )}
                    </div>
                  ) : (
                    <WatcherCards
                      compact={compact}
                      items={visible}
                      selected={activeSymbol}
                      loaded={loaded}
                      onToggleStar={(item) => remove(item.symbol)}
                      onOpenChart={(symbol) => {
                        setSelected(symbol);
                        if (window.matchMedia("(max-width:850px)").matches)
                          document
                            .querySelector(".watcher-monitor")
                            ?.scrollIntoView({ block: "start" });
                      }}
                      onReorder={(source, target) =>
                        save(reorderWatchlist(items, source, target))
                      }
                    />
                  )}
                </div>
                <WatcherResizeHandle
                  axis="height"
                  label="Resize favourites height"
                  value={size.listHeight}
                  min={280}
                  max={1600}
                  onChange={(listHeight) =>
                    setSize((old) => ({ ...old, listHeight }))
                  }
                />
              </section>
              <WatcherTools
                key={member.user?.id ?? "guest"}
                symbol={activeSymbol}
                onMembership={openMembership}
              />
            </>
          )}
        </div>
        {view === "watcher" && (
          <WatcherResizeHandle
            axis="width"
            label="Resize Watcher panel widths"
            value={size.split}
            min={25}
            max={70}
            onChange={(split) => setSize((old) => ({ ...old, split }))}
          />
        )}
      </main>
      <footer>
        <span>NOMI / COMMUNITY WORKSPACE</span>
        <span>TradingView charts · Official releases dated by source</span>
        <span>
          {items.length} STARRED /{" "}
          {member.user ? "MEMBER CLOUD" : "LOCAL BROWSER"}
        </span>
      </footer>
      <dialog ref={dialog} id="membership" aria-labelledby="membership-title">
        <button
          className="close"
          aria-label="Close membership dialog"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        <div className="eyebrow">MEMBERSHIP</div>
        <a href="/account">Manage account and IB registration →</a>
        <h2 id="membership-title">Two steps. Deeper insight.</h2>
        <p>
          Premium signals, mapping and analysis require both verified
          introducing-broker registration and an active subscription.
        </p>
        <div className="modal-step">
          <b>01 · Verify IB registration</b>
          <p>
            {member.broker.configured
              ? member.broker.name +
                " / " +
                member.broker.program +
                " / Manual review"
              : "Broker registration is not open yet."}
          </p>
          <span>View your verification status in Account</span>
        </div>
        <div className="modal-step">
          <b>02 · Activate subscription</b>
          <p>Subscriptions are activated manually.</p>
          <span>Billing is not connected yet</span>
        </div>
        <p>
          Broker verification uses your account reference, never your trading
          password. Payments are not collected in this release.
        </p>
        <button className="primary" onClick={() => dialog.current?.close()}>
          Back to workspace
        </button>
      </dialog>
    </>
  );
}
