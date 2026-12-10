import {
  categoryNotes,
  formatChange,
  type Category,
  type Instrument,
} from "./demo-data";

function Sparkline({
  instrument: d,
  large = false,
}: {
  instrument: Instrument;
  large?: boolean;
}) {
  const up = d.trend === "Bullish",
    flat = d.trend === "Neutral";
  const color = up ? "#39e58c" : flat ? "#d7ad52" : "#f15b64";
  const points = Array.from({ length: 22 }, (_, i) => [
    i * 12,
    (up ? 80 - i * 2.5 : flat ? 49 : 20 + i * 2.4) +
      Math.sin(i * 2.6 + d.i) * 9 +
      Math.cos(i * 0.6) * 4,
  ]);
  return (
    <svg
      className={large ? "chart" : "spark"}
      viewBox="0 0 252 105"
      preserveAspectRatio="none"
      aria-label={`Illustrative ${d.trend.toLowerCase()} chart`}
      role="img"
    >
      {large && (
        <>
          <path d="M0 25H252M0 55H252M0 85H252" stroke="#252a2d" fill="none" />
          <path
            d={`M${points.map((p) => p.join(",")).join("L")}L252,105L0,105Z`}
            fill={color}
            opacity=".07"
          />
        </>
      )}
      <polyline
        points={points.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={large ? 2 : 1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
interface MarketPanelProps {
  category: Category;
  rows: Instrument[];
  saved: string[];
  selected: string;
  watcher: boolean;
  onToggle: (symbol: string) => void;
  onSelect: (symbol: string) => void;
}
export function MarketPanel({
  category,
  rows,
  saved,
  selected,
  watcher,
  onToggle,
  onSelect,
}: MarketPanelProps) {
  const bullish = rows.filter((d) => d.trend === "Bullish").length,
    neutral = rows.filter((d) => d.trend === "Neutral").length,
    bearish = rows.length - bullish - neutral;
  return (
    <section className="panel market-panel">
      <h2 className="group-title">
        {category.toUpperCase()}
        <span className="hint">
          {rows.length} {watcher ? "SAVED" : "SYMBOLS"}
        </span>
      </h2>
      <table>
        <thead>
          <tr>
            <th aria-label="Save instrument" />
            <th>INSTRUMENT / 7D</th>
            <th>PRICE / 24H</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr
              key={d.symbol}
              className={selected === d.symbol ? "selected" : ""}
            >
              <td>
                <button
                  className={`star ${saved.includes(d.symbol) ? "saved" : ""}`}
                  data-star={d.symbol}
                  aria-label={`${saved.includes(d.symbol) ? "Remove" : "Save"} ${d.symbol}`}
                  aria-pressed={saved.includes(d.symbol)}
                  onClick={() => onToggle(d.symbol)}
                >
                  {saved.includes(d.symbol) ? "★" : "☆"}
                </button>
              </td>
              <td>
                <button
                  className="instrument"
                  data-symbol={d.symbol}
                  onClick={() => onSelect(d.symbol)}
                >
                  <strong>{d.symbol}</strong>
                  <small title={d.name}>{d.name}</small>
                  <Sparkline instrument={d} />
                </button>
              </td>
              <td className="quote">
                <b>{d.price}</b>
                <small className={d.change >= 0 ? "up" : "down"}>
                  {formatChange(d)}
                </small>
                <span className={`pill ${d.trend}`}>{d.trend}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="panel-foot">
        QUOTE {category === "Forex" ? "PAIR CURRENCY" : "USD"} · SAMPLE DATA
      </div>
      <div className="breadth">
        <div className="section-title">
          DIRECTION DISTRIBUTION <span>1D</span>
        </div>
        <div className="breadth-values">
          <span className="up">
            {bullish}
            <small>BULLISH</small>
          </span>
          <span className="neutral">
            {neutral}
            <small>NEUTRAL</small>
          </span>
          <span className="down">
            {bearish}
            <small>BEARISH</small>
          </span>
        </div>
        <div className="breadth-bar">
          <i style={{ flex: bullish, background: "var(--green)" }} />
          <i style={{ flex: neutral, background: "var(--amber)" }} />
          <i style={{ flex: bearish, background: "var(--red)" }} />
        </div>
        <p>Distribution of displayed sample instruments.</p>
      </div>
      <div className="category-note">
        <span>MONITOR NOTES</span>
        <p>{categoryNotes[category]}</p>
        <span className="muted">METHODOLOGY / TBD</span>
      </div>
    </section>
  );
}
export function InstrumentDetail({
  instrument: d,
}: {
  instrument: Instrument;
}) {
  return (
    <div id="detail">
      <div className="detail-eyebrow">
        <span>INSTRUMENT OVERVIEW</span>
        <span>{d.category.toUpperCase()}</span>
      </div>
      <h2>
        {d.symbol}
        <span className={`pill ${d.trend}`}>{d.trend}</span>
      </h2>
      <div className="detail-name">{d.name}</div>
      <div className="price">
        {d.price} <small>{d.currency}</small>
      </div>
      <div className={`change ${d.change >= 0 ? "up" : "down"}`}>
        {formatChange(d)} <span className="muted">past 24h · demo</span>
      </div>
      <Sparkline instrument={d} large />
      <div className="chart-labels">
        <span>04 DEC</span>
        <span>7D · ILLUSTRATIVE</span>
        <span>10 DEC</span>
      </div>
      <div className="detail-note">
        <strong>Direction is context, not a signal.</strong>
        <br />
        1D sample direction · Not calculated from live data.
        <br />
        Demo snapshot: 10 Dec 2026, 08:00 UTC.
      </div>
    </div>
  );
}
