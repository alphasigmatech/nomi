"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Workspace } from "../../../features/workspace/shell";
import { memberAPI } from "../../../features/member/member-provider";
const groups = [
  [
    "Registrations",
    ["total", "Confirmed accounts"],
    ["week", "Joined in 7 days"],
    ["month", "Joined in 30 days"],
  ],
  [
    "IB registration",
    ["pending", "Pending review"],
    ["verified", "Verified IB"],
    ["rejected", "Rejected"],
    ["revoked", "Revoked"],
  ],
  [
    "Premium requirements",
    ["active", "Active subscriptions"],
    ["eligible", "Verified IB + active subscription"],
  ],
] as const;
type Summary = { asOf: string } & Record<
  Exclude<(typeof groups)[number][number], string>[0],
  number
>;
function Metrics() {
  const [stats, set] = useState<Summary>(),
    [failed, fail] = useState(false),
    [revision, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    memberAPI("/api/admin/analytics")
      .then((data) => {
        if (live) set(data);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [revision]);
  return (
    <>
      <div className="home-line">
        <Link href="/admin/data">Data Management →</Link>
        <Link href="/account/admin">Review IB requests →</Link>
        <Link href="/research/admin">Manage research and subscriptions →</Link>
        <button
          disabled={!stats && !failed}
          onClick={() => {
            fail(false);
            set(undefined);
            refresh((v) => v + 1);
          }}
        >
          Refresh
        </button>
      </div>
      {failed ? (
        <p role="alert">Could not load analytics. Refresh to retry.</p>
      ) : !stats ? (
        <p>Loading counts…</p>
      ) : (
        <>
          <p>Supabase · {new Date(stats.asOf).toUTCString()}</p>
          <p>
            Counts include confirmed, unblocked accounts. Registration windows
            use account creation time. IB counts show current status.
            Subscriptions must be active and unexpired.
          </p>
          {groups.map(([heading, ...metrics]) => (
            <section key={heading}>
              <span className="home-kicker">{heading.toUpperCase()}</span>
              <div className="tiles">
                {metrics.map(([key, label]) => (
                  <div className="tile" key={key}>
                    {label}
                    <strong>{stats[key].toLocaleString()}</strong>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
export default function Analytics() {
  return (
    <Workspace title="Community analytics" access="admin">
      <Metrics />
    </Workspace>
  );
}
