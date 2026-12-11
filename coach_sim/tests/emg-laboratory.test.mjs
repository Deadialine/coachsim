import test from "node:test";
import assert from "node:assert/strict";
import { createLaboratoryAssets } from "../src/hand/laboratoryScene.mjs";
import { CAMERA_SITES, EQUIPMENT, LAB_STEPS } from "../src/emg/laboratory.mjs";
test("reconstruction has exactly 26 distinct camera sites and six inspectable equipment groups", () => {
  const { root, equipment } = createLaboratoryAssets();
  assert.equal(CAMERA_SITES.length, 26);
  assert.equal(new Set(CAMERA_SITES.map((s) => s.position.join(","))).size, 26);
  assert.deepEqual(
    [...equipment.keys()].sort(),
    EQUIPMENT.map((e) => e.id).sort(),
  );
  assert.equal(
    equipment
      .get("cameras")
      .children.filter((o) => o.name.startsWith("camera-")).length,
    26,
  );
  assert.equal(equipment.get("bands").children.length, 2);
  let pairs = 0;
  equipment.get("bands").traverse((o) => {
    if (Number.isInteger(o.userData.metaChannel)) pairs++;
  });
  assert.equal(pairs, 64);
  assert.ok(root.children.length > 6);
});
test("walkthrough resolves every equipment target and keeps unknowns visible", () => {
  for (const step of LAB_STEPS)
    assert.ok(EQUIPMENT.some((e) => e.id === step.equipment));
  for (const equipment of EQUIPMENT) {
    assert.ok(equipment.fact.length > 20);
    assert.ok(equipment.limit.length > 20);
  }
  assert.match(LAB_STEPS[2].text, /performs no calibration/);
});
