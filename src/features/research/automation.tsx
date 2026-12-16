"use client";
import { useEffect, useState } from "react";
import { memberAPI } from "../member/member-provider";
const labels = {
  enabled: "Publish automatically",
  sessions: "Weekly and session outlooks",
  events: "Day-ahead and final-hour scenarios",
  previews: "Publish summaries to the public Hub",
};
type Settings = Record<keyof typeof labels, boolean>;
type Panel = {
  settings: Settings;
  logs: { started: string; message: string }[];
  scores: { evaluated: number; correct: number };
  reports: {
    id: string;
    title: string;
    forecast: string;
    baseline: number;
    observed: number | null;
    observation_date: string | null;
    status: string;
  }[];
};

export function Automation() {
  const [data, set] = useState<Panel>();
  const [form, edit] = useState<Settings>();
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  async function refresh(settings?: Settings) {
    wait(true);
    try {
      const result = await memberAPI(
        "/api/research/automation",
        settings ? "POST" : "GET",
        settings,
      );
      set(result);
      edit(result.settings);
      say(settings ? "Schedule updated." : "");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <details className="panel engagement" id="automation">
      <summary>
        AI RESEARCH · XAUUSD{" "}
        <span className="hint">
          {data
            ? data.settings.enabled
              ? "SCHEDULE ON"
              : "PAUSED"
            : "CHECK STATUS"}
        </span>
      </summary>
      <div className="account-body">
        <p>
          Sunday 20:00 and weekdays 07:00 in Kuala Lumpur. London and New York
          at 07:00 local time. Checks every 15 minutes. Full reports stay in the
          member library.
        </p>
        {form && (
          <fieldset
            disabled={busy}
            style={{
              display: "grid",
              gap: 10,
              border: "1px solid var(--line)",
              padding: 14,
            }}
          >
            <legend>Publishing settings</legend>
            {(Object.keys(labels) as (keyof Settings)[]).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={form[k]}
                  onChange={(e) => edit({ ...form, [k]: e.target.checked })}
                />{" "}
                {labels[k]}
              </label>
            ))}
            <button onClick={() => refresh(form)}>
              Save automation settings
            </button>
          </fieldset>
        )}
        <div className="hub-controls">
          <button disabled={busy} onClick={() => refresh()}>
            Refresh activity
          </button>
          <span role="status">{busy ? "Checking…" : message}</span>
        </div>
        {data && (
          <>
            <h3>US Treasury · 10Y real yield</h3>
            <p>
              {data.scores.correct} correct out of {data.scores.evaluated}{" "}
              evaluated directional calls. Scoring uses the first available
              Treasury reading dated after publication within five days.
              Uncertain calls are excluded. This measures yields only. Gold
              returns and setup probabilities need price history.
            </p>
            {data.reports.length > 0 && (
              <div className="engagement-table">
                <table>
                  <thead>
                    <tr>
                      <th>Report</th>
                      <th>Outlook</th>
                      <th>Baseline</th>
                      <th>Observed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.reports.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <a href={"/research/admin?id=" + r.id + "&preview=1"}>
                            {r.title}
                          </a>{" "}
                          · {r.status}
                        </td>
                        <td>{r.forecast}</td>
                        <td>{r.baseline}%</td>
                        <td>
                          {r.observed === null
                            ? "Unscored"
                            : r.observed + "% · " + r.observation_date}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <h3>Activity · local time</h3>
            {!data.logs.length && <p>No scheduler runs yet.</p>}
            {data.logs.map((r, i) => (
              <p key={i}>
                <time dateTime={r.started}>
                  {new Date(r.started).toLocaleString()}
                </time>{" "}
                · {r.message}
              </p>
            ))}
          </>
        )}
      </div>
    </details>
  );
}
