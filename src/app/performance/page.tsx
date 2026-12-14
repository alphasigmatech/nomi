"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Workspace } from "../../features/workspace/shell";
import { memberAPI } from "../../features/member/member-provider";
type Row = {
  symbol: string;
  side: string;
  open: number;
  favourable: number;
  adverse: number;
  flat: number;
};
function Report({ days }: { days: number }) {
  const [data, set] = useState<{ date: string; rows: Row[] }>(),
    [error, fail] = useState(false),
    [symbol, select] = useState(""),
    [side, choose] = useState("");
  useEffect(() => {
    let live = true;
    memberAPI("/api/performance?days=" + days)
      .then((d) => {
        if (live) set(d);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [days]);
  if (error)
    return <p role="alert">Performance unavailable. Reload to retry.</p>;
  if (!data) return <p role="status">Loading journal…</p>;
  if (!data.rows.length)
    return (
      <section className="tile">
        <strong>No trades in this period</strong>
        <Link href="/journal">Record a trade →</Link>
      </section>
    );
  const rows = data.rows.filter(
    (r) => (!symbol || r.symbol === symbol) && (!side || r.side === side),
  );
  const sum = (key: "open" | "favourable" | "adverse" | "flat") =>
    rows.reduce((total, r) => total + r[key], 0);
  const good = sum("favourable"),
    bad = sum("adverse"),
    flat = sum("flat"),
    closed = good + bad + flat;
  return (
    <>
      <div className="tools">
        <label>
          Instrument
          <select value={symbol} onChange={(e) => select(e.target.value)}>
            <option value="">All instruments</option>
            {Array.from(new Set(data.rows.map((r) => r.symbol))).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Direction
          <select value={side} onChange={(e) => choose(e.target.value)}>
            <option value="">Both directions</option>
            <option>Long</option>
            <option>Short</option>
          </select>
        </label>
      </div>
      <small>Journal · Trade dates through {data.date} UTC</small>
      {!rows.length ? (
        <p>No matching trades.</p>
      ) : (
        <>
          <div className="tiles">
            {[
              [
                "Favourable rate",
                closed ? ((good / closed) * 100).toFixed(1) + "%" : "—",
              ],
              ["Closed trades", closed],
              ["Open trades", sum("open")],
            ].map(([name, value]) => (
              <div className="tile" key={name}>
                {name}
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="tile">
            <span className="home-kicker">CLOSED OUTCOMES</span>
            {closed > 0 && (
              <div
                style={{ display: "flex", height: 10, margin: "16px 0" }}
                aria-hidden
              >
                {[good, flat, bad].map((n, i) => (
                  <span
                    key={i}
                    style={{
                      flex: n,
                      background: ["#66edb3", "#96abc1", "#ff7575"][i],
                    }}
                  />
                ))}
              </div>
            )}
            <div className="home-line">
              <span style={{ color: "#66edb3" }}>Favourable · {good}</span>
              <span>Flat · {flat}</span>
              <span style={{ color: "#ff7575" }}>Adverse · {bad}</span>
            </div>
          </section>
          <div className="tiles">
            {rows.map((r) => (
              <article className="tile" key={r.symbol + r.side}>
                <strong>
                  {r.symbol} · {r.side}
                </strong>
                <p>
                  {r.favourable} favourable · {r.flat} flat · {r.adverse}{" "}
                  adverse
                </p>
                <small>{r.open} open</small>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}
function Analysis() {
  const [days, set] = useState(0);
  return (
    <>
      <div className="home-line">
        <span className="home-kicker">PRIVATE / MANUAL TRADES</span>
        <Link href="/journal">Trade Journal →</Link>
      </div>
      <p>
        A higher exit for a long or a lower exit for a short counts as
        favourable. The rate includes flat trades and excludes open trades. This
        measures price direction only. Size, fees and account returns are
        excluded.
      </p>
      <div className="tools">
        {[7, 30, 90, 0].map((n) => (
          <button key={n} aria-pressed={days === n} onClick={() => set(n)}>
            {n ? n + " days" : "All time"}
          </button>
        ))}
      </div>
      <Report days={days} key={days} />
    </>
  );
}
export default function Page() {
  return (
    <Workspace title="Performance">
      <Analysis />
    </Workspace>
  );
}
