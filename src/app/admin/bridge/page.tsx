"use client";
import { useState, useEffect } from "react";
import { Workspace } from "../../../features/workspace/shell";
import { memberAPI } from "../../../features/member/member-provider";
import {
  symbols,
  type Feed,
  type analyse,
} from "../../../features/bridge/model";
import "./bridge.css";

type Report = Omit<Feed, "series"> & {
  rows?: { label: string; count: number; study: ReturnType<typeof analyse> }[];
};
function Dashboard() {
  const [symbol, select] = useState("XAUUSD");
  return (
    <div className="bridge">
      <div className="home-line">
        <span className="home-kicker">MT5 / PRIVATE · READ ONLY</span>
        <select
          aria-label="Bridge instrument"
          value={symbol}
          onChange={(e) => select(e.target.value)}
        >
          {symbols.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <Monitor key={symbol} symbol={symbol} />
      <section className="tile">
        <strong>Connect your Windows desktop</strong>
        <p>
          Use only feeds approved for private cloud storage. The connector sends
          quotes and closed candles. It has no order controls. Keep the desktop
          awake and MT5 connected.
        </p>
        <a className="home-link active" download href="/nomi_bridge.py">
          Download Nomi Bridge · Python ↓
        </a>
        <ol>
          <li>
            Open the intended MT5 terminal on the desktop. Open PowerShell in
            the download folder with 64-bit Python installed.
          </li>
          <li>
            <code>py -m pip install MetaTrader5 pywin32</code>
          </li>
          <li>
            Generate a pairing code above. Run the command and enter the code in
            the hidden prompt.
          </li>
        </ol>
        <code>py nomi_bridge.py --pair --symbols {symbol}</code>
        <details>
          <summary>Multiple instruments and broker time</summary>
          <p>
            Use the exact broker symbol after each equals sign. Check that tick
            and candle timestamps match UTC. Use a fixed offset in minutes only
            when the entire history has a constant shift. Avoid feeds with
            uncorrected daylight saving shifts.
          </p>
          <code>
            py nomi_bridge.py --pair --symbols "XAUUSD=GOLD,EURUSD=EURUSD.m"
            --offset-minutes 0
          </code>
          <p>
            Settings are saved with the device key under the Windows user
            account. Revoke and pair again to change the mapping. Do not switch
            brokers while paired.
          </p>
        </details>
        <p>
          Restart with <code>py nomi_bridge.py</code>. Press Ctrl+C to stop.
          Quotes refresh about every 5 seconds while connected. This view checks
          health every 10 seconds and recalculates studies every minute.
        </p>
      </section>
    </div>
  );
}
function Monitor({ symbol }: { symbol: string }) {
  const [feed, set] = useState<Report>(),
    [pair, show] = useState<{ code: string; expires: string }>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [revision, refresh] = useState(0),
    [confirm, ask] = useState(false);
  useEffect(() => {
    if (busy) return;
    let active = true,
      timer: ReturnType<typeof setTimeout>,
      next = 0;
    async function poll() {
      if (document.hidden) {
        timer = setTimeout(poll, 10000);
        next = 0;
        return;
      }
      try {
        const full = Date.now() >= next;
        const result: Report = await memberAPI(
          "/api/admin/bridge?symbol=" + symbol + (full ? "" : "&health"),
        );
        if (!active) return;
        if (full && result.paired) next = Date.now() + 60000;
        else if (!result.paired) next = 0;
        if (
          result.paired ||
          (!result.paired && pair && Date.now() >= Date.parse(pair.expires))
        )
          show(undefined);
        set((prev) =>
          result.paired && !full ? { ...result, rows: prev?.rows } : result,
        );
        fail("");
      } catch {
        if (active) {
          set(undefined);
          fail("Cannot read the bridge. Check admin access or retry.");
        }
      }
      if (active)
        timer = setTimeout(() => {
          void poll();
        }, 10000);
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [busy, revision, symbol, pair]);
  async function command(action: string) {
    wait(true);
    ask(false);
    fail("");
    show(undefined);
    try {
      const d = await memberAPI("/api/admin/bridge", "POST", { action });
      if (d.code) show(d);
      set(d);
    } catch {
      fail("Command failed. Check the device status and try again.");
      set(undefined);
    } finally {
      wait(false);
      refresh((x) => x + 1);
    }
  }
  const now = Date.parse(feed?.now || "") / 1000;
  const age = feed?.seen
    ? Math.max(0, Math.round(now - Date.parse(feed.seen) / 1000))
    : Infinity;
  const tick = feed?.quotes?.[symbol];
  const live = !!feed?.connected && age <= 30;
  const fresh = live && tick && now - tick[0] < 60;
  return (
    <>
      <section className="tile">
        <div className="home-line">
          <strong>
            {!feed
              ? "Checking connection…"
              : !feed.paired
                ? "No desktop paired"
                : !feed.seen
                  ? "Awaiting heartbeat"
                  : age > 30
                    ? "Bridge offline"
                    : !feed.connected
                      ? "MT5 disconnected"
                      : "MT5 connected"}
          </strong>
          <button disabled={busy} onClick={() => refresh((v) => v + 1)}>
            Refresh
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {feed && !feed.paired && (
          <>
            <p>
              One desktop per administrator. Pairing codes expire in ten minutes
              and can be used once.
            </p>
            {pair && (
              <div role="status">
                <code>{pair.code}</code>
                <p>
                  Private · expires{" "}
                  {new Date(pair.expires).toLocaleTimeString()}. Keep this code
                  out of chats and screenshots.
                </p>
              </div>
            )}
            <button disabled={busy} onClick={() => command("pair")}>
              {pair ? "Replace code" : "Generate pairing code"}
            </button>
          </>
        )}
        {feed?.paired && (
          <>
            <p>
              {Number.isFinite(age)
                ? "Heartbeat " + age + "s ago"
                : "No heartbeat"}{" "}
              ·{" "}
              {tick
                ? (fresh ? "Recent quote" : "Stale quote") +
                  " · " +
                  new Date(tick[0] * 1000).toLocaleString()
                : "No quote for " + symbol}
            </p>
            {tick && (
              <div className="bridge-grid">
                {[
                  ["Bid", tick[1]],
                  ["Ask", tick[2]],
                  ["Spread", Number((tick[2] - tick[1]).toPrecision(5))],
                ].map(([label, v]) => (
                  <div key={label}>
                    {label}
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
            )}
            {confirm ? (
              <>
                <p>
                  Disconnect this device and permanently delete its stored
                  quotes and candles?
                </p>
                <button disabled={busy} onClick={() => command("revoke")}>
                  Revoke and delete data
                </button>{" "}
                <button onClick={() => ask(false)}>Cancel</button>
              </>
            ) : (
              <button disabled={busy} onClick={() => ask(true)}>
                Disconnect…
              </button>
            )}
          </>
        )}
      </section>
      {feed?.paired && (
        <section className="tile">
          <strong>{symbol} · Technical outlook</strong>
          <a href={"/intelligence/premium?symbol=" + symbol}>
            Validate fundamental bias with this feed →
          </a>
          <p>
            Closed candles only · Admin validation · Independent of public
            fundamental bias
          </p>
          <div className="bridge-grid">
            {feed.rows?.map(({ label, count, study: s }) => (
              <div key={label}>
                <small>
                  {label} · {count} bars
                </small>
                {!s ? (
                  <p>Waiting for 50 closed bars</p>
                ) : (
                  <>
                    <strong data-side={s.side}>
                      {s.side === 1
                        ? "Bullish"
                        : s.side === -1
                          ? "Bearish"
                          : "Mixed"}{" "}
                      · {s.setup}
                    </strong>
                    <p>Closed {new Date(s.closed * 1000).toLocaleString()}</p>
                    <p>
                      Support {s.support} · Resistance {s.resistance} · ATR{" "}
                      {Number(s.atr.toPrecision(4))}
                    </p>
                    <b>
                      {!fresh || s.stale
                        ? "Historical only"
                        : !s.side
                          ? "No directional setup"
                          : s.estimate !== null
                            ? "Experimental · " +
                              (100 * s.estimate).toFixed(1) +
                              "%"
                            : s.tested < 40
                              ? "Collecting validation data"
                              : "Validation criteria unmet"}
                    </b>
                    <p>
                      {s.n} matching windows · {s.tested} forward tests
                    </p>
                  </>
                )}
              </div>
            ))}
          </div>
          <details>
            <summary>How timing and probability work</summary>
            <p>
              20 and 50 bar averages define direction. Timing uses five-bar
              momentum, the prior 20-bar range, tick volume and 14-bar average
              true range. An extended move exceeds two ATR from the fast
              average. Reclaim marks a return across that average. The study
              does not place trades.
            </p>
            <p>
              Estimated probability measures a close in the indicated direction
              at the horizon shown, conditional on matching direction and setup.
              Intraday windows with missing endpoints or gaps are excluded.
              Daily and weekly horizons use trading bars. Flat moves miss. At
              least 60 initial observations and 40 forward tests must pass
              Nomi’s calibration and baseline checks. Historical tests on one
              broker feed cannot establish future accuracy.
            </p>
          </details>
        </section>
      )}
    </>
  );
}
export default function Page() {
  return (
    <Workspace title="Data Bridge" access="admin">
      <Dashboard />
    </Workspace>
  );
}
