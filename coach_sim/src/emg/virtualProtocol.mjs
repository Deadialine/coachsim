export const PROTOCOL_FORMAT = "coachsim-virtual-protocol-1";
export function validateProtocol(p) {
  if (
    p?.format !== PROTOCOL_FORMAT ||
    p.kind !== "synthetic-plan" ||
    !Array.isArray(p.targets) ||
    p.targets.length < 1 ||
    p.targets.length > 12
  )
    throw Error("Expected 1-12 synthetic protocol targets");
  for (const t of p.targets) {
    if (
      typeof t.label !== "string" ||
      !t.label.trim() ||
      t.label.length > 80 ||
      !Array.isArray(t.anglesDeg) ||
      t.anglesDeg.length !== 20 ||
      !t.anglesDeg.every((x) => Number.isFinite(x) && Math.abs(x) <= 180)
    )
      throw Error("Invalid target label or 20 angles");
    for (const [key, lo, hi] of [
      ["toleranceDeg", 0.1, 90],
      ["holdSec", 0.1, 10],
      ["restSec", 0, 60],
    ])
      if (!Number.isFinite(t[key]) || t[key] < lo || t[key] > hi)
        throw Error("Invalid protocol " + key);
    if (
      !Number.isInteger(t.repeats) ||
      t.repeats < 1 ||
      t.repeats > 20 ||
      typeof t.load !== "string" ||
      t.load.length > 200
    )
      throw Error("Invalid repeats/load metadata");
  }
  return structuredClone(p);
}
export function createProtocolGate(input) {
  const protocol = validateProtocol(input),
    trials = protocol.targets.flatMap((t, target) =>
      Array.from({ length: t.repeats }, (_, repeat) => ({
        target,
        repeat,
        ...t,
      })),
    ),
    events = [],
    accepted = [];
  let trial = 0,
    held = null,
    previous = null,
    restUntil = null,
    armed = false,
    processed = 0,
    invalidRows = 0,
    outsideRows = 0;
  const log = (type, s, extra = {}) => {
    if (events.length >= 10000) throw Error("Protocol event limit exceeded");
    events.push({ type, index: s.index, time: s.time, trial, ...extra });
  };
  return {
    arm(value) {
      armed = !!value;
      if (!armed) held = null;
    },
    push(s) {
      if (
        !Number.isSafeInteger(s.index) ||
        s.index < 0 ||
        !Number.isFinite(s.time) ||
        !Array.isArray(s.anglesRad) ||
        s.anglesRad.length !== 20 ||
        !s.anglesRad.every(Number.isFinite) ||
        typeof s.valid !== "boolean" ||
        (previous && (s.time <= previous.time || s.index <= previous.index))
      )
        throw Error("Invalid protocol source sample");
      const gap =
        previous &&
        (s.time - previous.time > 0.002 || s.index !== previous.index + 1);
      previous = { index: s.index, time: s.time };
      processed++;
      if (!armed || trial >= trials.length) {
        held = null;
        return;
      }
      if (gap && held) {
        log("hold-reset", s, { reason: "source-gap" });
        held = null;
      }
      if (restUntil !== null) {
        if (s.time < restUntil) return;
        restUntil = null;
        log("rest-ended", s);
      }
      const t = trials[trial],
        error = Math.max(
          ...s.anglesRad.map((a, j) =>
            Math.abs((a * 180) / Math.PI - t.anglesDeg[j]),
          ),
        );
      if (!s.valid || error > t.toleranceDeg) {
        if (!s.valid) invalidRows++;
        else outsideRows++;
        if (held)
          log("hold-reset", s, {
            reason: !s.valid ? "missing-reference" : "outside-tolerance",
          });
        held = null;
        return;
      }
      if (!held) {
        held = { index: s.index, time: s.time };
        log("hold-start", s);
      }
      if (s.time - held.time >= t.holdSec) {
        accepted.push({
          trial,
          target: t.target,
          repeat: t.repeat,
          start: held.index,
          endExclusive: s.index + 1,
          startTime: held.time,
          endTime: s.time,
          heldSec: s.time - held.time,
          load: t.load,
          kind: "recorded-replay-gate",
        });
        log("hold-complete", s);
        held = null;
        trial++;
        if (trial < trials.length && t.restSec > 0) {
          restUntil = s.time + t.restSec;
          log("rest-start", s, { until: restUntil });
        }
      }
    },
    get done() {
      return trial === trials.length;
    },
    result() {
      return {
        protocol,
        sourceKind: "recorded-optical-IK-replay",
        acquisition:
          "replay annotation only; no hardware command or physiological EMG generation",
        status: trial === trials.length ? "complete" : "incomplete",
        plannedTrials: trials.length,
        completedTrials: trial,
        processedRows: processed,
        invalidGateRows: invalidRows,
        outsideToleranceRows: outsideRows,
        accepted,
        events,
      };
    },
  };
}
export async function rehearseProtocol(adapter, protocol, signal) {
  const gate = createProtocolGate(protocol),
    m = adapter.manifest;
  if (
    !Number.isSafeInteger(m.samples) ||
    m.samples < 1 ||
    m.samples > 2_000_000
  )
    throw Error("Protocol replay supports at most 2 million rows");
  gate.arm(true);
  for (let start = 0; start < m.samples && !gate.done; start += 8192) {
    signal?.throwIfAborted();
    const r = await adapter.readRange(
      start,
      Math.min(start + 8192, m.samples),
      signal,
    );
    if (
      r.start !== start ||
      r.count !== Math.min(8192, m.samples - start) ||
      r.time.length !== r.count ||
      r.valid.length !== r.count ||
      r.angles.length !== r.count * 20
    )
      throw Error("Incomplete protocol source range");
    for (let i = 0; i < r.count && !gate.done; i++) {
      if (i % 512 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        signal?.throwIfAborted();
      }
      if (![0, 1].includes(r.valid[i])) throw Error("Invalid source mask");
      gate.push({
        index: start + i,
        time: r.time[i],
        valid: !!r.valid[i],
        anglesRad: Array.from(r.angles.subarray(i * 20, i * 20 + 20)),
      });
    }
  }
  signal?.throwIfAborted();
  return {
    format: "coachsim-protocol-rehearsal-1",
    source: {
      sha256: m.sourceSha256,
      metadata: structuredClone(m.metadata),
      upstreamCommit: m.upstreamCommit,
    },
    gapSec: 0.002,
    ...gate.result(),
  };
}
