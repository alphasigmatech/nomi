"use client";
import { ResearchTags, researchTags } from "./tags";
import { ResearchText } from "./research-text";
import { Automation } from "./automation";
import { researchPath } from "./short-link";
import { Engagement } from "./engagement";
import Link from "next/link";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { AccountShell } from "../member/account-page";
import { memberAPI, useMember, APIError } from "../member/member-provider";
import { blankCard, type Card } from "./card";
import { CardEditor } from "./card-editor";
import type { Forecast } from "./forecast";
import { ForecastView, ForecastEditor } from "./forecast-view";
type Post = {
  forecast?: Forecast | null;
  tags?: string[];
  card?: Card;
  has_research_chart?: boolean;
  id: string;
  version: number;
  title: string;
  category: string;
  instrument: string;
  kind: string;
  content: string;
  status: string;
  updated_at: string;
  published_at: string | null;
};
type Draft = Omit<Post, "id" | "updated_at" | "published_at"> & {
  id: string | null;
  published_at?: string | null;
};
const categories = ["Forex", "Commodities", "Stocks", "Crypto"];
const kinds = ["Analysis", "Signal", "Mapping"];
const empty = (): Draft => ({
  card: blankCard,
  id: null,
  version: 0,
  title: "",
  category: "Forex",
  instrument: "",
  kind: "Analysis",
  content: "",
  status: "draft",
});
const date = (s: string | null) => (s ? new Date(s).toLocaleString() : "—");
function Navigation() {
  return (
    <nav className="account-tabs">
      <Link href="/research/library">Member library</Link>
      <Link href="/account">Membership</Link>
    </nav>
  );
}
function Article({ post }: { post: Draft }) {
  return (
    <article className="research-article">
      <div className="eyebrow">
        {post.category} / {post.instrument} / {post.kind}
      </div>
      <ResearchTags tags={post.tags} />
      {post.forecast && (
        <ForecastView call={post.forecast} issued={post.published_at} />
      )}
      <h1>{post.title || "Untitled research"}</h1>
      {post.card && (
        <>
          <div className="eyebrow">
            {post.card.approved
              ? "PUBLIC PREVIEW ON PUBLICATION"
              : "PRIVATE PROPOSAL"}{" "}
            · {post.card.sentiment} {post.card.timeframe}{" "}
            {post.card.featured ? "· FEATURED" : ""}
          </div>
          <p className="research-copy">
            <ResearchText>
              {post.card.summary || "No public summary"}
            </ResearchText>
          </p>
        </>
      )}
      {(post.card?.has_chart || post.has_research_chart) && (
        <figure style={{ margin: 0 }}>
          <img
            style={{ width: "100%" }}
            alt={post.instrument + " annotated chart"}
            src={
              post.card?.chart ||
              "/api/research/chart/" + post.id + "?v=" + post.version
            }
          />
          {post.card && (
            <figcaption>
              {post.card.public_chart && post.card.approved
                ? "Public chart on publication"
                : "Private chart"}
            </figcaption>
          )}
        </figure>
      )}
      <div className="eyebrow">MEMBER RESEARCH</div>
      <div className="research-copy">
        <ResearchText>
          {post.content || "Your research preview appears here."}
        </ResearchText>
      </div>
    </article>
  );
}
export function ResearchLibrary() {
  const member = useMember();
  return <Hub key={member.user?.id ?? "guest"} />;
}
function Hub() {
  const member = useMember();
  const [posts, setPosts] = useState<Post[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [category, setCategory] = useState("All");
  const [kind, setKind] = useState("All");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const [copy, setCopy] = useState("");
  useEffect(() => setCopy(""), [selected, onlySaved, search, kind, category]);
  const [warning, setWarning] = useState("");
  const reader = useRef<HTMLElement>(null);
  const storageKey = "nomi-research-saved-" + member.user?.id;
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(ids))
        setSaved(ids.filter((id) => typeof id === "string"));
    } catch {
      setWarning("Saved research is unavailable on this browser.");
    }
  }, [storageKey]);
  function bookmark(id: string) {
    const ids = saved.includes(id)
      ? saved.filter((other) => other !== id)
      : [...saved, id];
    setSaved(ids);
    try {
      localStorage.setItem(storageKey, JSON.stringify(ids));
    } catch {
      setWarning("Saved for this session only.");
    }
  }
  function selectPost(id: string) {
    setSelected(id);
    setCopy("");
    window.history.replaceState(
      null,
      "",
      "/research/library?id=" + encodeURIComponent(id),
    );
    if (window.matchMedia("(max-width:760px)").matches)
      reader.current?.scrollIntoView({ block: "start" });
  }
  async function share(id: string) {
    const link = window.location.origin + researchPath(id);
    try {
      await navigator.clipboard.writeText(link);
      setCopy("Link copied");
    } catch {
      setCopy(link);
    }
  }
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setPosts([]);
    setSelected(new URLSearchParams(window.location.search).get("id"));
    setError("");
    setLocked(false);
    if (!member.user?.verified) {
      setLoading(false);
      return;
    }
    async function load() {
      setLoading(true);
      try {
        const data = await memberAPI(
          `/api/research?category=${category}&kind=${kind}`,
        );
        const target = new URLSearchParams(window.location.search).get("id");
        if (
          target &&
          /^[0-9a-f-]{36}$/i.test(target) &&
          !data.posts.some((p: Post) => p.id === target)
        ) {
          const linked = await memberAPI(
            `/api/research?id=${target}&category=${category}&kind=${kind}`,
          );
          data.posts.push(...linked.posts);
        }
        if (active) {
          setPosts(data.posts);
          setError("");
          setLocked(false);
        }
      } catch (e) {
        if (active) {
          setPosts([]);
          setSelected(null);
          setLocked(e instanceof APIError && e.status === 403);
          setError((e as Error).message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(load, 60000);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [member.user?.id, member.user?.verified, category, kind, reload]);
  const visible = posts.filter(
    (p) =>
      (!onlySaved || saved.includes(p.id)) &&
      `${p.title} ${p.instrument}`.toLowerCase().includes(search.toLowerCase()),
  );
  const current =
    visible.find((p) => p.id === selected) ??
    (!selected ? visible[0] : undefined);
  return (
    <AccountShell>
      <div className="account-heading">
        <div>
          <div className="eyebrow">INTELLIGENCE / MEMBER LIBRARY</div>
          <h1>Member library</h1>
          <p>
            Signals, chart mapping and analysis for your market preparation.
          </p>
        </div>
        {member.user?.admin && (
          <Link className="member-link" href="/research/admin">
            Publisher →
          </Link>
        )}
      </div>
      {!member.ready ? (
        <p>Loading membership…</p>
      ) : !member.user?.verified ? (
        <section className="panel account-body">
          <h2>MEMBER ACCESS</h2>
          <p>
            Sign in with a verified account. Both verified IB registration and
            an active subscription are required.
          </p>
          <div className="hub-controls">
            <Link className="member-link" href="/account">
              Sign in or join →
            </Link>
            <Link href="/account/ib">IB registration →</Link>
          </div>
        </section>
      ) : (
        <>
          {error ? (
            <section className="panel account-body">
              <h2>{locked ? "RESEARCH LOCKED" : "RESEARCH UNAVAILABLE"}</h2>
              <p role="alert">{error}</p>
              {locked && (
                <p>
                  {member.broker.configured
                    ? "Registration requires manual review."
                    : "Broker registration is not open yet."}{" "}
                  Subscription activation and IB verification are separate
                  steps.
                </p>
              )}
              <Link href="/account">View membership requirements →</Link>
              <button onClick={() => setReload((n) => n + 1)}>
                Check again
              </button>
            </section>
          ) : (
            <>
              <div className="hub-controls">
                <button
                  aria-pressed={!onlySaved}
                  onClick={() => setOnlySaved(false)}
                >
                  Latest
                </button>
                <button
                  aria-pressed={onlySaved}
                  onClick={() => setOnlySaved(true)}
                >
                  ★ Saved ({saved.length})
                </button>
                <span className="muted">Saved in this browser</span>
                <Link href="/overview?view=watcher">Open Watcher →</Link>
              </div>
              {warning && <p role="status">{warning}</p>}
              <div className="research-filters">
                <label>
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {["All", ...categories].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Type
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                  >
                    {["All", ...kinds].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Find research
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Title or instrument"
                  />
                </label>
              </div>
              {loading && <p role="status">Checking research access…</p>}
              <div className="research-workspace">
                <section className="panel">
                  <h2>
                    PUBLISHED RESEARCH{" "}
                    <span className="hint">
                      {visible.length} RESULTS · LATEST 100
                    </span>
                  </h2>
                  {!loading && !visible.length && (
                    <p className="account-body">
                      No published research matches these filters.
                    </p>
                  )}
                  <div className="hub-list">
                    {visible.map((p) => (
                      <button
                        className="research-list-item"
                        aria-pressed={current?.id === p.id}
                        key={p.id}
                        onClick={() => selectPost(p.id)}
                      >
                        <span className="eyebrow">
                          {p.category} / {p.instrument} / {p.kind}
                        </span>
                        <strong>{p.title}</strong>
                        <ResearchTags tags={p.tags} />
                        <small>
                          Published {date(p.published_at)} · Updated{" "}
                          {date(p.updated_at)}
                        </small>
                      </button>
                    ))}
                  </div>
                </section>
                <section className="panel" ref={reader}>
                  <h2>
                    RESEARCH READER <span className="hint">MEMBERS ONLY</span>
                  </h2>
                  {current ? (
                    <>
                      <div className="hub-controls hub-reader-tools">
                        <button
                          onClick={() => bookmark(current.id)}
                          aria-pressed={saved.includes(current.id)}
                        >
                          {saved.includes(current.id) ? "★ Saved" : "☆ Save"}
                        </button>
                        <button onClick={() => share(current.id)}>
                          Copy link
                        </button>
                        {copy.startsWith("http") ? (
                          <input
                            readOnly
                            value={copy}
                            aria-label="Research link"
                            onFocus={(e) => e.target.select()}
                          />
                        ) : (
                          <span role="status">{copy}</span>
                        )}
                        <span className="muted">
                          Published {date(current.published_at)}
                        </span>
                      </div>
                      <Article post={current} />
                    </>
                  ) : (
                    <p className="account-body">
                      {selected && !loading
                        ? "This article is unavailable or excluded by your filters."
                        : "Select research to read it here."}
                    </p>
                  )}
                </section>
              </div>
            </>
          )}
        </>
      )}
    </AccountShell>
  );
}
type Subscriber = {
  user_id: string;
  email: string;
  ib_status: string;
  subscription_status: string;
  subscription_expires_at: string | null;
  version: number;
};
function Subscriptions() {
  const [email, setEmail] = useState("");
  const [person, setPerson] = useState<Subscriber | null>(null);
  const [audit, setAudit] = useState<
    {
      id: number;
      new_status: string;
      expires_at: string | null;
      note: string;
      created_at: string;
    }[]
  >([]);
  const [expiry, setExpiry] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function lookup() {
    const d = await memberAPI(
      `/api/member/admin/subscriptions?email=${encodeURIComponent(email.trim())}`,
    );
    setPerson(d.members[0] ?? null);
    setAudit(d.audit);
    if (!d.members.length)
      setMessage("No confirmed member found with that email.");
  }
  async function find(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setPerson(null);
    setAudit([]);
    try {
      await lookup();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(active: boolean) {
    if (!person) return;
    setBusy(true);
    setMessage("");
    try {
      if (active && (!expiry || !Number.isFinite(new Date(expiry).getTime())))
        throw new Error("Choose a future expiry.");
      const d = await memberAPI("/api/member/admin/subscriptions", "POST", {
        userId: person.user_id,
        version: person.version,
        active,
        expiresAt: active ? new Date(expiry).toISOString() : null,
        note,
      });
      await lookup();
      setMessage(d.message);
      setNote("");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>
        MANUAL SUBSCRIPTIONS <span className="hint">ADMIN ONLY</span>
      </h2>
      <div className="account-body">
        <p>
          Activate a time-limited subscription after confirming your pilot
          arrangement. This does not charge the member or change IB
          verification.
        </p>
        <form className="account-form" onSubmit={find}>
          <label>
            Member email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setPerson(null);
                setAudit([]);
              }}
            />
          </label>
          <button disabled={busy}>Find member</button>
        </form>
        {message && <p role="status">{message}</p>}
        {person && (
          <div className="account-form">
            <p>
              <strong>{person.email}</strong>
              <br />
              IB: {person.ib_status} · Subscription:{" "}
              {person.subscription_status}
              <br />
              Expires: {date(person.subscription_expires_at)}
            </p>
            <label>
              Expires at (your local time)
              <input
                type="datetime-local"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              />
            </label>
            <label>
              Reason / reference
              <input
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Pilot activation or cancellation reason"
              />
            </label>
            <div className="account-tabs">
              <button
                disabled={busy || !note.trim() || !expiry}
                onClick={() => save(true)}
              >
                Activate / extend
              </button>
              <button
                disabled={
                  busy ||
                  !note.trim() ||
                  person.subscription_status !== "active"
                }
                onClick={() => save(false)}
              >
                Cancel subscription
              </button>
            </div>
            <h3>Recent subscription changes</h3>
            {audit.map((a) => (
              <p key={a.id}>
                {date(a.created_at)} · {a.new_status} · Expires{" "}
                {date(a.expires_at)}
                <br />
                {a.note}
              </p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
export function ResearchPublisher() {
  const member = useMember();
  const [posts, setPosts] = useState<Post[]>([]);
  const [draft, setDraft] = useState<Draft>(empty);
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const canEdit = member.user?.verified && member.user.admin;
  async function load() {
    const d = await memberAPI("/api/research?admin=1");
    setPosts(d.posts);
  }
  useEffect(() => {
    let active = true;
    setPosts([]);
    setDraft(empty());
    setDirty(false);
    if (canEdit)
      memberAPI("/api/research?admin=1")
        .then((d) => {
          if (active) {
            setPosts(d.posts);
            const params = new URLSearchParams(window.location.search);
            const selected = d.posts.find(
              (p: Post) => p.id === params.get("id"),
            );
            if (selected) {
              setDraft(selected);
              setPreview(params.get("preview") === "1");
            }
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [member.user?.id, canEdit]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function choose(p: Draft) {
    if (dirty && !window.confirm("Discard unsaved research changes?")) return;
    setDraft(p);
    setDirty(false);
    setPreview(false);
    setError("");
    setMessage("");
  }
  function patch(changes: Partial<Card>) {
    setDraft((d) => ({ ...d, card: { ...blankCard, ...d.card, ...changes } }));
    setDirty(true);
  }
  function change(key: keyof Draft, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
  }
  async function save(status: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const d = await memberAPI("/api/research", "POST", { ...draft, status });
      const fresh = await memberAPI(`/api/research?admin=1&id=${d.id}`);
      setDraft(fresh.posts[0]);
      setDirty(false);
      await load();
      setMessage(
        status === "published"
          ? draft.card?.approved
            ? "Published the public preview and member research."
            : "Published for eligible members."
          : status === "archived"
            ? "Archived. No longer visible in the member library."
            : "Draft saved.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AccountShell>
      <Navigation />
      <div className="account-heading">
        <div>
          <div className="eyebrow">NOMI / EDITORIAL DESK</div>
          <h1>Research publisher</h1>
          <p>Manage public summaries and member research.</p>
        </div>
        <div className="account-tabs">
          <Link href="/account/connections#prompts">
            Connect ChatGPT & prompts →
          </Link>
          {canEdit && (
            <a
              href="#engagement"
              onClick={() =>
                document
                  .querySelector("details#engagement")
                  ?.setAttribute("open", "")
              }
            >
              Engagement ↓
            </a>
          )}
          <Link href="/account/admin">IB review queue →</Link>
        </div>
      </div>
      {!member.ready ? (
        <p>Checking administrator access…</p>
      ) : !canEdit ? (
        <section className="panel account-body">
          <h2>ADMINISTRATOR ACCESS REQUIRED</h2>
          <Link href="/account">Sign in with your administrator account →</Link>
        </section>
      ) : (
        <>
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="account-message" role="status">
              {message}
            </p>
          )}
          <Automation />
          <div className="research-workspace">
            <section className="panel">
              <h2>
                EDITORIAL QUEUE <span className="hint">LATEST 100</span>
              </h2>
              <div className="account-body">
                <button disabled={busy} onClick={() => choose(empty())}>
                  New research
                </button>
                <button
                  disabled={busy}
                  onClick={() => load().catch((e) => setError(e.message))}
                >
                  Refresh queue
                </button>
              </div>
              {!posts.length && (
                <p className="account-body">
                  No research yet. Create your first draft.
                </p>
              )}
              {posts.map((p) => (
                <button
                  disabled={busy}
                  className="research-list-item"
                  key={p.id}
                  aria-pressed={draft.id === p.id}
                  onClick={() => choose(p)}
                >
                  <span className="eyebrow">
                    {p.status} / {p.category} / v{p.version}{" "}
                    {p.status === "published" && p.card?.approved
                      ? "· PUBLIC PREVIEW"
                      : ""}
                  </span>
                  <strong>{p.title}</strong>
                  <small>Updated {date(p.updated_at)}</small>
                </button>
              ))}
            </section>
            <section className="panel">
              <h2>
                {preview ? "ADMIN PREVIEW" : "RESEARCH EDITOR"}{" "}
                <span className="hint">
                  {dirty ? "UNSAVED" : draft.status.toUpperCase()}
                </span>
              </h2>
              <div className="account-body">
                <div className="account-tabs">
                  {draft.id &&
                    draft.status === "published" &&
                    draft.card?.approved &&
                    !dirty && (
                      <Link href={"/research/" + draft.id}>View article ↗</Link>
                    )}
                  <button disabled={busy} onClick={() => setPreview(!preview)}>
                    {preview ? "Back to editor" : "Preview"}
                  </button>
                </div>
                {preview ? (
                  <Article post={draft} />
                ) : (
                  <fieldset
                    disabled={busy}
                    style={{ minWidth: 0, border: 0, padding: 0 }}
                    className="account-form"
                  >
                    <label>
                      Title
                      <input
                        maxLength={160}
                        value={draft.title}
                        onChange={(e) => change("title", e.target.value)}
                      />
                    </label>
                    <div className="research-filters">
                      <label>
                        Category
                        <select
                          value={draft.category}
                          onChange={(e) => change("category", e.target.value)}
                        >
                          {categories.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Research type
                        <select
                          value={draft.kind}
                          onChange={(e) => change("kind", e.target.value)}
                        >
                          {kinds.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label>
                      Instrument
                      <input
                        maxLength={80}
                        placeholder="XAUUSD"
                        value={draft.instrument}
                        onChange={(e) => change("instrument", e.target.value)}
                      />
                    </label>
                    <fieldset className="research-tags">
                      <legend>Research tags · select one or more</legend>
                      {researchTags.map((tag) => {
                        const selected = draft.tags ?? [];
                        const active = selected.includes(tag);
                        return (
                          <button
                            type="button"
                            key={tag}
                            data-tag={tag}
                            aria-pressed={active}
                            onClick={() => {
                              const tags = active
                                ? selected.filter((t) => t !== tag)
                                : [...selected, tag];
                              setDraft({
                                ...draft,
                                tags: tags.length ? tags : undefined,
                              });
                              setDirty(true);
                            }}
                          >
                            {tag}
                          </button>
                        );
                      })}
                      {!draft.tags?.length && (
                        <small>Automatic tags on save</small>
                      )}
                    </fieldset>
                    <ForecastEditor
                      value={draft.forecast}
                      locked={!!draft.published_at}
                      replay={!!draft.tags?.includes("Replay")}
                      change={(forecast) => {
                        setDraft({ ...draft, forecast });
                        setDirty(true);
                      }}
                    />
                    <CardEditor
                      card={draft.card ?? blankCard}
                      patch={patch}
                      busy={setBusy}
                      error={setError}
                    />
                    <label>
                      Research content
                      <textarea
                        rows={16}
                        maxLength={50000}
                        value={draft.content}
                        onChange={(e) => change("content", e.target.value)}
                        placeholder="Context, thesis, levels, invalidation and risk notes…"
                      />
                    </label>
                    <p className="muted">
                      Plain text · {draft.content.length.toLocaleString()} /
                      50,000 characters. Visible to eligible members and
                      administrators.
                    </p>
                  </fieldset>
                )}
                <div className="account-tabs">
                  <button disabled={busy} onClick={() => save("draft")}>
                    Save draft
                  </button>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => save("published")}
                  >
                    {draft.status === "published"
                      ? "Update published research"
                      : "Publish research"}
                  </button>
                  <button
                    disabled={busy || !draft.id}
                    onClick={() => save("archived")}
                  >
                    Archive
                  </button>
                </div>
                {draft.status === "published" && (
                  <p className="muted">
                    Saving as a draft or archiving removes this post from the
                    member library and public hub.
                  </p>
                )}
              </div>
            </section>
          </div>
          <Engagement key={"metrics-" + member.user?.id} />
          <Subscriptions key={member.user?.id} />
        </>
      )}
    </AccountShell>
  );
}
