import { Vector3, Quaternion } from "three";
import rig from "../hand/displayRig.json" with { type: "json" };
import {
  validateGeometry,
  referenceFK,
  displayRotation,
  reflectionPose,
  referenceDisplayPoint,
  FK_VERSION,
} from "./referenceFK.mjs";
const digits = ["thumb", "index", "middle", "ring", "little"];
const groups = digits.map((d) =>
  d === "thumb"
    ? ["opposition", "thumb_CMC", "thumb_MCP", "thumb_IP"]
    : [d + "_spread", d + "_MCP", d + "_PIP", d + "_DIP"],
);
export const UNOBSERVED = [
  "rotation",
  "flex",
  "deviation",
  "ring_CMC",
  "little_CMC",
];
export function createRecordedPoseProvider(
  geometry,
  { geometryId = "unverified-caller-geometry" } = {},
) {
  const model = validateGeometry(geometry);
  return {
    sample(
      angles,
      { side, valid = true, sampleIndex = null, sourceTimeSec = null } = {},
    ) {
      if (
        !["left", "right"].includes(side) ||
        angles.length !== 20 ||
        !Array.from(angles).every(Number.isFinite)
      )
        throw Error("Invalid reference sample");
      const missing =
        !valid || Array.from(angles).every((a) => Math.abs(a) <= 1e-8);
      if (missing)
        return {
          valid: false,
          reason: "missing-reference",
          poses: null,
          side,
          sampleIndex,
          sourceTimeSec,
        };
      return build(angles, side, sampleIndex, sourceTimeSec);
    },
    prediction(angles, { side, sampleIndex, sourceTimeSec }) {
      return {
        ...build(angles, side, sampleIndex, sourceTimeSec),
        kind: "prediction",
      };
    },
    calibration(angles, side) {
      return build(angles, side, null, null);
    },
  };
  function build(angles, side, sampleIndex, sourceTimeSec) {
    if (
      !["left", "right"].includes(side) ||
      angles.length !== 20 ||
      !Array.from(angles).every(Number.isFinite)
    )
      throw Error("Invalid calibration input");
    const fk = referenceFK(model, angles, false),
      reference = fk,
      rotations = new Map();
    groups
      .flat()
      .forEach((id, i) => rotations.set(id, displayRotation(fk.joints[i])));
    const poses = { base: structuredClone(rig.base) };
    for (const link of rig.links) {
      const parent = poses[link.parent],
        q = rotations.get(link.id) ?? new Quaternion();
      const p = new Vector3(link.anchor.x, link.anchor.y, link.anchor.z)
        .applyQuaternion(
          new Quaternion(
            ...["x", "y", "z", "w"].map((k) => parent.rotation[k]),
          ),
        )
        .add(new Vector3(...["x", "y", "z"].map((k) => parent.position[k])));
      poses[link.id] = {
        position: { x: p.x, y: p.y, z: p.z },
        rotation: { x: q.x, y: q.y, z: q.z, w: q.w },
      };
    }
    if (side === "left")
      for (const id of Object.keys(poses))
        poses[id] = reflectionPose(poses[id]);
    const tips = digits.map((d) => {
      const id = d === "thumb" ? "thumb_IP" : d + "_DIP",
        link = rig.links.find((l) => l.id === id),
        pose = poses[id];
      let tip = link.shape.offset
        ? new Vector3(link.shape.offset.x * 2, link.shape.offset.y * 2, 0)
        : new Vector3(0, link.shape.length, 0);
      if (side === "left") tip.x *= -1;
      return tip
        .applyQuaternion(
          new Quaternion(...["x", "y", "z", "w"].map((k) => pose.rotation[k])),
        )
        .add(new Vector3(...["x", "y", "z"].map((k) => pose.position[k])))
        .toArray();
    });
    const referenceTips = fk.landmarks.slice(0, 5).map((p) => {
      const v = referenceDisplayPoint(p);
      if (side === "left") v.x *= -1;
      return v.toArray();
    });
    return {
      valid: true,
      poses,
      side,
      sampleIndex,
      sourceTimeSec,
      anglesRad: Array.from(angles),
      referenceLandmarksMm: reference.landmarks,
      referenceConvention:
        "upstream-generic-canonical; independent of display side",
      unobserved: Object.fromEntries(UNOBSERVED.map((id) => [id, 0])),
      mappingVersion: FK_VERSION,
      referenceGeometryId: geometryId,
      geometryVersion: rig.version,
      displayTipDistortionMm: tips.map((p, i) =>
        Math.hypot(...p.map((v, k) => (v - referenceTips[i][k]) * 1000)),
      ),
    };
  }
}
export function recordedSceneSource(frame) {
  if (!frame.valid || !frame.poses)
    throw Error("Missing reference has no display transforms");
  return {
    mode: "recorded",
    side: frame.side,
    links: rig.links,
    baseId: "base",
    floorY: -0.295,
    pose(id) {
      const p = frame.poses[id];
      if (!p) throw Error("Missing pose " + id);
      return p;
    },
    bind(id) {
      return id === "base" ? rig.base : rig.links.find((l) => l.id === id).bind;
    },
    setFrame(next) {
      if (next.side !== frame.side)
        throw Error("Recreate scene when side changes");
      frame = next;
    },
    get frame() {
      return frame;
    },
    get valid() {
      return frame.valid;
    },
  };
}
