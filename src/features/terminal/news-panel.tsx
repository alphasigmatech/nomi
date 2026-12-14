"use client";
import { useState } from "react";
import { useDashboardData } from "./data-status";
import type { NewsCategory } from "../../server/news-feeds";
const categories = ["All", "Forex", "Commodities", "Stocks", "Crypto"] as const;
export function NewsPanel({ kind }: { kind: "bank" | "market" }) {
  const { data, error, retry } = useDashboardData().news;
  const [category, setCategory] = useState<NewsCategory | "All">("All");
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
  return (
    <div className="news-panel">
      <div className="dashboard-source">
        {kind === "bank" ? "OFFICIAL ANNOUNCEMENTS" : "OFFICIAL MARKET NEWS"}
      </div>
      <p className="note">
        Categories are assigned by Nomi. Coverage is selective.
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
          {sources.some((s) => s.status === "unavailable") && (
            <p className="news-notice" role="status">
              Feeds unavailable ·{" "}
              {sources
                .filter((s) => s.status === "unavailable")
                .map((s) => s.id.toUpperCase())
                .join(", ")}{" "}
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
                    {item.title}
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
