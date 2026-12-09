import * as THREE from "three";
import { createMetaBand } from "./metaBand.mjs";
import { CAMERA_SITES } from "../emg/laboratory.mjs";

// Pure procedural assets; shared scene.mjs owns renderer creation.
export function createLaboratoryAssets() {
  const root = new THREE.Group(),
    equipment = new Map();
  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
  const blue = mat("#58788e"),
    skin = mat("#d2ad93"),
    metal = mat("#273e50"),
    teal = mat("#62d7c5");
  function group(id) {
    const g = new THREE.Group();
    g.name = id;
    g.userData.equipment = id;
    root.add(g);
    equipment.set(id, g);
    return g;
  }
  function mesh(g, geometry, material, p) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...p);
    g.add(m);
    return m;
  }
  function box(g, size, p, m = metal) {
    return mesh(g, new THREE.BoxGeometry(...size), m, p);
  }
  const participant = group("participant");
  mesh(
    participant,
    new THREE.SphereGeometry(0.105, 24, 16),
    skin,
    [0, 1.66, 0],
  );
  box(participant, [0.32, 0.48, 0.18], [0, 1.29, 0], blue);
  for (const sign of [-1, 1]) {
    mesh(participant, new THREE.CapsuleGeometry(0.065, 0.78, 8, 16), blue, [
      sign * 0.09,
      0.65,
      0,
    ]);
    box(participant, [0.12, 0.13, 0.23], [sign * 0.09, 0.065, 0.05]);
    mesh(participant, new THREE.CapsuleGeometry(0.045, 0.27, 8, 16), blue, [
      sign * 0.22,
      1.23,
      0,
    ]);
    const arm = mesh(
      participant,
      new THREE.CapsuleGeometry(0.029, 0.28, 8, 16),
      skin,
      [sign * 0.22, 1.1, 0.18],
    );
    arm.rotation.x = Math.PI / 2;
    box(participant, [0.075, 0.035, 0.12], [sign * 0.22, 1.1, 0.4], skin);
  }
  const bands = group("bands");
  for (const sign of [-1, 1]) {
    const band = createMetaBand({ support: metal, sensor: teal });
    // Canonical band axis +Y maps to forward +Z; offset puts its centre at wrist.
    band.group.rotation.x = Math.PI / 2;
    band.group.position.set(sign * 0.22, 1.1, 0.145);
    band.update({ visible: true, values: [], selected: -1, ceiling: 10 });
    if (sign < 0) band.group.scale.x = -1;
    bands.add(band.group);
  }
  const cameras = group("cameras");
  for (const site of CAMERA_SITES) {
    const camera = new THREE.Group();
    camera.name = site.id;
    camera.position.set(...site.position);
    camera.lookAt(0, 1.1, 0.25);
    box(camera, [0.14, 0.1, 0.09], [0, 0, 0]);
    const lens = mesh(
      camera,
      new THREE.CylinderGeometry(0.033, 0.033, 0.055, 20),
      teal,
      [0, 0, 0.06],
    );
    lens.rotation.x = Math.PI / 2;
    cameras.add(camera);
    mesh(
      cameras,
      new THREE.CylinderGeometry(0.013, 0.013, site.position[1], 8),
      metal,
      [site.position[0], site.position[1] / 2, site.position[2]],
    );
  }
  const volume = group("volume");
  const geometry = new THREE.BoxGeometry(1.45, 1.15, 1.3);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({
      color: "#58d7d5",
      transparent: true,
      opacity: 0.65,
    }),
  );
  edges.position.set(0, 1.25, 0.25);
  volume.add(edges);
  mesh(
    volume,
    geometry,
    mat("#44b9b2", { transparent: true, opacity: 0.035, depthWrite: false }),
    [0, 1.25, 0.25],
  );
  const display = group("display");
  box(display, [0.8, 0.45, 0.045], [0, 1.55, 1.5]);
  box(display, [0.73, 0.37, 0.01], [0, 1.55, 1.47], teal);
  box(display, [0.035, 1.3, 0.035], [0, 0.65, 1.5]);
  const workstation = group("workstation");
  box(workstation, [0.8, 0.045, 0.5], [1.35, 0.85, 0.9], blue);
  for (const x of [1.02, 1.68])
    box(workstation, [0.04, 0.85, 0.04], [x, 0.425, 0.9]);
  box(workstation, [0.43, 0.29, 0.04], [1.35, 1.08, 0.99]);
  box(workstation, [0.37, 0.23, 0.012], [1.35, 1.08, 0.96], teal);
  box(workstation, [0.16, 0.32, 0.35], [1.63, 1.02, 0.88]);
  const floor = new THREE.GridHelper(6, 24, "#416477", "#233b4c");
  root.add(floor);
  return { root, equipment };
}

export function createLaboratoryScene({
  scene,
  camera,
  renderer,
  labels,
  orbit,
  host,
  onInspect,
}) {
  const { root, equipment } = createLaboratoryAssets();
  scene.add(root);
  scene.fog = null;
  renderer.domElement.setAttribute(
    "aria-label",
    "Representative acquisition laboratory. Drag to orbit; scroll to zoom. Equipment can also be selected using the inspection controls.",
  );
  camera.near = 0.02;
  camera.far = 30;
  camera.updateProjectionMatrix();
  orbit.minDistance = 0.2;
  orbit.maxDistance = 12;
  scene.add(new THREE.HemisphereLight("#d9efff", "#344452", 3));
  const light = new THREE.DirectionalLight("#fff0db", 3);
  light.position.set(2, 5, 3);
  scene.add(light);
  const highlight = new THREE.Box3Helper(new THREE.Box3(), "#f4c46d");
  highlight.visible = false;
  scene.add(highlight);
  function view(which = "overview") {
    const positions = {
      overview: [5, 3.8, 5],
      top: [0, 7, 0.01],
      front: [0, 2, 6],
    };
    orbit.target.set(0, 1, 0.25);
    camera.position.set(...(positions[which] ?? positions.overview));
    orbit.update();
  }
  view();
  function inspect(id) {
    const g = equipment.get(id);
    if (!g) return;
    highlight.box.setFromObject(g);
    highlight.visible = true;
    onInspect?.(id);
  }
  function focus(id) {
    inspect(id);
    const g = equipment.get(id);
    if (!g) return;
    const bounds = new THREE.Box3().setFromObject(g),
      center = bounds.getCenter(new THREE.Vector3());
    const halfFov = Math.atan(
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
        Math.min(1, camera.aspect),
    );
    const radius = Math.max(
      0.35,
      (bounds.getSize(new THREE.Vector3()).length() * 0.575) /
        Math.sin(halfFov),
    );
    orbit.target.copy(center);
    camera.position
      .copy(center)
      .add(new THREE.Vector3(0.8, 0.5, 1).normalize().multiplyScalar(radius));
    orbit.update();
  }
  const ray = new THREE.Raycaster(),
    cursor = new THREE.Vector2();
  let down = null;
  const pointerDown = (e) => {
    down = [e.clientX, e.clientY];
  };
  const pointerUp = (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
      return;
    down = null;
    const r = renderer.domElement.getBoundingClientRect();
    cursor.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
    ray.setFromCamera(cursor, camera);
    // Volume intentionally omitted from ray picking so it cannot obscure equipment.
    const hits = ray.intersectObjects(
      [...equipment].filter(([id]) => id !== "volume").map(([, g]) => g),
      true,
    );
    if (hits.length) {
      let o = hits[0].object;
      while (o && !o.userData.equipment) o = o.parent;
      if (o) inspect(o.userData.equipment);
    }
  };
  renderer.domElement.addEventListener("pointerdown", pointerDown);
  renderer.domElement.addEventListener("pointerup", pointerUp);
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    labels.setSize(w, h);
  });
  resize.observe(host);
  return {
    view,
    focus,
    inspect,
    zoom(factor) {
      camera.position
        .sub(orbit.target)
        .multiplyScalar(factor)
        .add(orbit.target);
      orbit.update();
    },
    draw() {
      orbit.update();
      renderer.render(scene, camera);
    },
    dispose() {
      resize.disconnect();
      orbit.dispose();
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      const gs = new Set(),
        ms = new Set();
      scene.traverse((o) => {
        if (o.geometry) gs.add(o.geometry);
        if (o.material)
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
            ms.add(m),
          );
      });
      gs.forEach((g) => g.dispose());
      ms.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      labels.domElement.remove();
    },
  };
}
