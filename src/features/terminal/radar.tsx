"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { tradingHours, countdown } from "./sessions";
import { useAlerts } from "../alerts";
import "./radar.css";
export function Radar({ expanded = false }: { expanded?: boolean }) {
  const [now, tick] = useState(0);
  const { data, error, retry } = useAlerts().calendar;
  useEffect(() => {
    const update = () => tick(Date.now());
    update();
    const id = setInterval(update, 15000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const hours = now ? tradingHours(now) : [],
    open = hours.filter((s) => s.open);
  const upcoming = data?.events.filter((e) => Date.parse(e.at) > now) ?? [],
    next = upcoming[0];
  const zone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  return (
    <section className="radar" aria-label="Session and economic event radar">
      <div className="radar-line">
        <b>{open.length > 1 ? "FX overlap" : "FX session"}</b>
        <span>
          {!now
            ? "Checking…"
            : open.map((s) => s.name).join(" + ") || "Outside core hours"}
        </span>
        <b>Next US release</b>
        {error ? (
          <button onClick={retry}>Unavailable · Retry</button>
        ) : !now || !data ? (
          "Checking…"
        ) : next ? (
          <span>
            {next.title} ·{" "}
            <time dateTime={next.at}>
              in {countdown(Date.parse(next.at) - now)}
            </time>
          </span>
        ) : (
          "No upcoming release in loaded schedules"
        )}
        {data?.saved.length ? (
          <em>Saved schedule · {data.saved.join(", ")}</em>
        ) : null}
        {data?.unavailable.length ? (
          <em>Unavailable · {data.unavailable.join(", ")}</em>
        ) : null}
      </div>
      <details open={expanded}>
        <summary>Sessions & event radar</summary>
        <div className="radar-hours">
          {hours.map((s) => (
            <span key={s.name} data-open={s.open}>
              {s.name} · {s.start}:00–{s.end}:00 ·{" "}
              {s.open ? "Active" : "Closed"}
            </span>
          ))}
        </div>
        <p>
          Typical weekday FX hours in each city’s local time. Daylight saving is
          applied. Holidays and broker closures may differ.
        </p>
        <b>Selected US releases · {zone}</b>
        {upcoming.slice(0, 8).map((e) => (
          <div className="radar-event" key={e.at + e.title}>
            <time dateTime={e.at}>
              {new Date(e.at).toLocaleString("en-GB", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                timeZone: zone,
              })}
            </time>
            <span>
              {e.title} · {e.agency}
              {data?.saved.includes(e.agency) ? " · saved" : ""}
            </span>
            <b>{countdown(Date.parse(e.at) - now)}</b>
          </div>
        ))}
        <p>
          Times may change.{" "}
          {data && "Checked " + new Date(data.checkedAt).toUTCString()}
          {data?.saved.length
            ? " · Snapshot " + data.savedAt.slice(0, 10)
            : ""}{" "}
          {!expanded && <Link href="/calendar">Full calendar →</Link>}
        </p>
      </details>
    </section>
  );
}
