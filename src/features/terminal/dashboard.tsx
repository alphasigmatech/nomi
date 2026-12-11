"use client";

import { useEffect, useState, type ReactNode } from "react";

const ids = ["snapshot", "heatmap", "calendar", "shortcuts"] as const;
type PanelId = (typeof ids)[number];
type Preferences = { order: PanelId[]; collapsed: PanelId[] };
const storageKey = "nomi-dashboard-v1";
const defaults = (): Preferences => ({ order: [...ids], collapsed: [] });
const isId = (id: unknown): id is PanelId => ids.includes(id as PanelId);
function parsePreferences(raw: string | null): Preferences {
  if (!raw) return defaults();
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object") return defaults();
  const order = Array.isArray(value.order)
    ? [...new Set<PanelId>(value.order.filter(isId))]
    : [];
  return {
    order: [...order, ...ids.filter((id) => !order.includes(id))],
    collapsed: Array.isArray(value.collapsed)
      ? [...new Set<PanelId>(value.collapsed.filter(isId))]
      : [],
  };
}

export function Dashboard({
  panels,
}: {
  panels: Record<
    PanelId,
    { title: string; content: ReactNode; source: string }
  >;
}) {
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [dragged, setDragged] = useState<PanelId | null>(null);
  useEffect(() => {
    try {
      setPreferences(parsePreferences(localStorage.getItem(storageKey)));
    } catch {
      setWarning("Saved layout could not be loaded. Using the default layout.");
    }
    setReady(true);
  }, []);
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
  function move(id: PanelId, target: number) {
    const order = preferences.order.filter((item) => item !== id);
    order.splice(target, 0, id);
    save(
      { ...preferences, order },
      `${panels[id].title} moved to position ${target + 1}.`,
    );
  }
  return (
    <div className="dashboard" data-overview>
      <div className="dashboard-toolbar">
        <div>
          <strong>YOUR DASHBOARD</strong>
          <span>
            Drag a handle or use the arrows to reorder · Saved in this browser
          </span>
        </div>
        <button
          disabled={!ready}
          onClick={() => save(defaults(), "Default layout restored.")}
        >
          Reset layout
        </button>
      </div>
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
        <div className="overview-grid">
          {preferences.order.map((id, index) => {
            const panel = panels[id];
            const collapsed = preferences.collapsed.includes(id);
            return (
              <section
                key={id}
                data-dashboard-panel={id}
                className={`panel dashboard-panel ${collapsed ? "is-collapsed" : ""} ${dragged === id ? "is-dragging" : ""}`}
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
                      disabled={index === preferences.order.length - 1}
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
                <div id={`panel-body-${id}`} hidden={collapsed}>
                  {!collapsed && panel.content}
                </div>
                {collapsed && (
                  <p className="collapsed-summary">
                    {panel.source} · Collapsed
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
