import {
  parsePreferences,
  type Preferences as Board,
} from "../terminal/panel-preferences";
import {
  categories,
  parseWatchlist,
  type Category,
  type WatchItem,
} from "../terminal/watcher-model";
export interface WatcherLayout {
  split: number;
  listHeight: number;
  chartHeight: number;
}
export type BoardName = "overview" | "intelligence";
export interface Preferences {
  boards?: Partial<Record<BoardName, Board>>;
  items: WatchItem[];
  categoryOrder: Category[];
  layout: WatcherLayout;
}
export const defaultLayout: WatcherLayout = {
  split: 50,
  listHeight: 620,
  chartHeight: 760,
};
export const defaultPreferences = (): Preferences => ({
  items: [],
  categoryOrder: [...categories],
  layout: { ...defaultLayout },
});
const clamp = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
export function normalizePreferences(value: unknown): Preferences {
  const input =
    value && typeof value === "object" ? (value as Partial<Preferences>) : {};
  const order = Array.isArray(input.categoryOrder)
    ? input.categoryOrder.filter((c) => categories.includes(c))
    : [];
  return {
    ...(input.boards
      ? {
          boards: {
            ...(input.boards.overview
              ? { overview: parsePreferences(input.boards.overview, false) }
              : {}),
            ...(input.boards.intelligence
              ? {
                  intelligence: parsePreferences(
                    input.boards.intelligence,
                    true,
                  ),
                }
              : {}),
          },
        }
      : {}),
    items: parseWatchlist(input.items).slice(0, 500),
    categoryOrder: [...new Set([...order, ...categories])],
    layout: {
      split: clamp(input.layout?.split, 50, 25, 70),
      listHeight: clamp(input.layout?.listHeight, 620, 280, 1600),
      chartHeight: clamp(input.layout?.chartHeight, 760, 420, 1600),
    },
  };
}
export function validPreferences(value: unknown): value is Preferences {
  if (!value || typeof value !== "object") return false;
  const data = value as Preferences;
  if (
    !Array.isArray(data.items) ||
    data.items.length > 500 ||
    !Array.isArray(data.categoryOrder) ||
    !data.layout
  )
    return false;
  return (
    JSON.stringify(normalizePreferences(data)) ===
    JSON.stringify({
      boards: data.boards,
      items: data.items,
      categoryOrder: data.categoryOrder,
      layout: data.layout,
    })
  );
}
