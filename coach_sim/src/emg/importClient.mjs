export function createImportClient() {
  const worker = new Worker(new URL("./import.worker.mjs", import.meta.url), {
    type: "module",
  });
  let serial = 0;
  let closed = false;
  const pending = new Map();
  worker.onmessage = ({ data }) => {
    const p = pending.get(data.id);
    if (!p) return;
    pending.delete(data.id);
    p.cleanup();
    data.error ? p.reject(new Error(data.error)) : p.resolve(data.result);
  };
  const rejectAll = (message) => {
    for (const p of pending.values()) {
      p.cleanup();
      p.reject(new Error(message));
    }
    pending.clear();
  };
  worker.onerror = worker.onmessageerror = () => {
    closed = true;
    rejectAll("Local import worker failed; disconnect and retry");
    worker.terminate();
  };
  return {
    call(type, args = {}, signal) {
      return new Promise((resolve, reject) => {
        if (closed) {
          reject(new Error("Local import disconnected"));
          return;
        }
        if (signal?.aborted) {
          reject(new DOMException("Read cancelled", "AbortError"));
          return;
        }
        const id = ++serial;
        const cancel = () => {
          pending.delete(id);
          worker.postMessage({ type: "cancel", args: { id } });
          reject(new DOMException("Read cancelled", "AbortError"));
        };
        pending.set(id, {
          resolve,
          reject,
          cleanup: () => signal?.removeEventListener("abort", cancel),
        });
        signal?.addEventListener("abort", cancel, { once: true });
        try {
          worker.postMessage({ id, type, args });
        } catch (error) {
          pending.get(id)?.cleanup();
          pending.delete(id);
          reject(error);
        }
      });
    },
    dispose() {
      closed = true;
      rejectAll("Local import disconnected");
      worker.terminate();
    },
  };
}
