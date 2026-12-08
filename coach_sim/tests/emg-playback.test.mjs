import test from "node:test";
import assert from "node:assert/strict";
import { RecordingClock } from "../src/emg/playback.mjs";
import { readReferenceGeometry } from "../src/emg/geometryImport.mjs";
test("recording clock uses elapsed time and preserves pause/seek, not frame count", () => {
  const c = new RecordingClock(10);
  c.play(100);
  assert.equal(c.tick(1100), 1);
  c.pause(1600);
  assert.equal(c.tick(9000), 1.5);
  c.seek(4, 9000);
  c.play(9000);
  assert.equal(c.tick(9500), 4.5);
  c.seek(2, 9500);
  assert.equal(c.tick(9500), 2);
});
test("speed transitions, endpoint, restart and loop are explicit", () => {
  const c = new RecordingClock(2);
  c.play(0);
  c.setSpeed(2, 500);
  assert.equal(c.tick(1000), 1.5);
  assert.equal(c.tick(1500), 2);
  assert.equal(c.playing, false);
  c.play(2000);
  assert.equal(c.time, 0);
  c.loop = true;
  assert.equal(c.tick(4500), 1);
  assert.equal(c.playing, true);
  assert.throws(() => c.setSpeed(-1, 4500));
  assert.throws(() => c.seek(NaN, 4500));
});
test("clock seeks are bounded and zero-duration recordings do not play", () => {
  const c = new RecordingClock(1);
  c.seek(-1, 0);
  assert.equal(c.time, 0);
  c.seek(2, 0);
  assert.equal(c.time, 1);
  const z = new RecordingClock(0);
  z.loop = true;
  z.play(0);
  assert.equal(z.tick(100), 0);
  assert.equal(z.playing, false);
  assert.throws(() => new RecordingClock(Infinity));
});
test("geometry loader rejects oversized, altered and empty files before use", async () => {
  await assert.rejects(readReferenceGeometry(new Blob([])), /Select/);
  await assert.rejects(
    readReferenceGeometry({ size: 1024 * 1024 + 1 }),
    /Select/,
  );
  await assert.rejects(readReferenceGeometry(new Blob(["{}"])), /SHA-256/);
});
