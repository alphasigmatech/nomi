"use client";
import { useState, useEffect } from "react";
import { useDashboardData } from "../terminal/data-status";
import type { Profile } from "./tone";
import type { Metric } from "../../server/official-data";
const numeric = (s: string) =>
  /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s.trim()) && Number.isFinite(Number(s));
function Entry({ metric: m }: { metric: Metric }) {
  const key = "nomi-estimate-v1-" + m.id + "-" + m.date;
  const blank = {
    consensus: "",
    previous: "",
    revised: "",
    source: "",
    asOf: "",
  };
  const [values, set] = useState(blank),
    [message, tell] = useState("");
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (
        saved &&
        Object.keys(blank).every((k) => typeof saved[k] === "string")
      )
        set(saved);
    } catch {
      tell("Saved inputs unavailable.");
    }
  }, [key]);
  const jobs = m.unit === "K jobs",
    digits = jobs ? 0 : 1;
  const actual = Number(m.value!.toFixed(digits));
  const diff = (a: number, b: number) => {
    const d = Number((a - b).toFixed(3));
    return (d > 0 ? "+" : "") + d + (jobs ? " K jobs" : " pp");
  };
  const valid = [values.consensus, values.previous, values.revised].every(
    (s) => !s || numeric(s),
  );
  const fields = [
    ["consensus", "Consensus"],
    ["previous", "Prior"],
    ["revised", "Revised prior"],
    ["source", "Forecast source"],
    ["asOf", "Forecast date"],
  ] as const;
  return (
    <>
      <div className="intel-row">
        <div>
          US actual · {m.date}
          <small>Latest available vintage · may include revisions</small>
        </div>
        <b>
          {actual.toFixed(digits)} {m.unit}
        </b>
      </div>
      <p>
        Enter your own forecast and earlier readings in {m.unit}. Use the
        pre-release consensus for this observation.{" "}
        {jobs
          ? "Payrolls are in thousands."
          : "Differences use percentage points (pp)."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            localStorage.setItem(key, JSON.stringify(values));
            tell("Inputs saved in this browser for " + m.date + ".");
          } catch {
            tell("Browser storage unavailable.");
          }
        }}
      >
        <div className="intel-fields">
          {fields.map(([field, label], i) => (
            <label key={field}>
              {label}
              <input
                type={i === 4 ? "date" : "text"}
                max={
                  i === 4 ? new Date().toISOString().slice(0, 10) : undefined
                }
                inputMode={i < 3 ? "decimal" : "text"}
                maxLength={i < 3 ? 12 : 90}
                required={i === 0 || i >= 3}
                value={values[field]}
                onChange={(e) => {
                  tell("");
                  set({ ...values, [field]: e.target.value });
                }}
              />
            </label>
          ))}
        </div>
        {!valid ? (
          <p role="alert">Enter signed numbers without units or commas.</p>
        ) : (
          <>
            <div className="intel-row">
              Actual minus consensus
              <b>
                {values.consensus
                  ? diff(actual, Number(values.consensus))
                  : "Awaiting consensus"}
              </b>
            </div>
            {values.previous && values.revised && (
              <div className="intel-row">
                Revision
                <b>{diff(Number(values.revised), Number(values.previous))}</b>
              </div>
            )}
          </>
        )}
        <div className="intel-switch">
          <button disabled={!valid || !values.source.trim()}>
            Save inputs
          </button>
          <button
            type="button"
            onClick={() => {
              set(blank);
              try {
                localStorage.removeItem(key);
                tell("Cleared.");
              } catch {
                tell("Could not delete saved inputs.");
              }
            }}
          >
            Clear inputs
          </button>
        </div>
        <small role="status">{message}</small>
      </form>
      <a href={m.url} rel="noreferrer" target="_blank">
        BLS series ↗
      </a>
    </>
  );
}
export function Surprise({ symbol }: { symbol: Profile }) {
  const { context } = useDashboardData();
  const [id, choose] = useState("");
  const metrics =
    context.data?.metrics?.filter((m) => m.date && m.value != null) ?? [];
  const m = metrics.find((v) => v.id === id) ?? metrics[0];
  return (
    <div className="intel-body">
      <span className="intel-label">{symbol} / US RELEASES</span>
      {m ? (
        <>
          <div className="intel-switch">
            {metrics.map((item) => (
              <button
                key={item.id}
                aria-pressed={m.id === item.id}
                onClick={() => choose(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <Entry key={m.id + m.date} metric={m} />
          <p>
            Would this change the Fed outlook, or was it already priced in? The
            sign measures the surprise alone. Inputs are shared across profiles
            on this browser.
          </p>
        </>
      ) : context.loading ? (
        " Loading releases…"
      ) : (
        <button onClick={context.retry}>No actuals available · Retry</button>
      )}
    </div>
  );
}
