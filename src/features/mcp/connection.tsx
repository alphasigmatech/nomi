"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountShell } from "../member/account-page";
import { memberAPI, useMember } from "../member/member-provider";
type Consent = {
  authorizationId: string;
  clientId: string;
  clientName: string;
  redirectURI: string;
  scopes: string;
  canDraft: boolean;
};
export function ConsentPage({ authorizationId }: { authorizationId: string }) {
  const member = useMember();
  const [details, setDetails] = useState<Consent | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState(false);
  useEffect(() => {
    let active = true;
    if (!member.user?.verified) return;
    setError("");
    memberAPI(
      `/api/mcp/consent?authorization_id=${encodeURIComponent(authorizationId)}`,
    )
      .then((data) => {
        if (!active) return;
        if (data.redirectURL) window.location.assign(data.redirectURL);
        else setDetails(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [member.user?.id, member.user?.verified, authorizationId]);
  async function decide(action: "approve" | "deny") {
    setBusy(true);
    setError("");
    try {
      const d = await memberAPI("/api/mcp/consent", "POST", {
        authorizationId,
        action,
        allowDrafts: drafts,
      });
      window.location.assign(d.redirectURL);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <AccountShell>
      <main className="panel account-body">
        <div className="eyebrow">NOMI / CHATGPT CONNECTION</div>
        <h1>Connect your Nomi workspace</h1>
        {!member.ready ? (
          <p>Checking your session…</p>
        ) : !member.user?.verified ? (
          <>
            <p>
              Sign in to Nomi to review this connection. Your password is never
              shared with ChatGPT.
            </p>
            <Link
              href="/account"
              onClick={() => {
                if (/^[0-9a-f-]{36}$/i.test(authorizationId))
                  sessionStorage.setItem("nomi-mcp-resume", authorizationId);
              }}
            >
              Sign in to Nomi →
            </Link>
          </>
        ) : (
          <>
            <p>
              Signed in as <strong>{member.user.email}</strong>.
            </p>
            {error && (
              <p role="alert" className="account-error">
                {error}
              </p>
            )}
            {!details && !error && <p>Loading connection request…</p>}
            {details && (
              <>
                <h2>AUTHORIZE {details.clientName || "CHATGPT CLIENT"}</h2>
                <p>
                  Callback: <code>{details.redirectURI}</code>
                  <br />
                  Identity scope: {details.scopes || "email"}
                </p>
                <p>This app will be able to:</p>
                <ul>
                  <li>Read your Watcher symbols and category order.</li>
                  <li>
                    Read published premium research only while you have both
                    verified IB registration and an active subscription.
                  </li>
                </ul>
                {details.canDraft && (
                  <label className="account-check">
                    <input
                      type="checkbox"
                      checked={drafts}
                      onChange={(e) => setDrafts(e.target.checked)}
                    />{" "}
                    Also allow saving new private research drafts as an admin.
                  </label>
                )}
                <p>
                  It cannot publish research, edit existing posts, change
                  favourites, verify IB registration or manage subscriptions.
                  Preview and publishing stay in Nomi.
                </p>
                <p>
                  Information you request through this connection will be shared
                  with ChatGPT. You can revoke access from Connected apps at any
                  time.
                </p>
                <div className="account-tabs">
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => decide("approve")}
                  >
                    Connect to Nomi
                  </button>
                  <button disabled={busy} onClick={() => decide("deny")}>
                    Deny access
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </AccountShell>
  );
}
type Connection = {
  client_id: string;
  client_name: string;
  allow_drafts: boolean;
  granted_at: string;
};
export function ConnectionsPage() {
  const member = useMember();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const d = await memberAPI("/api/mcp/connections");
    setConnections(d.connections);
  }
  useEffect(() => {
    let active = true;
    setConnections([]);
    if (member.user?.verified)
      memberAPI("/api/mcp/connections")
        .then((d) => {
          if (active) setConnections(d.connections);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [member.user?.id, member.user?.verified]);
  async function revoke(id: string) {
    setBusy(true);
    setError("");
    try {
      const d = await memberAPI("/api/mcp/connections", "POST", {
        clientId: id,
      });
      setMessage(d.message);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AccountShell>
      <div className="account-heading">
        <div>
          <div className="eyebrow">NOMI / CONNECTED APPS</div>
          <h1>ChatGPT connection</h1>
          <p>Your membership and permissions apply to every tool request.</p>
        </div>
      </div>
      <section className="panel account-body">
        <h2>CONNECT IN CHATGPT</h2>
        <p>
          In ChatGPT’s app settings, use developer mode if available and create
          a custom app with OAuth authentication.
        </p>
        <p>
          MCP server URL: <code>https://nomi-pied.vercel.app/mcp</code>
        </p>
        <p>
          Authorize your Nomi account when prompted. Availability depends on
          your ChatGPT plan and workspace settings. This connection does not
          provide API access to your ChatGPT subscription.
        </p>
        <Link href="/research/admin">Open research publisher →</Link>
      </section>
      <section className="panel account-body">
        <h2>AUTHORIZED CONNECTIONS</h2>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {!member.ready ? (
          <p>Loading…</p>
        ) : !member.user ? (
          <Link href="/account">Sign in to manage connections →</Link>
        ) : connections.length ? (
          connections.map((c) => (
            <div key={c.client_id} className="research-list-item">
              <strong>{c.client_name}</strong>
              <p>
                Watcher and eligible research
                {c.allow_drafts ? " · Admin draft creation" : ""}
                <br />
                Connected {new Date(c.granted_at).toLocaleString()}
              </p>
              <button disabled={busy} onClick={() => revoke(c.client_id)}>
                Revoke access
              </button>
            </div>
          ))
        ) : (
          <p>No active connections.</p>
        )}
      </section>
    </AccountShell>
  );
}
