"use client";
import Link from "next/link";
import { AccountShell } from "../member/account-page";
import { useMember } from "../member/member-provider";
import "./workspace.css";
export function Workspace({
  title,
  children,
  access = "member",
}: {
  title: string;
  children: React.ReactNode;
  access?: "member" | "admin" | "public";
}) {
  const { user, ready, error } = useMember();
  return (
    <AccountShell>
      <div className="desk">
        <div className="home-line">
          <span className="home-kicker">NOMI / {access.toUpperCase()}</span>
          {title !== "My dashboard" && user?.verified && (
            <Link href="/dashboard">My dashboard ↗</Link>
          )}
        </div>
        <h1>{title}</h1>
        {access === "public" ? (
          children
        ) : !ready ? (
          <p>
            {error || "Checking access…"}{" "}
            {error && <Link href="/account">Open account →</Link>}
          </p>
        ) : !user?.verified ? (
          <Link className="home-link active" href="/account">
            {user ? "Verify your email" : "Sign in to continue"} →
          </Link>
        ) : access === "admin" && !user.admin ? (
          <p>Administrator access required.</p>
        ) : (
          <div key={user.id}>{children}</div>
        )}
      </div>
    </AccountShell>
  );
}
