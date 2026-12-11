"use client";
import { useEffect, useRef, useState } from "react";

const defaults = { split: 50, listHeight: 620, chartHeight: 760 };
const key = "nomi-watcher-layout-v1";
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export function useWatcherSizing() {
  const [size, setSize] = useState(defaults);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved)
        setSize({
          split: Number.isFinite(saved.split) ? clamp(saved.split, 25, 70) : 50,
          listHeight: Number.isFinite(saved.listHeight)
            ? clamp(saved.listHeight, 280, 1600)
            : 620,
          chartHeight: Number.isFinite(saved.chartHeight)
            ? clamp(saved.chartHeight, 420, 1600)
            : 760,
        });
    } catch {
      /* Use defaults when browser storage is unavailable. */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify(size));
      } catch {
        /* Session-only layout. */
      }
  }, [size, ready]);
  return { size, setSize, reset: () => setSize(defaults) };
}
export function WatcherResizeHandle({
  axis,
  label,
  value,
  min,
  max,
  onChange,
}: {
  axis: "width" | "height";
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const drag = useRef({ coordinate: 0, value: 0, scale: 1 });
  return (
    <button
      type="button"
      className={`watcher-resize watcher-resize-${axis}`}
      aria-label={label}
      title={`${label}: drag or use arrow keys`}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          coordinate: axis === "width" ? event.clientX : event.clientY,
          value,
          scale:
            axis === "width"
              ? 100 /
                event.currentTarget.closest("main")!.getBoundingClientRect()
                  .width
              : 1,
        };
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const delta =
          (axis === "width" ? event.clientX : event.clientY) -
          drag.current.coordinate;
        onChange(
          clamp(
            Math.round(drag.current.value + delta * drag.current.scale),
            min,
            max,
          ),
        );
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onKeyDown={(event) => {
        const negative = axis === "width" ? "ArrowLeft" : "ArrowUp";
        const positive = axis === "width" ? "ArrowRight" : "ArrowDown";
        if (![negative, positive, "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        onChange(
          event.key === "Home"
            ? min
            : event.key === "End"
              ? max
              : clamp(
                  value +
                    (event.key === negative ? -1 : 1) *
                      (axis === "width" ? 2 : 20),
                  min,
                  max,
                ),
        );
      }}
    >
      <span aria-hidden="true">{axis === "width" ? "⋮" : "⋯"}</span>
    </button>
  );
}
