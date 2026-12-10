import test from "node:test";
import assert from "node:assert/strict";
import { compareCache, metricsCSV } from "../src/emg/comparisonMetrics.mjs";
import { GEOMETRY_SHA256 } from "../src/emg/referenceFK.mjs";
import { createRecordedPoseProvider } from "../src/emg/recordedPose.mjs";
// Deliberately synthetic geometry behind a test-only verified-envelope stub.
const geometry = {
  hash: GEOMETRY_SHA256,
  model: {
    joint_rotation_axes: Array.from({ length: 22 }, () => [0, 0, 1]),
    joint_rest_positions: Array.from({ length: 22 }, () => [0, 0, 0]),
    landmark_rest_positions: Array.from({ length: 21 }, () => [10, 0, 0]),
    landmark_rest_bone_indices: Array.from({ length: 21 }, () => [2, 0, 0]),
    landmark_rest_bone_weights: Array.from({ length: 21 }, () => [1, 0, 0]),
  },
};
function fixture(n = 81) {
  const rows = {
    start: 7,
    count: n,
    time: Float64Array.from({ length: n }, (_, i) => 10 + i / 2000),
    valid: new Uint8Array(n).fill(1),
    angles: new Float32Array(n * 20),
  };
  const cache = {
    manifest: {
      count: n,
      outputStart: 7,
      sourceSha256: "source",
      binarySha256: "prediction",
      inferenceSeconds: 0.2,
    },
    at(index) {
      const i = index - 7;
      return {
        index,
        time: rows.time[i],
        referenceValid: !!rows.valid[i],
        angles: Array(20).fill(0.5),
      };
    },
  };
  return { rows, cache };
}
const opts = { yieldControl: async () => {} };
test("metrics exclude invalid rows and preserve stride phase; analytic rotation distance", async () => {
  const { rows, cache } = fixture();
  rows.valid[0] = 0;
  rows.valid[40] = 0;
  rows.angles.fill(500, 0, 20);
  rows.angles.fill(-500, 800, 820);
  const r = await compareCache(cache, rows, geometry, opts);
  assert.equal(r.official.mae, 0.5);
  assert.equal(r.extra.rmseRad, 0.5);
  assert.equal(r.coverage.validRows, 79);
  assert.equal(r.coverage.positionalRows, 1);
  assert.ok(
    Math.abs(r.official.fingertip_distance - 20 * Math.sin(0.5)) < 1e-10,
  );
  assert.deepEqual(r.coverage.derivativeRows, [77, 75, 73]);
  assert.equal(r.official.vel, 0);
  assert.equal(r.official.acc, 0);
  assert.equal(r.official.jerk, 0);
  for (const j of r.extra.perJoint) assert.equal(j.maeRad, 0.5);
  assert.ok(metricsCSV(r).includes('"source","prediction"'));
});
test("all missing and too-short derivatives are unavailable, never zero accuracy", async () => {
  const { rows, cache } = fixture(1);
  rows.valid.fill(0);
  const r = await compareCache(cache, rows, geometry, opts);
  assert.equal(r.official.mae, null);
  assert.equal(r.extra.rmseRad, null);
  assert.equal(r.official.vel, null);
  assert.equal(r.official.fingertip_distance, null);
  assert.equal(r.coverage.validFraction, 0);
});
test("official derivative convention and joint grouping are explicit", async () => {
  const { rows, cache } = fixture(5);
  cache.at = (index) => ({
    index,
    time: rows.time[index - 7],
    referenceValid: true,
    angles: Array.from({ length: 20 }, (_, j) =>
      j === 0 ? (index - 7) ** 3 : 0,
    ),
  });
  const r = await compareCache(cache, rows, geometry, opts);
  assert.equal(r.official.vel, 1600);
  assert.equal(r.official.acc, 1200);
  assert.equal(r.official.jerk, 600);
  assert.equal(r.official.mae_index, 0);
  assert.equal(r.official.mae_thumb, 5);
  assert.equal(r.extra.perJoint[0].maeRad, 20);
});
test("reject alignment, nonfinite and unverified geometry; support cancellation", async () => {
  let { rows, cache } = fixture();
  await assert.rejects(
    compareCache(cache, { ...rows, start: 0 }, geometry, opts),
    /interval/,
  );
  await assert.rejects(
    compareCache(cache, rows, { ...geometry, hash: "wrong" }, opts),
    /geometry/,
  );
  const original = cache.at;
  cache.at = (i) => ({ ...original(i), time: 0 });
  await assert.rejects(compareCache(cache, rows, geometry, opts), /alignment/);
  cache.at = (i) => ({ ...original(i), angles: Array(20).fill(NaN) });
  await assert.rejects(compareCache(cache, rows, geometry, opts), /values/);
  cache.at = original;
  const control = new AbortController();
  control.abort();
  await assert.rejects(
    compareCache(cache, rows, geometry, { ...opts, signal: control.signal }),
    { name: "AbortError" },
  );
});
test("zero prediction is a valid estimate while zero reference stays missing", () => {
  const p = createRecordedPoseProvider(geometry.model),
    q = Array(20).fill(0);
  assert.equal(p.sample(q, { side: "left" }).valid, false);
  const r = p.prediction(q, {
    side: "left",
    sampleIndex: 42,
    sourceTimeSec: 1,
  });
  assert.equal(r.valid, true);
  assert.equal(r.kind, "prediction");
  assert.equal(r.sampleIndex, 42);
});
