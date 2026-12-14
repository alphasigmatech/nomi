"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMember } from "../member/member-provider";
import type { Curve } from "../../server/official-data";
import "./workspace.css";

function YieldPreview() {
  const [curves, set] = useState<Curve[] | null>(null);
  const [index, select] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/context", {
      signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(16000)]),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => set(d?.curves ?? []))
      .catch(() => set([]));
    return () => ctrl.abort();
  }, []);
  const series = curves?.[index];
  const points = series?.points ?? [];
  const levels =
    curves?.flatMap((c) =>
      c.points.flatMap((p) => (p.value === null ? [] : [p.value])),
    ) ?? [];
  const min = Math.min(...levels) - 0.08,
    max = Math.max(...levels) + 0.08;
  const x = (i: number) => 28 + (444 * i) / Math.max(points.length - 1, 1);
  const y = (v: number) => 190 - ((v - min) / (max - min)) * 162;
  const rate = points.find((p) => p.label === "10Y")?.value;
  return (
    <section className="yield-preview">
      <div className="home-line">
        <b>US TREASURY / YIELD CURVE</b>
        <span>USD</span>
      </div>
      {!series ? (
        <p role="status">
          {curves
            ? "The yield curve is unavailable. Check the Treasury source below."
            : "Loading Treasury observations…"}
        </p>
      ) : (
        <>
          <div className="home-line">
            <div>
              <strong>{rate != null ? rate.toFixed(2) + "%" : "—"}</strong> 10Y
            </div>
            <time>{series.date}</time>
          </div>
          <svg
            viewBox="0 0 500 232"
            role="img"
            aria-label={"Treasury yields on " + series.date}
          >
            {[28, 68, 108, 148, 188].map((h) => (
              <path
                key={h}
                d={"M0 " + h + "H500"}
                stroke="#29433f"
                strokeDasharray="3 5"
              />
            ))}
            {points.map((p, i) => {
              const prev = points[i - 1]?.value;
              return (
                <g key={p.label}>
                  <path d={"M" + x(i) + " 12V200"} stroke="#203431" />
                  {p.value != null && (
                    <>
                      {prev != null && (
                        <line
                          x1={x(i - 1)}
                          x2={x(i)}
                          y1={y(prev)}
                          y2={y(p.value)}
                          stroke="#68efba"
                          strokeWidth="3"
                        />
                      )}
                      <circle cx={x(i)} cy={y(p.value)} r="4" fill="#68efba">
                        <title>
                          {p.label} · {p.value}%
                        </title>
                      </circle>
                      {i % 2 === 0 && (
                        <text
                          x={x(i)}
                          y={y(p.value) - 12}
                          textAnchor="middle"
                          fill="#e4fff7"
                          fontSize="13"
                        >
                          {p.value.toFixed(2)}
                        </text>
                      )}
                    </>
                  )}
                  <text
                    x={x(i)}
                    y="222"
                    textAnchor="middle"
                    fill="#a4bab7"
                    fontSize="12"
                  >
                    {p.label}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="home-line">
            <span>Observation date</span>
            <div>
              {curves?.slice(0, 2).map((c, i) => (
                <button
                  key={c.date}
                  aria-pressed={index === i}
                  onClick={() => select(i)}
                >
                  {i ? "Previous" : "Latest"}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="home-line">
        <a
          target="_blank"
          rel="noreferrer"
          href="https://home.treasury.gov/resource-center/data-chart-center/interest-rates"
        >
          Source · US Treasury ↗
        </a>
        <Link href="/overview">All indicators →</Link>
      </div>
    </section>
  );
}
const paths = [
  [
    "01",
    "Market overview",
    "Compare rates, positioning and economic releases with their sources and dates.",
    "/overview",
  ],
  [
    "02",
    "Screener",
    "Browse Forex, commodities, stocks and crypto. Star the instruments you follow.",
    "/overview?view=screener",
  ],
  [
    "03",
    "Research Hub",
    "Read published market commentary and compare the outlook with your own notes.",
    "/research",
  ],
];
export function Landing() {
  const { user } = useMember();
  return (
    <main className="nomi-home">
      <div className="home-line home-nav">
        <Link className="brand" href="/">
          NOMI<span> / TERMINAL</span>
        </Link>
        <nav>
          <Link href="/overview">Markets</Link>
          <Link href="/research">Research</Link>
          <Link href="/vault">Vault</Link>
          <Link className="home-link" href="/account">
            {user ? "Account" : "Sign in"}
          </Link>
        </nav>
      </div>
      <div className="home-hero">
        <div>
          <b className="home-kicker">NOMI　/　MARKET RESEARCH</b>
          <h1>
            Follow the markets.
            <br />
            <em>Build your view.</em>
          </h1>
          <p>
            Track your favourite instruments alongside economic releases and
            independent research. Start with a chart, then check the evidence
            behind it.
          </p>
          <div className="home-actions">
            <Link className="home-link active" href="/overview">
              Open terminal →
            </Link>
            <Link className="home-link" href={user ? "/dashboard" : "/account"}>
              {user ? "My dashboard" : "Join Nomi"}
            </Link>
          </div>
          <small>Explore public markets and research without an account.</small>
        </div>
        <YieldPreview />
      </div>
      <div className="home-paths">
        {paths.map(([num, label, description, url]) => (
          <Link key={url} href={url}>
            <b>
              {num}　/　{label} <span>↗</span>
            </b>
            <p>{description}</p>
          </Link>
        ))}
      </div>
      <div className="home-line home-fine">
        <span>
          For education and research. Trading involves risk. Market data may be
          delayed.
        </span>
        <Link href="/trust">Trust &amp; access →</Link>
        <Link href="/overview?view=watcher">Open Watcher →</Link>
      </div>
    </main>
  );
}
