// Independent Meta recording format. No legacy session, physics, network or storage imports.
export const FORMAT = "coachsim-emg-chunks-1";
export const MAX_ROWS = 32768;
const MAX_JSON = 1024 * 1024;
const SHA = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9_@.-]{1,180}$/;
const fail = (condition, message) => {
  if (!condition) throw new Error(message);
};
const integer = (x) => Number.isSafeInteger(x) && x >= 0;
const abort = (signal) => {
  if (signal?.aborted) throw new DOMException("Read cancelled", "AbortError");
};
const freeze = (x) => {
  if (x && typeof x === "object") {
    Object.values(x).forEach(freeze);
    Object.freeze(x);
  }
  return x;
};
async function json(file, limit) {
  fail(
    file && file.size > 0 && file.size <= limit,
    "Missing or oversized JSON file",
  );
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error("Invalid JSON file");
  }
}
function metadata(m) {
  fail(
    m &&
      typeof m === "object" &&
      ID.test(m.filename) &&
      !m.filename.startsWith("."),
    "Invalid recording identity",
  );
  for (const key of [
    "user",
    "session",
    "stage",
    "moving_hand",
    "generalization",
  ])
    fail(
      typeof m[key] === "string" && m[key].length <= 256,
      "Invalid metadata " + key,
    );
  fail(
    ["left", "right"].includes(m.side) &&
      ["train", "val", "test"].includes(m.split),
    "Invalid side or catalog split",
  );
  fail(
    ["True", "False"].includes(m.held_out_user) &&
      ["True", "False"].includes(m.held_out_stage),
    "Invalid held-out flags",
  );
  fail(
    Number.isFinite(Number(m.start)) &&
      Number.isFinite(Number(m.end)) &&
      Number(m.start) <= Number(m.end),
    "Invalid catalog interval",
  );
}
export async function openLibrary(files) {
  fail(files.length <= 60001, "Too many selected files");
  const map = new Map();
  for (const file of files) {
    if (file.name === ".gitignore") continue;
    fail(!map.has(file.name), "Duplicate filename: " + file.name);
    map.set(file.name, file);
  }
  const catalog = await json(map.get("catalog.json"), 16 * MAX_JSON);
  fail(
    catalog.format === FORMAT &&
      SHA.test(catalog.metadataSha256) &&
      /^[a-f0-9]{40}$/.test(catalog.upstreamCommit),
    "Unsupported catalog",
  );
  fail(
    Array.isArray(catalog.records) && catalog.records.length <= 30000,
    "Invalid catalog size",
  );
  const seen = new Set();
  const records = catalog.records.map((m) => {
    metadata(m);
    fail(!seen.has(m.filename), "Duplicate catalog identity");
    seen.add(m.filename);
    return freeze({
      ...m,
      available:
        map.has(m.filename + ".pose.json") && map.has(m.filename + ".pose.bin"),
    });
  });
  return {
    records: Object.freeze(records),
    async open(id) {
      const m = records.find((r) => r.filename === id);
      fail(
        m?.available,
        "Recording is metadata-only or missing its manifest/binary",
      );
      const manifest = await json(map.get(id + ".pose.json"), MAX_JSON);
      for (const [key, value] of Object.entries(m))
        if (key !== "available")
          fail(
            manifest.metadata?.[key] === value,
            "Catalog/recording metadata mismatch",
          );
      fail(
        manifest.metadataSha256 === catalog.metadataSha256 &&
          manifest.upstreamCommit === catalog.upstreamCommit,
        "Catalog provenance mismatch",
      );
      return new RecordingAdapter(manifest, map.get(id + ".pose.bin"));
    },
    dispose() {
      map.clear();
    },
  };
}
export function filterRecords(
  records,
  { availability = "all", side = "all", query = "" } = {},
) {
  const text = query.toLowerCase();
  return records.filter(
    (r) =>
      (availability === "all" ||
        r.available === (availability === "available")) &&
      (side === "all" || r.side === side) &&
      `${r.filename} ${r.user} ${r.session} ${r.stage} ${r.split}`
        .toLowerCase()
        .includes(text),
  );
}
export class RecordingAdapter {
  #file;
  #cache = new Map();
  #closed = false;
  #tail = Promise.resolve();
  constructor(input, file) {
    const m = structuredClone(input);
    fail(
      m.format === FORMAT &&
        m.layout ===
          "f64-time,f32-emg16,f32-angles20,u8-valid; little-endian; zero-pad-to-8",
      "Unsupported recording format/layout",
    );
    metadata(m.metadata);
    fail(
      SHA.test(m.sourceSha256) &&
        SHA.test(m.metadataSha256) &&
        SHA.test(m.converterSha256),
      "Invalid provenance hashes",
    );
    fail(
      m.units?.time === "unix-seconds" &&
        m.units?.emg === "raw-as-released" &&
        m.units?.angles === "radians",
      "Unsupported units",
    );
    fail(
      integer(m.samples) &&
        m.samples >= 2 &&
        m.samples <= 10000000 &&
        integer(m.invalidRows) &&
        m.invalidRows <= m.samples,
      "Invalid sample counts",
    );
    fail(
      file &&
        m.binary === m.metadata.filename + ".pose.bin" &&
        file.size === m.binaryBytes,
      "Missing or truncated recording binary",
    );
    fail(
      Array.isArray(m.chunks) && m.chunks.length > 0 && m.chunks.length <= 1221,
      "Invalid chunk index",
    );
    let start = 0,
      offset = 0,
      last = -Infinity;
    for (const c of m.chunks) {
      fail(
        c.start === start &&
          c.offset === offset &&
          integer(c.count) &&
          c.count > 0 &&
          c.count <= 8192 &&
          c.bytes === Math.ceil((c.count * 153) / 8) * 8 &&
          SHA.test(c.sha256),
        "Invalid chunk bounds",
      );
      fail(
        Number.isFinite(c.firstTime) &&
          Number.isFinite(c.lastTime) &&
          c.firstTime <= c.lastTime &&
          c.firstTime >= last,
        "Invalid chunk times",
      );
      start += c.count;
      offset += c.bytes;
      last = c.lastTime;
    }
    fail(
      start === m.samples && offset === file.size,
      "Chunk index does not cover recording",
    );
    fail(
      m.chunks[0].firstTime >= Number(m.metadata.start) &&
        last <= Number(m.metadata.end),
      "Chunk times outside catalog bounds",
    );
    Object.defineProperty(this, "manifest", {
      value: freeze(m),
      enumerable: true,
    });
    this.#file = file;
  }
  get cachedBytes() {
    return [...this.#cache.values()].reduce((n, b) => n + b.byteLength, 0);
  }
  dispose() {
    this.#closed = true;
    this.#cache.clear();
    this.#file = null;
  }
  async #chunk(c, signal) {
    abort(signal);
    fail(!this.#closed, "Recording is disconnected");
    if (this.#cache.has(c.start)) {
      const data = this.#cache.get(c.start);
      this.#cache.delete(c.start);
      this.#cache.set(c.start, data);
      return data;
    }
    const bytes = await this.#file
      .slice(c.offset, c.offset + c.bytes)
      .arrayBuffer();
    abort(signal);
    fail(!this.#closed, "Recording is disconnected");
    const hash = [
      ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    ]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
    fail(hash === c.sha256, "Recording chunk checksum mismatch");
    const d = new DataView(bytes),
      n = c.count;
    let last = -Infinity;
    for (let i = 0; i < n; i++) {
      const t = d.getFloat64(i * 8, true);
      fail(Number.isFinite(t) && t >= last, "Invalid sample timestamp");
      last = t;
      for (let j = 0; j < 16; j++)
        fail(
          Number.isFinite(d.getFloat32(n * 8 + (i * 16 + j) * 4, true)),
          "Nonfinite EMG",
        );
      let invalid = true;
      for (let j = 0; j < 20; j++) {
        const a = d.getFloat32(n * 72 + (i * 20 + j) * 4, true);
        fail(Number.isFinite(a), "Nonfinite angle");
        if (Math.abs(a) > 1e-8) invalid = false;
      }
      fail(
        d.getUint8(n * 152 + i) === Number(!invalid),
        "Validity mask disagrees with angles",
      );
    }
    fail(
      d.getFloat64(0, true) === c.firstTime && last === c.lastTime,
      "Timestamp index mismatch",
    );
    for (let i = n * 153; i < bytes.byteLength; i++)
      fail(d.getUint8(i) === 0, "Invalid chunk padding");
    abort(signal);
    fail(!this.#closed, "Recording is disconnected");
    while (this.#cache.size >= 2)
      this.#cache.delete(this.#cache.keys().next().value);
    this.#cache.set(c.start, bytes);
    return bytes;
  }
  // Serial execution bounds concurrent temporary buffers. Queued cancelled requests allocate nothing.
  #enqueue(fn) {
    const next = this.#tail.then(fn);
    this.#tail = next.catch(() => {});
    return next;
  }
  readRange(start, end, signal) {
    return this.#enqueue(async () => {
      abort(signal);
      fail(!this.#closed, "Recording is disconnected");
      fail(
        integer(start) &&
          integer(end) &&
          start <= end &&
          end <= this.manifest.samples &&
          end - start <= MAX_ROWS,
        "Invalid range; maximum 32768 rows",
      );
      const count = end - start,
        time = new Float64Array(count),
        emg = new Float32Array(count * 16),
        angles = new Float32Array(count * 20),
        valid = new Uint8Array(count);
      for (const c of this.manifest.chunks) {
        if (c.start >= end) break;
        if (c.start + c.count <= start) continue;
        const d = new DataView(await this.#chunk(c, signal)),
          n = c.count;
        for (
          let index = Math.max(start, c.start);
          index < Math.min(end, c.start + n);
          index++
        ) {
          const i = index - c.start,
            k = index - start;
          time[k] = d.getFloat64(i * 8, true);
          valid[k] = d.getUint8(n * 152 + i);
          for (let j = 0; j < 16; j++)
            emg[k * 16 + j] = d.getFloat32(n * 8 + (i * 16 + j) * 4, true);
          for (let j = 0; j < 20; j++)
            angles[k * 20 + j] = d.getFloat32(n * 72 + (i * 20 + j) * 4, true);
        }
      }
      abort(signal);
      return { start, count, time, emg, angles, valid };
    });
  }
  lowerBound(time, signal) {
    return this.#enqueue(async () => {
      abort(signal);
      fail(
        !this.#closed && Number.isFinite(time),
        "Invalid time or disconnected recording",
      );
      const chunks = this.manifest.chunks;
      let lo = 0,
        hi = chunks.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (chunks[mid].lastTime < time) lo = mid + 1;
        else hi = mid;
      }
      if (lo === chunks.length) return this.manifest.samples;
      const c = chunks[lo],
        d = new DataView(await this.#chunk(c, signal));
      lo = 0;
      hi = c.count;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (d.getFloat64(mid * 8, true) < time) lo = mid + 1;
        else hi = mid;
      }
      return c.start + lo;
    });
  }
  async readTimeRange(startSeconds, endSeconds, signal) {
    fail(
      Number.isFinite(startSeconds) &&
        Number.isFinite(endSeconds) &&
        startSeconds <= endSeconds,
      "Invalid time interval",
    );
    const start = await this.lowerBound(startSeconds, signal),
      end = await this.lowerBound(endSeconds, signal);
    return this.readRange(start, end, signal); // half-open absolute source timestamps; bounded, no interpolation
  }
}
