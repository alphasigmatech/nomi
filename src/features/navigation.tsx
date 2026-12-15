"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMember } from "./member/member-provider";

export type MarketView = "overview" | "screener" | "watcher";
type Destination = { label: string; href?: string; view?: MarketView };
type Group = { label: string; items: Destination[] };
const markets: Destination[] = [
  { label: "Overview", view: "overview", href: "/overview" },
  { label: "Screener", view: "screener", href: "/overview?view=screener" },
  { label: "Watcher", view: "watcher", href: "/overview?view=watcher" },
];
export function Navigation({
  view,
  onView,
}: {
  view?: MarketView;
  onView?: (view: MarketView) => void;
}) {
  const { user } = useMember();
  const path = usePathname();
  const groups: Group[] = [
    { label: "Markets", items: markets },
    {
      label: "Intelligence",
      items: [
        { label: "Market Intelligence", href: "/intelligence" },
        { label: "Daily Brief", href: "/intelligence#daily-brief" },
        { label: "Premium", href: "/intelligence/premium" },
        { label: "Research Hub", href: "/research" },
        { label: "Economic Calendar", href: "/calendar" },
        { label: "Strategy Vault", href: "/vault" },
        ...(user?.admin
          ? [{ label: "Research Publisher", href: "/research/admin" }]
          : []),
      ],
    },
    {
      label: "Trading",
      items: [
        { label: "Journal", href: "/journal" },
        { label: "Performance", href: "/performance" },
        { label: "MT5 Accounts", href: "/mt5" },
      ],
    },
    {
      label: "Community",
      items: [
        { label: "Explore", href: "/community" },
        { label: "Discussions", href: "/community/discussions" },
        { label: "Leaderboard", href: "/community/leaderboard" },
        ...(user?.verified
          ? [{ label: "My posts", href: "/community/mine" }]
          : []),
        ...(user?.admin
          ? [{ label: "Review submissions", href: "/community/review" }]
          : []),
      ],
    },
    {
      label: "Account",
      items: [
        { label: "Nomi home", href: "/" },
        { label: "Alerts", href: "/alerts" },
        { label: "My dashboard", href: "/dashboard" },
        { label: "Membership", href: "/account" },
        { label: "IB Registration", href: "/account/ib" },
        { label: "Settings", href: "/account/settings" },
        { label: "Connections", href: "/account/connections" },
        { label: "Trust & access", href: "/trust" },
        ...(user?.admin
          ? [
              { label: "Data Management", href: "/admin/data" },
              { label: "Data Bridge", href: "/admin/bridge" },
              { label: "Community analytics", href: "/admin/analytics" },
              { label: "IB Review", href: "/account/admin" },
            ]
          : []),
      ],
    },
  ];
  const [open, setOpen] = useState("");
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen("");
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [open]);
  const current = (item: Destination) =>
    item.view
      ? view === item.view
      : item.href === path ||
        (item.href === "/research" &&
          path.startsWith("/research/") &&
          path !== "/research/admin");
  return (
    <nav
      ref={root}
      aria-label="Nomi sections"
      className="section-nav"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          root.current
            ?.querySelector<HTMLButtonElement>("[aria-expanded=true]")
            ?.focus();
          setOpen("");
        }
      }}
    >
      {groups.map(({ label, items }) => (
        <div key={label} className="section-group">
          <button
            aria-expanded={open === label}
            aria-controls={"section-" + label}
            data-current={items.some(current)}
            onClick={() => setOpen(open === label ? "" : label)}
          >
            {label}
            <span aria-hidden="true">⌄</span>
          </button>
          <div
            className="section-links"
            id={"section-" + label}
            hidden={open !== label}
          >
            {items.map((item) =>
              item.href ? (
                <Link
                  key={item.label}
                  prefetch={false}
                  href={item.href}
                  aria-current={current(item) ? "page" : undefined}
                  onClick={(e) => {
                    setOpen("");
                    if (
                      item.href === "/intelligence#daily-brief" &&
                      path === "/intelligence" &&
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey
                    ) {
                      e.preventDefault();
                      history.pushState(null, "", item.href);
                      window.dispatchEvent(new Event("nomi-brief"));
                      return;
                    }
                    if (
                      item.view &&
                      onView &&
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey
                    ) {
                      e.preventDefault();
                      onView(item.view);
                    }
                  }}
                >
                  {item.label}
                  <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <span key={item.label}>
                  {item.label}
                  <small>Planned</small>
                </span>
              ),
            )}
          </div>
        </div>
      ))}
    </nav>
  );
}
