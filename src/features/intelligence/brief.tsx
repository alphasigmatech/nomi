"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useMember, memberAPI } from "../member/member-provider";
import type { Profile } from "./tone";
import { profiles } from "./profiles";
import "./intel.css";
const tasks = [
  "Review central bank priorities",
  "Check upcoming releases and times",
  "Compare policy across currencies",
  "Check risk and positioning",
  "Identify the main market narrative",
  "Review price action for confirmation",
  "Define what would invalidate the thesis",
];
export type Entry = {
  day: string;
  symbol: Profile;
  checklist: number;
  thesis: string;
  invalidation: string;
  version: string | null;
};
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function Form({ symbol, signed }: { symbol: Profile; signed: boolean }) {
  const [day, pick] = useState(today),
    [entry, set] = useState<Entry>(),
    [busy, wait] = useState(false),
    [message, tell] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    if (!day) return;
    let live = true;
    fail("");
    tell("");
    const blank = {
      day,
      symbol,
      version: null,
      checklist: 0,
      thesis: "",
      invalidation: "",
    };
    if (!signed) set(blank);
    else
      memberAPI("/api/briefs?day=" + day + "&symbol=" + symbol)
        .then((d) => {
          if (live) set(d.rows[0] ?? blank);
        })
        .catch(() => {
          if (live) fail("Brief unavailable. Reload before editing.");
        });
    return () => {
      live = false;
    };
  }, [day, symbol, signed]);
  async function save() {
    wait(true);
    fail("");
    tell("");
    try {
      const d = await memberAPI("/api/briefs", "POST", {
        ...entry,
        action: "save",
      });
      set(d.row);
      tell("Saved to your private Journal.");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Save failed.");
    } finally {
      wait(false);
    }
  }
  function update(patch: Partial<Entry>) {
    if (entry) {
      set({ ...entry, ...patch });
      tell("Unsaved changes");
    }
  }
  return (
    <div className="intel-body">
      <div className="intel-label">{symbol} / DAILY CHECKLIST</div>
      <p>{profiles[symbol][3]}</p>
      <div className="intel-fields">
        <label>
          Brief date
          <input
            type="date"
            value={day}
            disabled={busy}
            onChange={(e) => {
              if (
                message === "Unsaved changes" &&
                !confirm("Discard unsaved edits?")
              )
                return;
              set(undefined);
              pick(e.target.value);
            }}
          />
        </label>
      </div>
      {entry ? (
        <>
          <small>
            {tasks.filter((_, i) => entry.checklist & (1 << i)).length} of 7
            complete · Save before changing profiles or leaving.
          </small>
          {tasks.map((task, i) => (
            <label className="brief-check" key={task}>
              <input
                disabled={busy}
                type="checkbox"
                checked={!!(entry.checklist & (1 << i))}
                onChange={() =>
                  update({ checklist: entry.checklist ^ (1 << i) })
                }
              />
              {task}
            </label>
          ))}
          <div className="intel-fields">
            <label>
              Market thesis
              <textarea
                disabled={busy}
                rows={4}
                value={entry.thesis}
                onChange={(e) => update({ thesis: e.target.value })}
                maxLength={1500}
              />
            </label>
            <label>
              Invalidation conditions
              <textarea
                disabled={busy}
                rows={4}
                maxLength={1000}
                value={entry.invalidation}
                onChange={(e) => update({ invalidation: e.target.value })}
              />
            </label>
          </div>
          {signed ? (
            <div className="intel-switch">
              <button disabled={busy} onClick={save}>
                Save brief to Journal
              </button>
              <Link href="/journal/briefs">Brief history →</Link>
            </div>
          ) : (
            <Link href="/account">
              Sign in before starting to save briefs →
            </Link>
          )}
        </>
      ) : (
        day && !error && <p>Loading private brief…</p>
      )}
      <small role="status">{message}</small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Brief({ symbol }: { symbol: Profile }) {
  const { ready, user, error } = useMember();
  if (!ready) return <p className="note">{error || "Checking account…"}</p>;
  return (
    <Form key={symbol + user?.id} signed={!!user?.verified} symbol={symbol} />
  );
}
export function History() {
  const [result, set] = useState<{ rows: Entry[]; more: boolean }>(),
    [page, go] = useState(0),
    [version, reload] = useState(0),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    let live = true;
    set(undefined);
    fail("");
    memberAPI("/api/briefs?page=" + page)
      .then((d) => {
        if (!live) return;
        if (page && !d.rows.length) go(page - 1);
        else set(d);
      })
      .catch(() => {
        if (live) fail("Could not load briefs.");
      });
    return () => {
      live = false;
    };
  }, [page, version]);
  async function remove({ symbol, day, version: id }: Entry) {
    if (!confirm("Delete the " + symbol + " brief for " + day + "?")) return;
    wait(true);
    try {
      await memberAPI("/api/briefs", "POST", {
        action: "delete",
        symbol,
        day,
        version: id,
      });
      reload((n) => n + 1);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Delete failed.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="home-line">
        <Link href="/journal">← Trade Journal</Link>
        <Link href="/intelligence#daily-brief">Write a brief →</Link>
      </div>
      {error && <p role="alert">{error}</p>}
      {!result && !error && <p>Loading briefs…</p>}
      {result && !result.rows.length && <p>No saved briefs.</p>}
      {result?.rows.map((r) => (
        <article className="tile" key={r.version}>
          <strong>
            {r.day} · {r.symbol}
          </strong>
          <details>
            <summary>
              Checklist ·{" "}
              {tasks.filter((_, i) => r.checklist & (1 << i)).length}/7
            </summary>
            {tasks.map((t, i) => (
              <p key={t}>
                {r.checklist & (1 << i) ? "✓" : "–"} {t}
              </p>
            ))}
          </details>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {r.thesis || "No thesis recorded."}
          </p>
          <small>INVALIDATION</small>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {r.invalidation || "None recorded."}
          </p>
          <button disabled={busy} onClick={() => remove(r)}>
            Delete brief
          </button>
        </article>
      ))}
      <div className="tools">
        <button disabled={!page || busy} onClick={() => go(page - 1)}>
          Newer
        </button>
        <button disabled={!result?.more || busy} onClick={() => go(page + 1)}>
          Older
        </button>
      </div>
    </>
  );
}
