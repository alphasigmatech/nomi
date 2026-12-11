"use client";
import { useEffect, useState } from "react";
import { instruments, type PositionData } from "../../server/cftc-data";
const signed = (value: number | null) =>
  value === null
    ? "—"
    : `${value > 0 ? "+" : ""}${value.toLocaleString("en-US")}`;
export function PositioningPanel() {
  const [data, setData] = useState<PositionData | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState("088691");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/positioning", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error("CFTC unavailable");
        return r.json() as Promise<PositionData>;
      })
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const report = data?.reports.find((r) => r.code === selected);
  const stale = report?.reportDate
    ? Date.now() - Date.parse(report.reportDate) > 14 * 86400000
    : false;
  const retry = () => {
    setError(false);
    setData(null);
    setAttempt((v) => v + 1);
  };
  return (
    <div className="positioning-panel">
      <div className="dashboard-source">
        CFTC / COMMITMENTS OF TRADERS / WEEKLY
      </div>
      <p className="note">
        Combined futures and options, in futures-equivalent contracts. Net =
        long − short. Weekly change = net minus the prior week’s net. This is
        positioning, not live money flow or a trade signal.
      </p>
      <div className="position-filter">
        <label htmlFor="cftc-instrument">Instrument</label>
        <select
          id="cftc-instrument"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          {instruments.map((i) => (
            <option key={i.code} value={i.code}>
              {i.name}
            </option>
          ))}
        </select>
      </div>
      {!data && !error && (
        <p className="note" role="status">
          Loading official weekly reports…
        </p>
      )}
      {error && (
        <p className="note" role="status">
          CFTC data could not load.{" "}
          <button onClick={retry}>Retry positioning</button>
        </p>
      )}
      {report && (
        <>
          <div className="position-report-meta">
            <strong>{report.name}</strong>
            <span>
              {report.family === "financial"
                ? "Traders in Financial Futures (TFF)"
                : "Disaggregated COT"}{" "}
              · Combined
            </span>
            <span>
              Positions as of: {report.reportDate ?? "Unavailable"}
              <br />
              Previous report: {report.previousDate ?? "Unavailable"}
            </span>
          </div>
          {stale && (
            <p className="news-notice" role="status">
              The latest available observation is over 14 days old. Check CFTC
              for publication delays.
            </p>
          )}
          {report.status === "unavailable" ? (
            <p className="note" role="status">
              This instrument’s official report is unavailable.{" "}
              <button onClick={retry}>Retry positioning</button>
            </p>
          ) : (
            <>
              {!report.weeklyComparison && (
                <p className="news-notice">
                  A report exactly seven days earlier is unavailable. Weekly
                  changes are shown as —.
                </p>
              )}
              <div className="position-table">
                <table>
                  <caption>
                    {report.name} · net positions and weekly changes in
                    contracts
                  </caption>
                  <thead>
                    <tr>
                      <th>Trader group</th>
                      <th>Net contracts</th>
                      <th>Weekly Δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.groups.map((group) => (
                      <tr key={group.name}>
                        <th scope="row">
                          {group.name}
                          <small>
                            Long {group.long?.toLocaleString("en-US") ?? "—"} /
                            Short {group.short?.toLocaleString("en-US") ?? "—"}
                          </small>
                        </th>
                        <td
                          className={
                            group.net === null
                              ? ""
                              : group.net >= 0
                                ? "position-positive"
                                : "position-negative"
                          }
                        >
                          {signed(group.net)}
                        </td>
                        <td>{signed(group.weeklyChange)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note">
                Positive net = more long than short contracts; negative net =
                more short than long. Spreading positions are excluded from this
                net calculation. Trader classifications differ between report
                families.
              </p>
            </>
          )}
          <div className="official-source">
            Source:{" "}
            <a
              href={report.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              CFTC official{" "}
              {report.family === "financial" ? "TFF" : "Disaggregated"} dataset
            </a>{" "}
            ·{" "}
            <a href={report.dataUrl} target="_blank" rel="noopener noreferrer">
              Instrument records ↗
            </a>
            <br />
            CFTC contract code: {report.code}. Report dates describe positions
            held, not publication time.
            <br />
            Last checked:{" "}
            {new Date(data!.checkedAt).toLocaleString("en-GB", {
              timeZone: "UTC",
              hour12: false,
            })}{" "}
            UTC · Source requests cached for up to 6 hours.
          </div>
        </>
      )}
    </div>
  );
}
