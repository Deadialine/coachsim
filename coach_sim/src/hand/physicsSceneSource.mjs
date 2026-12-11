// The only scene adapter allowed to read solver objects. Recorded mode never imports this module.
import { jointAngle } from "./physics.mjs";
export function physicsSceneSource(model) {
  const ids = new Map(model.links.map((l) => [l.body, l.id]));
  ids.set(model.bodies.base, "base");
  ids.set(model.ball, "ball");
  const bodies = new Map([...ids].map(([body, id]) => [id, body]));
  const bind = new Map(
    [...bodies].map(([id, b]) => [
      id,
      { position: { ...b.translation() }, rotation: { ...b.rotation() } },
    ]),
  );
  return {
    mode: "physics",
    side: "right",
    floorY: model.floorY,
    objectConfig: model.objectConfig,
    links: model.links.map((l) => ({ ...l, parent: ids.get(l.parent) })),
    pose: (id, interpolate = true) =>
      model.renderPose(bodies.get(id), interpolate),
    bind: (id) => bind.get(id),
    angle: (id) => jointAngle(model.links.find((l) => l.id === id)),
    contactTelemetry: () => model.contactTelemetry(),
  };
}
