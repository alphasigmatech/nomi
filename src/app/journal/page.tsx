"use client";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { Workspace } from "../../features/workspace/shell";
import { memberAPI } from "../../features/member/member-provider";
type Trade = {
  id: string;
  version: number;
  trade_date: string;
  symbol: string;
  side: string;
  entry: string;
  exit: string | null;
  notes: string;
};
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function Log() {
  const [editing, edit] = useState<Trade>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [message, tell] = useState("");
  const [page, go] = useState(0),
    [revision, refresh] = useState(0),
    [history, set] = useState<{ rows: Trade[]; count: number }>();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    let live = true;
    set(undefined);
    memberAPI("/api/journal?page=" + page)
      .then((data) => {
        if (!live) return;
        if (!data.rows.length && page) go(0);
        else set(data);
      })
      .catch(() => {
        if (live) fail("History unavailable. Reload to retry.");
      });
    return () => {
      live = false;
    };
  }, [page, revision]);
  async function change(payload: object, deleted = false) {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      await memberAPI("/api/journal", "POST", payload);
      edit(undefined);
      form.current?.reset();
      tell(deleted ? "Trade deleted." : "Trade saved.");
      go(0);
      refresh((v) => v + 1);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        <Link href="/journal/briefs">Daily briefs →</Link>
        {" · "}
        <Link href="/performance">View performance →</Link>
        {" · "}
        Private manual entries · No broker connection. Keep account numbers and
        credentials out of notes.
      </p>
      <form
        className="tile"
        key={editing?.id || "new"}
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          change({
            ...data,
            exit: data.exit || null,
            ...(editing
              ? { action: "update", id: editing.id, version: editing.version }
              : { action: "create" }),
          });
        }}
      >
        <span className="home-kicker">
          {editing ? "EDIT TRADE" : "NEW TRADE"}
        </span>
        <div className="tools">
          <label>
            Trade date
            <input
              name="trade_date"
              required
              type="date"
              defaultValue={editing?.trade_date || today()}
            />
          </label>
          <label>
            Symbol
            <input
              name="symbol"
              required
              maxLength={40}
              placeholder="XAUUSD"
              defaultValue={editing?.symbol}
            />
          </label>
          <label>
            Direction
            <select name="side" defaultValue={editing?.side}>
              <option>Long</option>
              <option>Short</option>
            </select>
          </label>
          <label>
            Entry price
            <input
              name="entry"
              required
              inputMode="decimal"
              defaultValue={editing?.entry}
            />
          </label>
          <label>
            Exit price (optional)
            <input
              name="exit"
              inputMode="decimal"
              defaultValue={editing?.exit || ""}
            />
          </label>
        </div>
        <label>
          Notes
          <textarea
            name="notes"
            maxLength={3000}
            rows={3}
            placeholder="What was your plan? What changed?"
            defaultValue={editing?.notes}
          />
        </label>
        <div className="tools">
          <button disabled={busy} className="primary">
            {editing ? "Update trade" : "Save trade"}
          </button>
          {editing && (
            <button
              type="button"
              disabled={busy}
              onClick={() => edit(undefined)}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
      <div className="home-line">
        <strong>History {history && "· " + history.count}</strong>
        {history && history.count > 10 && (
          <div className="tools">
            <button disabled={!page || busy} onClick={() => go(page - 1)}>
              Newer
            </button>
            <button
              disabled={busy || (page + 1) * 10 >= history.count}
              onClick={() => go(page + 1)}
            >
              Older
            </button>
          </div>
        )}
      </div>
      {!history ? (
        !error && <p>Loading trades…</p>
      ) : history.count === 0 ? (
        <p>No trades recorded.</p>
      ) : (
        history.rows.map((t) => (
          <article key={t.id} className="tile">
            <div className="home-line">
              <span className="home-kicker">
                {t.trade_date} · {t.side}
              </span>
              <span>
                Entry {t.entry}　 /　 {t.exit ? "Exit " + t.exit : "Open"}
              </span>
            </div>
            <strong>{t.symbol}</strong>
            <p style={{ whiteSpace: "pre-wrap" }}>{t.notes}</p>
            <div className="tools">
              <button
                disabled={busy || !!editing}
                onClick={() => {
                  edit(t);
                  tell("");
                  form.current?.scrollIntoView();
                }}
              >
                Edit
              </button>
              <button
                disabled={busy || !!editing}
                onClick={() => {
                  if (
                    confirm(
                      "Permanently delete " +
                        t.symbol +
                        " on " +
                        t.trade_date +
                        "?",
                    )
                  )
                    change(
                      { action: "delete", id: t.id, version: t.version },
                      true,
                    );
                }}
              >
                Delete
              </button>
            </div>
          </article>
        ))
      )}
    </>
  );
}
export default function Journal() {
  return (
    <Workspace title="Trade Journal">
      <Log />
    </Workspace>
  );
}
