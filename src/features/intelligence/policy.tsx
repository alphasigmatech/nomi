"use client";
import { useEffect, useState } from "react";
import {
  spread,
  banks,
  codes,
  type Rates,
  type Bank,
} from "../../server/policy";
import type { Profile } from "./tone";
export function Policy({ symbol }: { symbol: Profile }) {
  const [feed, set] = useState<{ data: Rates; saved: Bank[] }>(),
    [failed, fail] = useState(false),
    [refresh, reload] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fail(false);
    fetch("/api/policy", {
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(18000)]),
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const payload = await r.json();
        if (!abort.signal.aborted) set(payload);
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    return () => abort.abort();
  }, [refresh]);
  const other =
    symbol === "EURUSD"
      ? "XM"
      : symbol === "GBPUSD"
        ? "GB"
        : symbol === "USDJPY"
          ? "JP"
          : null;
  const base = other && other !== "JP" ? other : "US",
    quote = other === "JP" ? "JP" : "US";
  const gap = feed && other ? spread(feed.data, base, quote) : null;
  return (
    <div className="intel-body">
      <div className="intel-label">BIS / DAILY POLICY RATES</div>
      <p>
        Published observations can lag decisions. Open a bank to check the
        latest statement. Highlighted banks relate to {symbol}.
      </p>
      {failed ? (
        <button onClick={() => reload(refresh + 1)}>Retry policy rates</button>
      ) : !feed ? (
        <p>Loading policy rates…</p>
      ) : (
        <>
          {other && (
            <div className="intel-row">
              <div>
                {banks[base][0]} minus {banks[quote][0]}
                <small>Common observation · {gap?.date || "Unavailable"}</small>
              </div>
              <b>{gap ? (gap.bp > 0 ? "+" : "") + gap.bp + " bp" : "—"}</b>
            </div>
          )}
          {codes.map((code) => {
            const [name, basis, url] = banks[code],
              series = feed.data[code],
              latest = series[0],
              prior = series.findIndex((row) => row.rate !== latest.rate);
            return (
              <div
                className="intel-row"
                key={code}
                style={{ opacity: code === "US" || code === other ? 1 : 0.78 }}
              >
                <div>
                  <a href={url} target="_blank" rel="noreferrer">
                    {name} ↗
                  </a>{" "}
                  · {basis}
                  <small>
                    {latest.date}
                    {feed.saved.includes(code) ? " · saved snapshot" : ""}
                    {Date.now() - Date.parse(latest.date) > 14 * 86400000
                      ? " · older observation"
                      : ""}
                  </small>
                </div>
                <div>
                  <b>{latest.rate}%</b>
                  <small>
                    {prior > 0
                      ? "From " +
                        series[prior].rate +
                        "% on " +
                        series[prior - 1].date
                      : "No change observed since " + series.at(-1)?.date}
                  </small>
                </div>
              </div>
            );
          })}
        </>
      )}
      <a
        target="_blank"
        rel="noreferrer"
        href="https://data.bis.org/topics/CBPOL"
      >
        Bank for International Settlements · Method and data ↗
      </a>
    </div>
  );
}
