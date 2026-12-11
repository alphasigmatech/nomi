"use client";
import { validAuthorizationId } from "../../lib/oauth-authorization";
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
                if (validAuthorizationId(authorizationId))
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
                    verified IB registration and an active subscription. Administrators have research access without these requirements.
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
const connectionPrompts = [
  {
    title: "Help me connect",
    text: "Help me connect Nomi to ChatGPT using OAuth. The MCP URL is https://nomi-pied.vercel.app/mcp. Guide me through ChatGPT web Settings → Apps or Connectors and developer mode if available. Help me find the exact OAuth callback URL to give the Nomi administrator for registration. Do not ask me to paste passwords, tokens or client secrets into chat. Do not claim the connection is active until a Nomi tool succeeds.",
  },
  {
    title: "Check my Watcher",
    text: "Use the connected Nomi app to read my Watcher. Group my starred symbols by category. If Nomi is not connected or available in this chat, tell me how to enable it first. Do not invent symbols or live prices.",
  },
  {
    title: "Read premium research",
    text: "Use Nomi to list the latest published research for Commodities. Retrieve the articles I choose, then summarize their thesis, scenarios, invalidation and risk notes with their titles and update dates. If my membership does not allow access, explain the requirement instead of inventing research.",
  },
  {
    title: "Draft from my analysis method",
    text: "Help me prepare an XAUUSD analysis draft using the strategy instructions and source notes I provide below. Ask me for missing instructions, dated price levels or sources before drafting. Separate observations from scenarios and include invalidation and risk notes. Show the draft here first; do not save or publish yet.\n\nMy analysis method: [paste your instructions]\nSource notes and dates: [paste your notes]",
  },
  {
    title: "Save an admin draft",
    text: "Save the draft we just reviewed to Nomi as a NEW private research draft. Use the agreed title, category, instrument, research type and content. Generate a UUID request key and reuse it only for retries of this identical draft. If I lack admin access or draft permission, stop and explain. Return the saved draft ID and the Nomi publisher link. Do not publish it.",
  },
];
function PromptGuide() {
  const [notice, setNotice] = useState("");
  async function copy(title: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(title + " copied. Paste it into ChatGPT.");
    } catch {
      setNotice(
        "Copy is unavailable in this browser. Select and copy the prompt text below.",
      );
    }
  }
  return (
    <section className="panel account-body" id="prompts">
      <h2>
        CHATGPT PROMPTS <span className="hint">COPY / PASTE</span>
      </h2>
      <p>
        A prompt can guide setup, but cannot install or authorize the app for
        you. After connecting, select or enable Nomi in your ChatGPT
        conversation before using its tools.
      </p>
      {notice && (
        <p role="status" className="account-message">
          {notice}
        </p>
      )}
      {connectionPrompts.map((p) => (
        <div className="mcp-prompt" key={p.title}>
          <h3>{p.title}</h3>
          <pre>{p.text}</pre>
          <button type="button" onClick={() => copy(p.title, p.text)}>
            Copy {p.title.toLowerCase()} prompt
          </button>
        </div>
      ))}
      <p className="muted">
        Your analysis skill is not installed automatically. Supply its
        instructions in the chat, or configure your own GPT separately. Saving
        requires current admin access and draft consent; preview and publishing
        stay in Nomi.
      </p>
    </section>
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
        <ol className="mcp-steps">
          <li>
            Open{" "}
            <a href="https://chatgpt.com" target="_blank" rel="noreferrer">
              chatgpt.com
            </a>{" "}
            in a desktop browser, not the Codex app.
          </li>
          <li>
            Go to Settings → Apps (or Connectors) → Advanced settings /
            Developer mode, if available. Create a custom app with OAuth
            authentication.
          </li>
          <li>
            Use this MCP server URL:{" "}
            <code>https://nomi-pied.vercel.app/mcp</code>.
          </li>
          <li>
            Copy the exact OAuth callback URL ChatGPT displays and give it to
            your Nomi administrator. They must register this specific client
            before you can finish connecting.
          </li>
          <li>
            Enter the registered OAuth client details only in ChatGPT’s
            configuration fields. Never paste a client secret into a
            conversation.
          </li>
          <li>
            Sign in to Nomi and approve access. Admins who want to save research
            must also select the draft permission checkbox.
          </li>
          <li>
            Enable Nomi in a ChatGPT conversation and try the Watcher prompt
            below.
          </li>
        </ol>
        <p>
          Availability depends on your ChatGPT plan and workspace settings. If
          Apps or developer mode is missing, check your workspace permissions.
          This connection does not give Nomi API access to your ChatGPT
          subscription.
        </p>
        <Link href="/research/admin">Open research publisher →</Link>
      </section>
      <PromptGuide />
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
