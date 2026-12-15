import assert from "node:assert/strict";
import { analyse, windows } from "../src/features/bridge/model.ts";
for (const [period, steps] of windows) {
  const bars = Array.from({ length: 4000 }, (_, i) => [
    period * i,
    100 + i,
    102 + i,
    99 + i,
    101 + i,
    10,
  ]);
  const now = 4000 * period;
  const up = analyse(bars, period, steps, now);
  assert.equal(up.side, 1);
  assert.ok(up.estimate > 0.9);
  assert.ok(up.tested >= 40);
  assert.equal(analyse(bars, period, steps, now + period + 121).estimate, null);
  assert.equal(
    analyse(bars.slice(0, 50), period, steps, 50 * period).estimate,
    null,
  );
  assert.equal(analyse(bars.slice(0, 49), period, steps, 49 * period), null);
  const down = analyse(
    bars.map(([t], i) => [t, 5000 - i, 5001 - i, 4998 - i, 4999 - i, 2]),
    period,
    steps,
    now,
  );
  assert.equal(down.side, -1);
  assert.equal(
    analyse(
      bars.map(([t]) => [t, 2, 2, 2, 2, 0]),
      period,
      steps,
      now,
    ).side,
    0,
  );
}
console.log(
  "PASS seven technical horizons, validation thresholds, stale and sparse feeds",
);
