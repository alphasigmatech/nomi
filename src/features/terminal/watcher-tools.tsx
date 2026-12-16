import { ResearchText } from "../research/research-text";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { memberAPI, APIError, useMember } from "../member/member-provider";

type Note = {
  id: string;
  title: string;
  kind: string;
  published_at: string;
  content: string;
};

function Research({
  symbol,
  onMembership,
}: {
  symbol: string;
  onMembership: () => void;
}) {
  const { user, ready } = useMember();
  const [notes, setNotes] = useState<Note[]>([]);
  const [state, setState] = useState("loading");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!user?.verified) return;
    let active = true;
    async function load() {
      try {
        const data = await memberAPI(
          "/api/research?symbol=" + encodeURIComponent(symbol),
        );
        if (active) {
          setNotes(data.posts);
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
  }, [user?.verified, symbol, refresh]);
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
      {state === "loading" ? (
        <p>Loading research…</p>
      ) : state === "error" ? (
        <p>
          Research unavailable.{" "}
          <button onClick={() => setRefresh((n) => n + 1)}>Retry</button>
        </p>
      ) : notes.length === 0 ? (
        <p>No published research for {symbol} yet.</p>
      ) : (
        notes.map((note) => (
          <details key={note.id}>
            <summary>
              <span>
                {note.kind} ·{" "}
                {new Date(note.published_at).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>{" "}
              {note.title}
            </summary>
            <div className="research-copy"><ResearchText>{note.content}</ResearchText></div>
          </details>
        ))
      )}
      <div className="watcher-actions">
        <Link href="/research/library">All research →</Link>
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
          <Research key={ticker} symbol={ticker} onMembership={onMembership} />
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
