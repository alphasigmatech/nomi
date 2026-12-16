// Keep the original text intact for copying, sharing and screen readers.
const cues = {
  positive: /bullish|gold could rise|support|entry(?: zone)?|target/,
  risk: /bearish|gold could fall|resistance|invalidation(?: zone)?|stop loss/,
  event: /forecast|consensus|flat or mixed|mixed|hotter inflation|cooler inflation|stronger than expected|weaker than expected|above|below|\d{1,2}:\d{2} [ap]m(?: myt)?/,
  value: /previous|[+-]?\d+(?:\.\d+)?%|\$\d[\d,]*(?:\.\d+)?/,
};

const pattern = new RegExp(
  "https?://\\S+|" +
    Object.entries(cues)
      .map(([name, re]) => String.raw`(?<![\w])(?<${name}>${re.source})(?!\w)`)
      .join("|"),
  "gi",
);

export function ResearchText({ children }: { children: string }) {
  const parts = [];
  let start = 0;
  for (const match of children.matchAll(pattern)) {
    const tone = Object.keys(cues).find((name) => match.groups?.[name]);
    if (!tone) continue;
    parts.push(children.slice(start, match.index));
    parts.push(
      <span key={match.index} className={"research-key key-" + tone}>
        {match[0]}
      </span>,
    );
    start = match.index + match[0].length;
  }
  return <>{parts}{children.slice(start)}</>;
}
