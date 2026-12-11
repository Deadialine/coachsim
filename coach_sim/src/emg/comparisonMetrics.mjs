import {
  referenceFK,
  validateGeometry,
  GEOMETRY_SHA256,
  FK_VERSION,
} from "./referenceFK.mjs";
import { JOINT_NAMES } from "./predictionCache.mjs";
export const METRIC_VERSION = "coachsim-comparison-1";
const fingers = ["thumb", "index", "middle", "ring", "pinky"];
const moving = Array.from({ length: 21 }, (_, i) => i).filter(
  (i) => ![8, 11, 14, 17].includes(i),
);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const average = (sum, n) => (n ? sum / n : null);

// One bounded cache window, no interpolated/matched-by-nearest-time targets.
export async function compareCache(
  cache,
  rows,
  geometry,
  { signal, yieldControl = () => new Promise((r) => setTimeout(r, 0)) } = {},
) {
  const m = cache.manifest,
    n = m.count;
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    n > 10000 ||
    rows.start !== m.outputStart ||
    rows.count !== n ||
    rows.angles.length !== n * 20 ||
    rows.time.length !== n ||
    rows.valid.length !== n
  )
    throw Error("Incomplete comparison interval");
  if (geometry?.hash !== GEOMETRY_SHA256)
    throw Error("Verified reference geometry required for metrics");
  const model = validateGeometry(geometry.model),
    absolute = Array(20).fill(0),
    square = Array(20).fill(0);
  const derivativeSum = [0, 0, 0],
    derivativeCount = [0, 0, 0],
    history = [];
  let valid = 0,
    positionalRows = 0,
    tipSum = 0,
    landmarkSum = 0;
  const tipPerFinger = Array(5).fill(0);
  for (let i = 0; i < n; i++) {
    if (i % 256 === 0) {
      await yieldControl();
      signal?.throwIfAborted();
    }
    const p = cache.at(m.outputStart + i),
      target = Array.from(rows.angles.subarray(i * 20, i * 20 + 20));
    if (
      !p ||
      p.index !== m.outputStart + i ||
      p.time !== rows.time[i] ||
      !Number.isFinite(p.time) ||
      (i && p.time <= rows.time[i - 1]) ||
      ![0, 1].includes(rows.valid[i]) ||
      p.referenceValid !== !!rows.valid[i] ||
      p.angles.length !== 20 ||
      !p.angles.every(Number.isFinite) ||
      !target.every(Number.isFinite)
    )
      throw Error("Prediction/reference alignment or values invalid");
    history.push({ angles: p.angles, valid: !!rows.valid[i] });
    if (history.length > 4) history.shift();
    for (let order = 1; order <= 3; order++) {
      const h = history.slice(-(order + 1));
      if (h.length !== order + 1 || !h.every((x) => x.valid)) continue;
      for (let j = 0; j < 20; j++) {
        let diffs = h.map((x) => x.angles[j]);
        for (let k = 0; k < order; k++)
          diffs = diffs.slice(1).map((v, t) => v - diffs[t]);
        derivativeSum[order - 1] += Math.abs(diffs[0]) * 2000;
        derivativeCount[order - 1]++;
      }
    }
    if (!rows.valid[i]) continue;
    valid++;
    for (let j = 0; j < 20; j++) {
      const e = p.angles[j] - target[j];
      absolute[j] += Math.abs(e);
      square[j] += e * e;
    }
    // Match official stride phase BEFORE applying the missing-reference mask.
    if (i % 40 === 0) {
      const a = referenceFK(model, p.angles).landmarks,
        b = referenceFK(model, target).landmarks;
      const dist = a.map((v, j) => Math.hypot(...v.map((x, k) => x - b[j][k])));
      tipSum += mean(dist.slice(0, 5));
      landmarkSum += mean(moving.map((j) => dist[j]));
      for (let j = 0; j < 5; j++) tipPerFinger[j] += dist[j];
      positionalRows++;
    }
  }
  signal?.throwIfAborted();
  const group = (idx) =>
    average(
      idx.reduce((s, j) => s + absolute[j], 0),
      valid * idx.length,
    );
  const all = Array.from({ length: 20 }, (_, i) => i);
  const official = {
    mae: group(all),
    ...Object.fromEntries(
      fingers.map((f, k) => ["mae_" + f, group(all.slice(k * 4, k * 4 + 4))]),
    ),
    mae_proximal: group(all.filter((j) => j % 4 < 2)),
    mae_mid: group(all.filter((j) => j % 4 === 2)),
    mae_distal: group(all.filter((j) => j % 4 === 3)),
    vel: average(derivativeSum[0], derivativeCount[0]),
    acc: average(derivativeSum[1], derivativeCount[1]),
    jerk: average(derivativeSum[2], derivativeCount[2]),
    fingertip_distance: average(tipSum, positionalRows),
    landmark_distance: average(landmarkSum, positionalRows),
  };
  const perJoint = JOINT_NAMES.map((joint, j) => ({
    joint,
    maeRad: average(absolute[j], valid),
    rmseRad: valid ? Math.sqrt(square[j] / valid) : null,
  }));
  return {
    format: METRIC_VERSION,
    scope:
      "one cached validation/test window; not the full benchmark; reference is optical IK, not anatomical truth",
    prediction: structuredClone(m),
    geometry: {
      sha256: geometry.hash,
      fkVersion: FK_VERSION,
      convention: "upstream generic canonical, independent of display side",
      participantCalibrated: false,
    },
    definitions: {
      angle:
        "Unwrapped absolute angular difference in radians; all valid rows equally weighted",
      position:
        "Mean Euclidean distance in mm; stride 40 from outputStart before masking; official 17-landmark set includes static wrist/palm",
      derivatives:
        "Official prediction-only finite differences, each order multiplied by 2000; acc/jerk are not physical rad/s^2 or rad/s^3",
      mask: "Source reference-valid bit, exact timestamp equality; no gap filling",
      latency:
        "Offline forward wall time only; excludes setup/I/O/rendering; no causal or sensor-to-display latency claim",
    },
    coverage: {
      outputRows: n,
      validRows: valid,
      invalidRows: n - valid,
      validFraction: valid / n,
      positionalRows,
      positionStride: 40,
      derivativeRows: derivativeCount.map((x) => x / 20),
    },
    official,
    extra: {
      rmseRad: valid
        ? Math.sqrt(square.reduce((s, x) => s + x, 0) / (valid * 20))
        : null,
      perJoint,
      perFinger: fingers.map((finger, k) => ({
        finger,
        maeRad: official["mae_" + finger],
        rmseRad: valid
          ? Math.sqrt(
              square.slice(k * 4, k * 4 + 4).reduce((s, x) => s + x, 0) /
                (valid * 4),
            )
          : null,
        fingertipMm: average(tipPerFinger[k], positionalRows),
      })),
    },
    latency: {
      offlineForwardSeconds: m.inferenceSeconds,
      streamingSeconds: null,
    },
  };
}

export function metricsCSV(report) {
  const quote = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  const rows = [
    [
      "group",
      "metric",
      "value",
      "sourceSha256",
      "predictionSha256",
      "geometrySha256",
      "outputStart",
      "count",
      "validRows",
      "version",
    ],
  ];
  const add = (group, key, value) =>
    rows.push([
      group,
      key,
      value,
      report.prediction.sourceSha256,
      report.prediction.binarySha256,
      report.geometry.sha256,
      report.prediction.outputStart,
      report.coverage.outputRows,
      report.coverage.validRows,
      report.format,
    ]);
  for (const [key, value] of Object.entries(report.official))
    add("official-definition", key, value);
  add("extra", "rmseRad", report.extra.rmseRad);
  for (const j of report.extra.perJoint) {
    add("per-joint", j.joint + "_maeRad", j.maeRad);
    add("per-joint", j.joint + "_rmseRad", j.rmseRad);
  }
  for (const f of report.extra.perFinger)
    for (const k of ["maeRad", "rmseRad", "fingertipMm"])
      add("per-finger", f.finger + "_" + k, f[k]);
  add("timing", "offlineForwardSeconds", report.latency.offlineForwardSeconds);
  return rows.map((r) => r.map(quote).join(",")).join("\r\n") + "\r\n";
}
