import { parseCalendar, schedules } from "../src/server/event-calendar.ts";
import { writeFile } from "node:fs/promises";

const now = Date.now();
async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(16000) });
  if (!response.ok) throw Error("Calendar unavailable");
  const text = await response.text();
  if (text.length > 2000000) throw Error("Unexpected schedule size");
  return text;
}

// The New York Fed publishes release times in Eastern time. Only accept
// recognized BLS links, matching month headers and explicit clock times.
async function fed(month) {
  const yyyy = month.getUTCFullYear();
  const name = month.toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
  const url =
    "https://www.newyorkfed.org/research/calendars/i-" +
    name.slice(0, 3).toLowerCase() +
    String(yyyy).slice(-2) +
    ".html";
  const html = await read(url);
  if (!html.includes('align="center">' + name + " " + yyyy + "</div>"))
    throw Error("Wrong calendar month");
  const titles = new Map([
    ["JOLTS", "Job Openings and Labor Turnover Survey"],
    ["Consumer Price Index", "Consumer Price Index"],
    ["Producer Price Index (PPI)", "Producer Price Index"],
    ["Employment Situation", "Employment Situation"],
    ["Imports and Exports", "U.S. Import and Export Price Indexes"],
  ]);
  const events = [];
  for (const cell of html.split("</td>")) {
    const day = cell.match(/<div>(\d{1,2})\s*<br/);
    if (!day) continue;
    const ymd =
      month.toISOString().slice(0, 7).replace("-", "") +
      day[1].padStart(2, "0");
    for (const match of cell.matchAll(
      /<a href="https:\/\/www\.bls\.gov\/[^"]*"[^>]*>([^<]*)<\/a><br\s*\/>\((\d{2}):(\d{2})\)/g,
    )) {
      const title = titles.get(match[1]);
      if (title)
        events.push(
          [
            "BEGIN:VEVENT",
            "DTSTART;TZID=America/New_York:" +
              ymd +
              "T" +
              match[2] +
              match[3] +
              "00",
            "SUMMARY:" + title,
            "END:VEVENT",
          ].join("\n"),
        );
    }
  }
  return events.join("\n");
}
let source = "BLS",
  raw;
try {
  raw = await read(schedules.BLS);
  parseCalendar(raw, "BLS");
} catch {
  source = "New York Fed";
  const today = new Date(now);
  const months = await Promise.allSettled(
    [0, 1].map((i) =>
      fed(
        new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + i, 1)),
      ),
    ),
  );
  raw = months
    .filter((r) => r.status === "fulfilled")
    .map((r) => r.value)
    .join("\n");
}
const events = parseCalendar(raw, "BLS");
console.log(source, events.length, "recognized releases");
await writeFile(
  process.argv[2],
  JSON.stringify({ checkedAt: now, source, raw }),
);
