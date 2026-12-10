import { periodogram } from "./signals.mjs";
export const RESEARCH_VERSION = "coachsim-posture-research-1";
export const DEFAULT_THRESHOLDS = {
  speedDeg: 3,
  sdDeg: 1,
  durationSec: 1,
  gapSec: 0.002,
};
const DEG = 180 / Math.PI;
export function thresholds(input = {}) {
  const o = { ...DEFAULT_THRESHOLDS, ...input };
  for (const [key, lo, hi] of [
    ["speedDeg", 0.01, 180],
    ["sdDeg", 0.01, 90],
    ["durationSec", 0.25, 5],
    ["gapSec", 0.0006, 0.02],
  ])
    if (!Number.isFinite(o[key]) || o[key] < lo || o[key] > hi)
      throw Error("Invalid threshold: " + key);
  return o;
}
export const stationary = (w, o) =>
  w.maxSpeedDeg <= o.speedDeg &&
  Math.max(...w.sdDeg) <= o.sdDeg &&
  w.durationSec >= o.durationSec;

// Greedy non-overlapping duration windows inside uninterrupted, fully valid runs.
// Raw arrays remain bounded to one window plus one adapter chunk.
export async function scanPostures(adapter, input = {}, signal) {
  const o = thresholds(input),
    m = adapter.manifest;
  if (
    !Number.isSafeInteger(m.samples) ||
    m.samples < 1 ||
    m.samples > 2_000_000
  )
    throw Error("Research scan supports at most 2 million rows per recording");
  const windows = [],
    counts = {
      rows: m.samples,
      invalidRows: 0,
      gaps: 0,
      incompleteValidRows: 0,
    },
    block = [];
  let previousTime = null;
  function discard() {
    counts.incompleteValidRows += block.length;
    block.length = 0;
  }
  for (let start = 0; start < m.samples; start += 8192) {
    signal?.throwIfAborted();
    const data = await adapter.readRange(
      start,
      Math.min(start + 8192, m.samples),
      signal,
    );
    if (
      data.start !== start ||
      data.count !== Math.min(8192, m.samples - start) ||
      data.time.length !== data.count ||
      data.valid.length !== data.count ||
      data.angles.length !== data.count * 20 ||
      data.emg.length !== data.count * 16
    )
      throw Error("Incomplete research source range");
    for (let i = 0; i < data.count; i++) {
      if (i % 512 === 0) {
        await new Promise((r) => setTimeout(r, 0));
        signal?.throwIfAborted();
      }
      const time = data.time[i],
        q = Array.from(data.angles.subarray(i * 20, i * 20 + 20)),
        emg = Array.from(data.emg.subarray(i * 16, i * 16 + 16));
      if (
        !Number.isFinite(time) ||
        (previousTime !== null && time <= previousTime) ||
        !q.every(Number.isFinite) ||
        !emg.every(Number.isFinite) ||
        ![0, 1].includes(data.valid[i])
      )
        throw Error("Invalid research source values or timestamps");
      if (previousTime !== null && time - previousTime > o.gapSec) {
        counts.gaps++;
        discard();
      }
      previousTime = time;
      if (!data.valid[i]) {
        counts.invalidRows++;
        discard();
        continue;
      }
      block.push({ index: start + i, time, q, emg });
      if (block.length > 32768)
        throw Error("Research window row limit exceeded");
      if (time - block[0].time >= o.durationSec) {
        windows.push(summarizeWindow(block));
        block.length = 0;
        if (windows.length > 2000)
          throw Error("Research window limit exceeded; increase duration");
      }
    }
  }
  discard();
  signal?.throwIfAborted();
  for (const w of windows) w.stationary = stationary(w, o);
  const sensitivity = [0.5, 1, 2].map((scale) => ({
    speedDeg: o.speedDeg * scale,
    sdDeg: o.sdDeg * scale,
    durationSec: o.durationSec,
    stationaryWindows: windows.filter((w) =>
      stationary(w, {
        ...o,
        speedDeg: o.speedDeg * scale,
        sdDeg: o.sdDeg * scale,
      }),
    ).length,
  }));
  return {
    format: RESEARCH_VERSION,
    source: {
      sha256: m.sourceSha256,
      metadata: structuredClone(m.metadata),
      upstreamCommit: m.upstreamCommit,
      metadataSha256: m.metadataSha256,
      license: m.license,
      attribution: m.attribution,
    },
    thresholds: o,
    counts: {
      ...counts,
      windows: windows.length,
      stationaryWindows: windows.filter((w) => w.stationary).length,
      dynamicWindows: windows.filter((w) => !w.stationary).length,
    },
    protocol: {
      classification: "inferred stationary windows, never controlled holds",
      windowing:
        "greedy non-overlapping duration windows; inclusive end sample; invalid/gap splits; incomplete tails discarded",
      derivative:
        "max absolute adjacent angle difference / actual timestamp delta over all 20 joints, degrees/s; interpolated labels are not independent optical observations",
      variance: "population SD per joint in degrees, all rows equally weighted",
      features:
        "sample-weighted RMS/MAV/log variance; waveform length per second; final 256-row mean/median frequency, periodic Hann, <=1% spacing jitter",
      normalization:
        "none; no fit on train, val or test; within-recording descriptive analysis, not benchmark",
      spectralScope:
        "final 256 samples of each window, not whole-window spectrum",
    },
    sensitivity,
    windows,
  };
}

export function summarizeWindow(rows) {
  const n = rows.length,
    first = rows[0],
    last = rows.at(-1),
    durationSec = last.time - first.time;
  if (n < 2 || !(durationSec > 0)) throw Error("Insufficient window");
  const meanDeg = Array(20).fill(0),
    m2 = Array(20).fill(0),
    meanEmg = Array(16).fill(0),
    emgM2 = Array(16).fill(0),
    square = Array(16).fill(0),
    absolute = Array(16).fill(0),
    wl = Array(16).fill(0);
  let maxSpeedDeg = 0;
  rows.forEach((r, i) => {
    r.q.forEach((v, j) => {
      const x = v * DEG,
        delta = x - meanDeg[j];
      meanDeg[j] += delta / (i + 1);
      m2[j] += delta * (x - meanDeg[j]);
      if (i)
        maxSpeedDeg = Math.max(
          maxSpeedDeg,
          (Math.abs(v - rows[i - 1].q[j]) * DEG) / (r.time - rows[i - 1].time),
        );
    });
    r.emg.forEach((x, j) => {
      const delta = x - meanEmg[j];
      meanEmg[j] += delta / (i + 1);
      emgM2[j] += delta * (x - meanEmg[j]);
      square[j] += x * x;
      absolute[j] += Math.abs(x);
      if (i) wl[j] += Math.abs(x - rows[i - 1].emg[j]);
    });
  });
  const tail = rows.slice(-256),
    time = Float64Array.from(tail.map((r) => r.time)),
    emg = Float32Array.from(tail.flatMap((r) => r.emg));
  const spectral = Array.from({ length: 16 }, (_, ch) => {
    const p = periodogram(time, emg, ch, tail.length - 1);
    if (!p.available) return { available: false, reason: p.reason };
    const total = p.power.reduce((s, x) => s + x, 0);
    if (total === 0)
      return { available: false, reason: "Zero centered spectral power" };
    let cumulative = 0,
      median = null;
    p.power.forEach((x, k) => {
      cumulative += x;
      if (median === null && cumulative >= total / 2) median = p.frequency[k];
    });
    return {
      available: true,
      meanHz: p.power.reduce((s, x, k) => s + x * p.frequency[k], 0) / total,
      medianHz: median,
      startTime: p.startTime,
      endTime: p.endTime,
    };
  });
  return {
    start: first.index,
    endExclusive: last.index + 1,
    startTime: first.time,
    endTime: last.time,
    rows: n,
    durationSec,
    validFraction: 1,
    meanDeg,
    sdDeg: m2.map((x) => Math.sqrt(Math.max(0, x / n))),
    maxSpeedDeg,
    emg: {
      rms: square.map((x) => Math.sqrt(x / n)),
      mav: absolute.map((x) => x / n),
      waveformLengthPerSec: wl.map((x) => x / durationSec),
      logVariance: emgM2.map((x) => Math.log(Math.max(x / n, 1e-12))),
      spectral,
    },
  };
}

export function neighbors(
  report,
  {
    queryStart,
    feature = "rms",
    guardSec = 1,
    pool = "all",
    direction = "pose",
    limit = 5,
  } = {},
) {
  if (
    !["rms", "mav", "logVariance"].includes(feature) ||
    !["pose", "emg"].includes(direction) ||
    !["all", "stationary", "dynamic"].includes(pool) ||
    !Number.isFinite(guardSec) ||
    guardSec < 0 ||
    guardSec > 60 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 20
  )
    throw Error("Invalid neighbor controls");
  const q = report.windows.find((w) => w.start === queryStart);
  if (!q) throw Error("Select a research window");
  const distance = (a, b) =>
    Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);
  const candidates = report.windows.filter(
    (w) =>
      w !== q &&
      (pool === "all" || w.stationary === (pool === "stationary")) &&
      (w.endTime + guardSec <= q.startTime ||
        q.endTime + guardSec <= w.startTime),
  );
  const pairs = candidates.map((w) => ({
    queryStart: q.start,
    candidateStart: w.start,
    queryStationary: q.stationary,
    candidateStationary: w.stationary,
    poseDistanceDeg: distance(q.meanDeg, w.meanDeg),
    emgDistance: distance(q.emg[feature], w.emg[feature]),
  }));
  pairs.sort(
    (a, b) =>
      (direction === "pose"
        ? a.poseDistanceDeg - b.poseDistanceDeg
        : a.emgDistance - b.emgDistance) || a.candidateStart - b.candidateStart,
  );
  return {
    controls: { queryStart, feature, guardSec, pool, direction, limit },
    eligibleCandidates: candidates.length,
    scope:
      "same source recording, subject, session, hand and split; no fitted normalization; proximity is not identity or causal ambiguity",
    pairs: pairs.slice(0, limit),
  };
}

export function researchCSV(report) {
  const header = [
    "sourceSha256",
    "user",
    "session",
    "side",
    "split",
    "start",
    "endExclusive",
    "startTime",
    "endTime",
    "durationSec",
    "rows",
    "stationary",
    "maxSpeedDeg",
    ...Array.from({ length: 20 }, (_, i) => "angleMeanDeg_" + i),
    ...Array.from({ length: 20 }, (_, i) => "angleSdDeg_" + i),
    ...[
      "rms",
      "mav",
      "waveformLengthPerSec",
      "logVariance",
      "meanHz",
      "medianHz",
    ].flatMap((k) => Array.from({ length: 16 }, (_, i) => k + "_" + i)),
  ];
  const rows = report.windows.map((w) => [
    report.source.sha256,
    ...["user", "session", "side", "split"].map(
      (k) => report.source.metadata[k],
    ),
    w.start,
    w.endExclusive,
    w.startTime,
    w.endTime,
    w.durationSec,
    w.rows,
    w.stationary,
    w.maxSpeedDeg,
    ...w.meanDeg,
    ...w.sdDeg,
    ...["rms", "mav", "waveformLengthPerSec", "logVariance"].flatMap(
      (k) => w.emg[k],
    ),
    ...["meanHz", "medianHz"].flatMap((k) =>
      w.emg.spectral.map((s) => (s.available ? s[k] : null)),
    ),
  ]);
  return (
    [header, ...rows]
      .map((row) =>
        row
          .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\r\n") + "\r\n"
  );
}
