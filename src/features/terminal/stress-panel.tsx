"use client";
import { useEffect, useState } from "react";
import {
  stressSource,
  stressDownload,
  stressMeaning,
  stressWeeklyChange,
  type StressData,
  type StressObservation,
} from "../../server/stress-data";
const format = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(4)}`;
const timestamp = (date: string) =>
  new Date(date).toLocaleString("en-GB", { timeZone: "UTC", hour12: false }) +
  " UTC";
function StressChart({ observations }: { observations: StressObservation[] }) {
  const history = [...observations].reverse();
  const values = history.flatMap((o) => (o.value === null ? [] : [o.value]));
  const min = Math.min(0, ...values) - 0.1,
    max = Math.max(0, ...values) + 0.1;
  const start = Date.parse(history[0].date),
    end = Date.parse(history.at(-1)!.date);
  const x = (date: string) =>
    48 + ((Date.parse(date) - start) / Math.max(1, end - start)) * 490;
  const y = (value: number) => 180 - ((value - min) / (max - min)) * 145;
  let previous: StressObservation | null = null;
  const path = history
    .map((o) => {
      if (o.value === null) {
        previous = null;
        return "";
      }
      const command =
        previous &&
        Date.parse(o.date) - Date.parse(previous.date) === 7 * 86400000
          ? "L"
          : "M";
      previous = o;
      return `${command}${x(o.date)},${y(o.value)}`;
    })
    .join(" ");
  return (
    <svg
      className="stress-chart"
      viewBox="0 0 570 220"
      role="img"
      aria-label="Recent weekly financial stress index. Dashed line marks the normal-condition zero baseline."
    >
      {[min, 0, max].map((v, i) => (
        <g key={i}>
          <line
            x1="45"
            x2="540"
            y1={y(v)}
            y2={y(v)}
            stroke={v === 0 ? "#e8bd62" : "#29363e"}
            strokeDasharray={v === 0 ? "5 4" : undefined}
          />
          <text x="2" y={y(v) + 4}>
            {v.toFixed(2)}
          </text>
        </g>
      ))}
      <path d={path} stroke="#6bbcff" strokeWidth="2" fill="none" />
      {history.map((o) =>
        o.value === null ? null : (
          <circle
            key={o.date}
            cx={x(o.date)}
            cy={y(o.value)}
            r="3"
            fill="#6bbcff"
          >
            <title>
              {o.date}: {format(o.value)}
            </title>
          </circle>
        ),
      )}
      <text x="48" y="208">
        {history[0].date}
      </text>
      <text x="538" y="208" textAnchor="end">
        {history.at(-1)!.date}
      </text>
    </svg>
  );
}
export function StressPanel() {
  const [data, setData] = useState<StressData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stress", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error("FRED unavailable");
        return r.json() as Promise<StressData>;
      })
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const latest = data?.observations[0];
  const change = data ? stressWeeklyChange(data.observations) : null;
  const available = data?.status === "ok" && latest?.value != null;
  const stale = latest
    ? Date.now() - Date.parse(latest.date) > 21 * 86400000
    : false;
  const retry = () => {
    setError(false);
    setData(null);
    setAttempt((v) => v + 1);
  };
  return (
    <div className="stress-panel">
      <div className="dashboard-source">
        ST. LOUIS FED / STLFSI4 / WEEKLY, ENDING FRIDAY
      </div>
      <p className="note">
        Official St. Louis Fed Financial Stress Index, version 4. Index units,
        not a percentage. Not seasonally adjusted.
      </p>
      {!data && !error && (
        <p className="note" role="status">
          Loading the published indicator…
        </p>
      )}
      {(error || (data && !available)) && (
        <p className="note" role="status">
          The published reading is unavailable.{" "}
          <button onClick={retry}>Retry stress data</button>
        </p>
      )}
      {data?.delivery === "snapshot" && (
        <p className="news-notice" role="status">
          Saved official snapshot · FRED could not be refreshed from this
          server. Retrieved {timestamp(data.checkedAt)}. Observation and
          source-update dates below are retained from that snapshot.
        </p>
      )}
      {available && (
        <>
          <div className="stress-reading">
            <strong>{format(latest!.value!)}</strong>
            <span>{stressMeaning(latest!.value!)}</span>
            <small>Observation: week ending {latest!.date}</small>
            <small>
              Weekly change:{" "}
              {change === null
                ? "Unavailable"
                : `${format(change)} index points`}
              {change !== null
                ? ` · ${change > 0 ? "Stress increased" : change < 0 ? "Stress decreased" : "Unchanged"} from the previous week`
                : ""}
            </small>
          </div>
          {stale && (
            <p className="news-notice" role="status">
              Latest available observation is over 21 days old. Check the source
              for release delays.
            </p>
          )}
          <StressChart observations={data!.observations} />
          <details className="stress-history">
            <summary>Recent weekly readings</summary>
            <table>
              <caption>STLFSI4 · index points</caption>
              <thead>
                <tr>
                  <th>Week ending</th>
                  <th>Reading</th>
                </tr>
              </thead>
              <tbody>
                {data!.observations.map((o) => (
                  <tr key={o.date}>
                    <td>{o.date}</td>
                    <td>{o.value === null ? "—" : format(o.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
      <div className="stress-explanation">
        <h3>What the reading means</h3>
        <p>
          The index combines 18 weekly financial series: seven interest rates,
          six yield spreads and five other indicators.
        </p>
        <ul>
          <li>
            <b>Above zero:</b> stress is above its historical average.
          </li>
          <li>
            <b>Below zero:</b> stress is below its historical average.
          </li>
          <li>
            <b>Zero:</b> the index’s normal-condition baseline.
          </li>
        </ul>
        <p>
          A rising reading means stress increased, even if it remains below
          zero. This is a broad financial-conditions indicator, not a market
          forecast or buy/sell signal. Published values may be revised.
        </p>
      </div>
      <div className="official-source">
        Source: Federal Reserve Bank of St. Louis, St. Louis Fed Financial
        Stress Index [STLFSI4], retrieved from{" "}
        <a href={stressSource} target="_blank" rel="noopener noreferrer">
          FRED ↗
        </a>{" "}
        ·{" "}
        <a href={stressDownload} target="_blank" rel="noopener noreferrer">
          Official data download ↗
        </a>
        <br />
        FRED last updated:{" "}
        {data?.sourceUpdatedAt
          ? timestamp(data.sourceUpdatedAt)
          : "Unavailable — see source"}
        <br />
        Last checked by Nomi: {data ? timestamp(data.checkedAt) : "Pending"}
        <br />
        Observation week and source update time are separate. Source requests
        cached for up to 6 hours.
      </div>
    </div>
  );
}
