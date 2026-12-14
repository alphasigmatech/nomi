"use client";
import { useLayoutEffect, useRef } from "react";

// Keep one DOM sequence for keyboard order; pack variable-width panels into available spaces.
export function usePackedPanels(version: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    let frame = 0;
    const layout = () => {
      const gap = 8;
      const placed: { x: number; y: number; width: number; height: number }[] =
        [];
      for (const panel of Array.from(grid.children) as HTMLElement[]) {
        if (panel.hidden) continue;
        const width = panel.getBoundingClientRect().width;
        const height = panel.getBoundingClientRect().height;
        const xs = [0, ...placed.map((r) => r.x + r.width + gap)].sort(
          (a, b) => a - b,
        );
        const ys = [0, ...placed.map((r) => r.y + r.height + gap)].sort(
          (a, b) => a - b,
        );
        let position: { x: number; y: number } | undefined;
        for (const y of ys) {
          for (const x of xs) {
            if (x + width > grid.clientWidth + 0.5) continue;
            const overlaps = placed.some(
              (r) =>
                x < r.x + r.width + gap - 0.5 &&
                x + width + gap > r.x + 0.5 &&
                y < r.y + r.height + gap - 0.5 &&
                y + height + gap > r.y + 0.5,
            );
            if (!overlaps) {
              position = { x, y };
              break;
            }
          }
          if (position) break;
        }
        const { x, y } = position ?? {
          x: 0,
          y: Math.max(0, ...placed.map((r) => r.y + r.height + gap)),
        };
        panel.style.position = "absolute";
        panel.style.setProperty("--panel-left", `${x}px`);
        panel.style.top = `${y}px`;
        placed.push({ x, y, width, height });
      }
      grid.style.height = `${Math.max(0, ...placed.map((r) => r.y + r.height))}px`;
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(grid);
    for (const panel of grid.children) observer.observe(panel);
    window.addEventListener("resize", schedule);
    layout();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
    };
  }, [version]);
  return ref;
}
