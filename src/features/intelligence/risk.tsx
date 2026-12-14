"use client";
import { useDashboardData } from "../terminal/data-status";
import type { Profile } from "./tone";
export function Risk({ symbol }: { symbol: Profile }) {
  const { context, stress } = useDashboardData(),
    [latest, prior] = context.data?.real ?? [];
  const curve = context.data?.curves[0];
  const point = (tenor: string) =>
    curve?.points.find((p) => p.label === tenor)?.value;
  const ten = point("10Y"),
    two = point("2Y");
  const row = stress.data?.status === "ok" ? stress.data.observations[0] : null;
  const change =
    latest && prior ? Math.round((latest.value - prior.value) * 100) : null;
  return (
    <div className="intel-body">
      <div className="intel-label">RATES & RISK / {symbol}</div>
      <div className="intel-row">
        <div>
          10Y real Treasury yield
          <small>Daily · {latest?.date || "Date unavailable"}</small>
        </div>
        <b>
          {latest
            ? latest.value.toFixed(2) + "%"
            : context.loading
              ? "Loading…"
              : "Unavailable"}
        </b>
      </div>
      {change !== null && (
        <div className="intel-row">
          Since {prior.date}
          <b>
            {change > 0 ? "+" : ""}
            {change} bp
          </b>
        </div>
      )}
      <div className="intel-row">
        <div>
          10Y minus 2Y nominal
          <small>Daily · {curve?.date || "Date unavailable"}</small>
        </div>
        <b>
          {ten != null && two != null
            ? Math.round((ten - two) * 100) + " bp"
            : "Unavailable"}
        </b>
      </div>
      <div className="intel-row">
        <div>
          US financial stress
          <small>
            Weekly · {row?.date || "Date unavailable"}{" "}
            {stress.data?.delivery === "snapshot" ? "· saved snapshot" : ""}
          </small>
        </div>
        <b>
          {row?.value != null
            ? row.value.toFixed(3) +
              " · " +
              (row.value > 0
                ? "Above average"
                : row.value < 0
                  ? "Below average"
                  : "Average")
            : "Unavailable"}
        </b>
      </div>
      <p>
        {symbol === "XAUUSD" || symbol === "XAGUSD"
          ? "Higher real yields can weigh on non-yielding metals. Check for competing demand drivers."
          : symbol === "BTCUSD"
            ? "Tighter financial conditions can constrain demand for risk assets. Check crypto-specific developments separately."
            : "A negative spread indicates curve inversion. The weekly stress index reflects US financial conditions, not global risk appetite."}
      </p>
      <div className="intel-switch">
        <a
          href="https://home.treasury.gov/resource-center/data-chart-center/interest-rates"
          target="_blank"
          rel="noreferrer"
        >
          US Treasury ↗
        </a>
        <a
          href="https://fred.stlouisfed.org/series/STLFSI4"
          target="_blank"
          rel="noreferrer"
        >
          FRED ↗
        </a>
      </div>
      {!latest && !context.loading && (
        <button onClick={context.retry}>Retry real yields</button>
      )}
    </div>
  );
}
