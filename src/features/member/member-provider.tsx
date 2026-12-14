"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  defaultPreferences,
  normalizePreferences,
  type Preferences,
  type WatcherLayout,
  type BoardName,
} from "./preferences";
import {
  legacySymbols,
  parseWatchlist,
  watcherKey,
  type WatchItem,
  type Category,
} from "../terminal/watcher-model";
export interface Member {
  id: string;
  email: string;
  verified: boolean;
  name: string;
  admin: boolean;
}
export interface Broker {
  name: string;
  program: string;
  registrationURL: string | null;
  configured: boolean;
}
export class APIError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function memberAPI(path: string, method = "GET", data?: unknown) {
  const result = await fetch(path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers:
      data === undefined ? undefined : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const value = await result.json().catch(() => ({}));
  if (!result.ok)
    throw new APIError(
      value.error || "Member service unavailable.",
      result.status,
    );
  return value;
}
function guestPreferences(): Preferences {
  let items: unknown;
  const stored = localStorage.getItem(watcherKey);
  if (stored !== null) items = JSON.parse(stored);
  else {
    const legacy = JSON.parse(localStorage.getItem("nomi-watchlist") || "null");
    items = Array.isArray(legacy)
      ? legacy
          .filter((s): s is string => typeof s === "string")
          .map((s) => legacySymbols[s])
          .filter(Boolean)
      : [];
    localStorage.setItem(watcherKey, JSON.stringify(parseWatchlist(items)));
  }
  return normalizePreferences({
    items,
    categoryOrder: JSON.parse(
      localStorage.getItem("nomi-watcher-categories-v1") || "null",
    ),
    layout: JSON.parse(
      localStorage.getItem("nomi-watcher-layout-v1") || "null",
    ),
  });
}
function storeGuest(preferences: Preferences) {
  localStorage.setItem(watcherKey, JSON.stringify(preferences.items));
  localStorage.setItem(
    "nomi-watcher-categories-v1",
    JSON.stringify(preferences.categoryOrder),
  );
  localStorage.setItem(
    "nomi-watcher-layout-v1",
    JSON.stringify(preferences.layout),
  );
}
interface MemberContextValue {
  user: Member | null;
  configured: boolean;
  ready: boolean;
  broker: Broker;
  preferences: Preferences;
  sync: string;
  error: string;
  conflict: boolean;
  refresh: () => Promise<void>;
  retry: () => void;
  importGuest: () => void;
  setBoard: (
    name: BoardName,
    board: NonNullable<Preferences["boards"]>[BoardName],
  ) => void;
  setItems: (items: WatchItem[]) => void;
  setCategoryOrder: (order: Category[]) => void;
  setLayout: (value: SetStateAction<WatcherLayout>) => void;
}
const MemberContext = createContext<MemberContextValue | null>(null);
export function MemberProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Member | null>(null);
  const [configured, setConfigured] = useState(false);
  const [broker, setBroker] = useState<Broker>({
    name: "[BROKER_NAME]",
    program: "[IB_PROGRAM]",
    registrationURL: null,
    configured: false,
  });
  const [ready, setReady] = useState(false);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [sync, setSync] = useState("Loading preferences…");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const state = useRef({
    user: null as Member | null,
    ready: false,
    preferences: defaultPreferences(),
    version: 0,
    revision: 0,
    dirty: false,
    blocked: false,
    generation: 0,
    inFlight: false,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef<() => Promise<void>>(async () => {});
  const refresh = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    const generation = ++state.current.generation;
    state.current.ready = false;
    state.current.inFlight = false;
    state.current.blocked = false;
    state.current.user = null;
    state.current.preferences = defaultPreferences();
    setUser(null);
    setPreferences(defaultPreferences());
    setReady(false);
    setError("");
    setConflict(false);
    setSync("Loading preferences…");
    try {
      const session = await memberAPI("/api/member");
      if (state.current.generation !== generation) return;
      setConfigured(session.configured);
      setBroker(session.broker);
      setUser(session.user);
      let next = defaultPreferences();
      let version = 0;
      let storageError = "";
      if (session.user) {
        if (!session.user.verified)
          throw new Error("Confirm your email before syncing preferences.");
        const cloud = await memberAPI("/api/member/preferences");
        next = normalizePreferences(cloud.preferences);
        version = cloud.version;
      } else {
        try {
          next = guestPreferences();
        } catch {
          storageError =
            "Browser storage is unavailable or invalid. Guest changes will remain in this session.";
        }
      }
      if (state.current.generation !== generation) return;
      Object.assign(state.current, {
        user: session.user,
        preferences: next,
        version,
        revision: 0,
        dirty: false,
        ready: true,
      });
      setPreferences(next);
      setReady(true);
      setError(storageError);
      setSync(session.user ? "Cloud saved" : "Saved in this browser");
    } catch (reason) {
      if (state.current.generation !== generation) return;
      setError(
        reason instanceof Error
          ? reason.message
          : "Unable to load your account.",
      );
      setSync("Sync unavailable");
    }
  }, []);
  saveRef.current = async () => {
    const current = state.current;
    if (
      !current.ready ||
      !current.user ||
      current.blocked ||
      current.inFlight ||
      !current.dirty
    )
      return;
    current.inFlight = true;
    const { generation, revision, preferences: snapshot, version } = current;
    setSync("Saving to cloud…");
    try {
      const result = await memberAPI("/api/member/preferences", "PUT", {
        preferences: snapshot,
        version,
      });
      if (state.current.generation !== generation) return;
      state.current.version = result.version;
      state.current.dirty = state.current.revision !== revision;
      setError("");
      setSync(state.current.dirty ? "Saving to cloud…" : "Cloud saved");
    } catch (reason) {
      if (state.current.generation !== generation) return;
      state.current.blocked = true;
      setConflict(reason instanceof APIError && reason.status === 409);
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save preferences.",
      );
      setSync("Unsaved changes");
    } finally {
      if (state.current.generation === generation) {
        state.current.inFlight = false;
        if (state.current.dirty && !state.current.blocked)
          timer.current = setTimeout(() => void saveRef.current(), 250);
      }
    }
  };
  useEffect(() => {
    if (user?.verified)
      void memberAPI("/api/research/engagement", "POST", {
        action: "claim",
      }).catch(() => {});
  }, [user?.verified, user?.id]);
  useEffect(() => {
    void refresh();
    const storage = (event: StorageEvent) => {
      if (
        !state.current.user &&
        [
          watcherKey,
          "nomi-watcher-categories-v1",
          "nomi-watcher-layout-v1",
        ].includes(event.key || "")
      )
        void refresh();
    };
    const unload = (event: BeforeUnloadEvent) => {
      if (state.current.user && state.current.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("storage", storage);
    window.addEventListener("beforeunload", unload);
    return () => {
      ++state.current.generation;
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener("storage", storage);
      window.removeEventListener("beforeunload", unload);
    };
  }, [refresh]);
  function update(change: (previous: Preferences) => Preferences) {
    if (!state.current.ready) return;
    const next = normalizePreferences(change(state.current.preferences));
    state.current.preferences = next;
    state.current.revision++;
    setPreferences(next);
    if (state.current.user) {
      state.current.dirty = true;
      if (!state.current.blocked) {
        setSync("Saving to cloud…");
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void saveRef.current(), 350);
      }
    } else {
      try {
        storeGuest(next);
        setError("");
        setSync("Saved in this browser");
      } catch {
        setError(
          "Could not save to browser storage. Changes are available in this session only.",
        );
        setSync("Unsaved changes");
      }
    }
  }
  return (
    <MemberContext.Provider
      value={{
        user,
        configured,
        ready,
        broker,
        preferences,
        sync,
        error,
        conflict,
        refresh,
        retry: () => {
          if (!state.current.ready) void refresh();
          else if (state.current.user) {
            state.current.blocked = false;
            void saveRef.current();
          } else update((value) => value);
        },
        importGuest: () => {
          try {
            const guest = guestPreferences();
            update((current) => ({
              ...current,
              items: parseWatchlist([...current.items, ...guest.items]),
            }));
          } catch {
            setError("No readable browser favourites were found.");
          }
        },
        setBoard: (name, board) =>
          update((current) => ({
            ...current,
            boards: { ...current.boards, [name]: board },
          })),
        setItems: (items) => update((current) => ({ ...current, items })),
        setCategoryOrder: (categoryOrder) =>
          update((current) => ({ ...current, categoryOrder })),
        setLayout: (value) =>
          update((current) => ({
            ...current,
            layout: typeof value === "function" ? value(current.layout) : value,
          })),
      }}
    >
      {children}
    </MemberContext.Provider>
  );
}
export function useMember() {
  const context = useContext(MemberContext);
  if (!context) throw new Error("MemberProvider is missing");
  return context;
}
export function MemberSyncStatus() {
  const member = useMember();
  return (
    <div className="member-sync" aria-live="polite">
      <span>
        {member.user ? "MEMBER" : "GUEST"} · {member.sync}
      </span>
      {member.error && (
        <>
          <span className="member-error">{member.error}</span>
          {member.conflict ? (
            <button onClick={() => void member.refresh()}>
              Load cloud version (discard unsaved changes)
            </button>
          ) : (
            <button onClick={member.retry}>Retry</button>
          )}
        </>
      )}
    </div>
  );
}
