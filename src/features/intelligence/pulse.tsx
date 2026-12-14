"use client";
import { useBiasAlert } from "../alerts";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useDashboardData } from "../terminal/data-status";
import { analyse, type Profile } from "./tone";
import { profiles } from "./profiles";
import { bias, fresh } from "./bias";
import "./pulse.css";
export function Pulse({
  symbol,
  change,
}: {
  symbol: Profile;
  change?: (s: Profile) => void;
}) {
  const { context, stress, news, positioning } = useDashboardData();
  const [now, set] = useState(0);
  useEffect(() => {
    set(Date.now());
    const t = setInterval(() => set(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const [, , , challenge, code] = profiles[symbol];
  const result = bias(
    symbol,
    code,
    context.data,
    positioning.data,
    analyse(news.data?.items ?? [], symbol, now),
    now,
  );
  const waiting =
    !now || context.loading || news.loading || (!!code && positioning.loading);
  useBiasAlert(
    symbol,
    result.label,
    !waiting && !context.error && !news.error && !positioning.error,
  );
  const reading =
    stress.data?.status === "ok" ? stress.data.observations[0] : null;
  const liveStress =
    reading?.value != null &&
    fresh(reading.date, 21, now) &&
    stress.data?.delivery !== "snapshot";
  const curve = context.data?.curves[0];
  const point = (term: string) =>
    curve?.points.find((p) => p.label === term)?.value;
  const long = point("10Y"),
    short = point("2Y");
  const slope =
    long != null && short != null && fresh(curve?.date, 7, now)
      ? Math.round((long - short) * 100)
      : null;
  const real = context.data?.real?.[0];
  return (
    <section className="pulse" aria-label="Market conditions and bias">
      <div className="pulse-grid">
        <div>
          <small>Instrument</small>
          {change ? (
            <select
              value={symbol}
              aria-label="Bias instrument"
              onChange={(e) => change(e.target.value as Profile)}
            >
              {Object.keys(profiles).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          ) : (
            <b>{symbol}</b>
          )}
        </div>
        <div>
          <small>Fundamental bias</small>
          <b data-bias={waiting ? "" : result.label}>
            {waiting ? "Checking…" : result.label}
          </b>
          <span>
            {waiting
              ? "Gathering evidence"
              : result.up + " supportive · " + result.down + " opposing"}
          </span>
        </div>
        <div>
          <small>Signal agreement</small>
          <b>
            {waiting
              ? "Checking…"
              : result.agreement === null
                ? "—"
                : result.agreement + "%"}
          </b>
          <span>
            {waiting
              ? "Gathering evidence"
              : result.coverage +
                "/" +
                result.factors.length +
                " coverage · " +
                (result.up + result.down) +
                " votes"}
          </span>
        </div>
        <div>
          <small>US financial stress</small>
          <b>
            {stress.loading
              ? "Checking…"
              : !liveStress
                ? "No fresh reading"
                : reading.value! > 0
                  ? "Above average"
                  : reading.value! < 0
                    ? "Below average"
                    : "Average"}
          </b>
          <span>
            {reading?.value != null
              ? reading.value.toFixed(3) +
                " · " +
                reading.date +
                (stress.data?.delivery === "snapshot"
                  ? " · snapshot"
                  : !liveStress
                    ? " · older"
                    : "")
              : "Weekly"}
          </span>
        </div>
        <div>
          <small>US curve · 10Y − 2Y</small>
          <b>{slope == null ? "—" : (slope > 0 ? "+" : "") + slope + " bp"}</b>
          <span>
            {slope == null
              ? "Awaiting fresh data"
              : (slope < 0 ? "Inverted" : slope > 0 ? "Positive" : "Flat") +
                " · " +
                curve?.date}
          </span>
        </div>
        <div>
          <small>10Y real yield</small>
          <b>
            {real && fresh(real.date, 7, now)
              ? real.value.toFixed(2) + "%"
              : "—"}
          </b>
          <span>{real?.date ?? "Unavailable"}</span>
        </div>
      </div>
      <details>
        <summary>Why this bias? · {symbol}</summary>
        <div className="pulse-grid">
          {result.factors.map((f) => (
            <div key={f.name}>
              <small>{f.name}</small>
              <b>
                {f.sign === null
                  ? "Excluded"
                  : f.sign === 0
                    ? "Neutral"
                    : f.sign > 0
                      ? "Supportive"
                      : "Opposing"}
              </b>
              <span>{f.detail}</span>
            </div>
          ))}
        </div>
        <p>
          Agreement shows the larger share of bullish or bearish votes when at
          least two factors vote. It is not a win probability. Coverage includes
          neutral readings.{" "}
          <Link href={"/intelligence/premium?symbol=" + symbol}>
            Prediction validation →
          </Link>
        </p>
        <p>
          Two aligned factors are required. Opposing directions give a mixed
          reading. Flat or missing data adds no vote. Headline tone needs three
          distinct directional headlines.{" "}
          {symbol !== "USOIL" &&
            "Higher US yields favour the dollar in this model. "}{" "}
          {symbol === "USDJPY" && "Yen positioning is inverted. "}Stress and
          curve levels provide context only. This rule-based view combines
          different time horizons and has no validated predictive accuracy.
        </p>
        <p>
          {challenge}{" "}
          {change && <Link href="/intelligence">Open Intelligence →</Link>}
        </p>
      </details>
    </section>
  );
}
