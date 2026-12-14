"use client";
import { useEffect, useState } from "react";
import type { Calendar } from "../../server/event-calendar";
export function useEvents(enabled: boolean) {
  const [data, set] = useState<Calendar>(),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    const refresh = () => retry((v) => v + 1);
    fail(false);
    fetch("/api/events", {
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!Array.isArray(d.events)) throw Error();
        if (!abort.signal.aborted) set(d);
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          set(undefined);
          fail(true);
        }
      });
    const timer = setTimeout(refresh, 300000);
    window.addEventListener("online", refresh);
    return () => {
      abort.abort();
      clearTimeout(timer);
      window.removeEventListener("online", refresh);
    };
  }, [attempt, enabled]);
  return { data, error, retry: () => retry((v) => v + 1) };
}
