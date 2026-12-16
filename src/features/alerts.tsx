"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMember } from "./member/member-provider";
import { useEvents } from "./terminal/use-events";
import { tradingHours, countdown } from "./terminal/sessions";
import type { Preview } from "./research/card";
import "./alerts.css";

export const topics = ["Research", "Releases", "Sessions", "Bias"] as const;
type Topic = (typeof topics)[number];
type Item = {
  id: string;
  topic: Topic;
  title: string;
  info: string;
  href: string;
};
type Post = Pick<Preview, "id" | "title" | "published_at" | "instrument">;
type Shift = { at: number; symbol: string; from: string; to: string };
type Settings = {
  read: string[];
  muted: Topic[];
  hours: number;
  last: Record<string, string>;
  changes: Shift[];
};
const blank: Settings = {
  read: [],
  muted: [],
  hours: 48,
  last: {},
  changes: [],
};
function useInbox() {
  const path = usePathname();
  const enabled =
    path !== "/" && !path.startsWith("/oauth") && !path.startsWith("/auth/");
  const { user, ready, error } = useMember();
  const key = "nomi-alerts-v1:" + (user?.id ?? "guest");
  const calendar = useEvents(enabled);
  const [now, setNow] = useState(0),
    [owner, claim] = useState(""),
    [settings, set] = useState(blank),
    [storageError, warn] = useState(false);
  const [posts, receive] = useState<Post[]>(),
    [failed, fail] = useState(false),
    [revision, reload] = useState(0);
  const loaded = owner === key && (ready || !!error);
  useEffect(() => {
    if (!ready && !error) return;
    let next = blank;
    warn(false);
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "null");
      if (
        raw &&
        Array.isArray(raw.read) &&
        Array.isArray(raw.muted) &&
        [1, 24, 48, 168].includes(raw.hours) &&
        Array.isArray(raw.changes) &&
        raw.changes.every(
          (x: Shift) =>
            x &&
            Number.isFinite(x.at) &&
            typeof x.symbol === "string" &&
            typeof x.from === "string" &&
            typeof x.to === "string",
        ) &&
        raw.last &&
        Object.values(raw.last).every((v) => typeof v === "string")
      )
        next = raw;
    } catch {
      warn(true);
    }
    set(next);
    claim(key);
  }, [key, ready, error]);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(key, JSON.stringify(settings));
    } catch {
      warn(true);
    }
  }, [settings, loaded, key]);
  useEffect(() => {
    if (!enabled) return;
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 30000);
    const refresh = () => reload((i) => i + 1);
    const poll = setInterval(() => {
      if (!document.hidden) refresh();
    }, 300000);
    window.addEventListener("online", refresh);
    return () => {
      clearInterval(timer);
      clearInterval(poll);
      window.removeEventListener("online", refresh);
    };
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    const c = new AbortController();
    fetch("/api/alerts", {
      cache: "no-store",
      signal: AbortSignal.any([c.signal, AbortSignal.timeout(15000)]),
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const json = await r.json();
        if (!Array.isArray(json.posts)) throw Error();
        if (!c.signal.aborted) {
          receive(json.posts);
          fail(false);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) {
          fail(true);
          receive(undefined);
        }
      });
    return () => c.abort();
  }, [revision, enabled]);
  const items: Item[] = [];
  if (now && loaded) {
    for (const e of calendar.data?.events ?? []) {
      const delta = Date.parse(e.at) - now;
      if (delta > 0 && delta <= settings.hours * 3600000)
        items.push({
          id: e.at + e.title,
          topic: "Releases",
          title: e.title,
          info:
            e.agency +
            " · " +
            new Date(e.at).toLocaleString() +
            " · in " +
            countdown(delta) +
            (calendar.data?.saved.includes(e.agency)
              ? " · saved schedule"
              : ""),
          href: "/calendar",
        });
    }
    for (const c of settings.changes)
      if (now - c.at < 7 * 86400000)
        items.push({
          id: c.symbol + c.at,
          topic: "Bias",
          title: c.symbol + " · " + c.from + " → " + c.to,
          info: "Observed " + new Date(c.at).toLocaleString(),
          href: "/intelligence?symbol=" + c.symbol,
        });
    const open = tradingHours(now).filter((s) => s.open);
    if (open.length > 1)
      items.push({
        id:
          new Date(now).toISOString().slice(0, 10) +
          open.map((s) => s.name).join(""),
        topic: "Sessions",
        title: open.map((s) => s.name).join(" + ") + " overlap",
        info: "Typical weekday FX hours · active now",
        href: "/calendar",
      });
    for (const p of posts ?? [])
      items.push({
        id: p.id + p.published_at,
        topic: "Research",
        title: p.title,
        info: p.instrument + " · " + new Date(p.published_at).toLocaleString(),
        href: "/research/" + p.id,
      });
  }
  const visible = items.filter((i) => !settings.muted.includes(i.topic));
  return {
    calendar,
    loaded,
    settings,
    set,
    failed,
    items: visible,
    storageError,
    refresh: () => {
      calendar.retry();
      reload((v) => v + 1);
    },
    loading:
      !loaded ||
      !now ||
      (!posts && !failed) ||
      (!calendar.data && !calendar.error),
    unread: visible.filter((i) => !settings.read.includes(i.id)).length,
  };
}
const Inbox = createContext<ReturnType<typeof useInbox> | null>(null);
export function AlertsProvider({ children }: { children: ReactNode }) {
  const value = useInbox();
  return <Inbox.Provider value={value}>{children}</Inbox.Provider>;
}
export function useAlerts() {
  return useContext(Inbox)!;
}

export function AlertButton() {
  const { unread } = useAlerts();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  function align() {
    const box = trigger.current?.getBoundingClientRect();
    const el = panel.current;
    if (!box || !el) return;
    el.style.top =
      Math.max(8, Math.min(box.bottom + 8, window.innerHeight / 4)) + "px";
    el.style.right =
      Math.max(
        8,
        Math.min(
          document.documentElement.clientWidth - box.right,
          document.documentElement.clientWidth - 428,
        ),
      ) + "px";
  }
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("alerts") === "1") {
      url.searchParams.delete("alerts");
      window.history.replaceState(window.history.state, "", url);
      trigger.current?.click();
    }
  }, []);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", align);
    return () => window.removeEventListener("resize", align);
  }, [open]);
  function close() {
    panel.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="alert-link"
        popoverTarget="alert-inbox"
        aria-label={"Alerts · " + unread + " unread"}
        aria-expanded={open}
        aria-controls="alert-inbox"
      >
        Alerts{unread > 0 && <b>{unread}</b>}
      </button>
      <div
        ref={panel}
        id="alert-inbox"
        popover="auto"
        role="region"
        aria-label="Alerts"
        onBeforeToggle={(e) => {
          if (e.newState === "open") align();
        }}
        onToggle={(e) => setOpen(e.newState === "open")}
      >
        <div className="alert-heading">
          <strong>Alerts</strong>
          <button aria-label="Close alerts" onClick={close}>
            ×
          </button>
        </div>
        {open && <AlertInbox close={close} />}
      </div>
    </>
  );
}
function AlertInbox({ close }: { close: () => void }) {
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
      <div className="alert-toolbar">
        <span className="alert-count" role="status">
          {unread} unread
        </span>
        <div className="alert-tools">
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
      <details className="alert-options">
        <summary>Alert settings</summary>
        <div className="alert-tools">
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
        <p>
          Checks every five minutes while open. Times are local to this device.
        </p>
      </details>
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
          <article className="inbox-row" key={i.id} data-read={read}>
            <div>
              <small>
                {i.topic.toUpperCase()} · {read ? "Read" : "Unread"}
              </small>
              <Link
                href={i.href}
                onClick={() => {
                  mark([i.id]);
                  close();
                }}
              >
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
export function useBiasAlert(symbol: string, value: string, active: boolean) {
  const { loaded, set } = useAlerts();
  useEffect(() => {
    if (!loaded || !active || value === "Insufficient evidence") return;
    set((s) => {
      const from = s.last[symbol];
      if (value === from) return s;
      const changes = from
        ? [{ symbol, from, to: value, at: Date.now() }, ...s.changes].slice(
            0,
            25,
          )
        : s.changes;
      return { ...s, last: { ...s.last, [symbol]: value }, changes };
    });
  }, [symbol, value, active, loaded, set]);
}
