"use client";
import { useState, useEffect } from "react";
import { useDashboardData } from "../terminal/data-status";
import type { Profile } from "./tone";
import type { Metric } from "../../server/official-data";
const numeric = (s: string) =>
  /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s.trim()) && Number.isFinite(Number(s));
const reactions: Record<Profile, [string, string, string]> = {
  XAUUSD: [
    "Gold could fall as real yields rise.",
    "Gold could rise as real yields fall.",
    "Demand for safety can outweigh the effect of real yields.",
  ],
  XAGUSD: [
    "Higher real yields could weigh on silver.",
    "Lower real yields could support silver.",
    "Weak industrial demand can limit a rally.",
  ],
  EURUSD: [
    "EURUSD could fall if US yields rise faster than euro area yields.",
    "EURUSD could rise if the US yield advantage shrinks.",
    "A shift in ECB guidance can change the rate gap.",
  ],
  GBPUSD: [
    "GBPUSD could fall if US yields rise faster than UK yields.",
    "GBPUSD could rise if US yields fall relative to UK yields.",
    "UK wage data and Bank of England guidance can offset the move.",
  ],
  USDJPY: [
    "USDJPY could rise if US yields pull further above Japanese yields.",
    "USDJPY could fall if the US yield advantage narrows.",
    "Bank of Japan policy or intervention can reverse the move.",
  ],
  BTCUSD: [
    "Bitcoin could fall if higher yields reduce demand for risk.",
    "Bitcoin could rise if lower yields ease financing conditions.",
    "A growth scare can weaken demand even with lower yields.",
  ],
  USOIL: [
    "A stronger dollar could weigh on oil.",
    "A weaker dollar could support oil.",
    "Changes in supply or fuel demand can dominate the dollar effect.",
  ],
};
function Entry({ metric: m, symbol }: { metric: Metric; symbol: Profile }) {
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
  const custom = numeric(values.consensus);
  const baseline = custom
    ? Number(values.consensus)
    : m.previous
      ? Number(m.previous.value.toFixed(digits))
      : null;
  const direction = baseline == null ? 0 : Math.sign(actual - baseline);
  const pressure = m.id === "LNS14000000" ? -direction : direction;
  const [tight, loose, risk] = reactions[symbol];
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
      <div className="intel-story" aria-live="polite">
        <b className="intel-label">{symbol} · RELEASE OUTLOOK</b>
        <p>
          {baseline == null ? (
            "Prior month unavailable. Both scenarios remain open."
          ) : (
            <>
              {m.label}{" "}
              {direction > 0
                ? "above"
                : direction < 0
                  ? "below"
                  : "in line with"}{" "}
              {custom ? "your consensus" : "the previous month"} (
              {baseline.toFixed(digits)} {m.unit}
              {!custom && m.previous && " · " + m.previous.date}).{" "}
              {pressure > 0
                ? "This could reduce expectations for Fed cuts."
                : pressure < 0
                  ? "This could strengthen expectations for Fed cuts."
                  : "No clear rate signal from this comparison."}
            </>
          )}
        </p>
        {pressure !== 0 && <strong>{pressure > 0 ? tight : loose}</strong>}
        {pressure <= 0 && (
          <p>
            <b>{pressure ? "Alternative" : "If yields and the dollar rise"}</b>{" "}
            · {tight}
          </p>
        )}
        {pressure >= 0 && (
          <p>
            <b>{pressure ? "Alternative" : "If yields and the dollar fall"}</b>{" "}
            · {loose}
          </p>
        )}
        <p>
          <b>What could change this</b> · {risk}
        </p>
        <small>
          Conditional first reaction if markets reprice US rates.{" "}
          {custom
            ? "Uses your estimate."
            : "Monthly change alone cannot establish a market surprise."}
        </small>
      </div>
      <details>
        <summary>Compare with consensus · Optional</summary>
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
        <small>Inputs are shared across profiles in this browser.</small>
      </details>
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
          <Entry key={m.id + m.date} metric={m} symbol={symbol} />
        </>
      ) : context.loading ? (
        " Loading releases…"
      ) : (
        <button onClick={context.retry}>No actuals available · Retry</button>
      )}
    </div>
  );
}
