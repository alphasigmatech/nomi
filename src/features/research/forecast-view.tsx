import { periods, expiry, type Forecast, type Period } from "./forecast";

export function ForecastView({
  call,
  issued,
}: {
  call: Forecast;
  issued?: string | null;
}) {
  return (
    <div className="call-line">
      <b className={call.direction === "Bullish" ? "call-up" : "call-down"}>
        {call.horizon} · {call.direction}
      </b>
      {call.entry != null && <span>Entry {call.entry}</span>}
      {call.target != null && <span>Target {call.target}</span>}
      {call.invalidation != null && (
        <span>Invalidation {call.invalidation}</span>
      )}
      {issued && (
        <small>Expires {new Date(expiry(call, issued)).toUTCString()}</small>
      )}
    </div>
  );
}
export function ForecastEditor({
  value,
  change,
  locked,
  replay,
}: {
  value?: Forecast | null;
  change: (v: Forecast | null) => void;
  locked: boolean;
  replay: boolean;
}) {
  if (locked)
    return value ? (
      <p>Published forecast locked. Create a new post to issue another call.</p>
    ) : null;
  return (
    <fieldset className="call-editor">
      <legend>Watcher prediction · optional</legend>
      <label>
        Prediction horizon
        <select
          disabled={replay && !value}
          value={value?.horizon ?? ""}
          onChange={(e) =>
            change(
              e.target.value
                ? {
                    direction: "Bullish",
                    ...value,
                    horizon: e.target.value as Period,
                  }
                : null,
            )
          }
        >
          <option value="">No prediction</option>
          {Object.keys(periods).map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </label>
      {replay && <small>Replays cannot issue predictions.</small>}
      {value && (
        <>
          <label>
            Direction
            <select
              value={value.direction}
              onChange={(e) =>
                change({
                  ...value,
                  direction: e.target.value as Forecast["direction"],
                })
              }
            >
              <option>Bullish</option>
              <option>Bearish</option>
            </select>
          </label>
          {(["entry", "target", "invalidation"] as const).map((key) => (
            <label key={key}>
              {key[0].toUpperCase() + key.slice(1)} price
              <input
                type="number"
                step="any"
                min="0"
                value={value[key] ?? ""}
                onChange={(e) =>
                  change({
                    ...value,
                    [key]:
                      e.target.value === ""
                        ? undefined
                        : e.target.valueAsNumber,
                  })
                }
              />
            </label>
          ))}
          <small>
            Clock starts at publication. Direction and levels lock on publish.
            Prices are optional.
          </small>
        </>
      )}
    </fieldset>
  );
}
