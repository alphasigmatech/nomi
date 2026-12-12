import Link from "next/link";
import { useEffect, useState } from "react";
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
            <div className="research-copy">{note.content}</div>
          </details>
        ))
      )}
      <div className="watcher-actions">
        <Link href="/research">All research →</Link>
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
  const [chat, setChat] = useState(false);
  const [question, setQuestion] = useState("");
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
        {chat ? (
          <form
            action="https://chatgpt.com/"
            method="get"
            target="_blank"
            rel="noopener noreferrer"
          >
            <label>
              Ask about {symbol}
              <textarea
                required
                maxLength={1200}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What could invalidate the latest analysis?"
              />
            </label>
            <input
              type="hidden"
              name="q"
              value={`For ${symbol}, use the Nomi app to check the latest published research if available. State its date and flag missing data. ${question.trim()}`}
            />
            <p>
              Your question and symbol open in ChatGPT in a new tab. Select Nomi
              there to use your research access.
            </p>
            <div className="watcher-actions">
              <button className="primary" disabled={!question.trim()}>
                Open in ChatGPT ↗
              </button>
              <Link href="/account/connections">Connect Nomi</Link>
            </div>
          </form>
        ) : (
          <Research key={ticker} symbol={ticker} onMembership={onMembership} />
        )}
      </div>
    </section>
  );
}
