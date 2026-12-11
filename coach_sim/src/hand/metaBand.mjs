import * as THREE from "three";
import { electrodeGeometry } from "./electrodeGeometry.mjs";
import { bandSites, heatLevel, BAND_GAP } from "../emg/band.mjs";
export function createMetaBand(materials) {
  const group = new THREE.Group(),
    pickables = [],
    pairs = [];
  group.name = "Meta sEMG-RD schematic";
  const curve = new THREE.CatmullRomCurve3(
    Array.from({ length: 65 }, (_, i) => {
      const a = Math.PI + BAND_GAP / 2 + (i * (2 * Math.PI - BAND_GAP)) / 64;
      return new THREE.Vector3(0.032 * Math.cos(a), 0.205, 0.032 * Math.sin(a));
    }),
  );
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 64, 0.003, 8, false),
    materials.support,
  );
  group.add(ribbon);
  const auxMaterial = materials.support.clone();
  auxMaterial.color.set("#8b98a4");
  for (const site of bandSites()) {
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.028, 0.004),
      materials.support,
    );
    pod.position.set(
      (site.x / 0.034) * 0.031,
      site.y,
      (site.z / 0.034) * 0.031,
    );
    pod.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(site.x, 0, site.z).normalize(),
    );
    group.add(pod);
    const material = materials.sensor.clone(),
      contacts = [];
    for (const dy of [-0.01, 0.01]) {
      const contact = new THREE.Mesh(electrodeGeometry(0.00325), material);
      contact.position.set(site.x, site.y + dy, site.z);
      contact.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(site.x, 0, site.z).normalize(),
      );
      contact.userData.metaChannel = site.channel;
      group.add(contact);
      contacts.push(contact);
      pickables.push(contact);
    }
    const aux = new THREE.Mesh(electrodeGeometry(0.0025), auxMaterial);
    aux.position.set(site.x, site.y, site.z);
    aux.quaternion.copy(contacts[0].quaternion);
    aux.userData.metaAuxiliary = true;
    group.add(aux);
    pairs.push({ material, contacts });
  }
  return {
    group,
    pickables,
    update({ values, selected = 0, ceiling = 10, visible = true } = {}) {
      group.visible = visible;
      pairs.forEach(({ material, contacts }, ch) => {
        const level = heatLevel(values?.[ch], ceiling);
        material.color.set(level === null ? "#777f87" : "#b39a55");
        if (level !== null)
          material.color.lerp(new THREE.Color("#f35c42"), level);
        material.emissive.set(ch === selected ? "#365f78" : "#17130a");
        contacts.forEach((o) => o.scale.setScalar(ch === selected ? 1.22 : 1));
      });
    },
  };
}
