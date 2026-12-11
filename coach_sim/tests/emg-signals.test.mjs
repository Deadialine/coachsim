import test from "node:test";
import assert from "node:assert/strict";
import {
  summarizeSignals,
  periodogram,
  signalOptions,
  readSignalWindow,
} from "../src/emg/signals.mjs";
function fixture(n = 512) {
  const time = Float64Array.from({ length: n }, (_, i) => i / 2000),
    emg = Float32Array.from({ length: n * 16 }, (_, i) => -((i % 16) + 1));
  return {
    start: 0,
    count: n,
    time,
    emg,
    angles: new Float32Array(n * 20),
    valid: new Uint8Array(n),
  };
}
test("all 16 source channels survive raw, rectification and trailing RMS without modifying source", () => {
  const d = fixture(),
    before = d.emg.slice();
  for (const mode of ["raw", "rectified", "rms"]) {
    const s = summarizeSignals(d, 300, { mode });
    assert.equal(s.channels.length, 16);
    for (let c = 0; c < 16; c++) {
      assert.equal(s.channels[c].cursorRaw, -c - 1);
      assert.equal(s.channels[c].cursorValue, mode === "raw" ? -c - 1 : c + 1);
      assert.ok(s.channels[c].envelope.length <= 160);
    }
  }
  assert.deepEqual(d.emg, before);
});
test("timestamp RMS uses only trailing samples, resets at gaps and includes current row", () => {
  const d = fixture(5);
  d.time.set([0, 0.001, 0.002, 0.1, 0.101]);
  d.emg.fill(0);
  [3, 4, 0, 8, 6].forEach((v, i) => (d.emg[i * 16] = v));
  assert.equal(
    summarizeSignals(d, 1, { mode: "rms", rms: 0.05 }).channels[0].cursorValue,
    Math.sqrt(12.5),
  );
  assert.equal(
    summarizeSignals(d, 3, { mode: "rms", rms: 0.05 }).channels[0].cursorValue,
    8,
  );
  assert.equal(
    summarizeSignals(d, 4, { mode: "rms", rms: 0.05 }).channels[0].cursorValue,
    Math.sqrt(50),
  );
  assert.equal(summarizeSignals(d, 4).gaps.length, 1);
});
test("min/max bins retain a single-sample impulse at full-resolution extrema", () => {
  const d = fixture(8000);
  d.emg.fill(0);
  d.emg[4000 * 16] = 1234;
  const s = summarizeSignals(d, 4000, { span: 2 });
  assert.equal(s.channels[0].max, 1234);
  assert.ok(s.channels.every((c) => c.envelope.length <= 160));
});
test("periodogram has expected sine peak and integrated power; irregular/short windows are unavailable", () => {
  const d = fixture(256);
  for (let i = 0; i < 256; i++)
    d.emg[i * 16] = Math.sin(2 * Math.PI * 125 * d.time[i]);
  const p = periodogram(d.time, d.emg, 0, 255);
  assert.equal(p.available, true);
  assert.equal(p.frequency[p.power.indexOf(Math.max(...p.power))], 125);
  assert.ok(
    Math.abs((p.power.reduce((a, b) => a + b, 0) * p.fs) / 256 - 0.5) < 1e-7,
  );
  assert.equal(periodogram(d.time, d.emg, 0, 100).available, false);
  d.time[10] += 0.0001;
  assert.equal(periodogram(d.time, d.emg, 0, 255).available, false);
});
test("signal requests reject bad options and oversized ranges before array allocation", async () => {
  assert.throws(() => signalOptions({ span: 100 }));
  assert.throws(() => signalOptions({ channel: 16 }));
  const a = {
    manifest: { chunks: [{ firstTime: 0 }] },
    lowerBound: async (t) => (t > 1 ? 40000 : 0),
    readRange: () => {
      throw Error("must not allocate");
    },
  };
  await assert.rejects(
    readSignalWindow(a, { start: 1, time: [1] }, { span: 2 }),
    /32768/,
  );
});
