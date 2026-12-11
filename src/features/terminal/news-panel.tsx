"use client";
import { useEffect, useState } from "react";
import type { NewsData, NewsCategory } from "../../server/news-feeds";
let pending: Promise<NewsData> | null = null;
let requestedAt = 0;
function load() {
  if (!pending || Date.now() - requestedAt > 300000) {
    requestedAt = Date.now();
    pending = fetch("/api/news")
      .then((r) => {
        if (!r.ok) throw Error("Feed request failed");
        return r.json() as Promise<NewsData>;
      })
      .catch((e) => {
        pending = null;
        throw e;
      });
  }
  return pending;
}
const categories = ["All", "Forex", "Commodities", "Stocks", "Crypto"] as const;
export function NewsPanel({ kind }: { kind: "bank" | "market" }) {
  const [data, setData] = useState<NewsData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState<NewsCategory | "All">("All");
  useEffect(() => {
    let active = true;
    load()
      .then((value) => {
        if (active) setData(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const all =
    data?.items.filter((item) => kind === "market" || item.kind === "bank") ??
    [];
  const visible = all.filter(
    (item) => category === "All" || item.categories.includes(category),
  );
  const sources =
    data?.sources.filter(
      (source) => kind === "market" || source.kind === "bank",
    ) ?? [];
  const retry = () => {
    pending = null;
    setData(null);
    setError(false);
    setAttempt((v) => v + 1);
  };
  return (
    <div className="news-panel">
      <div className="dashboard-source">
        {kind === "bank"
          ? "ECB & FEDERAL RESERVE / OFFICIAL ANNOUNCEMENTS"
          : "OFFICIAL MARKET NEWS / ECB · FED · SEC · EIA"}
      </div>
      <p className="note">
        {kind === "bank"
          ? "Policy releases, speeches and official statements."
          : "Regulatory announcements, central-bank updates and energy research. This is a selected official-source feed, not a comprehensive breaking-news service."}{" "}
        Category tags are Nomi topic matches, not publisher classifications.
      </p>
      <div
        className="news-filters"
        role="group"
        aria-label={
          kind === "bank" ? "Central bank categories" : "Market news categories"
        }
      >
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={c === category}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
      {!data && !error && (
        <p className="note" role="status">
          Loading official headlines…
        </p>
      )}
      {error && (
        <p className="note" role="status">
          Feeds could not load. <button onClick={retry}>Retry feeds</button>
        </p>
      )}
      {data && (
        <>
          <div className="news-source-status">
            {sources.map((source) => (
              <a
                key={source.id}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className={source.status === "ok" ? "" : "feed-unavailable"}
              >
                {source.id.toUpperCase()}:{" "}
                {source.status === "ok"
                  ? `${source.count} items`
                  : "unavailable"}{" "}
                ↗
              </a>
            ))}
          </div>
          {sources.some((s) => s.status === "unavailable") && (
            <p className="news-notice" role="status">
              Some publishers are unavailable. Available feeds are shown.{" "}
              <button onClick={retry}>Retry feeds</button>
            </p>
          )}
          <p className="news-count" aria-live="polite">
            {visible.length} {category === "All" ? "" : category + " "}headlines
          </p>
          {visible.length ? (
            <ol className="news-list">
              {visible.map((item) => (
                <li key={item.id}>
                  <div className="news-item-meta">
                    <span>{item.source}</span>
                    <time dateTime={item.publishedAt ?? undefined}>
                      {item.publishedAt
                        ? new Date(item.publishedAt).toLocaleString("en-GB", {
                            timeZone: "UTC",
                            hour12: false,
                          }) + " UTC"
                        : "Publication time unavailable"}
                    </time>
                  </div>
                  <a href={item.url} target="_blank" rel="noopener noreferrer">
                    {item.title} ↗
                  </a>
                  <div className="news-tags">
                    {item.categories.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty">
              No matching announcements in the available feeds. Try another
              category.
            </p>
          )}
        </>
      )}
      <div className="official-source">
        Headlines link to the original publisher; article text is not
        republished.
        <br />
        Last checked:{" "}
        {data
          ? new Date(data.checkedAt).toLocaleString("en-GB", {
              timeZone: "UTC",
              hour12: false,
            }) + " UTC"
          : "Pending"}{" "}
        · Feeds cached for up to 30 minutes.
      </div>
    </div>
  );
}
