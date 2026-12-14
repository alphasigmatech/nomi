import { excerpt, shareLinks } from "../src/features/research/share-text.ts";
import assert from "node:assert/strict";
for (const token of ["👨‍👩‍👧‍👦", "🇲🇾", "e\u0301", "金"]) {
  const text = token.repeat(201);
  for (const limit of [60, 70, 105, 150, 200]) {
    const cut = excerpt(text, limit);
    assert.ok(cut.length <= limit && cut.endsWith("…"));
    assert.equal(cut.slice(0, -1).length % token.length, 0);
    assert.equal(excerpt(token, token.length), token);
  }
  const url = "https://example.com/" + "x".repeat(110);
  const links = shareLinks(text, url);
  const wa = new URL(links.WhatsApp).searchParams.get("text");
  const tg = new URL(links.Telegram).searchParams;
  assert.ok(wa.endsWith(url) && wa.length <= 256);
  assert.ok(
    tg.get("text").length + 1 + url.length <= 256 && tg.get("url") === url,
  );
}
assert.equal(
  excerpt("One complete sentence. Another sentence here.", 30, true),
  "One complete sentence.",
);
assert.equal(excerpt("First two words and more", 18), "First two words…");
console.log(
  "PASS: Unicode boundaries, complete sentences and reserved link space",
);
