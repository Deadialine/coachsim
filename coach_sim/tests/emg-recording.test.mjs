import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  RecordingAdapter,
  openLibrary,
  filterRecords,
  FORMAT,
} from "../src/emg/recording.mjs";
const hash = (x) => createHash("sha256").update(x).digest("hex");
function fixture() {
  const metadata = {
    filename: "synthetic",
    user: "fixture",
    session: "fixture",
    stage: "test",
    side: "left",
    split: "val",
    generalization: "user",
    moving_hand: "both",
    held_out_user: "True",
    held_out_stage: "False",
    start: "0",
    end: "1",
  };
  const parts = [],
    chunks = [];
  let offset = 0;
  for (let start = 0; start < 24; start += 4) {
    const n = 4,
      b = new ArrayBuffer(Math.ceil((n * 153) / 8) * 8),
      d = new DataView(b);
    for (let i = 0; i < n; i++) {
      const k = start + i;
      d.setFloat64(i * 8, k === 6 ? 5 * 0.0005 : k * 0.0005, true);
      for (let j = 0; j < 16; j++)
        d.setFloat32(n * 8 + (i * 16 + j) * 4, k + j / 16, true);
      for (let j = 0; j < 20; j++)
        d.setFloat32(
          n * 72 + (i * 20 + j) * 4,
          k === 0 ? 0 : j === 0 ? k / 8 : 0,
          true,
        );
      d.setUint8(n * 152 + i, k === 0 ? 0 : 1);
    }
    chunks.push({
      start,
      count: n,
      offset,
      bytes: b.byteLength,
      firstTime: d.getFloat64(0, true),
      lastTime: d.getFloat64(24, true),
      sha256: hash(new Uint8Array(b)),
    });
    parts.push(b);
    offset += b.byteLength;
  }
  const m = {
    format: FORMAT,
    layout:
      "f64-time,f32-emg16,f32-angles20,u8-valid; little-endian; zero-pad-to-8",
    metadata,
    sourceSha256: "a".repeat(64),
    converterSha256: "b".repeat(64),
    metadataSha256: "c".repeat(64),
    upstreamCommit: "d".repeat(40),
    samples: 24,
    invalidRows: 1,
    units: { time: "unix-seconds", emg: "raw-as-released", angles: "radians" },
    binary: "synthetic.pose.bin",
    binaryBytes: offset,
    chunks,
  };
  return { m, parts, file: new File(parts, m.binary) };
}
test("lossless cross-chunk range, half-open times and duplicate lower bound", async () => {
  const { m, file } = fixture(),
    a = new RecordingAdapter(m, file);
  const r = await a.readRange(2, 19);
  assert.equal(r.count, 17);
  assert.equal(r.emg[16 * 16 + 15], 18 + 15 / 16);
  assert.equal(r.angles[16 * 20], 18 / 8);
  assert.equal(await a.lowerBound(0.0025), 5);
  assert.equal(await a.lowerBound(2), 24);
  assert.equal(await a.lowerBound(-1), 0);
  const t = await a.readTimeRange(0.0025, 0.0035);
  assert.equal(t.start, 5);
  assert.equal(t.count, 2);
  assert.equal((await a.readRange(0, 1)).valid[0], 0);
  assert.equal((await a.readRange(24, 24)).count, 0);
  assert.ok(a.cachedBytes <= 2 * m.chunks[0].bytes);
});
test("returned arrays cannot mutate source, manifest frozen, cancelled/disconnected reads fail", async () => {
  const { m, file } = fixture(),
    a = new RecordingAdapter(m, file);
  m.metadata.side = "right";
  assert.equal(a.manifest.metadata.side, "left");
  assert.throws(() => {
    a.manifest.metadata.side = "right";
  });
  assert.throws(() => {
    a.manifest = {};
  });
  const r = await a.readRange(1, 2);
  r.emg[0] = 999;
  assert.equal((await a.readRange(1, 2)).emg[0], 1);
  const c = new AbortController();
  c.abort();
  await assert.rejects(a.readRange(0, 1, c.signal), { name: "AbortError" });
  await assert.rejects(a.readRange(-1, 2));
  await assert.rejects(a.readRange(0, 32769));
  await assert.rejects(a.readTimeRange(1, 0));
  a.dispose();
  assert.equal(a.cachedBytes, 0);
  await assert.rejects(a.readRange(0, 1));
});
test("cancel during IO releases pending result and does not cache", async () => {
  const { m, file } = fixture();
  let release;
  const delayed = {
    size: file.size,
    slice: (...args) => ({
      arrayBuffer: () =>
        new Promise((resolve) => {
          release = async () =>
            resolve(await file.slice(...args).arrayBuffer());
        }),
    }),
  };
  const a = new RecordingAdapter(m, delayed),
    c = new AbortController(),
    p = a.readRange(0, 1, c.signal);
  await new Promise((resolve) => setTimeout(resolve, 0));
  c.abort();
  await release();
  await assert.rejects(p, { name: "AbortError" });
  assert.equal(a.cachedBytes, 0);
});
test("missing, truncated, corrupt and malformed indexed files rejected", async () => {
  const { m, file, parts } = fixture();
  assert.throws(() => new RecordingAdapter(m, null));
  assert.throws(() => new RecordingAdapter(m, file.slice(1)));
  for (const mutate of [
    (x) => (x.chunks[0].count = 99999),
    (x) => (x.chunks[1].offset = 0),
    (x) => (x.chunks[1].firstTime = -1),
    (x) => (x.units.emg = "uV"),
    (x) => (x.samples = 23),
  ]) {
    const bad = structuredClone(m);
    mutate(bad);
    assert.throws(() => new RecordingAdapter(bad, file));
  }
  new Uint8Array(parts[1])[8] ^= 1;
  const a = new RecordingAdapter(m, new File(parts, m.binary));
  await assert.rejects(a.readRange(4, 5), /checksum/);
});
test("valid hash does not excuse nonfinite data, bad mask or false timestamp index", async () => {
  for (const mutate of [
    (d) => d.setFloat32(32, NaN, true),
    (d) => d.setUint8(608, 1),
    (d) => d.setFloat64(0, 0.0001, true),
  ]) {
    const { m, parts } = fixture();
    mutate(new DataView(parts[0]));
    m.chunks[0].sha256 = hash(new Uint8Array(parts[0]));
    const a = new RecordingAdapter(m, new File(parts, m.binary));
    await assert.rejects(a.readRange(0, 1));
  }
});
test("catalog import distinguishes available and metadata-only; checks identity and missing files", async () => {
  const { m, file } = fixture();
  const catalog = {
    format: FORMAT,
    metadataSha256: m.metadataSha256,
    upstreamCommit: m.upstreamCommit,
    records: [
      m.metadata,
      { ...m.metadata, filename: "missing", side: "right" },
    ],
  };
  const files = [
    new File([JSON.stringify(catalog)], "catalog.json"),
    new File([JSON.stringify(m)], "synthetic.pose.json"),
    file,
  ];
  const library = await openLibrary(files);
  assert.equal(library.records.length, 2);
  assert.equal(
    filterRecords(library.records, { availability: "available" }).length,
    1,
  );
  assert.equal(
    filterRecords(library.records, {
      availability: "metadata-only",
      side: "right",
      query: "missing",
    }).length,
    1,
  );
  await assert.rejects(library.open("missing"), /metadata-only/);
  assert.equal(
    (await (await library.open("synthetic")).readRange(1, 2)).emg[0],
    1,
  );
  await assert.rejects(openLibrary([files[0], files[0]]), /Duplicate/);
  await assert.rejects(
    openLibrary([new File(["{"], "catalog.json")]),
    /Invalid JSON/,
  );
  const bad = { ...m, metadata: { ...m.metadata, side: "right" } };
  const other = await openLibrary([
    files[0],
    new File([JSON.stringify(bad)], "synthetic.pose.json"),
    file,
  ]);
  await assert.rejects(other.open("synthetic"), /metadata mismatch/);
  library.dispose();
  await assert.rejects(library.open("synthetic"));
});
