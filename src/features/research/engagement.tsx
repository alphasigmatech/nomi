"use client";
import { useEffect, useState } from "react";
import { memberAPI } from "../member/member-provider";
type Row = {
  id: string;
  title: string;
  views: number;
  signups: number;
  ib_submissions: number;
  telegram: number;
  whatsapp: number;
  facebook: number;
  copies: number;
  downloads: number;
};
const clicks = (r: Row) => r.telegram + r.whatsapp + r.facebook;
export function Engagement() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("Loading…");
  const [version, refresh] = useState(0);
  useEffect(() => {
    if (location.hash === "#engagement") {
      const panel = document.querySelector<HTMLDetailsElement>("details#engagement");
      if (panel) {
        panel.open = true;
        panel.scrollIntoView();
      }
    }
  }, []);
  useEffect(() => {
    let active = true;
    setStatus("Loading…");
    memberAPI("/api/research/engagement")
      .then(({ rows }) => {
        if (active) {
          setRows(rows);
          setStatus(rows.length ? "" : "No public articles yet.");
        }
      })
      .catch(() => {
        if (active) setStatus("Unable to load engagement.");
      });
    return () => {
      active = false;
    };
  }, [version]);
  const sum = (measure: (r: Row) => number) =>
    rows.reduce((n, r) => n + measure(r), 0);
  return (
    <details className="panel engagement" id="engagement">
      <summary>
        RESEARCH ENGAGEMENT <span>Views · Sharing · Sign-ups · IB</span>
      </summary>
      <div className="account-body">
        <div className="hub-controls">
          <button onClick={() => refresh((v) => v + 1)}>Refresh metrics</button>
          <span role="status">{status}</span>
        </div>
        {!status && (
          <>
            <div className="engagement-summary">
              {Object.entries({
                "Article views": sum((r) => r.views),
                "Social clicks": sum(clicks),
                "Verified sign-ups": sum((r) => r.signups),
                "IB submissions": sum((r) => r.ib_submissions),
              }).map(([label, n]) => (
                <div key={label}>
                  {label}
                  <strong>{n.toLocaleString()}</strong>
                </div>
              ))}
            </div>
            <div className="engagement-table" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    {[
                      "Article",
                      "Views",
                      "Telegram",
                      "WhatsApp",
                      "Facebook",
                      "Copies",
                      "PNG clicks",
                      "Sign-ups",
                      "IB requests",
                    ].map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.title}</td>
                      {[
                        r.views,
                        r.telegram,
                        r.whatsapp,
                        r.facebook,
                        r.copies,
                        r.downloads,
                        r.signups,
                        r.ib_submissions,
                      ].map((n, i) => (
                        <td key={i}>{n.toLocaleString()}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted">
          Since tracking began · One view per article per tab session. Admin
          activity excluded. Social clicks count share links opened, not
          confirmed posts. New verified accounts and first IB submissions each
          credit the latest linked view within the preceding seven days. IB
          requests count submissions, regardless of approval.
        </p>
      </div>
    </details>
  );
}
