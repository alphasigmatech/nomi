"use client";
import { DataStatus } from "./data-status";

import { useEffect, useState, type ReactNode, type CSSProperties } from "react";

import { usePackedPanels } from "./use-packed-panels";

const optional = [
  "premiumPreview",
  "brief",
  "surprise",
  "risk",
  "policy",
  "drivers",
  "sentiment",
  "strength",
  "regime",
] as const;
const overviewIds = [
  "snapshot",
  "heatmap",
  "calendar",
  "shortcuts",
  "macro",
  "yield",
  "centralBanks",
  "news",
  "positioning",
  "stress",
  ...optional,
] as const;
type PanelId = (typeof overviewIds)[number];
const marketIds = [
  "drivers",
  "sentiment",
  "policy",
  "risk",
  "surprise",
  "brief",
  "strength",
  "regime",
] as const satisfies readonly PanelId[];
type Panel = { title: string; content: ReactNode; summary?: string };
type Preferences = {
  order: PanelId[];
  hidden: PanelId[];
  collapsed: PanelId[];
  sizes: Partial<
    Record<
      PanelId,
      { wide: boolean; height: number | null; width?: number | null }
    >
  >;
};
function defaults(markets: boolean): Preferences {
  return {
    order: markets ? [...marketIds] : [...overviewIds],
    hidden: markets ? [] : [...optional],
    collapsed: [],
    sizes: {},
  };
}
function parsePreferences(raw: string | null, markets: boolean): Preferences {
  const { order: ids, hidden: optional } = defaults(markets);
  const isId = (id: unknown): id is PanelId => ids.includes(id as PanelId);
  if (!raw) return defaults(markets);
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object") return defaults(markets);
  const order = Array.isArray(value.order)
    ? [...new Set<PanelId>(value.order.filter(isId))]
    : [];
  return {
    hidden: Array.isArray(value.hidden)
      ? ids.filter(
          (id) =>
            value.hidden.includes(id) ||
            (!order.includes(id) && optional.some((o) => o === id)),
        )
      : [...optional],
    sizes: Object.fromEntries(
      ids.map((id) => {
        const size = value.sizes?.[id];
        return [
          id,
          {
            wide: size?.wide === true,
            width:
              typeof size?.width === "number" && Number.isFinite(size.width)
                ? Math.max(320, Math.min(4000, size.width))
                : null,
            height:
              typeof size?.height === "number" && Number.isFinite(size.height)
                ? Math.max(320, Math.min(1100, size.height))
                : null,
          },
        ];
      }),
    ),
    order: [...order, ...ids.filter((id) => !order.includes(id))],
    collapsed: Array.isArray(value.collapsed)
      ? [...new Set<PanelId>(value.collapsed.filter(isId))]
      : [],
  };
}

export function Dashboard({ panels }: { panels: Record<PanelId, Panel> }) {
  return (
    <PanelLayout
      panels={panels}
      storageKey="nomi-dashboard-v1"
      markets={false}
    />
  );
}
export function MarketDashboard({
  panels,
  owner,
}: {
  panels: Record<(typeof marketIds)[number], Panel>;
  owner: string;
}) {
  return (
    <PanelLayout
      key={owner}
      panels={panels}
      storageKey={"nomi-intelligence-layout-v1:" + owner}
      markets
    />
  );
}
function PanelLayout({
  panels,
  storageKey,
  markets,
}: {
  panels: Record<string, Panel>;
  storageKey: string;
  markets: boolean;
}) {
  const { order: ids, hidden: optional } = defaults(markets);
  const [preferences, setPreferences] = useState<Preferences>(() =>
    defaults(markets),
  );
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [dragged, setDragged] = useState<PanelId | null>(null);
  useEffect(() => {
    try {
      setPreferences(
        parsePreferences(localStorage.getItem(storageKey), markets),
      );
    } catch {
      setWarning("Saved layout could not be loaded. Using the default layout.");
    }
    if (location.hash === "#choose-panels") pick(true);
    setReady(true);
  }, [storageKey, markets]);
  const gridRef = usePackedPanels(ready ? preferences : null);
  function save(next: Preferences, message: string) {
    setPreferences(next);
    setAnnouncement(message);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setWarning("");
    } catch {
      setWarning(
        "Layout changes work for this visit, but this browser could not save them.",
      );
    }
  }
  useEffect(() => {
    if (!markets || !ready) return;
    let frame = 0;
    function showBrief() {
      if (location.hash !== "#daily-brief") return;
      setPreferences((current) => ({
        ...current,
        hidden: current.hidden.filter((id) => id !== "brief"),
        collapsed: current.collapsed.filter((id) => id !== "brief"),
      }));
      frame = requestAnimationFrame(() =>
        document
          .getElementById("daily-brief")
          ?.scrollIntoView({ block: "start" }),
      );
    }
    showBrief();
    window.addEventListener("hashchange", showBrief);
    window.addEventListener("nomi-brief", showBrief);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", showBrief);
      window.removeEventListener("nomi-brief", showBrief);
    };
  }, [markets, ready]);
  const [picking, pick] = useState(false);
  const visible = preferences.order.filter(
    (id) => !preferences.hidden.includes(id),
  );
  function move(id: PanelId, target: number) {
    const order = visible.filter((item) => item !== id);
    order.splice(target, 0, id);
    save(
      {
        ...preferences,
        order: preferences.order.map((v) =>
          preferences.hidden.includes(v) ? v : order.shift()!,
        ),
      },
      `${panels[id].title} moved to position ${target + 1}.`,
    );
  }
  return (
    <div
      className="dashboard"
      data-overview={markets ? undefined : true}
      data-markets={markets || undefined}
    >
      <div className="dashboard-toolbar">
        <div>
          <strong>{markets ? "MARKET PANELS" : "YOUR DASHBOARD"}</strong>
          <span>
            Drag a handle or use the arrows to reorder · Saved in this browser
          </span>
        </div>
        <div className="layout-choices">
          <button
            disabled={!ready}
            aria-expanded={picking}
            aria-controls="choose-panels"
            onClick={() => pick(!picking)}
          >
            Choose panels · {visible.length}/{ids.length}
          </button>
          <button
            disabled={!ready}
            onClick={() => save(defaults(markets), "Default layout restored.")}
          >
            Reset layout
          </button>
        </div>
      </div>
      <section id="choose-panels" hidden={!picking}>
        <div className="pick-top">
          <strong>VISIBLE PANELS</strong>
          <button
            onClick={() =>
              save({ ...preferences, hidden: [] }, "All panels visible")
            }
          >
            Show all
          </button>
          <button onClick={() => pick(false)}>Done</button>
        </div>
        <div className="pick-grid">
          {ids.map((id) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={visible.includes(id)}
                onChange={(e) => {
                  const show = e.currentTarget.checked;
                  save(
                    {
                      ...preferences,
                      hidden: show
                        ? preferences.hidden.filter((v) => v !== id)
                        : [...preferences.hidden, id],
                    },
                    panels[id].title + (show ? " shown" : " hidden"),
                  );
                }}
              />
              {panels[id].title}
              {optional.some((v) => v === id) && (
                <small aria-hidden>INTEL</small>
              )}
            </label>
          ))}
        </div>
      </section>
      {!visible.length && (
        <p className="note">
          Your dashboard is empty. Choose panels above to add them.
        </p>
      )}
      <DataStatus />
      {warning && (
        <p className="dashboard-warning" role="status">
          {warning}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
      {!ready ? (
        <p className="note">Loading your dashboard…</p>
      ) : (
        <div ref={gridRef} className="overview-grid packed-panels">
          {preferences.order.map((id) => {
            const index = visible.indexOf(id);
            const preserve = markets && (id === "brief" || id === "surprise");
            if (index < 0 && !preserve) return null;
            const panel = panels[id];
            const collapsed = preferences.collapsed.includes(id);
            const size = preferences.sizes[id] ?? { wide: false, height: null };
            const resize = (next: typeof size) =>
              save(
                { ...preferences, sizes: { ...preferences.sizes, [id]: next } },
                `${panel.title} resized.`,
              );
            return (
              <section
                key={id}
                hidden={index < 0}
                id={markets && id === "brief" ? "daily-brief" : undefined}
                data-dashboard-panel={id}
                className={`panel dashboard-panel ${collapsed ? "is-collapsed" : ""} ${dragged === id ? "is-dragging" : ""}`}
                style={
                  {
                    "--panel-width": size.width ? `${size.width}px` : undefined,
                    "--panel-height": size.height
                      ? `${size.height}px`
                      : undefined,
                  } as CSSProperties
                }
                data-wide={size.wide}
                aria-labelledby={`panel-heading-${id}`}
                onDragOver={(event) => {
                  if (dragged && dragged !== id) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragged && dragged !== id) move(dragged, index);
                  setDragged(null);
                }}
              >
                {!collapsed && (
                  <button
                    type="button"
                    className="panel-width-grip"
                    aria-label={`Resize ${panel.title} width`}
                    title="Drag to resize width; use left/right arrow keys for 20px steps"
                    onKeyDown={(event) => {
                      if (
                        !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                          event.key,
                        )
                      )
                        return;
                      event.preventDefault();
                      const panel = event.currentTarget.closest("section")!;
                      const max = panel.parentElement!.clientWidth;
                      const width =
                        event.key === "Home"
                          ? 320
                          : event.key === "End"
                            ? max
                            : panel.getBoundingClientRect().width +
                              (event.key === "ArrowRight" ? 20 : -20);
                      resize({
                        ...size,
                        wide: false,
                        width: Math.round(Math.min(max, Math.max(320, width))),
                      });
                    }}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      event.currentTarget.dataset.startX = String(
                        event.clientX,
                      );
                      event.currentTarget.dataset.startWidth = String(
                        event.currentTarget
                          .closest("section")!
                          .getBoundingClientRect().width,
                      );
                    }}
                    onPointerMove={(event) => {
                      if (
                        !event.currentTarget.hasPointerCapture(event.pointerId)
                      )
                        return;
                      const panel = event.currentTarget.closest("section")!;
                      const width = Math.round(
                        Math.min(
                          panel.parentElement!.clientWidth,
                          Math.max(
                            320,
                            Number(event.currentTarget.dataset.startWidth) +
                              event.clientX -
                              Number(event.currentTarget.dataset.startX),
                          ),
                        ),
                      );
                      panel.dataset.wide = "false";
                      panel.style.setProperty("--panel-width", `${width}px`);
                    }}
                    onPointerUp={(event) => {
                      if (
                        !event.currentTarget.hasPointerCapture(event.pointerId)
                      )
                        return;
                      event.currentTarget.releasePointerCapture(
                        event.pointerId,
                      );
                      const panel = event.currentTarget.closest("section")!;
                      const width = Math.round(
                        panel.getBoundingClientRect().width,
                      );
                      resize({ ...size, wide: false, width });
                    }}
                    onPointerCancel={(event) => {
                      const panel = event.currentTarget.closest("section")!;
                      panel.dataset.wide = String(size.wide);
                      panel.style.setProperty(
                        "--panel-width",
                        size.width ? `${size.width}px` : "",
                      );
                    }}
                  >
                    <span aria-hidden="true">⋮</span>
                  </button>
                )}
                <div className="dashboard-panel-header">
                  <span
                    className="panel-drag-handle"
                    draggable
                    title={`Drag ${panel.title}`}
                    aria-hidden="true"
                    onDragStart={(event) => {
                      setDragged(id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", id);
                    }}
                    onDragEnd={() => setDragged(null)}
                  >
                    ⠿
                  </span>
                  <h2 id={`panel-heading-${id}`}>{panel.title}</h2>
                  <div className="dashboard-panel-actions">
                    <button
                      disabled={index === 0}
                      aria-label={`Move ${panel.title} earlier`}
                      title="Move earlier"
                      onClick={() => move(id, index - 1)}
                    >
                      ↑
                    </button>
                    <button
                      disabled={index === visible.length - 1}
                      aria-label={`Move ${panel.title} later`}
                      title="Move later"
                      onClick={() => move(id, index + 1)}
                    >
                      ↓
                    </button>
                    <button
                      aria-label={`${collapsed ? "Expand" : "Collapse"} ${panel.title}`}
                      aria-expanded={!collapsed}
                      aria-controls={`panel-body-${id}`}
                      onClick={() =>
                        save(
                          {
                            ...preferences,
                            collapsed: collapsed
                              ? preferences.collapsed.filter(
                                  (item) => item !== id,
                                )
                              : [...preferences.collapsed, id],
                          },
                          `${panel.title} ${collapsed ? "expanded" : "collapsed"}.`,
                        )
                      }
                    >
                      {collapsed ? "+" : "−"}
                    </button>
                  </div>
                </div>
                {!collapsed && (
                  <div className="panel-size-controls">
                    <label>
                      Width{" "}
                      <select
                        aria-label={`${panel.title} width`}
                        value={
                          size.width
                            ? "custom"
                            : size.wide
                              ? "wide"
                              : "standard"
                        }
                        onChange={(e) =>
                          resize({
                            ...size,
                            width: null,
                            wide: e.target.value === "wide",
                          })
                        }
                      >
                        {size.width && (
                          <option value="custom" disabled>
                            {size.width}px
                          </option>
                        )}
                        <option value="standard">Standard</option>
                        <option value="wide">Full width</option>
                      </select>
                    </label>
                    <label>
                      Height{" "}
                      <select
                        aria-label={`${panel.title} height`}
                        value={size.height ?? "auto"}
                        onChange={(e) =>
                          resize({
                            ...size,
                            height:
                              e.target.value === "auto"
                                ? null
                                : Number(e.target.value),
                          })
                        }
                      >
                        <option value="auto">Fit content</option>
                        {[
                          ...new Set([
                            360,
                            520,
                            720,
                            960,
                            ...(size.height ? [size.height] : []),
                          ]),
                        ]
                          .sort((a, b) => a - b)
                          .map((h) => (
                            <option key={h} value={h}>
                              {h}px
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                )}
                <div
                  className="resizable-panel-body"
                  id={`panel-body-${id}`}
                  hidden={collapsed}
                >
                  {(!collapsed || preserve) && panel.content}
                </div>
                {!collapsed && (
                  <div
                    className="panel-resize-grip"
                    title="Drag to resize height"
                    aria-hidden="true"
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      event.currentTarget.dataset.startY = String(
                        event.clientY,
                      );
                      event.currentTarget.dataset.startHeight = String(
                        document
                          .getElementById(`panel-body-${id}`)
                          ?.getBoundingClientRect().height ?? 520,
                      );
                    }}
                    onPointerMove={(event) => {
                      if (
                        !event.currentTarget.hasPointerCapture(event.pointerId)
                      )
                        return;
                      const height = Math.round(
                        Math.max(
                          320,
                          Math.min(
                            1100,
                            Number(event.currentTarget.dataset.startHeight) +
                              event.clientY -
                              Number(event.currentTarget.dataset.startY),
                          ),
                        ),
                      );
                      event.currentTarget
                        .closest("section")
                        ?.style.setProperty("--panel-height", `${height}px`);
                    }}
                    onPointerUp={(event) => {
                      if (
                        !event.currentTarget.hasPointerCapture(event.pointerId)
                      )
                        return;
                      const height = parseInt(
                        event.currentTarget
                          .closest("section")
                          ?.style.getPropertyValue("--panel-height") ?? "",
                      );
                      event.currentTarget.releasePointerCapture(
                        event.pointerId,
                      );
                      if (Number.isFinite(height)) resize({ ...size, height });
                    }}
                    onPointerCancel={(event) => {
                      event.currentTarget
                        .closest("section")
                        ?.style.setProperty(
                          "--panel-height",
                          size.height ? `${size.height}px` : "",
                        );
                    }}
                  >
                    ⋯
                  </div>
                )}
                {collapsed && (
                  <p className="collapsed-summary">
                    {panel.summary && panel.summary + " · "}Collapsed
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
