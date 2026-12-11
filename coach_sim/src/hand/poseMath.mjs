import { vector } from "./frames.mjs";
export function posePoint(pose, point) {
  const p = vector(pose.rotation, point);
  return {
    x: p.x + pose.position.x,
    y: p.y + pose.position.y,
    z: p.z + pose.position.z,
  };
}
