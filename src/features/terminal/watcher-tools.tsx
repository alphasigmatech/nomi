import { Predictions } from "./predictions";
import { researchTags, ResearchTags } from "../research/tags";
import { ResearchText } from "../research/research-text";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { memberAPI, APIError, useMember } from "../member/member-provider";

type Note = {
  tags?: string[];
  version: number;
  has_research_chart: boolean;
  instrument: string;
  id: string;
  title: string;
  kind: string;
  published_at: string;
  content: string;
};

function Chart({ note }: { note: Note }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const url = "/api/research/chart/" + note.id + "?v=" + note.version;
  if (failed)
    return (
      <p>
        Chart unavailable.{" "}
        <button onClick={() => setFailed(false)}>Retry chart</button>
      </p>
    );
  return (
    <>
      <button
        className="note-chart"
        aria-label={"Expand chart for " + note.instrument}
        onClick={() => modal.current?.showModal()}
      >
        <img
          src={url}
          loading="lazy"
          alt={note.instrument + " annotated chart"}
          onError={() => setFailed(true)}
        />
        Expand chart ↗
      </button>
      <dialog
        className="note-modal"
        ref={modal}
        aria-label={note.instrument + " chart"}
      >
        <button onClick={() => modal.current?.close()}>Close chart ×</button>
        <img loading="lazy" src={url} alt={note.title} />
      </dialog>
    </>
  );
}

function Research({
  symbol,
  onMembership,
}: {
  symbol: string;
  onMembership: () => void;
}) {
  const { user, ready } = useMember();
  const [all, setAll] = useState(false);
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const params = new URLSearchParams({ page: String(page) });
  if (!all) params.set("symbol", symbol);
  if (tag) params.set("tag", tag);
  const query = params.toString();
  function changeFilter() {
    setPage(0);
    setState("loading");
  }
  const [notes, setNotes] = useState<Note[]>([]);
  const [state, setState] = useState("loading");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!user?.verified) return;
    let active = true;
    async function load() {
      try {
        const data = await memberAPI("/api/research?" + query);
        if (active) {
          setNotes(data.posts);
          setMore(data.more);
          setState("ready");
        }
      } catch (e) {
        if (active) {
          setNotes([]);
          setState(
            e instanceof APIError && [401, 403].includes(e.status)
              ? "locked"
              : "error",
          );
        }
      }
    }
    void load();
    window.addEventListener("focus", load);
    const timer = setInterval(load, 60000);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
      clearInterval(timer);
    };
  }, [user?.verified, query, refresh]);
  if (!ready) return <p>Checking access…</p>;
  if (!user?.verified || state === "locked")
    return (
      <>
        <p>
          Member research requires verified IB registration and an active
          subscription.
        </p>
        <div className="watcher-actions">
          <Link href="/account">
            {user?.verified ? "Membership" : "Sign in"} →
          </Link>
          <button id="unlock" onClick={onMembership}>
            View requirements
          </button>
        </div>
      </>
    );
  return (
    <>
      <Predictions symbol={symbol} />
      <div className="note-filters">
        <button
          aria-pressed={!all}
          onClick={() => {
            if (all) {
              setAll(false);
              changeFilter();
            }
          }}
        >
          Selected Symbol
        </button>
        <button
          aria-pressed={all}
          onClick={() => {
            if (!all) {
              setAll(true);
              changeFilter();
            }
          }}
        >
          All Research
        </button>
        <select
          aria-label="Filter by research tag"
          value={tag}
          onChange={(e) => {
            setTag(e.target.value);
            changeFilter();
          }}
        >
          <option value="">All tags</option>
          {researchTags.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {state === "loading" ? (
        <p>Loading research…</p>
      ) : state === "error" ? (
        <p>
          Research unavailable.{" "}
          <button onClick={() => setRefresh((n) => n + 1)}>Retry</button>
        </p>
      ) : notes.length === 0 ? (
        <p>
          No published research{all ? "" : " for " + symbol}
          {tag ? " tagged " + tag : ""} yet.
        </p>
      ) : (
        notes.map((note) => (
          <details key={note.id}>
            <summary>
              <span>
                {note.instrument} · {note.kind} ·{" "}
                {new Date(note.published_at).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>{" "}
              {note.title}
              <ResearchTags tags={note.tags} />
            </summary>
            {note.has_research_chart && (
              <Chart key={note.version} note={note} />
            )}
            <div className="research-copy">
              <ResearchText>{note.content}</ResearchText>
            </div>
          </details>
        ))
      )}
      <div className="watcher-actions">
        {state === "ready" && page > 0 && (
          <button
            onClick={() => {
              setState("loading");
              setPage(page - 1);
            }}
          >
            ← Newer
          </button>
        )}
        {state === "ready" && more && (
          <button
            onClick={() => {
              setState("loading");
              setPage(page + 1);
            }}
          >
            Older →
          </button>
        )}
        <Link href="/research/library">Library →</Link>
        {user.admin && <Link href="/research/admin">Publisher →</Link>}
      </div>
    </>
  );
}

export function WatcherTools({
  symbol,
  onMembership,
}: {
  symbol: string;
  onMembership: () => void;
}) {
  const memberId = useMember().user?.id;
  const [connected, setConnected] = useState(false);
  const [chat, setChat] = useState(false);

  const ticker = symbol.split(":").pop()!;
  return (
    <section
      className="panel watcher-tools"
      aria-label="Watcher research and AI"
    >
      <div className="watcher-tools-bar">
        <button aria-pressed={!chat} onClick={() => setChat(false)}>
          Research
        </button>
        <button aria-pressed={chat} onClick={() => setChat(true)}>
          Chat with AI
        </button>
        <strong>{ticker}</strong>
      </div>
      <div className="watcher-tools-body">
        <div hidden={!chat}>
          <WatcherChat
            connected={connected}
            setConnected={setConnected}
            key={symbol}
            symbol={symbol}
            visible={chat}
          />
        </div>
        {!chat && (
          <Research
            key={ticker + ":" + memberId}
            symbol={ticker}
            onMembership={onMembership}
          />
        )}
      </div>
    </section>
  );
}

type Turn = {
  question: string;
  answer: string;
  source: { title: string; published: string } | null;
};

function WatcherChat({
  connected,
  setConnected,
  symbol,
  visible,
}: {
  symbol: string;
  visible: boolean;
  connected: boolean;
  setConnected: (value: boolean) => void;
}) {
  const { user, ready } = useMember();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [verification, setVerification] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (visible && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [turns, busy, visible]);
  async function send(connectOnly = false) {
    const message = question.trim();
    if ((!message && !connectOnly) || busy) return;
    setChecking(connectOnly);
    setVerification(false);
    setBusy(true);
    setError("");
    try {
      const result = await memberAPI(
        "/api/watcher/chat",
        "POST",
        connectOnly
          ? { action: "connect" }
          : {
              symbol,
              question: message,
              history: turns.slice(-4).map((t) => ({
                question: t.question,
                answer: t.answer.slice(0, 5000),
              })),
            },
      );
      if (connectOnly) {
        if (result.connected !== true)
          throw new Error("Connection could not be confirmed.");
        setConnected(true);
        return;
      }
      if (!result.answer) throw new Error("No reply. Please retry.");
      setConnected(true);
      setTurns((old) => [...old, { question: message, ...result }]);
      setQuestion("");
    } catch (e) {
      setConnected(false);
      setVerification(e instanceof APIError && e.status === 424);
      if (e instanceof APIError && [401, 403].includes(e.status)) setTurns([]);
      setError((e as Error).message);
    } finally {
      setChecking(false);
      setBusy(false);
    }
  }
  if (!ready) return <p>Checking access…</p>;
  if (!user?.verified)
    return <Link href="/account">Sign in to chat about {symbol} →</Link>;
  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void send();
      }}
    >
      <div className="watcher-actions">
        <strong>Ask about {symbol}</strong>
        {turns.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setTurns([]);
              setError("");
              setQuestion("");
            }}
          >
            Clear chat
          </button>
        )}
      </div>
      <div
        className="watcher-chat-log"
        role="log"
        ref={log}
        aria-label="Conversation"
      >
        {turns.map((t, i) => (
          <div key={i}>
            <b>You</b>
            <div>{t.question}</div>
            <b>Nomi AI</b>
            <div>{t.answer}</div>
            {t.source && (
              <small>
                Research ·{" "}
                {new Date(t.source.published).toLocaleDateString("en-GB")} ·{" "}
                {t.source.title}
              </small>
            )}
          </div>
        ))}
        {busy && !checking && <p>Preparing a reply…</p>}
      </div>
      {error && <p role="alert">{error}</p>}
      <textarea
        aria-label={`Ask about ${symbol}`}
        maxLength={1200}
        value={question}
        disabled={busy}
        onChange={(e) => setQuestion(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="What could invalidate the latest analysis?"
      />
      <div className="watcher-actions">
        <button className="primary" disabled={busy || !question.trim()}>
          {busy && !checking ? "Sending…" : "Send"}
        </button>
        <span>Enter to send · Shift + Enter for a new line</span>
      </div>
      <div className="watcher-actions ai-connection">
        {connected ? (
          <span role="status">● AI connected</span>
        ) : (
          <button type="button" onClick={() => void send(true)} disabled={busy}>
            {checking ? "Connecting…" : "Connect AI"}
          </button>
        )}
        {verification && user.admin ? (
          <a
            href="https://vercel.com/jordans-projects-c61c0d6a/~/settings/billing"
            target="_blank"
            rel="noopener noreferrer"
          >
            Verify billing in Vercel ↗
          </a>
        ) : (
          !connected && (
            <span>Uses your Nomi login. No ChatGPT login needed.</span>
          )
        )}
      </div>
      <small>
        Uses OpenAI via Vercel with recent messages and available Nomi research.
        No live chart access. Changing symbols clears this chat.
      </small>
    </form>
  );
}
