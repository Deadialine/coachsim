import { MODEL_HASHES } from "./predictionCache.mjs";
export function ablationPlan(channels, noiseStd, shift, seed) {
  if (
    !Array.isArray(channels) ||
    channels.some((c) => !Number.isInteger(c) || c < 0 || c > 15) ||
    new Set(channels).size !== channels.length ||
    !Number.isFinite(noiseStd) ||
    noiseStd < 0 ||
    noiseStd > 100 ||
    !Number.isInteger(shift) ||
    Math.abs(shift) > 15 ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed >= 2 ** 32
  )
    throw Error("Invalid ablation configuration");
  return {
    format: "coachsim-ablation-plan-1",
    seed,
    conditions: [
      {
        id: "baseline",
        channels: Array.from({ length: 16 }, (_, i) => i),
        noiseStd: 0,
        shift: 0,
      },
      {
        id: "custom",
        channels: [...channels].sort((a, b) => a - b),
        noiseStd,
        shift,
      },
    ],
  };
}
export async function readAblationReport(file, recording) {
  if (!file || file.size < 1 || file.size > 4 * 1024 * 1024)
    throw Error("Select ablation-results.json, maximum 4 MiB");
  const r = JSON.parse(await file.text()),
    sha = /^[a-f0-9]{64}$/;
  if (
    r.format !== "coachsim-ablation-results-1" ||
    r.upstreamCommit !== recording.upstreamCommit ||
    r.metadataSha256 !== recording.metadataSha256 ||
    !sha.test(r.runnerSha256) ||
    !Array.isArray(r.results) ||
    r.results.length > 192 ||
    r.retraining?.status !== "not-run"
  )
    throw Error("Unsupported ablation report provenance");
  const rows = r.results.filter(
    (x) => x.sourceSha256 === recording.sourceSha256,
  );
  if (!rows.length) throw Error("No results for this source recording");
  for (const x of rows) {
    if (
      x.checkpointSha256 !== MODEL_HASHES[x.model] ||
      !Object.hasOwn(MODEL_HASHES, x.model) ||
      !sha.test(x.configSha256) ||
      !sha.test(x.predictionSha256) ||
      x.metadata?.filename !== recording.metadata.filename ||
      x.metadata?.split !== recording.metadata.split ||
      x.metadata?.side !== recording.metadata.side ||
      !["val", "test"].includes(x.metadata.split) ||
      !Number.isSafeInteger(x.validRows) ||
      x.validRows < 1 ||
      x.validRows > x.outputCount ||
      x.outputCount !== 10000 ||
      !Number.isSafeInteger(x.outputStart) ||
      x.outputStart < 0 ||
      x.outputStart + x.outputCount > recording.samples ||
      !["maeRad", "rmseRad", "inferenceSeconds"].every(
        (k) => Number.isFinite(x[k]) && x[k] >= 0,
      ) ||
      !["deltaMaeRad", "deltaRmseRad"].every((k) => Number.isFinite(x[k])) ||
      typeof x.condition?.id !== "string" ||
      x.condition.id.length > 60
    )
      throw Error("Invalid ablation result");
    ablationPlan(
      x.condition.channels,
      x.condition.noiseStd,
      x.condition.shift,
      x.seed,
    );
  }
  return rows;
}
