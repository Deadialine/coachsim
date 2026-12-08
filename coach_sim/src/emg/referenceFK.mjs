// Independent Rodrigues/rigid-transform implementation. Geometry is caller-supplied,
// locally loaded; no upstream data, mesh, weights or numerical implementation bundled.
import { Matrix4, Vector3, Quaternion } from "three";
export const GEOMETRY_SHA256 =
  "96649ddf7d036be3357dadd7c13db325a18638c6713583fbbbdd71446ce07564";
export const FK_VERSION = "coachsim-reference-fk-1";
const I = () => new Matrix4();
const finite = (x, n) =>
  Array.isArray(x) && x.length === n && x.every(Number.isFinite);
export function validateGeometry(m) {
  for (const key of ["joint_rotation_axes", "joint_rest_positions"])
    if (
      !Array.isArray(m?.[key]) ||
      m[key].length !== 22 ||
      !m[key].every((v) => finite(v, 3))
    )
      throw Error("Invalid reference " + key);
  for (const key of [
    "landmark_rest_positions",
    "landmark_rest_bone_indices",
    "landmark_rest_bone_weights",
  ])
    if (
      !Array.isArray(m[key]) ||
      m[key].length !== 21 ||
      !m[key].every((v) => finite(v, 3))
    )
      throw Error("Invalid reference " + key);
  m.landmark_rest_bone_weights.forEach((w, i) => {
    if (
      w.some((v) => v < 0) ||
      Math.abs(w.reduce((a, b) => a + b, 0) - 1) > 1e-5
    )
      throw Error("Invalid landmark weights");
    const used = new Set();
    w.forEach((v, k) => {
      const j = m.landmark_rest_bone_indices[i][k];
      if (!Number.isInteger(j) || j < 0 || j >= 17 || (v && used.has(j)))
        throw Error("Invalid landmark indices");
      if (v) used.add(j);
    });
  });
  return structuredClone(m);
}
function jointTransform(axis, center, angle) {
  // Preserve upstream's small-angle coefficient convention (epsilon=1e-4).
  // This differs slightly from an exact SO(3) exponential below 0.01 rad.
  const [x, y, z] = axis.map((v) => v * angle),
    t = Math.sqrt(Math.max(x * x + y * y + z * z, 1e-4));
  const a = Math.sin(t) / t,
    b = (1 - Math.cos(t)) / (t * t);
  const R = new Matrix4().set(
    1 - b * (y * y + z * z),
    b * x * y - a * z,
    b * x * z + a * y,
    0,
    b * x * y + a * z,
    1 - b * (x * x + z * z),
    b * y * z - a * x,
    0,
    b * x * z - a * y,
    b * y * z + a * x,
    1 - b * (x * x + y * y),
    0,
    0,
    0,
    0,
    1,
  );
  const p = new Vector3(...center),
    rp = p.clone().applyMatrix4(R);
  R.setPosition(p.sub(rp));
  return R;
}
export function referenceFK(model, angles, mirror = false) {
  if (
    typeof mirror !== "boolean" ||
    angles.length !== 20 ||
    !Array.from(angles).every(Number.isFinite)
  )
    throw Error("Expected 20 finite radians and a boolean mirror convention");

  const point = (v) => new Vector3(mirror ? -v[0] : v[0], v[1], v[2]);
  const frames = [I(), I()],
    joints = [];
  for (let finger = 0; finger < 5; finger++) {
    let chain = I();
    for (let k = 0; k < 4; k++) {
      const j = finger * 4 + k,
        axis = model.joint_rotation_axes[j].map((v, i) =>
          mirror && i > 0 ? -v : v,
        ),
        center = point(model.joint_rest_positions[j]);
      chain = chain
        .clone()
        .multiply(jointTransform(axis, center.toArray(), angles[j]));
      joints.push(chain.clone());
      if (k > 0) frames.push(chain.clone());
    }
  }
  const landmarks = model.landmark_rest_positions.map((v, i) => {
    const p = point(v),
      sum = new Vector3();
    model.landmark_rest_bone_weights[i].forEach((w, k) => {
      if (w)
        sum.addScaledVector(
          p
            .clone()
            .applyMatrix4(frames[model.landmark_rest_bone_indices[i][k]]),
          w,
        );
    });
    return sum.toArray();
  });
  return { frames, joints, landmarks, units: "millimetres", mirrored: mirror };
}
export const reflectionPose = (p) => ({
  position: { x: -p.position.x, y: p.position.y, z: p.position.z },
  rotation: {
    x: p.rotation.x,
    y: -p.rotation.y,
    z: -p.rotation.z,
    w: p.rotation.w,
  },
});
// Source generic skeleton: +X distal, +Z toward thumb. This display basis is
// a presentation alignment, not a measured wrist/world transform.
const B = new Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
export function displayRotation(matrix) {
  const r = B.clone().multiply(matrix).multiply(B.clone().transpose());
  r.setPosition(0, 0, 0);
  return new Quaternion().setFromRotationMatrix(r).normalize();
}
export const referenceDisplayPoint = (v) =>
  new Vector3(v[2], v[0], v[1]).multiplyScalar(0.001);
