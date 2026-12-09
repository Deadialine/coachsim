import { CylinderGeometry } from "three";
// Shared existing contact primitive; default dimensions preserve legacy graphics.
export const electrodeGeometry = (radius = 0.0045) =>
  new CylinderGeometry(radius, radius, 0.002, 16);
