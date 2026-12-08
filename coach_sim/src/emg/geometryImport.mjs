import { GEOMETRY_SHA256, validateGeometry } from "./referenceFK.mjs";
export async function readReferenceGeometry(file) {
  if (!file || file.size > 1024 * 1024 || !file.size)
    throw Error("Select the pinned generic_hand_model.json (maximum 1 MiB)");
  const bytes = await file.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== GEOMETRY_SHA256)
    throw Error(
      "Geometry SHA-256 differs from the validated upstream model. No hand loaded.",
    );
  return {
    model: validateGeometry(JSON.parse(new TextDecoder().decode(bytes))),
    hash,
  };
}
