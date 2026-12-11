"use client";
import { useLayoutEffect, useRef } from "react";

// Keep one DOM sequence for keyboard order; pack visual panels into shortest columns.
export function usePackedPanels(version: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    let frame = 0;
    const layout = () => {
      const columns = window.innerWidth > 850 ? 2 : 1;
      const gap = 8;
      const bottoms = [0, 0];
      for (const panel of Array.from(grid.children) as HTMLElement[]) {
        const wide = columns === 1 || panel.dataset.wide === "true";
        const column = wide ? 0 : bottoms[0] <= bottoms[1] ? 0 : 1;
        const top = wide ? Math.max(...bottoms) : bottoms[column];
        panel.style.position = "absolute";
        panel.style.setProperty("--panel-column", String(column));
        panel.style.top = `${top}px`;
        const bottom = top + panel.getBoundingClientRect().height + gap;
        if (wide) bottoms.fill(bottom);
        else bottoms[column] = bottom;
      }
      grid.style.height = `${Math.max(...bottoms) - gap}px`;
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
