import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { bandSites, heatLevel } from "../src/emg/band.mjs";
import { createMetaBand } from "../src/hand/metaBand.mjs";
import { electrodeGeometry } from "../src/hand/electrodeGeometry.mjs";
import { summarizeSignals } from "../src/emg/signals.mjs";
const materials = () => ({
  sensor: new THREE.MeshStandardMaterial({ color: "#5de1c6" }),
  support: new THREE.MeshStandardMaterial(),
});
test("band IDs, ulnar seam and left reflection preserve source correspondence", () => {
  const r = bandSites(),
    l = bandSites("left");
  assert.equal(r.length, 16);
  for (let ch = 0; ch < 16; ch++) {
    assert.equal(r[ch].channel, ch);
    assert.equal(l[ch].channel, ch);
    assert.equal(l[ch].x, -r[ch].x);
    assert.equal(l[ch].z, r[ch].z);
  }
  assert.ok(r[0].x < 0 && r[15].x < 0);
  assert.ok(r[0].z < 0 && r[15].z > 0);
  assert.throws(() => bandSites("unknown"));
});
test("shared legacy contact primitive is vertex-identical to original", () => {
  const a = electrodeGeometry(),
    b = new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 16);
  for (const k of ["position", "normal", "uv"])
    assert.deepEqual(a.attributes[k].array, b.attributes[k].array);
  assert.deepEqual(a.index.array, b.index.array);
  a.dispose();
  b.dispose();
});
test("schematic has 32 sensing contacts, 16 auxiliary contacts, and correct picking on both sides", () => {
  for (const side of ["right", "left"]) {
    const band = createMetaBand(materials()),
      root = new THREE.Group();
    root.add(band.group);
    root.scale.x = side === "left" ? -1 : 1;
    root.updateMatrixWorld(true);
    assert.equal(band.pickables.length, 32);
    assert.equal(
      band.group.children.filter((o) => o.userData.metaAuxiliary).length,
      16,
    );
    for (let ch = 0; ch < 16; ch++) {
      const contact = band.pickables[ch * 2],
        p = contact.getWorldPosition(new THREE.Vector3()),
        normal = new THREE.Vector3(p.x, 0, p.z).normalize();
      const ray = new THREE.Raycaster(
        p.clone().addScaledVector(normal, 0.1),
        normal.clone().negate(),
      );
      assert.equal(
        ray.intersectObjects(band.pickables, false)[0].object.userData
          .metaChannel,
        ch,
      );
    }
  }
});
test("heat values are fixed-scale, saturate explicitly and missing is distinct from zero", () => {
  assert.equal(heatLevel(5, 10), 0.5);
  assert.equal(heatLevel(20, 10), 1);
  assert.equal(heatLevel(0, 10), 0);
  assert.equal(heatLevel(undefined, 10), null);
  assert.throws(() => heatLevel(1, 0));
  const band = createMetaBand(materials());
  band.update({ values: Array(16).fill(5), selected: 3, ceiling: 10 });
  assert.equal(band.pickables[6].scale.x, 1.22);
  assert.equal(band.pickables[4].scale.x, 1);
  band.update({ visible: false });
  assert.equal(band.group.visible, false);
});
test("band RMS is available unchanged in raw, rectified and RMS modes", () => {
  const d = {
    start: 0,
    count: 4,
    time: new Float64Array([0, 0.0005, 0.001, 0.0015]),
    emg: Float32Array.from({ length: 64 }, (_, i) => -((i % 16) + 1)),
    angles: new Float32Array(80),
    valid: new Uint8Array(4),
  };
  for (const mode of ["raw", "rectified", "rms"]) {
    const s = summarizeSignals(d, 3, { mode });
    s.channels.forEach((c, i) => {
      assert.equal(c.cursorRms, i + 1);
      assert.equal(c.cursorRaw, -i - 1);
    });
  }
});
