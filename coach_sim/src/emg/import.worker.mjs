import { rehearseProtocol } from "./virtualProtocol.mjs";
import { scanPostures } from "./postureResearch.mjs";
import { findInvalidSample } from "./invalidReference.mjs";
import { readSignalWindow } from "./signals.mjs";
import { openLibrary, filterRecords } from "./recording.mjs";
let library,
  adapter,
  generation = 0;
const pending = new Map();
self.onmessage = async ({ data: { id, type, args } }) => {
  if (type === "cancel") {
    pending.get(args.id)?.abort();
    return;
  }
  const controller = new AbortController();
  pending.set(id, controller);
  try {
    let result;
    if (type === "disconnect" || type === "import") {
      generation++;
      adapter?.dispose();
      adapter = null;
      library?.dispose();
      library = null;
      for (const [key, c] of pending) if (key !== id) c.abort();
    }
    const token = generation;
    if (type === "import") {
      const next = await openLibrary(args.files);
      if (token !== generation || controller.signal.aborted) {
        next.dispose();
        throw new Error("Import replaced");
      }
      library = next;
      result = {
        count: library.records.length,
        available: library.records.filter((r) => r.available).length,
      };
    } else if (type === "filter") {
      if (!library) throw new Error("Import a local converted folder first");
      const rows = filterRecords(library.records, args);
      result = { count: rows.length, rows: rows.slice(0, 100) };
    } else if (type === "open") {
      if (!library) throw new Error("Import a local converted folder first");
      generation++;
      const opening = generation;
      adapter?.dispose();
      adapter = null;
      const next = await library.open(args.id);
      if (opening !== generation) {
        next.dispose();
        throw new Error("Selection replaced");
      }
      // Verify the beginning before activation; remaining chunks validate on access.
      try {
        await next.readRange(0, 1, controller.signal);
      } catch (error) {
        next.dispose();
        throw error;
      }
      if (opening !== generation) {
        next.dispose();
        throw new Error("Selection replaced");
      }
      adapter = next;
      result = adapter.manifest;
    } else if (type === "virtualProtocol") {
      if (!adapter) throw new Error("Select an available recording first");
      result = await rehearseProtocol(
        adapter,
        args.protocol,
        controller.signal,
      );
      if (token !== generation) throw new Error("Protocol replay replaced");
    } else if (type === "postureResearch") {
      if (!adapter) throw new Error("Select an available recording first");
      result = await scanPostures(adapter, args, controller.signal);
      if (token !== generation) throw new Error("Research scan replaced");
    } else if (type === "findInvalid") {
      if (!adapter) throw new Error("Select an available recording first");
      result = await findInvalidSample(adapter, args.start, controller.signal);
      if (token !== generation) throw new Error("Read replaced");
    } else if (type === "sampleAt") {
      if (!adapter) throw new Error("Select an available recording first");
      const start = Math.min(
        adapter.manifest.samples - 1,
        await adapter.lowerBound(args.time, controller.signal),
      );
      result = await adapter.readRange(start, start + 1, controller.signal);
      if (token !== generation) throw new Error("Read replaced");
    } else if (type === "range" || type === "timeRange") {
      if (!adapter) throw new Error("Select an available recording first");
      result =
        type === "range"
          ? await adapter.readRange(args.start, args.end, controller.signal)
          : await adapter.readTimeRange(
              args.start,
              args.end,
              controller.signal,
            );
      if (token !== generation) throw new Error("Read replaced");
    } else if (type !== "disconnect") throw new Error("Unknown import action");
    if (args.signals && result?.count === 1) {
      const started = performance.now();
      result.signals = await readSignalWindow(
        adapter,
        result,
        args.signals,
        controller.signal,
      );
      result.signals.computeAndReadMs = performance.now() - started;
      result.signals.cachedBytes = adapter.cachedBytes;
      if (token !== generation || controller.signal.aborted)
        throw new Error("Signal read replaced");
    }
    const transfer = result?.time
      ? [
          result.time.buffer,
          result.emg.buffer,
          result.angles.buffer,
          result.valid.buffer,
        ]
      : [];
    self.postMessage({ id, result }, transfer);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  } finally {
    pending.delete(id);
  }
};
