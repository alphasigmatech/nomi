"use client";
import { useEffect, useState, useRef } from "react";
import { useMember } from "../member/member-provider";
import {
  evaluate,
  calibrate,
  priceSeries,
  readLedger,
  horizons,
  hour,
  type Prices,
  type Horizon,
} from "./validation";
import type { Profile } from "./tone";

type Ledger = ReturnType<typeof readLedger> & {
  bridge?: Prices;
  online?: boolean;
};
type Handle = { getFile: () => Promise<File> };
const pct = (n: number) => (100 * n).toFixed(1) + "%";
const stamp = (t: number) =>
  new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
export function Validation({ symbol }: { symbol: Profile }) {
  const { user, ready } = useMember();
  return (
    <section className="intel-body pulse" aria-label="Prediction validation">
      <div className="intel-label">
        PREDICTION VALIDATION · {symbol} / FUNDAMENTAL V1
      </div>
      {!ready ? (
        <p>Checking membership…</p>
      ) : !user ? (
        <p>
          Sign in with Premium access to compare hourly bias records with your
          MT5 closes. <a href="/account">Membership →</a>
        </p>
      ) : (
        <Tracker key={user.id + symbol} symbol={symbol} />
      )}
    </section>
  );
}
function Tracker({ symbol }: { symbol: Profile }) {
  const [data, set] = useState<Ledger>(),
    [error, fail] = useState(""),
    [retry, refresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      try {
        const r = await fetch("/api/validation?symbol=" + symbol, {
          signal: AbortSignal.any([c.signal, AbortSignal.timeout(16000)]),
          cache: "no-store",
        });
        if (!r.ok)
          throw Error(
            [401, 403].includes(r.status)
              ? "Requires verified IB registration and an active subscription."
              : "",
          );
        const next = await r.json();
        if (!c.signal.aborted) {
          set(next);
          fail("");
        }
      } catch (e) {
        if (!c.signal.aborted) {
          set(undefined);
          fail(
            e instanceof Error && e.message.startsWith("Requires")
              ? e.message
              : "Forecast history unavailable.",
          );
        }
      }
      if (!c.signal.aborted) timer = setTimeout(update, 300000);
    }
    void update();
    return () => {
      c.abort();
      clearTimeout(timer);
    };
  }, [symbol, retry]);
  return data ? (
    <Report data={data} symbol={symbol} />
  ) : error ? (
    <p>
      {error} <button onClick={() => refresh(retry + 1)}>Retry</button>
    </p>
  ) : (
    <p>Checking forecast history…</p>
  );
}
function Report({ data, symbol }: { data: Ledger; symbol: string }) {
  const [h, choose] = useState<Horizon>("1H"),
    [manual, set] = useState<Prices>(),
    [error, fail] = useState(""),
    [following, watch] = useState(false);
  const linked = !!data.bridge && !manual;
  const prices = manual ?? data.bridge ?? [];
  const generation = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      generation.current++;
      clearTimeout(timer.current);
    },
    [],
  );
  function clear() {
    generation.current++;
    clearTimeout(timer.current);
    set([]);
    fail("");
    watch(false);
  }
  async function load(source: File | Handle, id: number) {
    try {
      const file = "getFile" in source ? await source.getFile() : source;
      if (file.size > 1500000) throw Error();
      const quotes = priceSeries(
        JSON.parse(await file.text()),
        symbol,
        Date.now(),
      );
      if (generation.current !== id) return;
      set(quotes);
      if ("getFile" in source) {
        watch(true);
        timer.current = setTimeout(() => void load(source, id), 60000);
      }
    } catch {
      if (generation.current === id) {
        clear();
        fail("Check the instrument, UTC timestamps and hourly export format.");
      }
    }
  }
  const picker =
    typeof window !== "undefined" &&
    (window as Window & { showOpenFilePicker?: () => Promise<Handle[]> })
      .showOpenFilePicker;
  async function follow() {
    if (!picker) return;
    try {
      const [source] = await picker.call(window);
      if (source) {
        clear();
        void load(source, generation.current);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        fail("File access unavailable. Load a snapshot instead.");
    }
  }
  const report = evaluate(data.calls, prices, h, data.now);
  const stale = data.now - data.last > 2 * hour;
  const side = stale ? 0 : data.latest;
  const stats = calibrate(
    report.results.filter((r) => r.end <= data.last),
    side,
  );
  const latest = prices.at(-1)?.[0];
  const eligible =
    (!linked || data.online) &&
    side !== 0 &&
    latest !== undefined &&
    Math.abs(data.now - latest) < 2 * hour;
  return (
    <>
      <p>
        Hourly observations · {data.total} recorded · {data.calls.length}{" "}
        directional · {stamp(data.last)}{" "}
        {stale
          ? "· Older reading"
          : data.latest === 1
            ? "· Bullish"
            : data.latest === -1
              ? "· Bearish"
              : "· No directional call"}
      </p>
      <div className="intel-switch">
        {(Object.keys(horizons) as Horizon[]).map((k) => (
          <button key={k} aria-pressed={h === k} onClick={() => choose(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="pulse-grid" aria-live="polite">
        <div>
          <small>Prediction probability · {h}</small>
          <b>
            {!eligible || stats.tested < 40
              ? "Collecting validation data"
              : stats.estimate === null
                ? "Validation criteria unmet"
                : pct(stats.estimate)}
          </b>
          <span>
            {!side
              ? "Needs a recent directional call"
              : stats.n +
                " comparable cases · " +
                stats.tested +
                " forward tests"}
          </span>
        </div>
        <div>
          <small>Historical accuracy · both directions</small>
          <b>{report.sample ? pct(report.hits / report.sample) : "—"}</b>
          <span>
            {report.hits} correct / {report.sample} non-overlapping windows ·{" "}
            {report.flat} flat
          </span>
        </div>
        <div>
          <small>Outcome status</small>
          <b>{report.pending} pending</b>
          <span>
            {report.missing} missing prices · {report.overlap} overlaps excluded
          </span>
        </div>
        <div>
          <small>Brier score · lower is better</small>
          <b>{stats.error === null ? "—" : stats.error.toFixed(3)}</b>
          <span>
            Baseline 0.250 · calibration gap{" "}
            {stats.gap === null ? "—" : pct(stats.gap)}
          </span>
        </div>
      </div>
      <details>
        <summary>Performance by market condition</summary>
        <p>
          Simulated maximum drawdown ·{" "}
          {report.sample ? pct(report.drawdown) : "—"} · equal full exposure per
          non-overlapping call, compounded without fees or leverage. Drawdown
          uses closing outcomes only.
        </p>
        {Object.entries(report.regimes).map(([name, g]) => (
          <p key={name}>
            {name === "trend" ? "Trending" : "Ranging"} ·{" "}
            {g.n ? pct(g.hits / g.n) : "—"} · {g.n} windows
          </p>
        ))}
        <p>
          Trending means the absolute move covered at least 40% of the total
          hourly movement over the 24 hours before the call. Incomplete
          histories are excluded from this split.
        </p>
      </details>
      <p>
        {latest
          ? (linked
              ? data.online
                ? "Private bridge · "
                : "Bridge offline · "
              : following
                ? "Following · "
                : "Snapshot · ") +
            stamp(latest) +
            (data.now - latest > 2 * hour ? " · older closes" : "")
          : linked
            ? "Bridge waiting for UTC hourly closes."
            : "Waiting for private MT5 hourly closes. Local files stay in this tab."}
      </p>
      <div className="intel-switch">
        <label className="file-action">
          Load hourly closes
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) {
                clear();
                void load(file, generation.current);
              }
            }}
          />
        </label>
        {picker && <button onClick={follow}>Follow local file</button>}
        {latest && (
          <button onClick={clear}>
            {linked ? "Hide bridge prices" : "Clear prices"}
          </button>
        )}
        {data.bridge && !linked && (
          <button
            onClick={() => {
              clear();
              set(undefined);
            }}
          >
            Use private bridge
          </button>
        )}
        <a href="/nomi_validation.py" download>
          Download MT5 exporter ↓
        </a>
      </div>
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>Setup and scoring rules</summary>
        <p>
          With MT5 open and the MetaTrader5 Python package installed, run{" "}
          <code>python nomi_validation.py {symbol} --watch</code> and select the
          JSON file. Use Follow local file in a supported browser for automatic
          updates. Check UTC alignment first. The exporter supports a constant
          broker offset via --offset-minutes. Do not use shifted or DST-changing
          server times without correcting them.
        </p>
        <p>
          Each call starts at the next hourly close and ends exactly{" "}
          {horizons[h]} hours later. Missing endpoints are skipped. Flat moves
          count as misses. Accuracy uses non-overlapping windows across
          directions. Estimates use separate non-overlapping samples for the
          latest direction, on this price history only.
        </p>
        <p>
          After 60 initial cases, each forecast uses the prior success rate with
          one extra win and loss. At least 40 subsequent tests must beat a 50%
          baseline on Brier score, have a mean calibration gap at most 10
          percentage points and a 95% Wilson lower bound above 50%. This
          experimental estimate requires fresh closes and a recent call. It does
          not measure profit or account for costs.
        </p>
      </details>
      <details>
        <summary>Recent outcomes · including overlaps</summary>
        {report.results.length ? (
          report.results
            .slice(-10)
            .reverse()
            .map((r) => (
              <p key={r.at}>
                {stamp(r.at)} · {r.side === 1 ? "Bullish" : "Bearish"} ·{" "}
                {r.hit ? "Correct" : r.move === 0 ? "Flat" : "Incorrect"} ·
                directional return {pct(r.move)}
              </p>
            ))
        ) : (
          <p>No matched closes for this horizon.</p>
        )}
      </details>
    </>
  );
}
