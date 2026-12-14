"use client";
import { validAuthorizationId } from "../../lib/oauth-authorization";
import { Navigation } from "../navigation";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { memberAPI, MemberSyncStatus, useMember } from "./member-provider";
interface IBRequest {
  user_id?: string;
  broker_name: string;
  account_reference: string;
  status: string;
  submitted_at: string;
  reviewed_at: string | null;
  review_note: string;
  version: number;
}
interface Membership {
  request: IBRequest | null;
  subscription: {
    subscription_status: string;
    subscription_expires_at: string | null;
  };
  premiumAccess: boolean;
}
export function AccountShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header>
        <Link className="brand" href="/overview">
          NOMI<span> / MEMBERS</span>
        </Link>
        <Link className="member-link" href="/overview">
          ← Terminal
        </Link>
        <Link className="member-link" href="/research">
          Research
        </Link>
        <Link className="member-link" href="/account">
          Account
        </Link>
      </header>
      <Navigation />
      <MemberSyncStatus />
      <main className="account-workspace">{children}</main>
    </>
  );
}
export function AccountPage({
  registrationOnly = false,
}: { registrationOnly?: boolean } = {}) {
  const member = useMember();
  useEffect(() => {
    if (!member.ready || !member.user?.verified) return;
    const pending = sessionStorage.getItem("nomi-mcp-resume");
    if (pending) {
      sessionStorage.removeItem("nomi-mcp-resume");
      if (validAuthorizationId(pending))
        window.location.assign(
          "/oauth/consent?authorization_id=" + encodeURIComponent(pending),
        );
    }
  }, [member.ready, member.user?.id, member.user?.verified]);

  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [providers, setProviders] = useState({ google: false, github: false });
  const [providerStatus, setProviderStatus] = useState(
    "Loading sign-in options…",
  );
  const [membership, setMembership] = useState<Membership | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("authError"))
      setError(
        "Sign-in was cancelled or could not be completed. Try Google or GitHub again, or request a new email link and open it in this browser.",
      );
  }, []);
  useEffect(() => {
    let active = true;
    memberAPI("/api/member/oauth")
      .then((data) => {
        if (!active) return;
        setProviders(data.providers);
        setProviderStatus(
          data.providers.google && data.providers.github
            ? ""
            : "Unavailable providers are awaiting setup. Email sign-in is available below.",
        );
      })
      .catch(() => {
        if (active)
          setProviderStatus(
            "Social sign-in is temporarily unavailable. Try email sign-in below.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  async function socialSignIn(provider: "google" | "github") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await memberAPI("/api/member/oauth", "POST", { provider });
      window.location.assign(result.url);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to start sign-in.",
      );
      setBusy(false);
    }
  }
  useEffect(() => {
    setMembership(null);
    if (!member.user?.verified) return;
    let active = true;
    memberAPI("/api/member/ib")
      .then((data) => {
        if (active) setMembership(data);
      })
      .catch((reason) => {
        if (active) setError(reason.message);
      });
    return () => {
      active = false;
    };
  }, [member.user?.id, member.user?.verified, reload]);
  async function auth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await memberAPI("/api/member/auth", "POST", {
        action: mode,
        email: form.get("email"),
        password: form.get("password"),
        name: form.get("name"),
      });
      setMessage(result.message);
      if (mode === "signin") await member.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Account action failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function signout() {
    setBusy(true);
    setError("");
    try {
      await memberAPI("/api/member/auth", "POST", { action: "signout" });
      setMembership(null);
      await member.refresh();
      setMessage("Signed out. Your account's favourites remain in the cloud.");
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submitIB(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await memberAPI("/api/member/ib", "POST", {
        reference: String(form.get("reference") || "").trim(),
        consent: form.get("consent") === "on",
      });
      setMessage(result.message);
      setReload((n) => n + 1);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AccountShell>
      <div className="account-heading">
        <div>
          <div className="eyebrow">COMMUNITY / MEMBER WORKSPACE</div>
          <h1>
            {registrationOnly
              ? "IB Registration"
              : member.user
                ? "Your Nomi account"
                : "Make Nomi your daily workspace"}
          </h1>
          <p>
            {registrationOnly
              ? member.ready && !member.broker.configured
                ? "Broker registration is not open yet. You can still save your Watcher and read public research."
                : "Check registration requirements and verification status."
              : "Keep your favourites, card order and Watcher layout with you."}
          </p>
        </div>
        {member.user && (
          <button
            onClick={signout}
            disabled={busy || member.sync === "Saving to cloud…"}
          >
            Sign out
          </button>
        )}
      </div>
      {message && (
        <p className="account-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="account-error" role="alert">
          {error}{" "}
          {member.user && (
            <button
              onClick={() => {
                setError("");
                setReload((n) => n + 1);
              }}
            >
              Reload membership
            </button>
          )}
        </p>
      )}
      {!member.ready && !member.error && (
        <p className="note">Loading account…</p>
      )}
      {!member.user ? (
        <div className="account-grid">
          <section className="panel">
            <h2>
              MEMBER ACCESS <span className="hint">SIGN IN / JOIN</span>
            </h2>
            <div className="account-body">
              {!member.configured && (
                <p className="account-message">
                  Member accounts are being connected. Sign-in and cloud saving
                  will open here once setup is complete. You can continue using
                  the terminal as a guest.
                </p>
              )}
              <div className="account-social" aria-label="Social sign-in">
                {(["google", "github"] as const).map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    disabled={
                      busy ||
                      !member.ready ||
                      !member.configured ||
                      !providers[provider]
                    }
                    onClick={() => socialSignIn(provider)}
                    aria-describedby="social-signin-status"
                  >
                    <span aria-hidden="true">
                      {provider === "google" ? "G" : "GH"}
                    </span>
                    Continue with {provider === "google" ? "Google" : "GitHub"}
                  </button>
                ))}
              </div>
              <p id="social-signin-status" className="muted" role="status">
                {providerStatus}
              </p>
              <div className="account-auth-divider">OR USE EMAIL</div>
              <div className="account-tabs">
                {(["signin", "signup", "reset"] as const).map((value) => (
                  <button
                    key={value}
                    aria-pressed={mode === value}
                    onClick={() => {
                      setMode(value);
                      setError("");
                      setMessage("");
                    }}
                  >
                    {value === "signin"
                      ? "Sign in"
                      : value === "signup"
                        ? "Create account"
                        : "Reset password"}
                  </button>
                ))}
              </div>
              <form className="account-form" onSubmit={auth}>
                {mode === "signup" && (
                  <label>
                    Display name
                    <input
                      name="name"
                      autoComplete="nickname"
                      maxLength={80}
                      required
                    />
                  </label>
                )}
                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </label>
                {mode !== "reset" && (
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      minLength={mode === "signup" ? 12 : undefined}
                      maxLength={128}
                      required
                    />
                  </label>
                )}
                {mode === "signup" && (
                  <p className="muted">
                    Use at least 12 characters. Confirm your email before
                    signing in. Account creation does not register a broker
                    account.
                  </p>
                )}
                <button
                  className="account-primary"
                  disabled={busy || !member.configured}
                >
                  {busy
                    ? "Please wait…"
                    : mode === "signin"
                      ? "Sign in"
                      : mode === "signup"
                        ? "Create account"
                        : "Send reset email"}
                </button>
              </form>
            </div>
          </section>
          <section className="panel">
            <h2>YOUR MEMBERSHIP PATH</h2>
            <div className="account-body">
              <ol className="membership-steps">
                <li>
                  <b>Join the community</b>
                  <p>Save your Watcher privately across devices.</p>
                </li>
                <li>
                  <b>Register with our introducing broker</b>
                  <p>
                    {member.broker.configured
                      ? "Sign in for registration details and eligibility checks."
                      : "Registration is not open yet. Broker details will be announced here."}
                  </p>
                </li>
                <li>
                  <b>Verify registration</b>
                  <p>Submit your account reference for a manual review.</p>
                </li>
              </ol>
              <p className="note">
                Signals, mapping and analysis will require both verified IB
                registration and an active subscription.
              </p>
            </div>
          </section>
        </div>
      ) : (
        <>
          {member.user.verified && !registrationOnly && (
            <Link className="member-link" href="/dashboard">
              My dashboard →
            </Link>
          )}
          {!registrationOnly && (
            <div className="account-grid">
              <section className="panel">
                <h2>
                  MEMBER PROFILE{" "}
                  <span className="hint">
                    {member.user.verified ? "EMAIL VERIFIED" : "CONFIRM EMAIL"}
                  </span>
                </h2>
                <div className="account-body">
                  <h3>{member.user.name || "Nomi member"}</h3>
                  <p>{member.user.email}</p>
                  <p>
                    {member.preferences.items.length} favourites · {member.sync}
                  </p>
                  <p className="muted">
                    Favourites, card order, category order and Watcher panel
                    sizes sync to your account. Guest preferences remain
                    separate on this browser.
                  </p>
                  <div className="account-actions">
                    <button
                      onClick={member.importGuest}
                      disabled={!member.ready}
                    >
                      Import browser favourites
                    </button>
                    <Link href="/account/password">Change password</Link>
                    <Link href="/account/connections">Connect ChatGPT →</Link>
                    {member.user.admin && (
                      <>
                        <Link href="/account/admin">IB review queue →</Link>
                        <Link href="/research/admin">
                          Research publisher & subscriptions →
                        </Link>
                      </>
                    )}
                  </div>
                  <p className="muted">
                    Import adds missing browser favourites without replacing
                    your account's favourites or layout.
                  </p>
                </div>
              </section>
              <section className="panel">
                <h2>ACCESS STATUS</h2>
                <div className="account-body">
                  <dl className="account-status-list">
                    <div>
                      <dt>IB verification</dt>
                      <dd>
                        {membership
                          ? membership.request?.status || "Not submitted"
                          : error
                            ? "Unavailable"
                            : "Checking…"}
                      </dd>
                    </div>
                    <div>
                      <dt>Subscription</dt>
                      <dd>
                        {!membership
                          ? error
                            ? "Unavailable"
                            : "Checking…"
                          : membership.subscription.subscription_status ===
                                "active" &&
                              membership.subscription.subscription_expires_at &&
                              Date.parse(
                                membership.subscription.subscription_expires_at,
                              ) <= Date.now()
                            ? "Expired"
                            : membership.subscription.subscription_status}
                        {membership?.subscription.subscription_expires_at && (
                          <small>
                            {" "}
                            ·{" "}
                            {new Date(
                              membership.subscription.subscription_expires_at,
                            ).toLocaleDateString("en-GB")}
                          </small>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Premium research</dt>
                      <dd>
                        {!membership
                          ? error
                            ? "Unavailable"
                            : "Checking…"
                          : membership.premiumAccess
                            ? member.user.admin
                              ? "Administrator access"
                              : "Eligible"
                            : "Locked"}
                      </dd>
                    </div>
                  </dl>
                  <p className="muted">
                    Both verified IB registration and a current active
                    subscription are required. Billing is not connected in this
                    release.
                  </p>
                </div>
              </section>
            </div>
          )}
          <section className="panel">
            <h2>
              INTRODUCING BROKER REGISTRATION{" "}
              <span className="hint">MANUAL VERIFICATION</span>
            </h2>
            <div className="account-body">
              <div className="broker-summary">
                {member.broker.configured && member.broker.registrationURL ? (
                  <>
                    <strong>{member.broker.name}</strong>
                    <span>{member.broker.program}</span>
                    <a
                      className="account-primary"
                      href={member.broker.registrationURL}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Register with broker ↗
                    </a>
                  </>
                ) : (
                  <span className="account-message">
                    Registration is closed. Please keep your account details
                    private until a broker is confirmed.
                  </span>
                )}
              </div>
              {member.broker.configured && (
                <p>
                  Register through Nomi's introducing-broker link, then submit
                  your broker account reference. Never submit your trading
                  password or identity documents here.
                </p>
              )}
              {membership?.request && (
                <div className="ib-current">
                  <b>Status: {membership.request.status}</b>
                  <p>
                    Submitted{" "}
                    {new Date(membership.request.submitted_at).toLocaleString()}{" "}
                    · Reference {membership.request.account_reference}
                  </p>
                  {membership.request.reviewed_at && (
                    <p>
                      Reviewed{" "}
                      {new Date(
                        membership.request.reviewed_at,
                      ).toLocaleString()}
                    </p>
                  )}
                  {membership.request.review_note && (
                    <p>{membership.request.review_note}</p>
                  )}
                </div>
              )}
              {member.broker.configured &&
                (!membership?.request ||
                  ["rejected", "revoked"].includes(
                    membership.request.status,
                  )) && (
                  <form className="account-form" onSubmit={submitIB}>
                    <label>
                      Broker account reference
                      <input
                        name="reference"
                        placeholder="Your broker's account reference"
                        pattern="[A-Za-z0-9._\-]{3,80}"
                        minLength={3}
                        maxLength={80}
                        required
                        disabled={!member.broker.configured}
                      />
                    </label>
                    <label className="account-check">
                      <input
                        type="checkbox"
                        name="consent"
                        required
                        disabled={!member.broker.configured}
                      />
                      I agree that Nomi may use this reference to confirm my IB
                      registration with the broker.
                    </label>
                    <button
                      className="account-primary"
                      disabled={
                        busy || !member.broker.configured || !membership
                      }
                    >
                      Submit for verification
                    </button>
                  </form>
                )}
              {membership?.request?.status === "pending" && (
                <p className="account-message">
                  Your request is awaiting review. Registration alone does not
                  grant premium access.
                </p>
              )}
            </div>
          </section>
        </>
      )}
    </AccountShell>
  );
}
export function PasswordPage() {
  const member = useMember();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    if (form.get("password") !== form.get("confirm")) {
      setMessage("Passwords do not match.");
      setBusy(false);
      return;
    }
    try {
      const data = await memberAPI("/api/member/auth", "POST", {
        action: "password",
        password: form.get("password"),
      });
      setMessage(data.message);
    } catch (reason) {
      setMessage((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AccountShell>
      <section className="panel account-narrow">
        <h2>CHANGE PASSWORD</h2>
        <div className="account-body">
          {member.user ? (
            <form className="account-form" onSubmit={submit}>
              <label>
                New password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                />
              </label>
              <label>
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                />
              </label>
              <button className="account-primary" disabled={busy}>
                Update password
              </button>
            </form>
          ) : (
            <p>
              Open your password reset email in this browser or{" "}
              <Link href="/account">sign in</Link> first.
            </p>
          )}
          <p role="status">{message}</p>
        </div>
      </section>
    </AccountShell>
  );
}
export function AdminPage() {
  const member = useMember();
  const [requests, setRequests] = useState<IBRequest[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const data = await memberAPI("/api/member/admin/ib");
      setRequests(data.requests);
    } catch (reason) {
      setMessage((reason as Error).message);
    }
  }
  useEffect(() => {
    if (member.user?.admin) void load();
  }, [member.user?.id, member.user?.admin]);
  async function review(event: FormEvent<HTMLFormElement>, item: IBRequest) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
      "value",
    );
    try {
      const data = await memberAPI("/api/member/admin/ib", "POST", {
        userId: item.user_id,
        version: item.version,
        action,
        note: form.get("note"),
      });
      setMessage(data.message);
      await load();
    } catch (reason) {
      setMessage((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AccountShell>
      <h1>IB verification queue</h1>
      {!member.user?.admin ? (
        <p>
          Administrator access is required.{" "}
          <Link href="/account">Back to account</Link>.
        </p>
      ) : (
        <>
          <p>
            Review registration against the broker's records before approving.
            Decisions are recorded in an audit log. Latest 100 requests.
          </p>
          <button onClick={() => void load()}>Refresh queue</button>
          <p role="status">{message}</p>
          {requests.length === 0 && <p>No requests to display.</p>}
          {requests.map((item) => (
            <section key={item.user_id} className="panel">
              <h2>
                {item.broker_name}
                <span className="hint">{item.status}</span>
              </h2>
              <div className="account-body">
                <p>Member {item.user_id}</p>
                <p>
                  Account reference: <strong>{item.account_reference}</strong> ·
                  Submitted {new Date(item.submitted_at).toLocaleString()}
                </p>
                <form
                  className="account-form"
                  onSubmit={(event) => void review(event, item)}
                >
                  <label>
                    Review note
                    <textarea
                      name="note"
                      maxLength={500}
                      placeholder="Required for rejection or revocation. Visible to the member."
                    />
                  </label>
                  <div className="account-actions">
                    {item.status === "pending" && (
                      <>
                        <button name="action" value="approve" disabled={busy}>
                          Approve IB verification
                        </button>
                        <button name="action" value="reject" disabled={busy}>
                          Reject
                        </button>
                      </>
                    )}
                    {item.status === "verified" && (
                      <button name="action" value="revoke" disabled={busy}>
                        Revoke verification
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </section>
          ))}
        </>
      )}
    </AccountShell>
  );
}
