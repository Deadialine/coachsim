import test from "node:test";
import assert from "node:assert/strict";
import { Vector3, Quaternion } from "three";
import rig from "../src/hand/displayRig.json" with { type: "json" };
import { reflectionPose } from "../src/emg/referenceFK.mjs";
import {
  MARKER_SITES,
  markerPositions,
  markerTrajectory,
  rayBlocked,
  visibilityFor,
} from "../src/emg/opticalMarkers.mjs";
import { createOpticalMarkers } from "../src/hand/opticalMarkers.mjs";
import { findInvalidSample } from "../src/emg/invalidReference.mjs";
import {
  illustrativeTiming,
  ACQUISITION_STAGES,
} from "../src/emg/acquisitionProtocol.mjs";
function neutral() {
  return {
    valid: true,
    side: "right",
    poses: Object.fromEntries(
      rig.links.map((l) => [l.id, structuredClone(l.bind)]),
    ),
  };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
test("19 unique segment attachments follow the documented topology", () => {
  assert.equal(MARKER_SITES.length, 19);
  assert.equal(new Set(MARKER_SITES.map((m) => m.id)).size, 19);
  assert.equal(MARKER_SITES.filter((m) => m.id.startsWith("thumb")).length, 4);
  assert.equal(MARKER_SITES.filter((m) => m.id.startsWith("dorsal")).length, 3);
  for (const m of MARKER_SITES)
    assert.ok(rig.links.some((l) => l.id === m.segment));
});
test("marker transforms are rigid and equivariant; mirrored hands reflect exactly once", () => {
  const frame = neutral(),
    points = markerPositions(frame),
    left = {
      ...frame,
      side: "left",
      poses: Object.fromEntries(
        Object.entries(frame.poses).map(([id, p]) => [id, reflectionPose(p)]),
      ),
    };
  const mirror = markerPositions(left);
  points.forEach((m, i) => {
    near(m.position.x, -mirror[i].position.x);
    near(m.position.y, mirror[i].position.y);
    near(m.position.z, mirror[i].position.z);
  });
  const q = new Quaternion().setFromAxisAngle(
      new Vector3(1, 2, 3).normalize(),
      1.1,
    ),
    t = new Vector3(0.23, -0.47, 0.82);
  const transformed = {
    ...frame,
    poses: Object.fromEntries(
      Object.entries(frame.poses).map(([id, p]) => {
        const v = new Vector3(p.position.x, p.position.y, p.position.z)
            .applyQuaternion(q)
            .add(t),
          r = q
            .clone()
            .multiply(
              new Quaternion(
                p.rotation.x,
                p.rotation.y,
                p.rotation.z,
                p.rotation.w,
              ),
            );
        return [
          id,
          {
            position: { x: v.x, y: v.y, z: v.z },
            rotation: { x: r.x, y: r.y, z: r.z, w: r.w },
          },
        ];
      }),
    ),
  };
  markerPositions(transformed).forEach((m, i) => {
    const expected = new Vector3(...Object.values(points[i].position))
      .applyQuaternion(q)
      .add(t);
    for (const k of ["x", "y", "z"]) near(m.position[k], expected[k]);
  });
  assert.deepEqual(markerPositions({ ...frame, valid: false }), []);
  const changed = structuredClone(frame);
  changed.poses.index_PIP.position.x += 0.1;
  const shifted = markerPositions(changed);
  points.forEach((m, i) =>
    near(
      shifted[i].position.x - m.position.x,
      m.segment === "index_PIP" ? 0.1 : 0,
    ),
  );
});
test("synthetic visibility blocks intersecting segments but not obstacles beyond target", () => {
  const camera = { x: 0, y: 0, z: 1 },
    p = { x: 0, y: 0, z: 0 };
  const c = (z) => ({
    a: { x: -0.1, y: 0, z },
    b: { x: 0.1, y: 0, z },
    radius: 0.02,
  });
  assert.equal(rayBlocked(camera, p, [c(0.5)]), true);
  assert.equal(rayBlocked(camera, p, [c(-0.5)]), false);
  assert.equal(
    rayBlocked(camera, p, [
      { a: { x: 1, y: 0, z: 0.5 }, b: { x: 1, y: 1, z: 0.5 }, radius: 0.02 },
    ]),
    false,
  );
  const f = neutral(),
    m = markerPositions(f);
  assert.ok(visibilityFor(f, m, 0).visible.some(Boolean));
  assert.equal(visibilityFor(f, m, 180).visible.filter(Boolean).length, 0);
});
test("trajectory never bridges invalid source rows or timestamp gaps before decimation", () => {
  const rows = {
    start: 42,
    count: 7,
    time: Float64Array.from([0, 0.001, 0.002, 0.003, 0.004, 0.1, 0.101]),
    valid: Uint8Array.from([1, 1, 0, 1, 1, 1, 1]),
    angles: new Float32Array(140),
  };
  const provider = { sample: () => neutral() };
  const segments = markerTrajectory(rows, provider, "right", "index-nail");
  assert.equal(segments.length, 3);
  assert.deepEqual(
    segments.map((s) => s.map((p) => p.index)),
    [[42], [45], [47, 48]],
  );
  assert.equal(segments[2][1].time, 0.101);
  assert.deepEqual(
    markerTrajectory(
      { ...rows, valid: new Uint8Array(7) },
      provider,
      "right",
      "index-nail",
    ),
    [],
  );
  assert.throws(
    () => markerTrajectory(rows, provider, "right", "bogus"),
    /Unknown marker/,
  );
});
test("rendered markers canonicalize left coordinates once and hide missing reference", () => {
  const f = neutral();
  const left = {
    ...f,
    side: "left",
    poses: Object.fromEntries(
      Object.entries(f.poses).map(([id, p]) => [id, reflectionPose(p)]),
    ),
  };
  const marker = createOpticalMarkers();
  marker.update(
    { visible: true, positions: markerPositions(left), selected: "index-nail" },
    "left",
  );
  const right = markerPositions(f);
  marker.group.children.slice(0, 19).forEach((o, i) => {
    near(o.position.x, right[i].position.x);
    near(o.position.y, right[i].position.y);
  });
  marker.update({ visible: true, positions: [] }, "left");
  assert.equal(marker.group.visible, false);
});
test("real invalid-row search wraps and rejects unavailable examples", async () => {
  const valid = Uint8Array.from([1, 0, 1, 1, 0]);
  const adapter = {
    manifest: { samples: 5 },
    readRange: async (start, end) => ({
      start,
      count: end - start,
      valid: valid.slice(start, end),
    }),
  };
  assert.equal((await findInvalidSample(adapter, 2)).start, 4);
  assert.equal((await findInvalidSample(adapter, 5)).start, 1);
  valid.fill(1);
  await assert.rejects(() => findInvalidSample(adapter, 0), /No invalid/);
  await assert.rejects(() => findInvalidSample(adapter, -1), /Invalid search/);
});
test("timing illustration uses explicit rates and bounded synthetic delay", () => {
  const t = illustrativeTiming();
  assert.equal(t.optical.length, 7);
  near(t.optical[1], 1000 / 60);
  assert.equal(t.emg[1], 0.5);
  assert.equal(t.emg.length, 201);
  assert.equal(illustrativeTiming(9).emg[0], 9);
  assert.throws(() => illustrativeTiming(-1));
  assert.equal(ACQUISITION_STAGES.length, 7);
});
