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
export type PanelId = (typeof overviewIds)[number];
export const marketIds = [
  "drivers",
  "sentiment",
  "policy",
  "risk",
  "surprise",
  "brief",
  "strength",
  "regime",
] as const satisfies readonly PanelId[];
export type Preferences = {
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
export function defaults(markets: boolean): Preferences {
  return {
    order: markets ? [...marketIds] : [...overviewIds],
    hidden: markets ? [] : [...optional],
    collapsed: [],
    sizes: {},
  };
}
export function parsePreferences(raw: unknown, markets: boolean): Preferences {
  const { order: ids, hidden: optional } = defaults(markets);
  const isId = (id: unknown): id is PanelId => ids.includes(id as PanelId);
  if (!raw) return defaults(markets);
  const value = raw as Partial<Preferences>;
  if (!value || typeof value !== "object") return defaults(markets);
  const order = Array.isArray(value.order)
    ? [...new Set<PanelId>(value.order.filter(isId))]
    : [];
  return {
    hidden: Array.isArray(value.hidden)
      ? ids.filter(
          (id) =>
            value.hidden!.includes(id) ||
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
