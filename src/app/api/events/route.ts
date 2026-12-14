import {
  schedules,
  parseCalendar,
  type Agency,
  type Calendar,
} from "../../../server/event-calendar";
import snapshot from "../../../data/event-snapshot.json";
export async function GET() {
  const now = Date.now(),
    checkedAt = new Date(now).toISOString();
  const unavailable: Agency[] = [],
    saved: Agency[] = [];
  const groups = await Promise.all(
    (Object.keys(schedules) as Agency[]).map(async (agency) => {
      try {
        const r = await fetch(schedules[agency], {
          next: { revalidate: 3600 },
          signal: AbortSignal.timeout(10000),
        });
        if (!r.ok) throw Error();
        return parseCalendar(await r.text(), agency);
      } catch {
        const prior = snapshot.events.filter(
          (e) => e.agency === agency && e.at > checkedAt,
        );
        if (
          prior.length &&
          now - Date.parse(snapshot.checkedAt) < 7 * 86400000
        ) {
          saved.push(agency);
          return prior.map((e) => ({ ...e, agency }));
        }
        unavailable.push(agency);
        return [];
      }
    }),
  );
  const events = groups
    .flat()
    .filter((e) => e.at > checkedAt)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 15);
  return Response.json(
    {
      events,
      checkedAt,
      unavailable,
      saved,
      savedAt: snapshot.checkedAt,
    } satisfies Calendar,
    { headers: { "Cache-Control": "public, s-maxage=300" } },
  );
}
