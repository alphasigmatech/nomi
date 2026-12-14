"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Workspace } from "../../features/workspace/shell";
import { memberAPI, useMember } from "../../features/member/member-provider";
function Journey() {
  const { user, preferences, broker, sync } = useMember();
  const [status, set] = useState<{
    request: null | { status: string };
    premiumAccess: boolean;
    subscription: {
      subscription_status: string;
      subscription_expires_at: string | null;
    };
  }>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    memberAPI("/api/member/ib")
      .then((data) => live && set(data))
      .catch(() => live && fail(true));
    return () => {
      live = false;
    };
  }, []);
  const sub = status?.subscription;
  const expired =
    sub?.subscription_expires_at &&
    Date.parse(sub.subscription_expires_at) <= Date.now();
  const steps = [
    [
      "01 / MARKETS",
      "Choose your symbols",
      "Star an instrument in the Screener.",
      "/overview?view=screener",
    ],
    [
      "02 / WATCHER",
      preferences.items.length + " favourites",
      preferences.items
        .map((i) => i.symbol)
        .slice(0, 4)
        .join(" · ") || "Open your charts and research.",
      "/overview?view=watcher",
    ],
    [
      "03 / RESEARCH",
      "Read the latest",
      "Explore public market commentary.",
      "/research",
    ],
    [
      "04 / STRATEGY",
      "Strategy Vault",
      "Customise and save educational prompts.",
      "/vault",
    ],
    [
      "05 / JOURNAL",
      "Trade Journal",
      "Record a trade and review your decisions.",
      "/journal",
    ],
    [
      "06 / PERFORMANCE",
      "Performance",
      "Review outcomes by instrument and direction.",
      "/performance",
    ],
    [
      "07 / COMMUNITY",
      "Community",
      "Share strategies, prompts and questions.",
      "/community",
    ],
    [
      "08 / MT5",
      "MT5 Accounts",
      "Inspect a local, read-only account snapshot.",
      "/mt5",
    ],
    ...(user?.admin
      ? [
          [
            "ADMIN / MEMBERS",
            "Community analytics",
            "Review registration and access counts.",
            "/admin/analytics",
          ],
          [
            "ADMIN / OPERATIONS",
            "Data Management",
            "Check feed health, freshness and attribution.",
            "/admin/data",
          ],
        ]
      : []),
  ];
  return (
    <>
      <p>
        Welcome, {user?.name || "member"}. Your email is verified. {sync}
      </p>
      <div className="tiles">
        {steps.map(([tag, title, description, url]) => (
          <Link className="tile" key={url} href={url}>
            {tag} ↗<strong>{title}</strong>
            <small>{description}</small>
          </Link>
        ))}
      </div>
      <section className="tile">
        <div className="home-line">
          <span className="home-kicker">MEMBERSHIP</span>
          <Link href="/account">Manage account →</Link>
        </div>
        {!status ? (
          <p>
            {failed
              ? "Membership status unavailable. Open your account to retry."
              : "Loading membership…"}
          </p>
        ) : (
          <>
            <strong>
              {user?.admin
                ? "Administrator access"
                : status.premiumAccess
                  ? "Premium active"
                  : "Standard access"}
            </strong>
            <p>
              IB verification ·{" "}
              {status.request?.status ||
                (broker.configured ? "Not submitted" : "Registration closed")}
              　 /　 Subscription ·{" "}
              {expired ? "expired" : sub?.subscription_status}
            </p>
            {!user?.admin && !status.premiumAccess && (
              <p>
                Premium requires verified IB registration and an active
                subscription.
              </p>
            )}
            {(broker.configured || status.request) && (
              <Link href="/account/ib">Review IB status →</Link>
            )}
          </>
        )}
      </section>
    </>
  );
}
export default function Dashboard() {
  return (
    <Workspace title="My dashboard">
      <Journey />
    </Workspace>
  );
}
