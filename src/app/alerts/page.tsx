"use client";
import Link from "next/link";
import { useState } from "react";
import { Workspace } from "../../features/workspace/shell";
import { topics, useAlerts } from "../../features/alerts";
function Inbox() {
  const {
    settings: s,
    set,
    failed,
    unread,
    items,
    refresh,
    calendar,
    loading,
    storageError,
    loaded,
  } = useAlerts();
  const [only, filter] = useState(false);
  const visible = items.filter((i) => !only || !s.read.includes(i.id));
  const mark = (ids: string[], read = true) =>
    set((old) => ({
      ...old,
      read: read
        ? [...new Set([...ids, ...old.read])].slice(0, 250)
        : old.read.filter((id) => !ids.includes(id)),
    }));
  if (!loaded) return <p>Loading alerts…</p>;
  return (
    <>
      <div className="home-line">
        <span className="home-kicker" role="status">
          {unread} unread
        </span>
        <div className="tools">
          <button aria-pressed={only} onClick={() => filter(!only)}>
            Unread only
          </button>
          <button
            disabled={!unread}
            onClick={() => mark(items.map((i) => i.id))}
          >
            Mark all read
          </button>
          <button onClick={refresh}>Refresh alerts</button>
        </div>
      </div>
      <details className="tile alert-options">
        <summary>Alert settings</summary>
        <div className="tools">
          {topics.map((t) => (
            <button
              key={t}
              aria-pressed={!s.muted.includes(t)}
              onClick={() =>
                set({
                  ...s,
                  muted: s.muted.includes(t)
                    ? s.muted.filter((v) => v !== t)
                    : [...s.muted, t],
                })
              }
            >
              {t}
            </button>
          ))}
          <label>
            Release reminder
            <select
              value={s.hours}
              onChange={(e) => set({ ...s, hours: Number(e.target.value) })}
            >
              {[1, 24, 48, 168].map((h) => (
                <option key={h} value={h}>
                  {h} hours before
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          Enabled topics appear in this browser. Research covers public posts
          from the last 30 days. Bias changes are recorded when you view a
          supported instrument in Overview or Intelligence. Session overlaps
          follow typical weekday hours. Release times can change.
        </p>
      </details>
      <p>
        In-app only · Checks every five minutes while open. Times are local to
        this device.
      </p>
      {storageError && (
        <p role="alert">
          Browser storage unavailable. Changes may only last this visit.
        </p>
      )}
      {failed && <p role="alert">Research feed unavailable.</p>}
      {(calendar.error || !!calendar.data?.unavailable.length) && (
        <p role="alert">Some release schedules are unavailable.</p>
      )}
      {loading && <p>Checking for updates…</p>}
      {!loading && !visible.length && (
        <p>
          {only ? "No unread alerts." : "No alerts for your selected topics."}
        </p>
      )}
      {visible.map((i) => {
        const read = s.read.includes(i.id);
        return (
          <article className="tile inbox-row" key={i.id} data-read={read}>
            <div>
              <small>
                {i.topic.toUpperCase()} · {read ? "Read" : "Unread"}
              </small>
              <Link href={i.href} onClick={() => mark([i.id])}>
                <strong>{i.title}</strong>
              </Link>
              <small>{i.info}</small>
            </div>
            <button onClick={() => mark([i.id], !read)}>
              {read ? "Mark unread" : "Mark read"}
            </button>
          </article>
        );
      })}
    </>
  );
}
export default function Page() {
  return (
    <Workspace access="public" title="Alerts">
      <Inbox />
    </Workspace>
  );
}
