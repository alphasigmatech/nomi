import { parseCalendar, schedules } from "../src/server/event-calendar.ts";
import { writeFile } from "node:fs/promises";
const r = await fetch(schedules.BLS, { signal: AbortSignal.timeout(20000) });
if (!r.ok) throw Error("BLS schedule unavailable");
const raw = await r.text();
if (
  raw.length > 2000000 ||
  !parseCalendar(raw, "BLS").some((e) => Date.parse(e.at) > Date.now())
)
  throw Error("Missing upcoming releases");
await writeFile(
  process.argv[2],
  JSON.stringify({ checkedAt: Date.now(), raw }),
);
