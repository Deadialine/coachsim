import test from "node:test";
import assert from "node:assert/strict";
import {
  scanPostures,
  neighbors,
  researchCSV,
  thresholds,
} from "../src/emg/postureResearch.mjs";
function adapter(n = 1200, { invalid = [], gap = -1, speed = 0 } = {}) {
  const time = Float64Array.from(
      { length: n },
      (_, i) => i * 0.001 + (i >= gap && gap >= 0 ? 0.01 : 0),
    ),
    valid = new Uint8Array(n).fill(1),
    angles = Float32Array.from(
      { length: n * 20 },
      (_, i) => 0.2 + speed * time[Math.floor(i / 20)],
    ),
    emg = Float32Array.from({ length: n * 16 }, (_, i) => (i % 16) + 1);
  invalid.forEach((i) => (valid[i] = 0));
  return {
    manifest: {
      samples: n,
      sourceSha256: "synthetic-unit-fixture",
      metadata: {
        user: "synthetic",
        session: "test",
        side: "left",
        split: "val",
      },
    },
    async readRange(start, end) {
      return {
        start,
        count: end - start,
        time: time.slice(start, end),
        valid: valid.slice(start, end),
        angles: angles.slice(start * 20, end * 20),
        emg: emg.slice(start * 16, end * 16),
      };
    },
  };
}
test("stationary windows use physical duration and exact constant features, no raw export", async () => {
  const r = await scanPostures(adapter(), { durationSec: 0.25 });
  assert.equal(r.counts.windows, 4);
  assert.equal(r.counts.stationaryWindows, 4);
  const w = r.windows[0];
  assert.equal(w.durationSec, 0.25);
  assert.equal(w.rows, 251);
  assert.equal(w.maxSpeedDeg, 0);
  assert.equal(w.emg.rms[15], 16);
  assert.equal(w.emg.mav[0], 1);
  assert.equal(w.emg.waveformLengthPerSec[0], 0);
  assert.equal(w.emg.logVariance[0], Math.log(1e-12));
  assert.equal(w.emg.spectral[0].available, false);
  assert.ok(w.sdDeg.every((x) => x === 0));
  assert.equal(researchCSV(r).split("\r\n").filter(Boolean).length, 5);
});
test("invalids and gaps split windows; never count missing as neutral; account tails", async () => {
  const r = await scanPostures(
    adapter(1200, { invalid: [200, 201, 500], gap: 800 }),
    { durationSec: 0.25 },
  );
  assert.equal(r.counts.invalidRows, 3);
  assert.equal(r.counts.gaps, 1);
  for (const w of r.windows) {
    assert.ok(
      ![200, 201, 500, 800].some((i) => w.start < i && w.endExclusive > i),
    );
    assert.equal(w.validFraction, 1);
  }
  assert.equal(
    r.windows.reduce((s, w) => s + w.rows, 0) +
      r.counts.incompleteValidRows +
      r.counts.invalidRows,
    1200,
  );
});
test("timestamp derivative detects ramp and classification changes only with explicit threshold", async () => {
  const r = await scanPostures(adapter(600, { speed: 0.1 }), {
    durationSec: 0.25,
  });
  assert.equal(r.counts.stationaryWindows, 0);
  assert.ok(Math.abs(r.windows[0].maxSpeedDeg - (180 / Math.PI) * 0.1) < 0.002);
  const relaxed = await scanPostures(adapter(600, { speed: 0.1 }), {
    durationSec: 0.25,
    speedDeg: 10,
    sdDeg: 1,
  });
  assert.equal(relaxed.counts.stationaryWindows, 2);
});
test("neighbor guards remove self/overlap/adjacency, deterministic ties and class filters", () => {
  const windows = [0, 1, 2, 3].map((i) => ({
    start: i * 100,
    startTime: i,
    endTime: i + 0.5,
    stationary: i % 2 === 0,
    meanDeg: Array(20).fill(i === 3 ? 1 : i),
    emg: { rms: Array(16).fill(3 - i) },
  }));
  const r = { windows };
  const a = neighbors(r, { queryStart: 0, guardSec: 1 });
  assert.deepEqual(
    a.pairs.map((x) => x.candidateStart),
    [300, 200],
  );
  assert.equal(a.eligibleCandidates, 2);
  assert.deepEqual(
    neighbors(r, { queryStart: 0, guardSec: 1, pool: "stationary" }).pairs.map(
      (x) => x.candidateStart,
    ),
    [200],
  );
  assert.equal(neighbors(r, { queryStart: 0, guardSec: 60 }).pairs.length, 0);
  assert.throws(() => neighbors(r, { queryStart: 0, feature: "fitted-val" }));
});
test("invalid settings, cancellation and nonmonotonic inputs fail explicitly", async () => {
  assert.throws(() => thresholds({ durationSec: 0 }));
  const c = new AbortController();
  c.abort();
  await assert.rejects(scanPostures(adapter(), {}, c.signal), {
    name: "AbortError",
  });
  const a = adapter();
  const read = a.readRange;
  a.readRange = async (...args) => {
    const r = await read(...args);
    r.time[1] = r.time[0];
    return r;
  };
  await assert.rejects(scanPostures(a), /timestamps/);
});
