// Phase 10: local bounded prediction cache. Does not render or evaluate predictions.
export const PREDICTION_FORMAT = "coachsim-predictions-1";
export const MODEL_HASHES = {
  regression_vemg2pose:
    "748b1d1ef0ce1985f6fc07225d97eebfb370243429af803b4997d28ecce2424e",
  tracking_vemg2pose:
    "629783b2b1e8bc1316190fc2a57ba95396dd0d6b59cfbb38543fc6ad8bd61ae5",
  regression_neuropose:
    "aa744e1878ace0665859f8bd072f3e451fefaa2ed12d537f51828d216118e3f4",
};
export const JOINT_NAMES = [
  "THUMB_CMC_FE",
  "THUMB_CMC_AA",
  "THUMB_MCP_FE",
  "THUMB_IP_FE",
  ...["INDEX", "MIDDLE", "RING", "PINKY"].flatMap((d) => [
    `${d}_MCP_AA`,
    `${d}_MCP_FE`,
    `${d}_PIP_FE`,
    `${d}_DIP_FE`,
  ]),
];
const SHA = /^[a-f0-9]{64}$/;
const fail = (condition, message) => {
  if (!condition) throw Error(message);
};
const hash = async (bytes) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
export async function readPredictionCache(files, recording, readRows) {
  fail(
    files.length === 2,
    "Select prediction.json and predictions.bin together",
  );
  const manifestFile = files.find((f) => f.name === "prediction.json"),
    binaryFile = files.find((f) => f.name === "predictions.bin");
  fail(
    manifestFile?.size > 0 && manifestFile.size <= 1024 * 1024,
    "Missing or oversized prediction manifest",
  );
  fail(
    binaryFile?.size > 0 && binaryFile.size <= 16 * 1024 * 1024,
    "Missing or oversized prediction binary",
  );
  const m = JSON.parse(await manifestFile.text());
  fail(m.format === PREDICTION_FORMAT, "Unsupported prediction format");
  fail(
    Object.hasOwn(MODEL_HASHES, m.model) &&
      m.checkpointSha256 === MODEL_HASHES[m.model],
    "Unknown model or checkpoint hash",
  );
  fail(
    m.upstreamCommit === recording.upstreamCommit &&
      m.sourceSha256 === recording.sourceSha256 &&
      m.metadataSha256 === recording.metadataSha256,
    "Prediction source provenance differs from recording",
  );
  for (const k of [
    "filename",
    "side",
    "split",
    "user",
    "session",
    "stage",
    "generalization",
  ])
    fail(
      m.metadata?.[k] === recording.metadata[k],
      "Prediction metadata mismatch: " + k,
    );
  fail(
    ["val", "test"].includes(m.metadata.split),
    "Only official val/test cache inspection supported",
  );
  fail(
    Number.isFinite(m.inferenceSeconds) &&
      m.inferenceSeconds >= 0 &&
      typeof m.software?.platform === "string",
    "Invalid inference timing/platform provenance",
  );
  const tracking = m.model === "tracking_vemg2pose",
    left = m.model === "regression_neuropose" ? 0 : 1790;
  fail(
    m.mode ===
      (tracking ? "tracking-initial-reference" : "regression-emg-only"),
    "Prediction initialization mode mismatch",
  );
  fail(
    Number.isSafeInteger(m.inputStart) &&
      m.inputStart >= 0 &&
      m.count === 10000 &&
      m.inputCount === 10000 + left &&
      m.leftContext === left &&
      m.rightContext === 0 &&
      m.outputStart === m.inputStart + left &&
      m.outputStart + m.count <= recording.samples,
    "Invalid prediction interval/context",
  );
  fail(
    m.initialReferenceIndex === (tracking ? m.outputStart : null),
    "Invalid initial-reference provenance",
  );
  fail(
    m.units?.time === "unix-seconds" &&
      m.units?.angles === "radians" &&
      JSON.stringify(m.jointNames) === JSON.stringify(JOINT_NAMES),
    "Invalid prediction units or joint order",
  );
  fail(
    m.license === "CC-BY-NC-SA-4.0" &&
      typeof m.attribution === "string" &&
      m.attribution.length > 0,
    "Missing prediction license/attribution",
  );
  fail(
    SHA.test(m.configSha256) &&
      typeof m.configJson === "string" &&
      m.configJson.length < 512 * 1024,
    "Invalid config provenance",
  );
  fail(
    (await hash(new TextEncoder().encode(m.configJson))) === m.configSha256,
    "Config hash mismatch",
  );
  JSON.parse(m.configJson);
  fail(
    m.binary === "predictions.bin" &&
      m.binaryBytes === m.count * 89 &&
      binaryFile.size === m.binaryBytes &&
      SHA.test(m.binarySha256),
    "Invalid prediction binary layout/length",
  );
  fail(
    m.layout === "f64-time,f32-prediction20,u8-reference-valid; little-endian",
    "Unsupported binary layout",
  );
  const buffer = await binaryFile.arrayBuffer();
  fail(
    (await hash(buffer)) === m.binarySha256,
    "Prediction binary hash mismatch",
  );
  const view = new DataView(buffer),
    time = new Float64Array(m.count),
    angles = new Float32Array(m.count * 20),
    valid = new Uint8Array(m.count);
  for (let i = 0; i < m.count; i++) {
    time[i] = view.getFloat64(i * 8, true);
    valid[i] = view.getUint8(m.count * 88 + i);
    fail(
      Number.isFinite(time[i]) &&
        (!i || time[i] > time[i - 1]) &&
        valid[i] <= 1,
      "Invalid prediction timestamp or mask",
    );
    for (let j = 0; j < 20; j++) {
      const k = i * 20 + j;
      angles[k] = view.getFloat32(m.count * 8 + k * 4, true);
      fail(Number.isFinite(angles[k]), "Nonfinite prediction");
    }
  }
  fail(
    time[0] === m.firstTime && time.at(-1) === m.lastTime,
    "Prediction time bounds mismatch",
  );
  const source = await readRows(m.outputStart, m.outputStart + m.count);
  fail(source.count === m.count, "Incomplete source verification");
  for (let i = 0; i < m.count; i++)
    fail(
      source.time[i] === time[i] && source.valid[i] === valid[i],
      "Prediction timestamps/reference mask differ from source",
    );
  fail(!tracking || valid[0] === 1, "Tracking initial reference is missing");
  return {
    manifest: m,
    at(index) {
      const i = index - m.outputStart;
      if (!Number.isInteger(i) || i < 0 || i >= m.count) return null;
      return {
        index,
        time: time[i],
        angles: Array.from(angles.subarray(i * 20, i * 20 + 20)),
        referenceValid: !!valid[i],
      };
    },
  };
}
