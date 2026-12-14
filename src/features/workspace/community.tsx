"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { memberAPI, useMember } from "../member/member-provider";
type Post = {
  id: string;
  kind: string;
  title: string;
  content: string;
  alias: string;
  status: string;
  parent: string | null;
  mine: boolean;
  created: string;
  votes: number;
  voted: boolean;
  replies: number;
};
type Feed = { rows: Post[]; more: boolean };
type Send = (payload: Record<string, unknown>) => Promise<boolean>;
function Composer({
  send,
  busy,
  target,
  discussion,
}: {
  send: Send;
  busy: boolean;
  target?: string;
  discussion?: boolean;
}) {
  return (
    <form
      className="tile"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (
          await send({
            op: "submit",
            ...Object.fromEntries(new FormData(form)),
            target,
          })
        ) {
          form.reset();
        }
      }}
    >
      <span className="home-kicker">
        {target ? "WRITE A REPLY" : "NEW SUBMISSION"}
      </span>
      <p>
        Approved text will be public under your generated member alias. Keep it
        educational. Omit personal details, trade calls, promotions and private
        research.
      </p>
      {!target && (
        <div className="tools">
          <label>
            Type
            <select
              name="category"
              defaultValue={discussion ? "Discussion" : "Strategy"}
            >
              <option>Strategy</option>
              <option>Prompt</option>
              <option>Discussion</option>
            </select>
          </label>
          <label style={{ flex: 3 }}>
            Title
            <input name="heading" required minLength={3} maxLength={110} />
          </label>
        </div>
      )}
      <label>
        {target ? "Reply" : "Post text"}
        <textarea
          name="message"
          rows={5}
          required
          minLength={10}
          maxLength={3000}
        />
      </label>
      <div className="tools">
        <button className="primary" disabled={busy}>
          Submit for review
        </button>
      </div>
    </form>
  );
}
function Board({ tab, parent }: { tab: string; parent?: string }) {
  const { user } = useMember();
  const [feed, set] = useState<Feed>(),
    [page, go] = useState(0),
    [term, search] = useState(""),
    [filter, choose] = useState(tab === "discussions" ? "Discussion" : tab);
  const [error, fail] = useState(""),
    [note, tell] = useState(""),
    [busy, wait] = useState(false),
    [revision, reload] = useState(0),
    [writing, compose] = useState(false),
    [expanded, open] = useState("");
  const ranking = tab === "leaderboard";
  useEffect(() => {
    let live = true;
    set(undefined);
    fail("");
    const query = new URLSearchParams({
      tab: filter,
      q: term,
      page: String(page),
      thread: parent || "",
    });
    memberAPI("/api/community?" + query)
      .then((data) => {
        if (live) {
          if (page && !data.rows.length) go(page - 1);
          else set(data);
        }
      })
      .catch(() => {
        if (live) fail("Community feed unavailable. Try refreshing.");
      });
    return () => {
      live = false;
    };
  }, [filter, term, page, revision, parent]);
  const send: Send = async (payload) => {
    if (busy) return false;
    wait(true);
    fail("");
    tell("");
    try {
      await memberAPI("/api/community", "POST", payload);
      if (payload.op === "submit") {
        compose(false);
        tell("Submitted for review. Track it in My posts.");
      } else if (payload.op === "approve") tell("Published to the community.");
      else if (payload.op === "hide") tell("Removed from public view.");
      else if (payload.op === "withdraw") tell("Submission withdrawn.");
      reload((v) => v + 1);
      return true;
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to save.");
      return false;
    } finally {
      wait(false);
    }
  };
  return (
    <>
      {!parent && !ranking && (
        <>
          <form
            className="tools"
            onSubmit={(e) => {
              e.preventDefault();
              search(String(new FormData(e.currentTarget).get("q")).trim());
              go(0);
            }}
          >
            <label>
              Search posts
              <input
                type="search"
                name="q"
                maxLength={80}
                placeholder="Instrument, topic or phrase"
              />
            </label>
            <button>Search</button>
            {user?.verified && tab !== "review" && (
              <button
                type="button"
                className="primary"
                onClick={() => compose(!writing)}
              >
                {writing ? "Cancel" : "Create post"}
              </button>
            )}
          </form>
          {tab === "explore" && (
            <div className="tools">
              {["explore", "Strategy", "Prompt", "Discussion"].map((v) => (
                <button
                  key={v}
                  aria-pressed={filter === v}
                  onClick={() => {
                    choose(v);
                    go(0);
                  }}
                >
                  {v === "explore" ? "All" : v}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {(writing || parent) && user?.verified && (
        <Composer
          target={parent}
          discussion={tab === "discussions"}
          send={send}
          busy={busy}
        />
      )}
      {note && <p role="status">{note}</p>}
      {error && (
        <p role="alert">
          {error} <button onClick={() => reload((v) => v + 1)}>Refresh</button>
        </p>
      )}
      {!feed && !error && <p>Loading community…</p>}
      {feed && !feed.rows.length && (
        <div className="tile">
          {parent
            ? "No approved replies yet."
            : term
              ? "No matching posts."
              : ranking
                ? "No helpful votes yet."
                : tab === "mine"
                  ? "You have no submissions."
                  : tab === "review"
                    ? "Review queue is empty."
                    : "No approved posts yet."}
        </div>
      )}
      {feed?.rows.map((post, i) => {
        if (ranking)
          return (
            <div key={post.alias} className="tile home-line">
              <strong>
                {i + 1} · {post.alias}
              </strong>
              <span className="home-kicker">{post.votes} helpful</span>
            </div>
          );
        const published = post.status === "published";
        return (
          <article key={post.id} className="tile" style={{ marginTop: 12 }}>
            <div className="home-line">
              <span className="home-kicker">
                {post.kind.toUpperCase()} · {post.alias}
              </span>
              <small>
                {post.status} · {new Date(post.created).toUTCString()}
              </small>
            </div>
            <strong>{post.title}</strong>
            <p
              style={{ whiteSpace: "pre-wrap", maxWidth: "84ch", fontSize: 15 }}
            >
              {post.content}
            </p>
            <div className="tools">
              {published && post.kind === "Prompt" && (
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(post.content);
                      tell("Prompt copied.");
                    } catch {
                      tell("Select and copy the text manually.");
                    }
                  }}
                >
                  Copy prompt
                </button>
              )}
              {published && !post.parent && (
                <>
                  {user?.verified && !post.mine ? (
                    <button
                      disabled={busy}
                      aria-pressed={post.voted}
                      onClick={() =>
                        send({
                          op: post.voted ? "unvote" : "vote",
                          target: post.id,
                        })
                      }
                    >
                      Helpful · {post.votes}
                    </button>
                  ) : (
                    <small>{post.votes} helpful</small>
                  )}
                  <button
                    aria-expanded={expanded === post.id}
                    onClick={() => open(expanded === post.id ? "" : post.id)}
                  >
                    Replies · {post.replies}
                  </button>
                </>
              )}
              {post.mine && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Withdraw this submission and remove its thread from public view?",
                      )
                    )
                      send({ op: "withdraw", target: post.id });
                  }}
                >
                  Withdraw
                </button>
              )}
              {user?.admin && (
                <>
                  {post.status === "pending" && (
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => {
                        if (confirm("Publish this text publicly?"))
                          send({ op: "approve", target: post.id });
                      }}
                    >
                      Approve and publish
                    </button>
                  )}
                  {post.status !== "hidden" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Hide this submission from the community?"))
                          send({ op: "hide", target: post.id });
                      }}
                    >
                      Hide
                    </button>
                  )}
                </>
              )}
            </div>
            {expanded === post.id && <Board tab="thread" parent={post.id} />}
          </article>
        );
      })}
      {(page > 0 || feed?.more) && (
        <div className="tools">
          <button disabled={!page} onClick={() => go(page - 1)}>
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button disabled={!feed?.more} onClick={() => go(page + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}
export function Community({ tab }: { tab: string }) {
  const { user } = useMember();
  return (
    <>
      <div className="tools">
        <Link href="/community">Explore</Link>
        <Link href="/community/discussions">Discussions</Link>
        <Link href="/community/leaderboard">Leaderboard</Link>
        {user?.verified ? (
          <Link href="/community/mine">My posts</Link>
        ) : (
          <Link href="/account">Sign in to contribute →</Link>
        )}
        {user?.admin && (
          <Link href="/community/review">Review submissions</Link>
        )}
      </div>
      <p>
        {tab === "leaderboard"
          ? "Top 20 contributors by helpful votes on published posts. Each member can vote once per post. Rankings measure community feedback only."
          : tab === "review"
            ? "Review text for personal information, financial advice, misleading claims, private research and promotions before publishing."
            : "Member contributions for education. Check claims independently and review prompts before use. Never share credentials."}
      </p>
      <Board key={user?.id || "guest"} tab={tab} />
    </>
  );
}
