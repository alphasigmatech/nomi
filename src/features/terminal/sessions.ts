const sessions = [
  ["Sydney", "Australia/Sydney", 8, 17],
  ["Tokyo", "Asia/Tokyo", 9, 18],
  ["London", "Europe/London", 8, 17],
  ["New York", "America/New_York", 8, 17],
] as const;
const clocks = sessions.map(
  ([, timeZone]) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      hourCycle: "h23",
    }),
);
export function tradingHours(time: number) {
  return sessions.map(([name, zone, start, end], i) => {
    const parts = clocks[i].formatToParts(time);
    const day = parts.find((p) => p.type === "weekday")!.value,
      hour = Number(parts.find((p) => p.type === "hour")!.value);
    return {
      name,
      zone,
      start,
      end,
      open: !["Sat", "Sun"].includes(day) && hour >= start && hour < end,
    };
  });
}
export function countdown(remaining: number) {
  const mins = Math.ceil(remaining / 60000);
  if (mins <= 0) return "Due";
  return [
    mins >= 1440 ? Math.floor(mins / 1440) + "d" : "",
    mins >= 60 ? (Math.floor(mins / 60) % 24) + "h" : "",
    (mins % 60) + "m",
  ]
    .filter(Boolean)
    .join(" ");
}
