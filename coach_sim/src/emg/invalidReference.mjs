// Find a real missing-reference row with one wrap; bounded chunk reads, cancellation via adapter.
export async function findInvalidSample(adapter, start, signal) {
  const total = adapter.manifest.samples;
  if (!Number.isInteger(start) || start < 0 || start > total)
    throw Error("Invalid search index");
  for (const [first, last] of [
    [start, total],
    [0, start],
  ])
    for (let i = first; i < last; i += 8192) {
      const rows = await adapter.readRange(i, Math.min(i + 8192, last), signal);
      const j = rows.valid.indexOf(0);
      if (j !== -1) return adapter.readRange(i + j, i + j + 1, signal);
    }
  throw Error("No invalid reference row found in this recording");
}
