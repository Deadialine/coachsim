// Source IDs never reorder or change sign. Angle/diameter/gap are schematic.
export const BAND_VERSION = "meta-rd-schematic-1";
export const BAND_GAP = Math.PI / 5;
export function bandSites(side = "right") {
  if (!["right", "left"].includes(side)) throw Error("Invalid band side");
  return Array.from({ length: 16 }, (_, channel) => {
    const angle =
      Math.PI + BAND_GAP / 2 + (channel * (2 * Math.PI - BAND_GAP)) / 15;
    return {
      channel,
      x: (side === "left" ? -1 : 1) * 0.034 * Math.cos(angle),
      z: 0.034 * Math.sin(angle),
      y: 0.205,
    };
  });
}
export function heatLevel(rms, ceiling) {
  if (!Number.isFinite(ceiling) || ceiling <= 0)
    throw Error("Invalid RMS heat scale");
  return Number.isFinite(rms) && rms >= 0 ? Math.min(1, rms / ceiling) : null;
}
