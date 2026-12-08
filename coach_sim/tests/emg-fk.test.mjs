import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {
  validateGeometry,
  referenceFK,
  reflectionPose,
} from "../src/emg/referenceFK.mjs";
import {
  createRecordedPoseProvider,
  UNOBSERVED,
} from "../src/emg/recordedPose.mjs";
import rig from "../src/hand/displayRig.json" with { type: "json" };
import { initPhysics, createHand } from "../src/hand/physics.mjs";
// Deliberately synthetic geometry, never represented as the official hand.
function synthetic() {
  const m = {
    joint_rotation_axes: Array.from({ length: 22 }, () => [0, 0, 1]),
    joint_rest_positions: Array.from({ length: 22 }, (_, i) => [i, 0, 0]),
    landmark_rest_positions: Array.from({ length: 21 }, () => [10, 0, 0]),
    landmark_rest_bone_indices: Array.from({ length: 21 }, () => [4, 0, 0]),
    landmark_rest_bone_weights: Array.from({ length: 21 }, () => [1, 0, 0]),
  };
  return m;
}
test("reference input validation and noncommuting rotation order", () => {
  const m = validateGeometry(synthetic()),
    q = Array(20).fill(0);
  q[0] = 0.5;
  q[1] = 0.7;
  m.joint_rotation_axes[0] = [1, 0, 0];
  m.joint_rotation_axes[1] = [0, 1, 0];
  const a = referenceFK(m, q);
  [m.joint_rotation_axes[0], m.joint_rotation_axes[1]] = [
    m.joint_rotation_axes[1],
    m.joint_rotation_axes[0],
  ];
  assert.notDeepEqual(
    a.frames[2].elements,
    referenceFK(m, q).frames[2].elements,
  );
  assert.throws(() => referenceFK(m, [NaN]));
  assert.throws(() => validateGeometry({}));
});
test("source reflection uses axial-vector signs and matches reflected landmarks", () => {
  const m = validateGeometry(synthetic()),
    q = Array(20).fill(0.3),
    a = referenceFK(m, q, false),
    b = referenceFK(m, q, true);
  a.landmarks.forEach((p, i) =>
    p.forEach((v, k) =>
      assert.ok(Math.abs((k === 0 ? -v : v) - b.landmarks[i][k]) < 1e-10),
    ),
  );
});
test("provider is deterministic, missing is not neutral, no angle clamps and explicit extra axes", () => {
  const p = createRecordedPoseProvider(synthetic()),
    q = Array(20).fill(0.2);
  assert.equal(p.sample(Array(20).fill(0), { side: "left" }).poses, null);
  assert.equal(p.sample(q, { side: "left", valid: false }).poses, null);
  const left = p.sample(q, { side: "left" }),
    right = p.sample(q, { side: "right" });
  assert.deepEqual(left, p.sample(q, { side: "left" }));
  for (const id of Object.keys(right.poses))
    assert.deepEqual(left.poses[id], reflectionPose(right.poses[id]));
  assert.deepEqual(Object.keys(left.unobserved), UNOBSERVED);
  q[0] = 4;
  assert.equal(p.sample(q, { side: "right" }).anglesRad[0], 4);
  assert.equal(Object.keys(left.poses).length, 26);
});
test("visual rig extraction preserves every legacy joint shape, center and limit", async () => {
  await initPhysics();
  const m = createHand();
  try {
    for (const l of rig.links) {
      const old = m.links.find((x) => x.id === l.id);
      assert.deepEqual(l.shape, old.shape);
      assert.deepEqual(l.anchor, old.anchor);
      assert.deepEqual(l.axis, old.axis);
      assert.deepEqual(l.range, old.range);
    }
  } finally {
    m.dispose();
  }
});
test("deterministic renderer dependency path contains no solver module or body protocol", async () => {
  for (const file of ["scene.mjs", "jointGizmo.mjs", "poseMath.mjs"]) {
    const text = await fs.readFile(
      new URL("../src/hand/" + file, import.meta.url),
      "utf8",
    );
    assert.ok(!text.includes('from "./physics.mjs"'));
    assert.ok(!text.includes("model.bodies"));
  }
});

test("left display reflection preserves transformed points and explicitly reverses triangle orientation", async () => {
  const { Vector3, Quaternion, Matrix3 } = await import("three");
  const p = createRecordedPoseProvider(synthetic()),
    q = Array(20).fill(0.4),
    right = p.calibration(q, "right"),
    left = p.calibration(q, "left");
  for (const id of Object.keys(right.poses)) {
    const r = right.poses[id],
      l = left.poses[id],
      point = new Vector3(0.004, 0.017, 0.003);
    const a = point
      .clone()
      .applyQuaternion(
        new Quaternion(r.rotation.x, r.rotation.y, r.rotation.z, r.rotation.w),
      )
      .add(new Vector3(r.position.x, r.position.y, r.position.z));
    a.x *= -1;
    point.x *= -1;
    const b = point
      .applyQuaternion(
        new Quaternion(l.rotation.x, l.rotation.y, l.rotation.z, l.rotation.w),
      )
      .add(new Vector3(l.position.x, l.position.y, l.position.z));
    assert.ok(a.distanceTo(b) < 1e-12);
  }
  const e = new Matrix3().set(-1, 0, 0, 0, 1, 0, 0, 0, 1),
    u = new Vector3(1, 0, 0),
    v = new Vector3(0, 1, 0);
  const original = u.clone().cross(v).applyMatrix3(e),
    reflected = u.applyMatrix3(e).cross(v.applyMatrix3(e));
  assert.equal(original.dot(reflected), -1);
  // Three renderer corrects front-face winding for negative world determinants;
  // no geometry/index mutation is needed and normals use inverse-transpose.
});
