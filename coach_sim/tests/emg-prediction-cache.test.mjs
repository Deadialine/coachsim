import test from "node:test";
import assert from "node:assert/strict";
import {
  readPredictionCache,
  MODEL_HASHES,
  JOINT_NAMES,
} from "../src/emg/predictionCache.mjs";
const sha = async (b) =>
  Buffer.from(await crypto.subtle.digest("SHA-256", b)).toString("hex");
async function fixture(change = {}, mutate = null) {
  const count = 10000,
    buffer = new ArrayBuffer(count * 89),
    v = new DataView(buffer);
  for (let i = 0; i < count; i++) {
    v.setFloat64(i * 8, 100 + i * 0.0005, true);
    v.setUint8(count * 88 + i, 1);
    for (let j = 0; j < 20; j++)
      v.setFloat32(count * 8 + (i * 20 + j) * 4, 0.125 * j, true);
  }
  const recording = {
    upstreamCommit: "pin",
    sourceSha256: "a".repeat(64),
    metadataSha256: "b".repeat(64),
    samples: 15000,
    metadata: {
      filename: "synthetic",
      side: "right",
      split: "val",
      user: "fixture",
      session: "fixture",
      stage: "fixture",
      generalization: "user",
    },
  };
  const m = {
    format: "coachsim-predictions-1",
    model: "regression_vemg2pose",
    checkpointSha256: MODEL_HASHES.regression_vemg2pose,
    mode: "regression-emg-only",
    upstreamCommit: recording.upstreamCommit,
    sourceSha256: recording.sourceSha256,
    metadataSha256: recording.metadataSha256,
    metadata: recording.metadata,
    inputStart: 0,
    count,
    inputCount: 11790,
    leftContext: 1790,
    rightContext: 0,
    outputStart: 1790,
    initialReferenceIndex: null,
    units: { time: "unix-seconds", angles: "radians" },
    jointNames: JOINT_NAMES,
    license: "CC-BY-NC-SA-4.0",
    attribution: "Synthetic test fixture",
    inferenceSeconds: 0,
    software: { platform: "synthetic test" },
    configJson: "{}",
    configSha256: await sha(new TextEncoder().encode("{}")),
    binary: "predictions.bin",
    binaryBytes: count * 89,
    binarySha256: await sha(buffer),
    layout: "f64-time,f32-prediction20,u8-reference-valid; little-endian",
    firstTime: 100,
    lastTime: 100 + 9999 * 0.0005,
    ...change,
  };
  if (mutate) mutate(v);
  const files = [
    new File([JSON.stringify(m)], "prediction.json"),
    new File([buffer], "predictions.bin"),
  ];
  const source = async () => ({
    count,
    time: Float64Array.from({ length: count }, (_, i) => 100 + i * 0.0005),
    valid: new Uint8Array(count).fill(1),
  });
  return { files, recording, source };
}
test("cache preserves indexed timestamps, 20 predictions and explicit context absence", async () => {
  const f = await fixture();
  const c = await readPredictionCache(f.files, f.recording, f.source);
  assert.equal(c.at(1789), null);
  assert.equal(c.at(11790), null);
  assert.equal(c.at(1790).time, 100);
  assert.equal(c.at(1791).angles[19], 2.375);
});
test("cache rejects wrong source, mode, units, joint order and checkpoints", async () => {
  for (const change of [
    { sourceSha256: "c".repeat(64) },
    { mode: "tracking-initial-reference" },
    { units: { angles: "degrees" } },
    { jointNames: [...JOINT_NAMES].reverse() },
    { checkpointSha256: "0".repeat(64) },
    { inputCount: 10000 },
    { initialReferenceIndex: 1790 },
  ]) {
    const f = await fixture(change);
    await assert.rejects(() =>
      readPredictionCache(f.files, f.recording, f.source),
    );
  }
});
test("cache rejects corrupt binary/config and source time or validity mismatch", async () => {
  let f = await fixture({}, (v) => v.setUint8(0, 255));
  await assert.rejects(
    () => readPredictionCache(f.files, f.recording, f.source),
    /hash/,
  );
  f = await fixture({ configJson: '{"changed":true}' });
  await assert.rejects(
    () => readPredictionCache(f.files, f.recording, f.source),
    /Config hash/,
  );
  f = await fixture();
  const source = await f.source();
  source.time[50] += 0.0001;
  await assert.rejects(
    () => readPredictionCache(f.files, f.recording, async () => source),
    /differ from source/,
  );
  source.time[50] = 100 + 50 * 0.0005;
  source.valid[50] = 0;
  await assert.rejects(
    () => readPredictionCache(f.files, f.recording, async () => source),
    /differ from source/,
  );
});
test("cache rejects omitted or oversized files before allocation", async () => {
  const f = await fixture();
  await assert.rejects(
    () => readPredictionCache([f.files[0]], f.recording, f.source),
    /together/,
  );
  await assert.rejects(
    () =>
      readPredictionCache(
        [f.files[0], { name: "predictions.bin", size: 20 * 1024 * 1024 }],
        f.recording,
        f.source,
      ),
    /oversized/,
  );
});
