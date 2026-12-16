"use client";
import {
  useImperativeHandle,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react";
import { TradingViewChart } from "./tradingview-chart";
import { instruments } from "./market-cards";
import {
  categories,
  knownSymbol,
  validSymbol,
  type WatchItem,
  type Category,
} from "./watcher-model";
import { tradingHours } from "./sessions";
import "./chart-workspace.css";

const periods = {
  "1": "1m",
  "5": "5m",
  "15": "15m",
  "30": "30m",
  "60": "1h",
  "240": "4h",
  D: "1D",
  W: "1W",
  M: "1M",
};
const styles = {
  "1": "Candles",
  "0": "Bars",
  "2": "Line",
  "3": "Area",
  "8": "Heikin Ashi",
  "9": "Hollow candles",
};
const zones = {
  "Etc/UTC": "UTC",
  "Asia/Kuala_Lumpur": "Kuala Lumpur",
  "America/New_York": "New York",
  "Europe/London": "London",
  "Asia/Tokyo": "Tokyo",
};
const baseline = {
  layout: 1,
  frames: ["D", "60", "240", "15"],
  style: "1",
  zone: "Etc/UTC",
  drawings: true,
};
type Options = typeof baseline;
const catalogue = categories.flatMap((category) =>
  instruments[category].map((i) => ({ ...i, category })),
);
function LayoutIcon({ count }: { count: number }) {
  return (
    <svg
      width="19"
      height="16"
      viewBox="0 0 20 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <rect x="1" y="1" width="18" height="14" rx="1.5" />
      {count >= 2 && <path d="M10 1v14" />}
      {count === 4 && <path d="M1 8h18" />}
    </svg>
  );
}
function SessionBar() {
  const [now, tick] = useState(0);
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const open = now ? tradingHours(now).filter((r) => r.open) : [];
  return (
    <div
      className="chart-sessions"
      title="Indicative weekday FX hours. Holidays and broker hours may differ."
    >
      <b>FX</b>
      {open.length
        ? open.map((s) => <span key={s.name}>{s.name}</span>)
        : "Outside session hours"}
    </div>
  );
}
export function ChartWorkspace({
  symbol,
  items,
  select,
  owner,
  loaded,
  toggle,
  addPicker,
}: {
  addPicker: Ref<(query: string) => void>;
  symbol: string;
  items: WatchItem[];
  select: (symbol: string) => void;
  owner: string;
  loaded: boolean;
  toggle: (item: WatchItem) => void;
}) {
  const key = "nomi-chart-v1:" + owner;
  const [config, update] = useState(baseline);
  const [active, activate] = useState(0);
  const [focus, expand] = useState(false);
  const [query, search] = useState("");
  const [category, group] = useState<Category>("Forex");
  const finder = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const [storage, warning] = useState(false);
  const [custom, setCustom] = useState<WatchItem>();
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key) || "null");
      if (
        s &&
        [1, 2, 4].includes(s.layout) &&
        Array.isArray(s.frames) &&
        s.frames.length === 4 &&
        s.frames.every(
          (p: unknown) => typeof p === "string" && Object.hasOwn(periods, p),
        ) &&
        Object.hasOwn(styles, s.style) &&
        Object.hasOwn(zones, s.zone) &&
        typeof s.drawings === "boolean"
      )
        update(s);
    } catch {
      warning(true);
    }
  }, [key]);
  function save(change: Partial<Options>) {
    const next = { ...config, ...change };
    update(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warning(false);
    } catch {
      warning(true);
    }
  }
  const [adding, setAdding] = useState(false);
  useImperativeHandle(addPicker, () => (query: string) => open(query, true));
  function open(initial = "", add = false) {
    setAdding(add);
    search(initial);
    finder.current?.showModal();
    field.current?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (e.key === "Escape") expand(false);
      if (
        e.key === "/" &&
        !(e.target as HTMLElement)?.closest(
          "input,select,textarea,[contenteditable]",
        )
      ) {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const list = [
    ...items.map((item) => ({
      ...item,
      name:
        catalogue.find((c) => c.symbol === item.symbol)?.name ?? item.category,
    })),
    ...catalogue.filter((c) => !items.some((i) => i.symbol === c.symbol)),
  ];
  const q = query.trim().toUpperCase();
  const matches = list
    .filter((i) => (i.symbol + " " + i.name).toUpperCase().includes(q))
    .slice(0, 25);
  const exact =
    list.find((i) => i.symbol === q || i.symbol.split(":")[1] === q) ??
    knownSymbol(q) ??
    (validSymbol(q) ? { symbol: q, category } : undefined);
  const starred = items.find((i) => i.symbol === symbol);
  const entry =
    starred ??
    catalogue.find((i) => i.symbol === symbol) ??
    (custom?.symbol === symbol ? custom : undefined);
  function choose(item: WatchItem) {
    if (adding && !items.some((i) => i.symbol === item.symbol)) toggle(item);
    setCustom(item);
    select(item.symbol);
    finder.current?.close();
  }
  const frame = config.frames[active];
  function period(p: string, index = active) {
    const frames = [...config.frames];
    frames[index] = p;
    save({ frames });
    activate(index);
  }
  return (
    <div id="detail" data-focus={focus}>
      <div className="chart-command">
        <h2>
          <button
            className="chart-pick"
            onClick={() => open()}
            title="Search instruments (/)"
          >
            <svg
              aria-hidden="true"
              width="15"
              height="15"
              viewBox="0 0 20 20"
              stroke="currentColor"
              fill="none"
              strokeWidth="2"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="m13 13 5 5" />
            </svg>
            {symbol}
          </button>
        </h2>
        {entry && (
          <button
            disabled={!loaded}
            className="chart-star"
            aria-pressed={!!starred}
            aria-label={starred ? "Unstar active chart" : "Star active chart"}
            title={starred ? "Unstar active chart" : "Star active chart"}
            onClick={() => toggle(entry)}
          >
            {starred ? "★" : "☆"}
          </button>
        )}
        <div className="chart-periods" aria-label="Chart interval presets">
          {Object.entries(periods).map(([id, label]) => (
            <button
              key={id}
              aria-pressed={frame === id}
              title={"Load " + label + " chart"}
              onClick={() => period(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <select
          aria-label="Chart style"
          value={config.style}
          onChange={(e) => save({ style: e.target.value })}
        >
          {Object.entries(styles).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <div className="chart-layouts">
          {[1, 2, 4].map((n) => (
            <button
              key={n}
              aria-pressed={config.layout === n}
              aria-label={n === 1 ? "Single chart" : n + " charts"}
              title={n === 1 ? "Single chart" : n + " charts"}
              onClick={() => {
                activate(0);
                save({ layout: n });
              }}
            >
              <LayoutIcon count={n} />
            </button>
          ))}
        </div>
        <button
          className="chart-focus"
          aria-label={focus ? "Exit focus" : "Focus chart"}
          aria-pressed={focus}
          title={focus ? "Exit focus (Esc)" : "Focus chart"}
          onClick={() => expand(!focus)}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path
              d={
                focus
                  ? "M7 1v6H1M13 1v6h6M7 19v-6H1M13 19v-6h6"
                  : "M1 7V1h6M13 1h6v6M1 13v6h6M19 13v6h-6"
              }
            />
          </svg>
        </button>
      </div>
      <div className="chart-windows" data-layout={config.layout}>
        {config.frames.slice(0, config.layout).map((id, i) => (
          <div className="chart-window" key={i} data-active={active === i}>
            {config.layout > 1 && (
              <div className="window-controls">
                <button onClick={() => activate(i)} aria-pressed={active === i}>
                  Pane {i + 1} · {symbol}
                </button>
                <select
                  aria-label={"Pane " + (i + 1) + " interval"}
                  value={id}
                  onChange={(e) => period(e.target.value, i)}
                >
                  {Object.entries(periods).map(([p, label]) => (
                    <option key={p} value={p}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <TradingViewChart
              symbol={symbol}
              interval={id}
              style={config.style}
              timezone={config.zone}
              drawings={config.drawings}
            />
          </div>
        ))}
      </div>
      <div className="chart-bottom">
        <SessionBar />
        <span title="TradingView data may be delayed or unavailable. Widget drawings can reset when a chart reloads.">
          Data may be delayed
        </span>
        <button
          aria-pressed={config.drawings}
          onClick={() => save({ drawings: !config.drawings })}
        >
          Drawing tools
        </button>
        <select
          aria-label="Chart time zone"
          value={config.zone}
          onChange={(e) => save({ zone: e.target.value })}
        >
          {Object.entries(zones).map(([z, name]) => (
            <option value={z} key={z}>
              {name}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            activate(0);
            save(baseline);
          }}
          title="Reset chart layout, timeframes and style"
        >
          Reset chart
        </button>
      </div>
      {storage && (
        <p role="status">
          Chart preferences could not be saved in this browser.
        </p>
      )}
      <dialog
        ref={finder}
        className="chart-finder"
        aria-label="Find an instrument"
      >
        <div>
          <strong>{adding ? "Add to Watchlist" : "Find an instrument"}</strong>
          <button
            onClick={() => finder.current?.close()}
            aria-label="Close instrument search"
          >
            ×
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const item = exact ?? matches[0];
            if (item) choose(item);
          }}
        >
          <input
            ref={field}
            aria-label="Search instruments"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Ticker, name or EXCHANGE:SYMBOL"
            maxLength={80}
          />
          {validSymbol(q) && !list.some((i) => i.symbol === q) && (
            <div>
              <select
                aria-label="Custom symbol category"
                value={category}
                onChange={(e) => group(e.target.value as Category)}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button>
                {adding ? "Add" : "Open"} {q}
              </button>
            </div>
          )}
        </form>
        <div className="chart-results">
          {matches.map((i) => (
            <button key={i.symbol} onClick={() => choose(i)}>
              <b>{i.symbol}</b>
              <span>{i.name}</span>
              <small>
                {adding && items.some((item) => item.symbol === i.symbol)
                  ? "★ Saved"
                  : i.category}
              </small>
            </button>
          ))}
          {!matches.length && !validSymbol(q) && !exact && (
            <p>Try a full symbol such as NASDAQ:AAPL.</p>
          )}
          {exact && !matches.length && !validSymbol(q) && (
            <button onClick={() => choose(exact)}>
              {adding ? "Add" : "Open"} {exact.symbol}
            </button>
          )}
        </div>
      </dialog>
    </div>
  );
}
