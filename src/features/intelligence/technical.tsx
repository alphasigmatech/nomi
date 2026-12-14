"use client";
import {
  useContext,
  createContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import {
  type History,
  parseHistory,
  periods,
  strength,
  classify,
  seconds,
} from "./candles";
import type { Profile } from "./tone";

function useHistory() {
  const [history, set] = useState<History>(),
    [error, fail] = useState(false),
    [now, tick] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    if (!history) return;
    const timer = setInterval(() => tick(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [history]);
  function clear() {
    generation.current++;
    set(undefined);
    fail(false);
  }
  async function read(file: File) {
    clear();
    const current = generation.current;
    try {
      if (file.size > 250000) throw Error();
      const data = parseHistory(JSON.parse(await file.text()));
      if (current === generation.current) {
        tick(Date.now());
        set(data);
      }
    } catch {
      if (current === generation.current) fail(true);
    }
  }
  return { history, error, clear, read, now };
}
const Context = createContext<ReturnType<typeof useHistory> | null>(null);
export function LocalCandles({ children }: { children: ReactNode }) {
  const state = useHistory();
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
function Import() {
  const { history, error, read, clear } = useContext(Context)!;
  return (
    <>
      <div className="intel-switch">
        <label className="file-action">
          Load MT5 candles
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
        </label>
        {history && <button onClick={clear}>Clear candles</button>}
      </div>
      {error && (
        <p role="alert">
          Invalid candle file. Use the candle exporter and check your clock.
          Account snapshots are separate.
        </p>
      )}
      {history ? (
        <small>
          Local MT5 file · Exported {new Date(history.captured).toUTCString()}
        </small>
      ) : (
        <p>
          Import closed prices for private analysis. One file powers both
          technical panels on this page. Data stays in memory until cleared or
          you leave.
        </p>
      )}
      <details>
        <summary>Export from desktop MT5</summary>
        <p>
          Review the{" "}
          <a download href="/nomi_candles.py">
            Python exporter ↓
          </a>
          . In Windows, open your connected terminal, enable the symbols in
          Market Watch and load history. In the script folder run{" "}
          <code>py -m pip install MetaTrader5</code> then{" "}
          <code>py nomi_candles.py</code>. Add <code>--suffix .m</code> if your
          symbols end in .m. Select the dated candle JSON here. Use only data
          you have permission to analyse. No account credentials or trades are
          needed.
        </p>
      </details>
    </>
  );
}
function date(t: number, period: keyof typeof seconds, now: number) {
  return (
    new Date(t * 1000).toUTCString() +
    (now / 1000 - t > 3 * seconds[period] ? " · Older snapshot" : "")
  );
}
export function Strength() {
  const { history, now } = useContext(Context)!;
  const [period, choose] = useState<(typeof periods)[number]>("1H");
  const result = history && strength(history, period);
  const max = result
    ? Math.max(...result.rows.map((r) => Math.abs(r.value)), 0.001)
    : 1;
  return (
    <div className="intel-body">
      <span className="intel-label">FX / 8 CURRENCIES</span>
      <Import />
      <div className="intel-switch">
        {periods.map((p) => (
          <button key={p} aria-pressed={p === period} onClick={() => choose(p)}>
            {p}
          </button>
        ))}
      </div>
      {result ? (
        <>
          <small>Latest bar opened {date(result.end, period, now)}</small>
          {result.rows.map((r) => (
            <div className="fx-line" key={r.name}>
              <b>{r.name}</b>
              <div>
                <i
                  style={{
                    width: (Math.abs(r.value) / max) * 50 + "%",
                    left: (r.value < 0 ? 50 + (r.value / max) * 50 : 50) + "%",
                    background: r.value < 0 ? "#ff8088" : "#61e4aa",
                  }}
                />
              </div>
              <span>
                {r.value > 0 ? "+" : ""}
                {r.value.toFixed(2)}%
              </span>
            </div>
          ))}
        </>
      ) : history ? (
        <p>
          Incomplete or misaligned {period} history. All seven pairs must share
          the same start and end times.
        </p>
      ) : null}
      <small>
        20-bar change relative to an equal-weight currency basket. USD is the
        reference for EUR, GBP, JPY, CHF, AUD, CAD and NZD. Values use the
        geometric mean.
      </small>
    </div>
  );
}
export function Regime({ symbol }: { symbol: Profile }) {
  const { history, now } = useContext(Context)!;
  return (
    <div className="intel-body">
      <span className="intel-label">{symbol} / HISTORICAL REGIME</span>
      <Import />
      {history &&
        periods.map((p) => {
          const s = history.series.find(
            (s) => s.symbol === symbol && s.period === p,
          );
          if (!s)
            return (
              <p key={p}>
                {p} · No {symbol} history
              </p>
            );
          const { label, change, efficiency } = classify(s);
          return (
            <div className="intel-row" key={p}>
              <div>
                <b>
                  {p} · {label}
                </b>
                <small>Bar opened {date(s.bars[40][0], p, now)}</small>
              </div>
              <div>
                {change > 0 ? "+" : ""}
                {change.toFixed(2)}%
                <small>Efficiency {(efficiency * 100).toFixed(0)}%</small>
              </div>
            </div>
          );
        })}
      <p>
        Each view compares the latest 20 completed bars with the prior 20.
        Volatile means the average absolute log return grew to at least 1.75× a
        nonzero baseline. Otherwise, a net move of at least half the total path
        indicates a trend. Smaller moves are classified as range.
      </p>
      <small>
        Historical price behaviour only. Market closures and feed gaps can
        affect the classification.
      </small>
    </div>
  );
}
