import { parseCalendar } from "../src/server/event-calendar.ts";
import { countdown, tradingHours } from "../src/features/terminal/sessions.ts";
import assert from "node:assert/strict";
const event = (start, cancel = "") =>
  "BEGIN:VEVENT\nDTSTART;TZID=US-Eastern:" +
  start +
  "T083000\nSUMMARY:Consumer Price Index\n" +
  cancel +
  "\nEND:VEVENT\n";
const r = parseCalendar(
  event("20261215") +
    event("20260715") +
    event("20261215") +
    event("20261216", "STATUS:CANCELLED"),
  "BLS",
);
assert.deepEqual(
  r.map((e) => e.at),
  ["2026-07-15T12:30:00.000Z", "2026-12-15T13:30:00.000Z"],
);
assert.throws(() => parseCalendar("Unavailable", "BLS"));
assert.equal(
  parseCalendar(
    "BEGIN:VEVENT\nDTSTART:20261223T133000Z\nSUMMARY:GDP (Third Estimate)\\, Industries\\, Co\n rporate Profits\nEND:VEVENT",
    "BEA",
  )[0].title,
  "GDP (Third Estimate), Industries, Corporate Profits",
);
const open = (d) =>
  tradingHours(Date.parse(d))
    .filter((s) => s.open)
    .map((s) => s.name);
assert.deepEqual(open("2026-12-14T12:30Z"), ["London"]);
assert.deepEqual(open("2026-07-15T12:30Z"), ["London", "New York"]);
assert.deepEqual(open("2026-12-12T12:30Z"), []);
assert.equal(countdown(90060000), "1d 1h 1m");
console.log(
  "PASS daylight saving, weekends, overlaps, countdown, folded releases, UTC, duplicates and cancellations",
);
