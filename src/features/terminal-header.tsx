"use client";
import { AlertButton } from "./alerts";
import Link from "next/link";
import { WorldClock } from "./terminal/world-clock";
import { Navigation, type MarketView } from "./navigation";
import { useMember, MemberSyncStatus } from "./member/member-provider";
export function TerminalHeader({
  view,
  onView,
}: {
  view?: MarketView;
  onView?: (v: MarketView) => void;
}) {
  const member = useMember();
  return (
    <>
      <header>
        <Link
          className="brand"
          href="/overview"
          onClick={(e) => {
            if (onView && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
              e.preventDefault();
              onView("overview");
            }
          }}
        >
          NOMI<span> / TERMINAL</span>
        </Link>
        <span className="version">MARKET WORKSPACE</span>
        <div className="demo">
          <i /> MARKET DATA
        </div>
        <WorldClock />
        <AlertButton />
        <Link id="member" className="member-link" href="/account">
          {member.user ? "Account" : "Sign in / Join"}
        </Link>
        <Link id="research" className="pro-button" href="/research">
          Research Hub
        </Link>
      </header>
      <Navigation view={view} onView={onView} />
      <MemberSyncStatus />
    </>
  );
}
