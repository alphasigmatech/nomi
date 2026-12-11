import assert from "node:assert/strict";
import { parseFeed, feeds } from "../src/server/news-feeds.ts";
const feed = feeds.find((f) => f.id === "sec");
const xml = `<rss><channel>
<item><title><![CDATA[Crypto &amp; stocks <b>update</b>]]></title><link>https://www.sec.gov/news/test</link><pubDate>Thu, 10 Dec 2026 09:00:00 -0500</pubDate></item>
<item><title>Duplicate</title><link>https://www.sec.gov/news/test</link></item>
<item><title>Bad</title><link>javascript:alert(1)</link></item>
<item><title>External</title><link>https://evil.example/news</link></item>
<item><title>Future</title><link>https://www.sec.gov/news/future</link><pubDate>1 Jan 2030 00:00:00 GMT</pubDate></item>
<item><title>No timestamp</title><link>https://www.sec.gov/news/nodate</link></item>
</channel></rss>`;
const items = parseFeed(xml, feed, Date.parse("2026-12-11"));
assert.equal(items.length, 2);
assert.equal(items[0].title, "Crypto & stocks update");
assert.equal(items[0].publishedAt, "2026-12-10T14:00:00.000Z");
assert.deepEqual(items[0].categories, ["Stocks", "Crypto"]);
assert.equal(items[1].publishedAt, null);
assert.throws(() => parseFeed("<html/>", feed));
console.log(
  "PASS: official host allowlist, plain-text headlines, unsafe links, duplicates, publication times, future items and topic tags.",
);
