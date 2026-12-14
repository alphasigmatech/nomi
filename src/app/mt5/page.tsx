"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Workspace } from "../../features/workspace/shell";
const schema = z.strictObject({
  format: z.literal("nomi-mt5-v1"),
  captured: z.iso.datetime(),
  currency: z.string().regex(/^[A-Za-z0-9._-]{1,16}$/),
  balance: z.number(),
  equity: z.number(),
  profit: z.number(),
  freeMargin: z.number(),
  positions: z
    .array(
      z.strictObject({
        symbol: z.string().min(1).max(80),
        side: z.enum(["Long", "Short"]),
        lots: z.number().positive(),
        entry: z.number(),
        current: z.number(),
        profit: z.number(),
      }),
    )
    .max(2000),
});
type Handle = { getFile: () => Promise<File> };
type Picker = () => Promise<Handle[]>;
function Monitor() {
  const [snapshot, set] = useState<z.infer<typeof schema>>(),
    [handle, watch] = useState<Handle>(),
    [available, allow] = useState(false),
    [error, fail] = useState(""),
    [now, tick] = useState(Date.now);
  const epoch = useRef(0);
  function clear() {
    epoch.current++;
    set(undefined);
    watch(undefined);
    fail("");
  }
  async function load(file: File, version: number) {
    if (file.size > 1024 * 1024) throw Error();
    const d = schema.parse(JSON.parse(await file.text()));
    if (Date.parse(d.captured) > Date.now() + 30000) throw Error();
    if (version === epoch.current) {
      set(d);
      tick(Date.now());
      fail("");
    }
  }
  function invalid(version: number) {
    if (version === epoch.current) {
      clear();
      fail(
        "Cannot read this snapshot. Check the file, computer clock and exporter. Select a fresh Nomi JSON file under 1 MB.",
      );
    }
  }
  useEffect(() => {
    allow("showOpenFilePicker" in window);
    const id = setInterval(() => tick(Date.now()), 5000);
    return () => {
      clearInterval(id);
      epoch.current++;
    };
  }, []);
  useEffect(() => {
    if (!handle) return;
    const version = epoch.current;
    let timer: ReturnType<typeof setTimeout>;
    async function read(source: Handle) {
      try {
        await load(await source.getFile(), version);
        if (epoch.current === version)
          timer = setTimeout(() => read(source), 10000);
      } catch {
        invalid(version);
      }
    }
    void read(handle);
    return () => clearTimeout(timer);
  }, [handle]);
  async function follow() {
    const version = epoch.current;
    try {
      const browser = window as Window & { showOpenFilePicker?: Picker };
      if (!browser.showOpenFilePicker) throw new Error();
      const [source] = await browser.showOpenFilePicker();
      if (version === epoch.current && source) {
        clear();
        watch(source);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        fail("Local file access unavailable. Use a single snapshot instead.");
    }
  }
  const format = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 8,
    });
  const age = snapshot
    ? Math.max(0, Math.floor((now - Date.parse(snapshot.captured)) / 1000))
    : 0;
  return (
    <>
      <div className="home-line">
        <span className="home-kicker">LOCAL SNAPSHOT / READ ONLY</span>
        <a download href="/nomi_mt5.py">
          Download Python exporter ↓
        </a>
      </div>
      <p>
        View balance, equity and open positions from your desktop. This page
        reads the chosen file in memory. It sends no account data to Nomi and
        cannot place orders. Values come from your file and are unverified.
      </p>
      <details className="tile">
        <summary>Set up on Windows with MT5</summary>
        <ol>
          <li>
            Open your intended MT5 terminal and confirm the active account.
            Start with a demo. Close other terminals.
          </li>
          <li>
            Save and inspect the Python exporter in a private, empty folder
            outside cloud sync. Open a terminal there with 64-bit Python 3.10 or
            later.
          </li>
          <li>
            Run <code>py -m pip install MetaTrader5</code> and then{" "}
            <code>py nomi_mt5.py</code>. Choose the resulting nomi-mt5.json
            below.
          </li>
          <li>
            For repeated updates, start in an empty folder with{" "}
            <code>py nomi_mt5.py --watch</code> and choose Follow local file in
            desktop Chrome or Edge. Keep the tab open. Both sides check about
            every ten seconds.
          </li>
          <li>
            Use Ctrl+C to stop the exporter. Clear the display and remove the
            private JSON file when finished. Never share it or your credentials.
          </li>
        </ol>
      </details>
      <div className="tools">
        <label>
          Open one snapshot
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              clear();
              const version = epoch.current;
              load(file, version).catch(() => invalid(version));
            }}
          />
        </label>
        {available && <button onClick={follow}>Follow local file</button>}
        {(snapshot || handle) && (
          <button onClick={clear}>Clear and stop</button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {snapshot ? (
        <>
          <div className="home-line">
            <span className="home-kicker">
              {handle ? "FOLLOWING FILE" : "SINGLE SNAPSHOT"} ·{" "}
              {snapshot.currency}
            </span>
            <time>{new Date(snapshot.captured).toUTCString()}</time>
          </div>
          {age > 45 ? (
            <p role="alert">
              Stale snapshot · Check your terminal and refresh the file.
            </p>
          ) : (
            <p>Captured {age}s ago. Quote times may differ.</p>
          )}
          <div className="tiles">
            {(
              [
                ["Balance", snapshot.balance],
                ["Equity", snapshot.equity],
                ["Floating P/L", snapshot.profit],
                ["Free margin", snapshot.freeMargin],
              ] as const
            ).map(([name, n]) => (
              <div key={name} className="tile">
                {name}
                <strong>{format(n)}</strong>
              </div>
            ))}
          </div>
          <span className="home-kicker">
            OPEN POSITIONS · {snapshot.positions.length}
          </span>
          <div className="tiles">
            {snapshot.positions.map((p, i) => (
              <article key={i} className="tile">
                <strong>
                  {p.symbol} · {p.side}
                </strong>
                <p>
                  {p.lots} lots · Entry {p.entry} · Mark {p.current}
                </p>
                <span>
                  Floating P/L · {format(p.profit)} {snapshot.currency}
                </span>
              </article>
            ))}
          </div>
        </>
      ) : (
        !error && <p>{handle ? "Reading file…" : "No snapshot loaded."}</p>
      )}
    </>
  );
}
export default function Page() {
  return (
    <Workspace title="MT5 Accounts">
      <Monitor />
    </Workspace>
  );
}
