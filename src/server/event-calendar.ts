export const schedules = {
  BLS: "https://www.bls.gov/schedule/news_release/bls.ics",
  Census: "https://www.census.gov/retail/release_schedule.html",
  BEA: "https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics",
};
export type Agency = keyof typeof schedules;
export type Release = { title: string; agency: Agency; at: string };
export type Calendar = {
  events: Release[];
  checkedAt: string;
  unavailable: Agency[];
  saved: Agency[];
  savedAt: string;
};
const eastern = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  hourCycle: "h23",
});
export function parseCalendar(raw: string, agency: Agency) {
  if (agency === "Census") {
    const table = raw
      .split("Advance Monthly Retail Trade Report</strong>")[1]
      ?.split("</table>")[0];
    if (!table?.includes("Release Date at 8:30 am"))
      throw Error("Unknown Census schedule");
    raw = Array.from(
      table.matchAll(
        /<td[^>]*>([A-Z][a-z]+) (20\d{2})<\/td>\s*<td[^>]*>([A-Z][a-z]+ \d{1,2}, 20\d{2})<\/td>/g,
      ),
      (m) => {
        const released = Date.parse(m[3] + " 00:00 UTC");
        if (!Number.isFinite(released)) return "";
        const day = new Date(released)
          .toISOString()
          .slice(0, 10)
          .replaceAll("-", "");
        return (
          "BEGIN:VEVENT\nDTSTART;TZID=America/New_York:" +
          day +
          "T083000\nSUMMARY:Advance Retail Sales, " +
          m[1] +
          " " +
          m[2] +
          "\nEND:VEVENT"
        );
      },
    ).join("\n");
  }
  const unique = new Map<string, Release>();
  for (const block of raw
    .replace(/\r/g, "")
    .replace(/\n[ \t]/g, "")
    .split("BEGIN:VEVENT")
    .slice(1)) {
    if (!block.includes("END:VEVENT") || block.includes("STATUS:CANCELLED"))
      continue;
    const title = block
      .match(/^SUMMARY:(.+)$/m)?.[1]
      .replace(/\\,/g, ",")
      .trim();
    if (
      !title ||
      !/^(Advance Retail Sales|Consumer Price Index|Producer Price Index|Employment Situation|Employment Cost Index|Job Openings and Labor Turnover Survey|U.S. Import and Export Price Indexes|GDP \([^)]+\)|Gross Domestic Product|Personal Income and Outlays|U.S. International Trade in Goods and Services)(,|$)/.test(
        title,
      )
    )
      continue;
    const start = block.match(
      /^DTSTART(;TZID=(?:US-Eastern|America\/New_York)|;VALUE=DATE-TIME)?:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/m,
    );
    if (!start) continue;
    const [, zone, y, m, d, h, min, sec, z] = start;
    const local = y + "-" + m + "-" + d + "T" + h + ":" + min + ":" + sec;
    const clock = Date.parse(local + "Z");
    if (
      !Number.isFinite(clock) ||
      new Date(clock).toISOString().slice(0, 19) !== local
    )
      continue;
    let timestamp = clock;
    if (!z) {
      if (!zone?.startsWith(";TZID=")) continue;
      const candidate = [4, 5]
        .map((offset) => clock + offset * 3600000)
        .find((t) => eastern.format(t) === h);
      if (candidate == null) continue;
      timestamp = candidate;
    }
    const at = new Date(timestamp).toISOString();
    unique.set(at + title, { title, at, agency });
  }
  if (!unique.size) throw Error("No recognised releases");
  return [...unique.values()].sort((a, b) => a.at.localeCompare(b.at));
}
