import type { ContextData } from "./official-data";
import type { Release } from "./event-calendar";
import { z } from "zod";

const hour = 3600000;
const date = (t: number) => new Date(t).toISOString().slice(0, 10);
const clock = (t: number) =>
  new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const sessionTimes = [
  ["Asia", "Asia/Kuala_Lumpur", 7],
  ["London", "Europe/London", 7],
  ["New York", "America/New_York", 7],
  ["Weekly", "Asia/Kuala_Lumpur", 20],
] as const;
export type Slot = {
  key: string;
  label: string;
  expires: number;
  event?: Release;
  actual?: string;
};
export type CalendarSource = () => Promise<Release[]>;
export function schedule(
  now: number,
  events: Release[],
  sessions: boolean,
  metrics: Evidence["metrics"] = [],
) {
  const slots: Slot[] = [];
  if (sessions)
    for (const [label, timeZone, h] of sessionTimes) {
      const local = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hour: "2-digit",
        hourCycle: "h23",
        weekday: "short",
      }).formatToParts(now);
      const part = (key: string) => local.find((x) => x.type === key)?.value;
      const weekday = part("weekday");
      if (
        Number(part("hour")) !== h ||
        (label === "Weekly"
          ? weekday !== "Sun"
          : ["Sat", "Sun"].includes(weekday!))
      )
        continue;
      slots.push({
        key: label + "-" + date(now + 8 * hour),
        label: label + " outlook",
        expires: Math.floor(now / hour) * hour + hour,
      });
    }
  for (const event of events) {
    const delta = Date.parse(event.at) - now;
    if (!Number.isFinite(delta)) continue;
    if (delta <= 0 && delta > -12 * hour && event.agency === "BLS") {
      const label =
        event.title === "Consumer Price Index"
          ? "CPI inflation"
          : event.title === "Employment Situation"
            ? "Nonfarm payroll change"
            : null;
      const at = new Date(event.at);
      const month = date(
        Date.UTC(at.getUTCFullYear(), at.getUTCMonth() - 1, 1),
      ).slice(0, 7);
      const reading = metrics.find(
        (m) => m.label === label && m.date === month,
      );
      if (reading)
        slots.push({
          key: "Actual|" + event.title + "|" + month,
          label: "Release update · " + event.title,
          expires: at.getTime() + 12 * hour,
          actual:
            "BLS · " +
            reading.label +
            " · " +
            month +
            " · " +
            reading.value +
            " " +
            reading.unit,
        });
    }
    const phase =
      delta > 23 * hour && delta <= 24 * hour
        ? "Day ahead"
        : delta > 0 && delta <= hour
          ? "Final hour"
          : null;
    if (!phase) continue;
    const name = event.title.split(",")[0].slice(0, 75);
    slots.push({
      key: [phase, event.agency, event.at, name].join("|"),
      label: phase + " · " + name,
      expires: Date.parse(event.at) - (phase === "Day ahead" ? 23 * hour : 0),
      event,
    });
  }
  return slots.sort((a, b) => a.expires - b.expires);
}

export function evidence(ctx: ContextData, now: number) {
  const [latest, prior] = ctx.real ?? [];
  if (
    !latest ||
    !prior ||
    latest.date <= prior.date ||
    [latest, prior].some((o, i) => {
      const age = now - Date.parse(o.date + "T00:00:00Z");
      return (
        !Number.isFinite(age) ||
        age < 0 ||
        age > (i ? 10 : 5) * 24 * hour ||
        !Number.isFinite(o.value) ||
        Math.abs(o.value) > 100
      );
    })
  )
    throw Error("Treasury readings missing or stale");
  const metrics = ctx.metrics
    .filter(
      (m) =>
        m.date &&
        /^\d{4}-\d{2}$/.test(m.date) &&
        m.date <= date(now).slice(0, 7) &&
        now - Date.parse(m.date + "-01") < 90 * 24 * hour &&
        Number.isFinite(m.value),
    )
    .map((m) => ({
      label: m.label,
      date: m.date,
      value: Number(m.value!.toFixed(2)),
      unit: m.unit,
    }));
  return { latest, prior, metrics };
}
type Evidence = ReturnType<typeof evidence>;
export const decision = z
  .object({
    yields: z.enum(["higher", "lower", "uncertain"]),
    focus: z.enum(["dollar", "haven", "policy"]),
    reasoning: z.enum(["continuation", "reversal", "mixed"]),
  })
  .strict();

export function compose(
  slot: Slot,
  inputs: Evidence,
  raw: unknown,
  now: number,
) {
  if (now >= slot.expires) throw Error("Expired window");
  const choice = decision.parse(raw);
  const { latest, prior, metrics } = inputs;
  const move = Math.round((latest.value - prior.value) * 100);
  const expected =
    choice.reasoning === "mixed" || !move
      ? "uncertain"
      : move > 0 === (choice.reasoning === "continuation")
        ? "higher"
        : "lower";
  if (choice.yields !== expected) throw Error("Conflicting outlook");
  const risk = {
    dollar:
      "Watch the dollar. A stronger dollar can pressure gold even when real yields fall. If they diverge, wait for confirmation.",
    haven:
      "Watch for safe-haven demand. If gold rises alongside real yields, the usual rate relationship may be breaking down.",
    policy:
      "Watch policy expectations. A shift in the expected path of US rates can reverse the first move in gold.",
  }[choice.focus];
  const thesis = {
    higher:
      "Higher real yields would raise the cost of holding gold. A stronger dollar would reinforce downside pressure. Falling yields would invalidate this view.",
    lower:
      "Lower real yields would reduce the cost of holding gold. Dollar weakness would reinforce upside potential. Rising yields would invalidate this view.",
    uncertain:
      "There is no clear yield direction. Watch for a sustained move in real yields and confirmation from the dollar before taking a directional view.",
  }[choice.yields];
  const release = slot.event;
  const summary =
    "Automated XAUUSD briefing · " +
    clock(now) +
    ". US Treasury ten-year real yield " +
    latest.value.toFixed(2) +
    "% on " +
    latest.date +
    " (" +
    (move > 0 ? "+" : "") +
    move +
    " bp versus " +
    prior.date +
    ")." +
    (release
      ? " " +
        release.agency +
        " release scheduled for " +
        clock(Date.parse(release.at)) +
        "."
      : "");
  const inflation =
    release &&
    /Price Index|Income and Outlays|Employment Cost/.test(release.title);
  const scenarios = release
    ? [
        "Before the release · " + release.title + " · " + release.agency,
        "Conditional scenarios only. No verified consensus or probability estimate is available.",
        (inflation ? "Hotter inflation" : "Stronger activity") +
          " than expected — If US yields and the dollar rise together, watch for pressure on gold. A reversal in either weakens that case.",
        (inflation ? "Cooler inflation" : "Weaker activity") +
          " than expected — Falling yields and a softer dollar could support gold. A dollar rebound weakens that case.",
        "In line or mixed — Check revisions and underlying components. If signals conflict, wait for a clearer reaction.",
        "This preparation expires at " + clock(Date.parse(release.at)) + ".",
      ]
    : [];
  const content = [
    summary,
    ...(slot.actual
      ? [
          slot.actual +
            ". Latest official observation, subject to revision. No verified consensus comparison. Check the dollar and yields before interpreting the market reaction.",
        ]
      : []),
    ...metrics.map(
      (m) =>
        "BLS · " +
        m.label +
        " · " +
        m.value +
        " " +
        m.unit +
        " (" +
        m.date +
        ")",
    ),
    "AI outlook · Next US Treasury observation dated after " +
      date(now) +
      " UTC compared with " +
      latest.date +
      " · " +
      choice.yields,
    thesis,
    risk,
    ...scenarios,
    "Automated research · US Treasury daily real yield curve and available BLS releases. Daily readings can lag markets. No live gold price or trade signal.",
  ].join("\n\n");
  return {
    key: slot.key,
    title: "XAUUSD · " + slot.label + " · " + clock(now),
    summary,
    content,
    expires: new Date(slot.expires).toISOString(),
    baseline: latest.value,
    forecast: choice.yields,
  };
}

// A conservative nearest-neighbour baseline for gateway outages. Only closed
// historical examples with a known subsequent move can vote.
export function localOutlook(rows: ContextData["real"], inputs: Evidence) {
  if (
    !rows ||
    rows.length < 100 ||
    rows[0].date !== inputs.latest.date ||
    rows[0].value !== inputs.latest.value ||
    rows[1].date !== inputs.prior.date ||
    rows[1].value !== inputs.prior.value
  )
    throw Error("Insufficient matching history");
  const moves = rows
    .slice(1)
    .map((o, i) => Math.round(100 * (rows[i].value - o.value)));
  const peers = moves
    .slice(4, -2)
    .map((_, n) => {
      const i = n + 4;
      return {
        distance: [0, 1, 2].reduce(
          (sum, j) => sum + (moves[j] - moves[i + j]) ** 2,
          0,
        ),
        result: moves[i - 1],
      };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 25);
  const vote = peers.reduce((n, p) => n + Math.sign(p.result), 0);
  const direction = !moves[0] || Math.abs(vote) < 10 ? 0 : Math.sign(vote);
  return {
    yields: direction > 0 ? "higher" : direction < 0 ? "lower" : "uncertain",
    reasoning: !direction
      ? "mixed"
      : direction === Math.sign(moves[0])
        ? "continuation"
        : "reversal",
    focus: "dollar",
  };
}
