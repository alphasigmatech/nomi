"use client";
import { useEffect, useState } from "react";
import { useAlerts } from "../alerts";
import type { Profile } from "./tone";
type Reading = { at: number; label: string };
const local = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZoneName: "short",
});
export function BiasTime({ at }: { at: number }) {
  const date = new Date(at);
  return Number.isFinite(date.getTime()) ? (
    <time dateTime={date.toISOString()}>{local.format(date)}</time>
  ) : null;
}
export function BiasHistory({ symbol }: { symbol: Profile }) {
  const [rows, set] = useState<Reading[]>(),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  const { settings, loaded } = useAlerts();
  const changes = loaded
    ? settings.changes.filter((c) => c.symbol === symbol).slice(0, 5)
    : [];
  useEffect(() => {
    const c = new AbortController();
    const reload = () => retry((x) => x + 1);
    fail(false);
    fetch("/api/bias-history?symbol=" + symbol, {
      signal: AbortSignal.any([c.signal, AbortSignal.timeout(15000)]),
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!Array.isArray(data.rows)) throw Error();
        if (!c.signal.aborted) set(data.rows);
      })
      .catch(() => {
        if (!c.signal.aborted) {
          fail(true);
          set(undefined);
        }
      });
    const t = setTimeout(reload, 300000);
    return () => {
      c.abort();
      clearTimeout(t);
    };
  }, [symbol, attempt]);
  const latest = rows?.at(-1);
  const jumps =
    rows
      ?.flatMap((row, i) => {
        const prior = rows[i - 1];
        if (!prior) return [];
        const gap =
          Math.floor(row.at / 3600000) - Math.floor(prior.at / 3600000) - 1;
        if (!gap && row.label === prior.label) return [];
        return [{ ...row, from: prior.label, gap }];
      })
      .reverse() ?? [];
  return (
    <div className="bias-log">
      <div>
        <strong>{symbol} · Shared observations · 7 days</strong>
        {failed ? (
          <p>
            History unavailable.{" "}
            <button onClick={() => retry((x) => x + 1)}>Retry</button>
          </p>
        ) : !rows ? (
          <p>Loading history…</p>
        ) : !latest ? (
          <p>No observations this week.</p>
        ) : (
          <>
            <p>
              Latest · {latest.label} · <BiasTime at={latest.at} />
              {Date.now() - latest.at > 7200000 ? " · Overdue" : ""}
            </p>
            {jumps.length ? (
              jumps.slice(0, 8).map((r) => (
                <p key={r.at}>
                  <BiasTime at={r.at} /> ·{" "}
                  {r.from === r.label ? r.label : r.from + " → " + r.label}
                  {r.gap > 0 && (
                    <em>
                      {" "}
                      · {r.gap} missing hourly{" "}
                      {r.gap === 1 ? "sample" : "samples"}
                    </em>
                  )}
                </p>
              ))
            ) : (
              <p>No recorded changes.</p>
            )}
          </>
        )}
      </div>
      <div>
        <strong>Observed in this browser</strong>
        {!loaded ? (
          <p>Loading…</p>
        ) : !changes.length ? (
          <p>No changes observed for {symbol} yet.</p>
        ) : (
          changes.map((c) => (
            <p key={c.at}>
              <BiasTime at={c.at} /> · {c.from} → {c.to}
            </p>
          ))
        )}
        <p>
          Times show when a reading was observed. Market releases may be older.
        </p>
      </div>
    </div>
  );
}
