import assert from "node:assert/strict";
import { parseForecasts } from "../src/server/consensus.ts";
import { parseCalendar } from "../src/server/event-calendar.ts";
import { compose, schedule } from "../src/server/research-engine.ts";
const html =
  "<strong>Advance Monthly Retail Trade Report</strong><table><strong>Release Date at 8:30 am</strong><tr><td>November 2026</td><td>December 16, 2026</td></tr></table>";
const [event] = parseCalendar(html, "Census");
assert.equal(event.at, "2026-12-16T13:30:00.000Z");
assert.throws(() => parseCalendar(html.replace("8:30", "9:00"), "Census"));
const now = Date.parse(event.at) - 1800000;
const row = `<tr data-row-id="9"><td><span name="calendarLeft" time="${Date.parse(event.at)}"></span></td>
<td>USD</td><td><a href="https://www.myfxbook.com/forex-economic-calendar/united-states/retail-sales-mom">Sales</a></td>
<td data-previous="9">0.2%</td><td data-concensus="9"><div>0%</div></td><td data-actual="9"></td></tr>`;
const parse = (text) => parseForecasts(text, [event], now).get(event);
for (const bad of [
  row + row,
  row.replace("USD", "CAD"),
  row.replace("sales-mom", "sales-yoy"),
  row.replace('actual="9">', 'actual="9">0%'),
  row.replace("0%", ""),
  row.replace("0%", "1K"),
  row.replace(String(Date.parse(event.at)), String(now)),
])
  assert.equal(parse(bad), undefined);
const [slot] = schedule(now, [event], false);
slot.consensus = parse(row);
const inputs = {
  latest: { date: "2026-12-15", value: 2 },
  prior: { date: "2026-12-14", value: 2.1 },
  metrics: [],
};
const choice = { yields: "uncertain", reasoning: "mixed", focus: "dollar" };
const post = compose(slot, inputs, choice, now);
assert.match(post.summary, /Forecast 0.0% .*Previous \+0.2%/);
assert.match(post.content, /Above 0.0%/);
assert.match(post.content, /Below 0.0%/);
assert(post.content.split(/\s+/).length < 80);
assert.doesNotMatch(post.summary, /Gold could/);
assert.doesNotMatch(
  compose(slot, inputs, choice, now + 901000).content,
  /Myfxbook/,
);
console.log(
  "PASS US calendar matching, zero forecast, stale/missing checks and short scenarios",
);
