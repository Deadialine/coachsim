import { Vector3, Quaternion, Ray } from "three";
import rig from "../hand/displayRig.json" with { type: "json" };
import { posePoint } from "../hand/poseMath.mjs";
export const MARKER_VERSION = "display-markers-1";
export const MARKER_RADIUS = 0.0015;
const link = (id) => rig.links.find((l) => l.id === id);
function site(id, segment, fraction, description) {
  const s = link(segment).shape;
  return {
    id,
    segment,
    description,
    local: {
      x: (s.offset?.x ?? 0) * 2 * fraction,
      y: (s.offset?.y !== undefined ? s.offset.y * 2 : s.length) * fraction,
      z: s.radius * 1.25 + MARKER_RADIUS,
    },
  };
}
export const MARKER_SITES = [
  ...["index", "middle", "ring", "little"].flatMap((d) => [
    site(`${d}-proximal`, `${d}_MCP`, 0.5, "Between MCP and PIP"),
    site(`${d}-middle`, `${d}_PIP`, 0.5, "Between PIP and DIP"),
    site(`${d}-nail`, `${d}_DIP`, 0.6, "Fingernail base"),
  ]),
  site("thumb-metacarpal", "thumb_CMC", 0.5, "Between CMC and MCP"),
  site("thumb-knuckle", "thumb_MCP", 0, "On MCP"),
  site("thumb-proximal", "thumb_MCP", 0.5, "Between MCP and IP"),
  site("thumb-nail", "thumb_IP", 0.6, "Thumbnail base"),
  ...[
    [-0.018, 0.025],
    [0.018, 0.025],
    [0, 0.06],
  ].map(([x, y], i) => ({
    id: `dorsal-${i + 1}`,
    segment: "deviation",
    description: "Dorsal triangle",
    local: { x, y, z: 0.017 },
  })),
];
export function markerPositions(frame) {
  if (!frame?.valid || !frame.poses) return [];
  return MARKER_SITES.map((site) => {
    const pose = frame.poses[site.segment];
    if (!pose) throw Error("Missing marker attachment " + site.segment);
    const local = { ...site.local };
    if (frame.side === "left") local.x *= -1;
    const position = posePoint(pose, local);
    const normal = new Vector3(0, 0, 1).applyQuaternion(
      new Quaternion(
        pose.rotation.x,
        pose.rotation.y,
        pose.rotation.z,
        pose.rotation.w,
      ),
    );
    return {
      ...site,
      position,
      normal: { x: normal.x, y: normal.y, z: normal.z },
    };
  });
}
const vec = (p) => new Vector3(p.x, p.y, p.z);
// Synthetic one-camera visibility: dorsal-facing hemisphere and rig-capsule blockers.
// This is not an OptiTrack calibration, triangulation or observed occlusion label.
export function rayBlocked(camera, point, capsules) {
  const origin = vec(camera),
    target = vec(point),
    distance = origin.distanceTo(target);
  if (distance < 1e-9) return false;
  const ray = new Ray(origin, target.clone().sub(origin).normalize());
  return capsules.some((c) => {
    const onRay = new Vector3(),
      onSegment = new Vector3();
    const d2 = ray.distanceSqToSegment(vec(c.a), vec(c.b), onRay, onSegment);
    const t = onRay.clone().sub(origin).dot(ray.direction);
    return t > 0 && t < distance - 0.002 && d2 < c.radius * c.radius;
  });
}
export function visibilityFor(frame, markers, azimuth = 0) {
  const a = (azimuth * Math.PI) / 180,
    camera = { x: 0.4 * Math.sin(a), y: 0.08, z: 0.4 * Math.cos(a) };
  const capsules = rig.links
    .filter((l) => l.shape.type === "capsule")
    .map((l) => {
      const p = frame.poses[l.id],
        s = l.shape;
      const end = {
        x: (s.offset?.x ?? 0) * 2,
        y: s.offset ? s.offset.y * 2 : s.length,
        z: 0,
      };
      if (frame.side === "left") end.x *= -1;
      return { a: p.position, b: posePoint(p, end), radius: s.radius };
    });
  return {
    camera,
    visible: markers.map(
      (m) =>
        vec(camera).sub(vec(m.position)).dot(vec(m.normal)) > 0 &&
        !rayBlocked(camera, m.position, capsules),
    ),
  };
}
// Deterministic preview from source rows, capped by a 1/60 s display interval.
// Scan EVERY validity row and gap before decimation, never bridge missing IK.
export function markerTrajectory(rows, provider, side, markerId) {
  if (!MARKER_SITES.some((s) => s.id === markerId))
    throw Error("Unknown marker");
  const segments = [];
  let segment = [],
    last = -Infinity,
    previous = null;
  const flush = () => {
    if (segment.length) segments.push(segment);
    segment = [];
    last = -Infinity;
  };
  for (let i = 0; i < rows.count; i++) {
    const time = rows.time[i];
    if (previous !== null && time - previous > 0.002) flush();
    previous = time;
    if (!rows.valid[i]) {
      flush();
      continue;
    }
    if (time - last < 1 / 60 && i !== rows.count - 1) continue;
    const frame = provider.sample(rows.angles.subarray(i * 20, i * 20 + 20), {
      side,
      valid: true,
      sourceTimeSec: time,
      sampleIndex: rows.start + i,
    });
    if (!frame.valid) {
      flush();
      continue;
    }
    const m = markerPositions(frame).find((m) => m.id === markerId);
    segment.push({ time, index: rows.start + i, position: m.position });
    last = time;
  }
  flush();
  return segments;
}
