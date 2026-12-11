import test from "node:test";
import assert from "node:assert/strict";
import {
  validateProtocol,
  createProtocolGate,
  rehearseProtocol,
} from "../src/emg/virtualProtocol.mjs";
import {
  ablationPlan,
  readAblationReport,
} from "../src/emg/sensorAblation.mjs";
const plan = () => ({
  format: "coachsim-virtual-protocol-1",
  kind: "synthetic-plan",
  targets: [
    {
      label: "Test target",
      anglesDeg: Array(20).fill(0),
      toleranceDeg: 1,
      holdSec: 0.1,
      restSec: 0.2,
      repeats: 2,
      load: "synthetic test metadata",
    },
  ],
});
const sample = (i, valid = true, angle = 0) => ({
  index: i,
  time: i * 0.001,
  valid,
  anglesRad: Array(20).fill(angle),
});
test("protocol requires explicit arming and consecutive valid hold; repeats and rest use timestamps", () => {
  const gate = createProtocolGate(plan());
  for (let i = 0; i < 150; i++) gate.push(sample(i));
  assert.equal(gate.result().completedTrials, 0);
  gate.arm(true);
  for (let i = 150; i < 700 && !gate.done; i++) gate.push(sample(i));
  const r = gate.result();
  assert.equal(r.status, "complete");
  assert.equal(r.completedTrials, 2);
  assert.ok(r.accepted[0].heldSec >= 0.1);
  assert.ok(r.accepted[1].startTime - r.accepted[0].endTime >= 0.2);
  assert.equal(r.accepted[0].kind, "recorded-replay-gate");
  assert.ok(r.events.some((e) => e.type === "rest-start"));
});
test("missing data, gaps and out-of-tolerance samples reset rather than accumulate a hold", () => {
  const p = plan();
  p.targets[0].repeats = 1;
  const gate = createProtocolGate(p);
  gate.arm(true);
  for (let i = 0; i < 80; i++) gate.push(sample(i));
  gate.push(sample(80, false));
  for (let i = 81; i < 150; i++) gate.push(sample(i));
  gate.push(sample(150, true, 0.5));
  for (let i = 151; i < 200; i++) gate.push(sample(i));
  gate.push(sample(220));
  for (let i = 221; i < 310; i++) gate.push(sample(i));
  assert.equal(gate.done, false);
  for (let i = 310; i < 330 && !gate.done; i++) gate.push(sample(i));
  assert.equal(gate.done, true);
  assert.deepEqual(
    gate
      .result()
      .events.filter((e) => e.type === "hold-reset")
      .map((e) => e.reason),
    ["missing-reference", "outside-tolerance", "source-gap"],
  );
  assert.equal(gate.result().accepted[0].start, 220);
});
test("protocol validation, source monotonicity and disarm prevent false completion", () => {
  const p = plan();
  p.targets[0].anglesDeg[0] = NaN;
  assert.throws(() => validateProtocol(p));
  const gate = createProtocolGate(plan());
  gate.arm(true);
  gate.push(sample(0));
  gate.arm(false);
  for (let i = 1; i < 200; i++) gate.push(sample(i));
  assert.equal(gate.done, false);
  assert.throws(() => gate.push(sample(1)), /source/);
});
test("bounded replay remains incomplete and cancellable when no target is reached", async () => {
  const adapter = {
    manifest: {
      samples: 100,
      sourceSha256: "test",
      metadata: { side: "left" },
    },
    async readRange(start, end) {
      return {
        start,
        count: end - start,
        time: Float64Array.from(
          { length: end - start },
          (_, i) => (start + i) * 0.001,
        ),
        valid: new Uint8Array(end - start).fill(1),
        angles: new Float32Array((end - start) * 20).fill(2),
      };
    },
  };
  const r = await rehearseProtocol(adapter, plan());
  assert.equal(r.status, "incomplete");
  assert.equal(r.outsideToleranceRows, 100);
  assert.equal(r.completedTrials, 0);
  const c = new AbortController();
  c.abort();
  await assert.rejects(rehearseProtocol(adapter, plan(), c.signal), {
    name: "AbortError",
  });
});
test("ablation plans preserve a paired baseline, validate subset and perturbations; malformed reports rejected", async () => {
  const p = ablationPlan([4, 0], 1, -1, 42);
  assert.deepEqual(p.conditions[1].channels, [0, 4]);
  assert.equal(p.conditions[0].channels.length, 16);
  assert.throws(() => ablationPlan([1, 1], 0, 0, 1));
  assert.throws(() => ablationPlan([16], 0, 0, 1));
  assert.throws(() => ablationPlan([], NaN, 0, 1));
  assert.throws(() => ablationPlan([], 0, 16, 1));
  await assert.rejects(
    readAblationReport(new File(["{}"], "bad.json"), {}),
    /provenance/,
  );
});
