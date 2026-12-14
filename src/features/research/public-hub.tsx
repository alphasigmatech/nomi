"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { AccountShell } from "../member/account-page";
import { memberAPI, useMember, APIError } from "../member/member-provider";
import type { Preview } from "./card";
import "./hub.css";

const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
function Badge({ post: p }: { post: Preview }) {
  return (
    <span className={"outlook " + p.sentiment}>
      {p.sentiment === "Bullish" ? "↗" : p.sentiment === "Bearish" ? "↘" : "→"}{" "}
      {p.sentiment}
    </span>
  );
}
function Story({ post: p, full = false }: { post: Preview; full?: boolean }) {
  return (
    <>
      <div className="desk-meta">
        <b>{p.instrument}</b>
        <Badge post={p} />
        {p.timeframe} · {p.kind} · {p.category}
      </div>
      {full ? <h1>{p.title}</h1> : <h3>{p.title}</h3>}
      <small>NOMI RESEARCH　/　{date(p.published_at)}</small>
      <p>{p.summary}</p>
      {p.has_chart && (
        <img
          loading="lazy"
          src={"/api/research/chart/" + p.id}
          alt={p.instrument + " annotated chart"}
        />
      )}
      {!full && <strong>Read article →</strong>}
    </>
  );
}
function Access() {
  const { user } = useMember();
  return (
    <section className="desk-box access-note">
      <div className="eyebrow">MEMBER LIBRARY</div>
      <h3>Inside the full report</h3>
      <p>
        Explore chart mapping, trade scenarios and risk levels. Member access
        requires verified introducing broker (IB) registration and an active
        subscription.
      </p>
      <Link href="/account">
        {user ? "Check membership" : "Sign in or join"} →
      </Link>
      <Link href="/account/ib">IB registration →</Link>
    </section>
  );
}
function Guide() {
  return (
    <section className="desk-box lead guide">
      <div className="eyebrow">FIELD GUIDE　/　READING A SETUP</div>
      <h3>Did the breakout hold?</h3>
      <p>
        A wick above resistance tells you buyers reached a higher price. The
        close tells you whether they held it through the end of the candle.
      </p>
      <svg
        viewBox="0 0 520 116"
        role="img"
        aria-label="Illustration of a wick crossing resistance and a later candle closing above it"
      >
        <path d="M0 50H520" stroke="#f4be54" strokeDasharray="4 5" />
        <text x="6" y="42" fill="#f4be54">
          Resistance
        </text>
        {[
          [89, 98, 103, 80],
          [96, 76, 103, 65],
          [76, 68, 83, 60],
          [68, 57, 76, 24],
          [57, 79, 88, 54],
          [79, 90, 97, 70],
          [90, 73, 102, 67],
          [73, 59, 79, 53],
          [59, 32, 66, 17],
          [32, 22, 40, 8],
          [22, 36, 44, 12],
        ].map(([o, c, l, h], i) => {
          const x = 112 + i * 29;
          return (
            <g key={i} stroke={o > c ? "#54e0af" : "#ff747f"}>
              <path d={"M" + x + " " + l + "V" + h} />
              <path strokeWidth="13" d={"M" + x + " " + o + "V" + c} />
            </g>
          );
        })}
        <text x="151" y="16" fill="currentColor">
          Wick only
        </text>
        <text x="418" y="31" fill="currentColor">
          Close above
        </text>
      </svg>
      <small>ILLUSTRATION · NO LIVE PRICES</small>
      <p>
        Use the timeframe in each note. A five-minute close can still be a wick
        on the hourly chart. Check the publication date before comparing the
        setup with today's market.
      </p>
      <Link href="/overview?view=watcher">Open Watcher →</Link>
    </section>
  );
}
export function PublicHub({ posts }: { posts: Preview[] | null }) {
  const { user } = useMember();
  const [category, filter] = useState("All"),
    [kind, type] = useState("All"),
    [query, search] = useState("");
  const results = (posts ?? []).filter(
    (p) =>
      (category === "All" || p.category === category) &&
      (kind === "All" || p.kind === kind) &&
      [p.instrument, p.title, p.summary]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const lead = results.find((p) => p.featured) ?? results[0];
  const rest = results.filter((p) => p !== lead);
  return (
    <AccountShell>
      <div className="account-heading">
        <div>
          <div className="eyebrow">INTELLIGENCE / PUBLIC EDITION</div>
          <h1>Research Hub</h1>
        </div>
        <div className="hub-controls">
          {user?.admin && <Link href="/research/admin">Publisher →</Link>}
          <Link className="member-link" href="/research/library">
            Member library →
          </Link>
        </div>
      </div>
      <div className="hub-controls desk-filter">
        {["All", "Forex", "Commodities", "Stocks", "Crypto"].map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => filter(c)}
          >
            {c}
          </button>
        ))}
        <input
          type="search"
          placeholder="Search symbol or topic"
          aria-label="Search research"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Research type"
          value={kind}
          onChange={(e) => type(e.target.value)}
        >
          <option value="All">All types</option>
          {["Analysis", "Mapping", "Signal"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <div className="desk">
        <div>
          {lead ? (
            <>
              <Link className="desk-box lead" href={"/research/" + lead.id}>
                <div className="eyebrow">
                  {lead.featured ? "★ FEATURED" : "LATEST RESEARCH"}
                </div>
                <Story post={lead} />
              </Link>
              {rest.length > 0 && (
                <div className="desk-list">
                  {rest.map((p) => (
                    <Link
                      className="desk-box"
                      key={p.id}
                      href={"/research/" + p.id}
                    >
                      <Story post={p} />
                    </Link>
                  ))}
                </div>
              )}
            </>
          ) : posts?.length ? (
            <section className="desk-box">
              <p>No matching research.</p>
              <button
                onClick={() => {
                  search("");
                  filter("All");
                  type("All");
                }}
              >
                Clear filters
              </button>
            </section>
          ) : (
            <>
              <Guide />
              <p className="muted" role="status">
                {posts
                  ? "No public research has been published yet."
                  : "Public research is temporarily unavailable."}
              </p>
            </>
          )}
        </div>
        <aside>
          {lead && (
            <section className="desk-box">
              <div className="eyebrow">LATEST OUTLOOK BY SYMBOL</div>
              {results
                .filter(
                  (p, i) =>
                    results.findIndex((a) => a.instrument === p.instrument) ===
                    i,
                )
                .slice(0, 6)
                .map((p) => (
                  <Link
                    className="desk-row"
                    key={p.id}
                    href={"/research/" + p.id}
                  >
                    <span>
                      {p.instrument}
                      <br />
                      <small>{date(p.published_at)}</small>
                    </span>
                    <Badge post={p} />
                  </Link>
                ))}
            </section>
          )}
          <Access />
          <section className="desk-box">
            <div className="eyebrow">READING THE OUTLOOK</div>
            <p>
              Bullish, bearish and neutral describe the author's view at
              publication. They can change as new data arrives.
            </p>
            <Link href="/calendar">Economic calendar →</Link>
          </section>
        </aside>
      </div>
    </AccountShell>
  );
}

function MemberText({ id, publicChart }: { id: string; publicChart: boolean }) {
  const [result, set] = useState<{
    content: string;
    has_research_chart: boolean;
    title: string;
  } | null>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    memberAPI("/api/research?id=" + id)
      .then((d) => {
        if (active) set(d.posts[0] ?? null);
      })
      .catch((e) => {
        if (active) {
          fail(!(e instanceof APIError && [401, 403].includes(e.status)));
          set(null);
        }
      });
    return () => {
      active = false;
    };
  }, [id]);
  if (result === undefined) return <p>Checking access…</p>;
  if (failed) return <p>Could not load member research. Refresh to retry.</p>;
  if (!result) return <Access />;
  return (
    <section className="desk-box">
      <div className="eyebrow">MEMBER RESEARCH</div>
      <h3>{result.title}</h3>
      {result.has_research_chart && !publicChart && (
        <img src={"/api/research/chart/" + id} alt="Member chart" />
      )}
      <div className="research-copy">{result.content}</div>
    </section>
  );
}
function record(id: string, action: string) {
  void fetch("/api/research/engagement", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, action }),
    keepalive: true,
  }).catch(() => {});
}
function Distribution({ post, url }: { post: Preview; url: string }) {
  const { id, title } = post;
  const [copy, setCopy] = useState("");
  useEffect(() => {
    function count() {
      if (document.visibilityState !== "visible") return;
      const key = "nomi-read-" + id;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {}
      record(id, "view");
    }
    count();
    document.addEventListener("visibilitychange", count);
    return () => document.removeEventListener("visibilitychange", count);
  }, [id]);
  async function share() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy("Link copied");
      record(id, "copy");
    } catch {
      setCopy(url);
    }
  }
  const encoded = encodeURIComponent(url);
  const links = {
    Telegram:
      "https://t.me/share/url?url=" +
      encoded +
      "&text=" +
      encodeURIComponent(title),
    WhatsApp: "https://wa.me/?text=" + encodeURIComponent(title + " " + url),
    Facebook: "https://www.facebook.com/sharer/sharer.php?u=" + encoded,
  };
  return (
    <section className="desk-box share-panel">
      <div className="eyebrow">SHARE RESEARCH</div>
      <img
        src={"/research/" + id + "/card"}
        width="1200"
        height="630"
        style={{ height: "auto" }}
        alt={"Social card for " + title}
      />
      <div className="hub-controls">
        <button onClick={share}>Copy link</button>
        <a
          download={"nomi-" + id + ".png"}
          href={"/research/" + id + "/card"}
          onClick={() => record(id, "download")}
        >
          Download PNG ↓
        </a>
      </div>
      <span role="status" style={{ overflowWrap: "anywhere" }}>
        {copy}
      </span>
      <div className="hub-controls">
        {Object.entries(links).map(([name, href]) => (
          <a
            key={name}
            target="_blank"
            rel="noopener noreferrer"
            href={href}
            onClick={() => record(id, name.toLowerCase())}
          >
            {name} ↗
          </a>
        ))}
      </div>
      <small>
        Shares the public preview only. Nomi measures views and share clicks and
        links visits to sign-ups and IB requests for seven days.
      </small>
    </section>
  );
}
export function PublicArticle({
  url,
  id,
  post,
  unavailable,
}: {
  id: string;
  post?: Preview;
  url: string;
  unavailable: boolean;
}) {
  const { user, ready } = useMember();
  return (
    <AccountShell>
      <div className="hub-controls">
        <Link href="/research">← Research Hub</Link>
        <Link href={"/research/library?id=" + id}>Member library →</Link>
      </div>
      <div className="desk">
        <div>
          {post ? (
            <article className="desk-box lead">
              <Story post={post} full />
            </article>
          ) : (
            <p>
              {unavailable
                ? "Public preview unavailable."
                : "This article has no public preview."}
            </p>
          )}
          {ready &&
            (user?.verified ? (
              <MemberText
                key={user.id + id}
                id={id}
                publicChart={!!post?.has_chart}
              />
            ) : (
              <Access />
            ))}
        </div>
        <aside>
          {post && <Distribution key={id} post={post} url={url} />}
          <section className="desk-box">
            <div className="eyebrow">MARKET CONTEXT</div>
            <p>
              Research reflects the publication date. Check current conditions
              before relying on historical observations.
            </p>
            <Link href="/overview">Macro overview →</Link>
          </section>
        </aside>
      </div>
    </AccountShell>
  );
}
