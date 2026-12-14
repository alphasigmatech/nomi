// Nomi display budgets. The share dialogs do not promise a fixed visible length.
// Count UTF-16 units conservatively while keeping whole graphemes intact.
export function excerpt(value: string, limit: number, preferSentence = false) {
  const text = value.replace(/\s+/gu, " ").trim();
  if (limit <= 0) return "";
  if (text.length <= limit) return text;
  if (preferSentence) {
    let sentences = "";
    for (const { segment } of new Intl.Segmenter("en", {
      granularity: "sentence",
    }).segment(text)) {
      if ((sentences + segment).trimEnd().length > limit) break;
      sentences += segment;
    }
    if (sentences.trim()) return sentences.trim();
  }
  let prefix = "";
  for (const { segment } of new Intl.Segmenter("en", {
    granularity: "grapheme",
  }).segment(text)) {
    if (prefix.length + segment.length >= limit) break;
    prefix += segment;
  }
  const boundary = prefix.lastIndexOf(" ");
  if (boundary > prefix.length / 2 && !/^\s/u.test(text.slice(prefix.length)))
    prefix = prefix.slice(0, boundary);
  return prefix.trimEnd() + "…";
}

export function socialPreview(title: string, summary: string) {
  return {
    openGraph: {
      title: excerpt(title, 60),
      description: excerpt(summary, 150, true),
    },
    twitter: {
      title: excerpt(title, 70),
      description: excerpt(summary, 200, true),
    },
  };
}

export function shareLinks(title: string, url: string) {
  // Telegram inserts a newline between the URL and text. Reserve it first.
  const caption = excerpt(title, 256 - url.length - 1);
  const encoded = encodeURIComponent(url);
  return {
    Telegram:
      "https://t.me/share/url?url=" +
      encoded +
      (caption ? "&text=" + encodeURIComponent(caption) : ""),
    WhatsApp:
      "https://wa.me/?text=" +
      encodeURIComponent(caption ? caption + "\n" + url : url),
    Facebook: "https://www.facebook.com/sharer/sharer.php?u=" + encoded,
  };
}
