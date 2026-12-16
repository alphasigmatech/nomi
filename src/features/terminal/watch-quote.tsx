// The adapter supplies current snapshots only, keyed by exchange-qualified symbol.
// Intraday samples are chronological, evenly spaced and from the same session.
export type WatchQuote = {
  last: number | null;
  previousClose: number | null;
  intraday: readonly number[];
  decimals: number;
};

function sparkline(values: readonly number[]) {
  if (values.length < 2 || !values.every(Number.isFinite)) return;
  const low = values.reduce((a, b) => Math.min(a, b));
  const range = values.reduce((a, b) => Math.max(a, b)) - low;
  return values
    .map((price, index) => {
      const y = range ? 17 - ((price - low) / range) * 16 : 9;
      return [(index * 64) / (values.length - 1), y].join(",");
    })
    .join(" ");
}

export function WatchQuoteCells({ quote }: { quote?: WatchQuote }) {
  const {
    last = null,
    previousClose = null,
    intraday = [],
    decimals = 2,
  } = quote ?? {};
  const price = last !== null && Number.isFinite(last) ? last : null;
  const digits =
    Number.isInteger(decimals) && decimals >= 0 && decimals <= 10
      ? decimals
      : 2;
  const change =
    price !== null &&
    previousClose !== null &&
    Number.isFinite(previousClose) &&
    previousClose > 0
      ? Number((((price - previousClose) / previousClose) * 100).toFixed(2))
      : null;
  const direction = !change ? undefined : change > 0 ? "up" : "down";
  const points = sparkline(intraday);
  return (
    <>
      <span
        data-direction={direction}
        aria-label={points ? "Intraday trend" : "Trend unavailable"}
      >
        {points ? (
          <svg
            className="watch-spark"
            viewBox="0 0 64 18"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={points}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : (
          "—"
        )}
      </span>
      <span aria-label={price === null ? "Last price unavailable" : undefined}>
        {price === null ? "—" : price.toFixed(digits)}
      </span>
      <span
        data-direction={direction}
        aria-label={
          change === null ? "Percentage change unavailable" : undefined
        }
      >
        {change === null
          ? "—"
          : (change > 0 ? "+" : "") + change.toFixed(2) + "%"}
      </span>
    </>
  );
}
