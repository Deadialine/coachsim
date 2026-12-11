import * as THREE from "three";
import { MARKER_SITES, MARKER_RADIUS } from "../emg/opticalMarkers.mjs";
export function createOpticalMarkers() {
  const group = new THREE.Group();
  group.name = "FK-derived schematic optical markers";
  const geometry = new THREE.SphereGeometry(MARKER_RADIUS, 12, 8);
  const dots = MARKER_SITES.map((s) => {
    const m = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: "#f0edc9", emissive: "#504e30" }),
    );
    m.name = s.id;
    group.add(m);
    return m;
  });
  const trail = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: "#63d9ef" }),
  );
  group.add(trail);
  const sightline = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: "#ffae78" }),
  );
  group.add(sightline);
  let previousTrajectory;
  function update(options = {}, side = "right") {
    group.visible = !!options.visible && options.positions?.length === 19;
    if (!group.visible) return;
    // The parent scene already mirrors left hands. Convert world positions back to its canonical space once.
    const v = (p) => new THREE.Vector3(side === "left" ? -p.x : p.x, p.y, p.z);
    dots.forEach((dot, i) => {
      dot.position.copy(v(options.positions[i].position));
      dot.material.color.set(
        options.visibility && !options.visibility.visible[i]
          ? "#d46b72"
          : "#f6e6a2",
      );
      dot.scale.setScalar(
        options.positions[i].id === options.selected ? 1.8 : 1,
      );
    });
    if (previousTrajectory !== options.trajectory) {
      previousTrajectory = options.trajectory;
      const points = [];
      for (const segment of options.trajectory ?? [])
        for (let i = 1; i < segment.length; i++)
          points.push(v(segment[i - 1].position), v(segment[i].position));
      trail.geometry.dispose();
      trail.geometry = new THREE.BufferGeometry().setFromPoints(points);
    }
    trail.visible = !!options.trajectory?.length;
    sightline.visible = !!options.visibility;
    if (options.visibility) {
      const m = options.positions.find((p) => p.id === options.selected);
      sightline.geometry.setFromPoints([
        v(options.visibility.camera),
        v(m.position),
      ]);
    }
  }
  return { group, update };
}
