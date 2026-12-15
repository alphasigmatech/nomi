"use client";
import { useState, useEffect } from "react";
import { Workspace } from "../../../features/workspace/shell";
import { memberAPI, useMember } from "../../../features/member/member-provider";
import { monitors, type Health } from "./health";
import "./data.css";

function time(value?: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString().slice(0, 16).replace("T", " ") + " UTC"
    : "—";
}
function Feed({
  monitor,
  owner,
}: {
  monitor: (typeof monitors)[number];
  owner: string;
}) {
  const [data, setData] = useState<Health>();
  const [failure, fail] = useState("");
  const [success, remember] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const key = "nomi-feed-check:" + owner + ":" + monitor.path;
    try {
      remember(localStorage.getItem(key));
    } catch {
      /* Browser storage is optional. */
    }
    async function run() {
      const r = await fetch("/api/" + monitor.path, {
        cache: "no-store",
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(24000),
        ]),
      });
      if (!r.ok) {
        fail("Nomi API returned HTTP " + r.status);
        return;
      }
      const next = monitor.read(await r.json());
      if (controller.signal.aborted) return;
      setData(next);
      if (
        (next.state === "Available" || next.state === "Older data") &&
        next.checkedAt
      ) {
        remember(next.checkedAt);
        try {
          localStorage.setItem(key, next.checkedAt);
        } catch {
          /* Keep the current check in memory. */
        }
      }
    }
    run().catch((e) => {
      if (!controller.signal.aborted)
        fail(
          e.name === "TimeoutError"
            ? "API timed out"
            : "Feed unreachable or invalid response",
        );
    });
    return () => controller.abort();
  }, [monitor, owner]);
  const state = failure ? "Unavailable" : (data?.state ?? "Checking");
  return (
    <section className="tile feed-card" data-state={state}>
      <span className="feed-state" role="status">
        {state}
      </span>
      <strong>{monitor.name}</strong>
      {failure && <p role="alert">{failure}</p>}
      {data?.rows.map((r) => (
        <div key={r.label} className="feed-reading">
          <span>{r.label}</span>
          <span data-warning={r.stale || r.snapshot || !r.date}>
            {r.date || "Unavailable"}
            {r.snapshot && " · saved"}
            {r.stale && " · old"}
          </span>
        </div>
      ))}
      {data?.errors.map((msg) => (
        <p key={msg}>{msg}</p>
      ))}
      <small>
        {monitor.path === "stress" && state === "Snapshot"
          ? "Snapshot saved"
          : "Feed checked"}{" "}
        · {time(data?.checkedAt)}
        <br />
        Last complete check · {time(success)}
      </small>
    </section>
  );
}
function Monitor() {
  const { user } = useMember();
  const [refs, set] = useState<[string, string][]>();
  const [failure, fail] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    memberAPI("/api/admin/data")
      .then((d) => {
        if (!Array.isArray(d.references)) throw Error();
        if (live) set(d.references);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [revision]);
  return (
    <>
      <div className="home-line">
        <span className="home-kicker">MARKET FEEDS / ON DEMAND</span>
        <a href="/admin/bridge">MT5 Data Bridge →</a>
        <button
          disabled={!refs && !failure}
          onClick={() => {
            fail(false);
            set(undefined);
            refresh((v) => v + 1);
          }}
        >
          {failure ? "Retry" : "Refresh checks"}
        </button>
      </div>
      {failure ? (
        <p role="alert">
          Cannot verify admin access or load the directory. Check your session
          and retry.
        </p>
      ) : !refs ? (
        <p>Checking permissions…</p>
      ) : (
        <>
          <p>
            Dates show observations or publication dates. Checks may use cached
            data. This browser remembers the last complete check for each feed,
            excluding partial results and snapshots.
          </p>
          <div className="tiles">
            {monitors.map((m) => (
              <Feed key={m.path} monitor={m} owner={user!.id} />
            ))}
            <section className="tile feed-card">
              <span className="feed-state">Manual check</span>
              <strong>TradingView</strong>
              <p>
                Third-party widgets report availability in the terminal. Check a
                chart and a screener directly. Quotes may be delayed.
              </p>
              <a href="/overview">Open terminal →</a>
            </section>
          </div>
          <section className="tile">
            <strong>Licensing & attribution</strong>
            <p>
              Keep TradingView branding and attribution on embeds. Preserve
              headline publishers and original article links. Keep the St. Louis
              Fed index name and observation date with stress readings.
            </p>
            <p>
              Rights review pending. Verify each provider’s terms before
              expanding redistribution or commercial use. No broker or charting
              licence approval is implied.
            </p>
            <details>
              <summary>Market data references</summary>
              <div className="feed-links">
                {refs.map(([label, url]) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {label} ↗
                  </a>
                ))}
              </div>
            </details>
          </section>
        </>
      )}
    </>
  );
}
export default function Page() {
  return (
    <Workspace title="Data Management" access="admin">
      <Monitor />
    </Workspace>
  );
}
