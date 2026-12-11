import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { Matrix4 } from "../coach_sim/node_modules/three/build/three.module.js";
import {
  validateGeometry,
  referenceFK,
  displayRotation,
} from "../coach_sim/src/emg/referenceFK.mjs";
import { createRecordedPoseProvider } from "../coach_sim/src/emg/recordedPose.mjs";
const data = JSON.parse(await fs.readFile(process.argv[2], "utf8")),
  model = validateGeometry(data.model),
  provider = createRecordedPoseProvider(model, {
    geometryId: data.geometrySha256,
  });
let landmarkMax = 0,
  matrixMax = 0,
  distortionMax = 0,
  displayRotationProjectionMax = 0;
for (const f of data.fixtures) {
  const actual = referenceFK(model, f.angles, f.mirrored);
  actual.landmarks.forEach((p, i) =>
    p.forEach(
      (v, k) =>
        (landmarkMax = Math.max(landmarkMax, Math.abs(v - f.landmarks[i][k]))),
    ),
  );
  actual.frames.forEach((m, i) => {
    const rows = m.clone().transpose().elements;
    rows.forEach(
      (v, k) =>
        (matrixMax = Math.max(
          matrixMax,
          Math.abs(v - f.transforms[i][Math.floor(k / 4)][k % 4]),
        )),
    );
  });
  for (const t of actual.joints) {
    const q = displayRotation(t);
    const r = new Matrix4().makeRotationFromQuaternion(q);
    const basis = new Matrix4().set(
      0,
      0,
      1,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      0,
      1,
    );
    const target = basis
      .clone()
      .multiply(t)
      .multiply(basis.clone().transpose());
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10])
      displayRotationProjectionMax = Math.max(
        displayRotationProjectionMax,
        Math.abs(r.elements[i] - target.elements[i]),
      );
  }
  const display = provider.calibration(f.angles, f.mirrored ? "left" : "right");
  distortionMax = Math.max(distortionMax, ...display.displayTipDistortionMm);
  assert.deepEqual(
    display,
    provider.calibration(f.angles, f.mirrored ? "left" : "right"),
  );
}
assert.ok(landmarkMax < 1e-8);
assert.ok(matrixMax < 1e-9);
const report = {
  fixtures: data.fixtures.length,
  geometrySha256: data.geometrySha256,
  upstreamCommit: data.upstreamCommit,
  landmarkMaxAbsoluteMm: landmarkMax,
  matrixMaxAbsolute: matrixMax,
  toleranceMm: 1e-8,
  toleranceMatrix: 1e-9,
  displayTipDistortionMaxMm: distortionMax,
  displayRotationProjectionMaxAbs: displayRotationProjectionMax,
  deterministic: true,
};
await fs.writeFile(
  process.argv[3] ?? "docs/emg-hand-pose/evidence/phase04/fk-parity.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(report);
