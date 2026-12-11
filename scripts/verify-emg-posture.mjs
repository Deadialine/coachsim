import fs from "node:fs/promises";
import { openAsBlob } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { openLibrary } from "../coach_sim/src/emg/recording.mjs";
import {
  scanPostures,
  neighbors,
  researchCSV,
} from "../coach_sim/src/emg/postureResearch.mjs";
const [folder, fixtures, output, evidenceRoot] = process.argv.slice(2),
  evidence = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase12";
await fs.mkdir(output, { recursive: true });
await fs.mkdir(evidence, { recursive: true });
const files = await Promise.all(
  (await fs.readdir(folder))
    .filter((n) => !n.startsWith("."))
    .map(async (n) => new File([await openAsBlob(path.join(folder, n))], n)),
);
const library = await openLibrary(files),
  results = [];
for (const record of library.records.filter((r) => r.available)) {
  const adapter = await library.open(record.filename);
  for (const durationSec of [0.5, 1, 2]) {
    const report = await scanPostures(adapter, { durationSec }),
      expected = JSON.parse(
        await fs.readFile(
          path.join(fixtures, `${record.side}-${durationSec}.json`),
          "utf8",
        ),
      );
    assert.equal(report.source.sha256, expected.sourceSha256);
    assert.deepEqual(report.counts, expected.counts);
    let maxError = 0,
      compared = 0;
    function check(a, b) {
      if (typeof b === "number") {
        const error = Math.abs(a - b);
        maxError = Math.max(maxError, error);
        compared++;
        assert.ok(error <= 1e-8, `${record.side} ${a} vs ${b}`);
      } else if (b && typeof b === "object") {
        for (const k of Object.keys(b)) check(a[k], b[k]);
      } else assert.equal(a, b);
    }
    check(report.windows, expected.windows);
    const searches = [];
    for (const direction of ["pose", "emg"])
      for (const pool of ["all", "stationary", "dynamic"]) {
        if (!report.windows.length) continue;
        const actual = neighbors(report, {
          queryStart: report.windows[0].start,
          direction,
          pool,
        });
        const q = expected.windows[0];
        const wanted = expected.windows
          .filter(
            (w) =>
              w.start !== q.start &&
              (pool === "all" || w.stationary === (pool === "stationary")) &&
              (w.endTime + 1 <= q.startTime || q.endTime + 1 <= w.startTime),
          )
          .map((w) => ({
            start: w.start,
            distance: Math.sqrt(
              (direction === "pose" ? w.meanDeg : w.emg.rms).reduce(
                (s, v, i) =>
                  s +
                  (v - (direction === "pose" ? q.meanDeg : q.emg.rms)[i]) ** 2,
                0,
              ) / (direction === "pose" ? 20 : 16),
            ),
          }))
          .sort((a, b) => a.distance - b.distance || a.start - b.start);
        assert.deepEqual(
          actual.pairs.map((p) => p.candidateStart),
          wanted.slice(0, 5).map((w) => w.start),
        );
        assert.equal(actual.eligibleCandidates, wanted.length);
        searches.push(actual);
      }
    await fs.writeFile(
      path.join(output, `${record.side}-${durationSec}.json`),
      JSON.stringify({ ...report, searches }, null, 2),
    );
    await fs.writeFile(
      path.join(output, `${record.side}-${durationSec}.csv`),
      researchCSV(report),
    );
    results.push({
      side: record.side,
      sourceSha256: report.source.sha256,
      metadata: report.source.metadata,
      durationSec,
      counts: report.counts,
      sensitivity: report.sensitivity,
      maxAbsoluteDifference: maxError,
      numericComparisons: compared,
      nearestSearches: searches,
    });
  }
  adapter.dispose();
}
library.dispose();
await fs.writeFile(
  path.join(evidence, "posture-parity.json"),
  JSON.stringify({ tolerance: 1e-8, results }, null, 2) + "\n",
);
console.log(
  JSON.stringify(results.map(({ nearestSearches, ...rest }) => rest)),
);
