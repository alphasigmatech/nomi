"use client";
import { useEffect, useState } from "react";
import type { ContextData, Curve } from "../../server/official-data";

// Share one request across both panels; remounts reuse it for this visit.
let request: Promise<ContextData> | null = null;
function getContext() {
  if (!request)
    request = fetch("/api/context")
      .then((r) => {
        if (!r.ok) throw new Error("Context unavailable");
        return r.json() as Promise<ContextData>;
      })
      .catch((error) => {
        request = null;
        throw error;
      });
  return request;
}
function CurveChart({ curves }: { curves: Curve[] }) {
  const values = curves.flatMap((c) =>
    c.points.flatMap((p) => (p.value === null ? [] : [p.value])),
  );
  const low = Math.floor(Math.min(...values) * 2) / 2 - 0.25;
  const high = Math.ceil(Math.max(...values) * 2) / 2 + 0.25;
  const x = (i: number) => 48 + i * 48;
  const y = (value: number) => 220 - ((value - low) / (high - low)) * 180;
  return (
    <svg
      viewBox="0 0 570 265"
      className="yield-chart"
      role="img"
      aria-label="US Treasury par yields by maturity. Exact values are in the table below."
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const value = low + ((high - low) * i) / 4;
        return (
          <g key={i}>
            <line
              x1="45"
              x2="535"
              y1={y(value)}
              y2={y(value)}
              stroke="#2b353b"
            />
            <text x="3" y={y(value) + 4}>
              {value.toFixed(1)}%
            </text>
          </g>
        );
      })}
      {curves[0].points.map((p, i) => (
        <text key={p.label} x={x(i)} y="248" textAnchor="middle">
          {p.label}
        </text>
      ))}
      {[...curves].reverse().map((curve, rev) => {
        const latest = curve.date === curves[0].date;
        // Separate segments when a maturity is missing; never interpolate a missing quote.
        let previous = false;
        const path = curve.points
          .map((p, i) => {
            if (p.value === null) {
              previous = false;
              return "";
            }
            const command = previous ? "L" : "M";
            previous = true;
            return `${command}${x(i)},${y(p.value)}`;
          })
          .join(" ");
        return (
          <g key={rev} stroke={latest ? "#6bbcff" : "#e8bd62"}>
            <path
              d={path}
              fill="none"
              strokeWidth="2"
              strokeDasharray={latest ? undefined : "5 5"}
            />
            {curve.points.map((p, i) =>
              p.value === null ? null : (
                <circle
                  key={p.label}
                  cx={x(i)}
                  cy={y(p.value)}
                  r="3"
                  fill={latest ? "#6bbcff" : "#e8bd62"}
                >
                  <title>
                    {curve.date} · {p.label}: {p.value.toFixed(2)}%
                  </title>
                </circle>
              ),
            )}
          </g>
        );
      })}
    </svg>
  );
}
export function OfficialPanel({ kind }: { kind: "macro" | "yield" }) {
  const [data, setData] = useState<ContextData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    getContext()
      .then((value) => {
        if (active) setData(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const retry = () => {
    request = null;
    setError(false);
    setData(null);
    setAttempt((v) => v + 1);
  };
  const curves = data?.curves ?? [];
  const latest = curves[0];
  const two = latest?.points.find((p) => p.label === "2Y")?.value;
  const ten = latest?.points.find((p) => p.label === "10Y")?.value;
  const spread = two != null && ten != null ? (ten - two) * 100 : null;
  return (
    <div className="official-panel">
      <div className="dashboard-source">UNITED STATES / OFFICIAL DATA</div>
      <p className="note">
        {kind === "macro"
          ? "Monthly economic releases. Each tile shows its observation month; releases may be revised."
          : "Daily Treasury par yields · latest available business day versus the previous available day. Maturities are equally spaced."}
      </p>
      {!data && !error && (
        <p role="status" className="note">
          Loading official data…
        </p>
      )}
      {error && (
        <p role="status" className="note">
          Official data could not load.{" "}
          <button onClick={retry}>Retry data</button>
        </p>
      )}
      {data && kind === "macro" && (
        <div className="macro-tiles">
          {data.metrics.map((metric) => (
            <article key={metric.id}>
              <h3>{metric.label}</h3>
              <strong>
                {metric.value === null
                  ? "Unavailable"
                  : metric.value.toLocaleString("en-US", {
                      maximumFractionDigits: metric.unit === "K jobs" ? 0 : 1,
                    })}{" "}
                <small>{metric.value === null ? "" : metric.unit}</small>
              </strong>
              <p>
                Data updated: {metric.date ?? "Unavailable"}{" "}
                <span>(observation month)</span>
              </p>
              <p>{metric.note}</p>
              <a href={metric.url} target="_blank" rel="noopener noreferrer">
                BLS · {metric.id} →
              </a>
            </article>
          ))}
        </div>
      )}
      {data &&
        kind === "yield" &&
        (latest ? (
          <>
            <div className="curve-summary">
              <strong>
                {spread === null
                  ? "Spread unavailable"
                  : `${spread >= 0 ? "+" : ""}${spread.toFixed(0)} bp`}
                <small>10Y − 2Y spread</small>
              </strong>
              <span>
                Data updated: {latest.date}
                <br />
                <small>Previous: {curves[1]?.date ?? "Unavailable"}</small>
              </span>
            </div>
            <div className="curve-legend">
              <span>━ {latest.date}</span>
              {curves[1] && <span>┄ {curves[1].date}</span>}
            </div>
            <CurveChart curves={curves} />
            <div className="curve-table">
              <table>
                <caption>US Treasury par yields (%)</caption>
                <thead>
                  <tr>
                    <th>Maturity</th>
                    {curves.map((c) => (
                      <th key={c.date}>{c.date}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {latest.points.map((p, i) => (
                    <tr key={p.label}>
                      <th>{p.label}</th>
                      {curves.map((c) => (
                        <td key={c.date}>
                          {c.points[i].value?.toFixed(2) ?? "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p role="status" className="note">
            Treasury observations are unavailable.{" "}
            <button onClick={retry}>Retry data</button>
          </p>
        ))}
      {data &&
        kind === "macro" &&
        data.metrics.some((m) => m.value === null) && (
          <p className="note" role="status">
            Some observations are unavailable.{" "}
            <button onClick={retry}>Retry data</button>
          </p>
        )}
      <footer className="official-source">
        Source:{" "}
        <a
          href={
            kind === "macro"
              ? "https://www.bls.gov/"
              : "https://home.treasury.gov/resource-center/data-chart-center/interest-rates"
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          {kind === "macro"
            ? "U.S. Bureau of Labor Statistics"
            : "U.S. Department of the Treasury"}
        </a>
        <br />
        Last checked:{" "}
        {data
          ? new Date(data.checkedAt).toLocaleString("en-GB", {
              timeZone: "UTC",
              hour12: false,
            }) + " UTC"
          : "Pending"}
        <br />
        <span>
          Source requests cached for up to 6 hours. Observation dates are not
          live quote timestamps.
        </span>
      </footer>
    </div>
  );
}
