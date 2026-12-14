"use client";
import Link from "next/link";
import { AccountShell } from "../../../features/member/account-page";
import { useMember } from "../../../features/member/member-provider";
export default function Settings() {
  const { user, sync } = useMember();
  return (
    <AccountShell>
      <div className="account-heading">
        <div>
          <div className="eyebrow">ACCOUNT</div>
          <h1>Settings</h1>
        </div>
      </div>
      <div className="account-grid">
        <section className="panel">
          <h2>ACCOUNT & SECURITY</h2>
          <div className="account-body">
            {user ? (
              <>
                <p>{user.email}</p>
                <div className="account-actions">
                  <Link href="/account/password">Change password →</Link>
                  <Link href="/account/connections">Manage connections →</Link>
                </div>
              </>
            ) : (
              <Link href="/account">Sign in or join →</Link>
            )}
          </div>
        </section>
        <section className="panel">
          <h2>WORKSPACE</h2>
          <div className="account-body">
            <p>Watcher · {sync}</p>
            <div className="account-actions">
              <Link href="/overview?view=watcher">Manage favourites →</Link>
              <Link href="/overview">Customize dashboard →</Link>
            </div>
          </div>
        </section>
      </div>
    </AccountShell>
  );
}
