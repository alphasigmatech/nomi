"use client";
import { useRef } from "react";
import { useMember } from "../member/member-provider";
import { defaultLayout } from "../member/preferences";

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export function useWatcherSizing() {
  const member = useMember();
  return {
    size: member.preferences.layout,
    setSize: member.setLayout,
    reset: () => member.setLayout({ ...defaultLayout }),
  };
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
