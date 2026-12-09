// Source-preserving display analysis. All amplitudes remain raw-as-released.
export const SIGNAL_BINS = 160;
export const MAX_SIGNAL_ROWS = 32768;
export function signalOptions(o = {}) {
  const v = {
    mode: o.mode ?? "raw",
    span: o.span ?? 1,
    rms: o.rms ?? 0.1,
    channel: o.channel ?? 0,
    isolate: !!o.isolate,
    spectrum: !!o.spectrum,
  };
  if (
    !["raw", "rectified", "rms"].includes(v.mode) ||
    ![0.25, 1, 2].includes(v.span) ||
    ![0.05, 0.1, 0.25].includes(v.rms) ||
    !Number.isInteger(v.channel) ||
    v.channel < 0 ||
    v.channel > 15
  )
    throw Error("Invalid signal options");
  return v;
}
export function periodogram(time, emg, channel, end) {
  const n = 256,
    start = end - n + 1;
  if (start < 0)
    return {
      available: false,
      reason: "Need 256 preceding samples including cursor.",
    };
  const dt = (time[end] - time[start]) / (n - 1);
  if (!(dt > 0))
    return {
      available: false,
      reason: "Duplicate or non-increasing timestamps.",
    };
  let jitter = 0;
  for (let i = start + 1; i <= end; i++)
    jitter = Math.max(jitter, Math.abs((time[i] - time[i - 1]) / dt - 1));
  if (jitter > 0.01)
    return {
      available: false,
      reason:
        "Timestamp spacing exceeds 1% uniformity gate; no resampling applied.",
      jitter,
    };
  const fs = 1 / dt,
    values = [],
    frequency = [],
    power = [];
  let mean = 0,
    energy = 0;
  for (let i = start; i <= end; i++) mean += emg[i * 16 + channel] / n;
  for (let j = 0; j < n; j++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / n);
    values.push((emg[(start + j) * 16 + channel] - mean) * w);
    energy += w * w;
  }
  for (let k = 0; k <= n / 2; k++) {
    let re = 0,
      im = 0;
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * k * j) / n;
      re += values[j] * Math.cos(a);
      im -= values[j] * Math.sin(a);
    }
    frequency.push((k * fs) / n);
    power.push(
      ((re * re + im * im) / (fs * energy)) * (k === 0 || k === n / 2 ? 1 : 2),
    );
  }
  return {
    available: true,
    frequency,
    power,
    fs,
    jitter,
    startTime: time[start],
    endTime: time[end],
    samples: n,
  };
}
export function summarizeSignals(data, sampleIndex, input = {}) {
  const o = signalOptions(input),
    { time, emg, count, start } = data,
    ci = sampleIndex - start;
  if (
    count < 1 ||
    count > MAX_SIGNAL_ROWS ||
    time.length !== count ||
    emg.length !== count * 16 ||
    ci < 0 ||
    ci >= count
  )
    throw Error("Invalid signal buffer");
  const cursor = time[ci],
    from = cursor - o.span / 2,
    to = cursor + o.span / 2;
  const gaps = [];
  for (let i = 1; i < count; i++) {
    if (!Number.isFinite(time[i]) || time[i] < time[i - 1])
      throw Error("Invalid signal timestamps");
    if (time[i] - time[i - 1] > 0.002 && time[i] >= from && time[i - 1] <= to)
      gaps.push([Math.max(from, time[i - 1]), Math.min(to, time[i])]);
  }
  const channels = [];
  for (let ch = 0; ch < 16; ch++) {
    const bins = new Map();
    let sum = 0,
      left = 0,
      cursorValue = null,
      cursorRms = null;
    for (let i = 0; i < count; i++) {
      const x = emg[i * 16 + ch];
      if (!Number.isFinite(x)) throw Error("Nonfinite EMG");
      if (i && time[i] - time[i - 1] > 0.002) {
        sum = 0;
        left = i;
      }
      sum += x * x;
      while (left < i && time[left] < time[i] - o.rms) {
        sum -= emg[left * 16 + ch] ** 2;
        left++;
      }
      const value =
        o.mode === "raw"
          ? x
          : o.mode === "rectified"
            ? Math.abs(x)
            : Math.sqrt(Math.max(0, sum) / (i - left + 1));
      if (i === ci) {
        cursorValue = value;
        cursorRms = Math.sqrt(Math.max(0, sum) / (i - left + 1));
      }
      if (time[i] < from || time[i] > to) continue;
      const bin = Math.min(
        SIGNAL_BINS - 1,
        Math.floor(((time[i] - from) / o.span) * SIGNAL_BINS),
      );
      let b = bins.get(bin);
      if (!b) {
        b = [time[i], value, value, time[i]];
        bins.set(bin, b);
      }
      b[1] = Math.min(b[1], value);
      b[2] = Math.max(b[2], value);
      b[3] = time[i];
    }
    const envelope = Array.from(bins.values());
    channels.push({
      channel: ch,
      cursorRaw: emg[ci * 16 + ch],
      cursorValue,
      cursorRms,
      envelope,
      min: Math.min(...envelope.map((b) => b[1])),
      max: Math.max(...envelope.map((b) => b[2])),
    });
  }
  return {
    options: o,
    cursorIndex: sampleIndex,
    cursorTime: cursor,
    from,
    to,
    sourceStart: start,
    sourceCount: count,
    sourceBytes:
      time.byteLength +
      emg.byteLength +
      data.angles.byteLength +
      data.valid.byteLength,
    channels,
    gaps,
    spectrum: o.spectrum ? periodogram(time, emg, o.channel, ci) : null,
  };
}
export async function readSignalWindow(adapter, sample, options, signal) {
  const o = signalOptions(options),
    time = sample.time[0],
    first = adapter.manifest.chunks[0].firstTime;
  const start = await adapter.lowerBound(
    Math.max(first, time - o.span / 2 - Math.max(o.rms, 0.13)),
    signal,
  );
  const end = Math.max(
    sample.start + 1,
    await adapter.lowerBound(time + o.span / 2 + 0.000001, signal),
  );
  if (end - start > MAX_SIGNAL_ROWS)
    throw Error("Signal window exceeds 32768-row bound; reduce time span.");
  const data = await adapter.readRange(start, end, signal);
  return summarizeSignals(data, sample.start, o);
}
