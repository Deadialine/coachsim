import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import {
  compareCache,
  metricsCSV,
} from "../coach_sim/src/emg/comparisonMetrics.mjs";
import { readPredictionCache } from "../coach_sim/src/emg/predictionCache.mjs";
import { readReferenceGeometry } from "../coach_sim/src/emg/geometryImport.mjs";
const [cacheRoot, fixtures, geometryPath] = process.argv.slice(2);
const geometry = await readReferenceGeometry(
  new File([await fs.readFile(geometryPath)], "generic_hand_model.json"),
);
const evidence = [];
let max = 0;
for (const side of ["left", "right"])
  for (const model of [
    "regression_vemg2pose",
    "tracking_vemg2pose",
    "regression_neuropose",
  ]) {
    const name = `v3-${model}-${side}`,
      dir = path.join(cacheRoot, name);
    const manifestBytes = await fs.readFile(path.join(dir, "prediction.json")),
      m = JSON.parse(manifestBytes),
      b = await fs.readFile(path.join(dir, "predictions.bin"));
    const targets = await fs.readFile(
      path.join(fixtures, name + ".targets.bin"),
    );
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength),
      tv = new DataView(targets.buffer, targets.byteOffset, targets.byteLength);
    const rows = {
      start: m.outputStart,
      count: m.count,
      time: Float64Array.from({ length: m.count }, (_, i) =>
        dv.getFloat64(i * 8, true),
      ),
      valid: Uint8Array.from({ length: m.count }, (_, i) =>
        dv.getUint8(m.count * 88 + i),
      ),
      angles: Float32Array.from({ length: m.count * 20 }, (_, i) =>
        tv.getFloat32(i * 4, true),
      ),
    };
    const recording = {
      sourceSha256: m.sourceSha256,
      metadata: m.metadata,
      upstreamCommit: m.upstreamCommit,
      metadataSha256: m.metadataSha256,
      samples: m.outputStart + m.count,
    };
    const cache = await readPredictionCache(
      [
        new File([manifestBytes], "prediction.json"),
        new File([b], "predictions.bin"),
      ],
      recording,
      async () => rows,
    );
    const result = await compareCache(cache, rows, geometry, {
        yieldControl: async () => {},
      }),
      expected = JSON.parse(
        await fs.readFile(path.join(fixtures, name + ".json"), "utf8"),
      );
    let localMax = 0;
    const check = (a, b, tolerance = 1e-8) => {
      const error = Math.abs(a - b);
      localMax = Math.max(localMax, error);
      assert.ok(error <= tolerance, `${name}: ${a} vs ${b}`);
    };
    for (const [key, value] of Object.entries(expected.official))
      check(result.official[key], value);
    check(result.extra.rmseRad, expected.rmseRad);
    result.extra.perJoint.forEach((j, i) => {
      check(j.maeRad, expected.jointMAE[i]);
      check(j.rmseRad, expected.jointRMSE[i]);
    });
    result.extra.perFinger.forEach((f, i) =>
      check(f.rmseRad, expected.fingerRMSE[i]),
    );
    assert.equal(result.coverage.validRows, expected.validRows);
    assert.equal(result.coverage.positionalRows, expected.positionalRows);
    assert.equal(result.geometry.sha256, expected.geometrySha256);
    assert.ok(metricsCSV(result).includes(expected.sourceSha256));
    const output = "docs/emg-hand-pose/evidence/phase11";
    await fs.mkdir(output, { recursive: true });
    await fs.writeFile(
      path.join(output, model + "-" + side + ".json"),
      JSON.stringify(result, null, 2) + "\n",
    );
    evidence.push({
      model,
      side,
      validRows: expected.validRows,
      positionalRows: expected.positionalRows,
      maxAbsoluteDifference: localMax,
      official: result.official,
      extraRMSE: result.extra.rmseRad,
      metricsSourceSha256: expected.metricsSourceSha256,
    });
    max = Math.max(max, localMax);
  }
const report = {
  windows: evidence.length,
  maxAbsoluteDifference: max,
  tolerance: 1e-8,
  checks:
    "Actual official float64 metrics + independent NumPy joint/finger RMSE and MAE; full cached-window source masks/timestamps",
  evidence,
};
await fs.writeFile(
  "docs/emg-hand-pose/evidence/phase11/metric-parity.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
