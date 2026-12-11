import ComparisonMetrics from "./ComparisonMetrics.jsx";
import React, { useEffect, useRef, useState } from "react";
import { readPredictionCache, JOINT_NAMES } from "./predictionCache.mjs";
export default function PredictionCache({
  client,
  manifest,
  sample,
  onPause,
  geometry,
  onCache,
  compare,
  onCompare,
}) {
  const [cache, setCache] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    onCache(cache);
  }, [cache, onCache]);
  const generation = useRef(0),
    request = useRef(null);
  useEffect(
    () => () => {
      generation.current++;
      request.current?.abort();
    },
    [],
  );
  async function load(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (!files.length) return;
    onPause();
    const token = ++generation.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setCache(null);
    setError("");
    setBusy(true);
    try {
      const result = await readPredictionCache(files, manifest, (start, end) =>
        client.call("range", { start, end }, controller.signal),
      );
      if (token === generation.current) setCache(result);
    } catch (e) {
      if (token === generation.current && e.name !== "AbortError")
        setError(e.message);
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  const m = cache?.manifest,
    row = sample && cache?.at(sample.start);
  return (
    <details className="emg-optical-panel">
      <summary>Official model prediction cache</summary>
      <p>
        Offline inference only. Import local prediction.json and predictions.bin
        together. Files remain on this computer. Compare model estimates with
        the recorded optical IK reference, using identical geometry and one
        clock.
      </p>
      <label>
        Local prediction cache files{" "}
        <input
          aria-label="Local prediction cache files"
          type="file"
          multiple
          accept=".json,.bin"
          onChange={load}
        />
      </label>
      {busy && (
        <p role="status">
          Verifying cache hashes, source timestamps and validity...
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {m && (
        <>
          <label>
            <input
              type="checkbox"
              aria-label="Compare hands side by side"
              checked={compare}
              disabled={!geometry}
              onChange={(e) => onCompare(e.target.checked)}
            />{" "}
            Compare hands side by side
          </label>
          <p>
            One shared camera and geometry; source timestamp synchronized.
            Sensor/marker overlays and contact picking are hidden during
            comparison. Uncheck to restore them.
          </p>
          <ComparisonMetrics
            cache={cache}
            client={client}
            geometry={geometry}
            onPause={onPause}
          />
          <p>
            <strong>{m.model}</strong> - {m.mode}
          </p>
          <p>
            {m.mode === "tracking-initial-reference"
              ? `Tracking: reference pose supplied once at source row ${m.initialReferenceIndex}. Subsequent reference poses are excluded.`
              : "Regression: EMG only; reference poses excluded from prediction inputs."}
          </p>
          <p>
            Official split: {m.metadata.split}. Independent window: input rows{" "}
            {m.inputStart} through {m.inputStart + m.inputCount - 1}; output
            rows {m.outputStart} through {m.outputStart + m.count - 1}. Context:{" "}
            {m.leftContext} left / {m.rightContext} right samples. Recurrent
            state resets per window.
          </p>
          <p>
            Official prediction upsampling uses the complete window. This is not
            a measured streaming latency or full benchmark result.
          </p>
          <p
            data-testid="prediction-cursor"
            data-index={row?.index ?? ""}
            data-time={row?.time ?? ""}
          >
            {row
              ? `Cached prediction at source row ${row.index}, timestamp ${row.time} s. Reference ${row.referenceValid ? "valid" : "missing"}; prediction remains a model estimate.`
              : "No cached prediction for the current source row (context or outside imported interval)."}
          </p>
          {row && (
            <details>
              <summary>Predicted angles (radians)</summary>
              <table>
                <thead>
                  <tr>
                    <th>Official joint</th>
                    <th>Prediction</th>
                  </tr>
                </thead>
                <tbody>
                  {JOINT_NAMES.map((joint, i) => (
                    <tr key={joint}>
                      <td>{joint}</td>
                      <td>{row.angles[i].toPrecision(7)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          <details>
            <summary>Prediction provenance</summary>
            <p style={{ overflowWrap: "anywhere" }}>
              Checkpoint SHA-256: {m.checkpointSha256}
              <br />
              Config SHA-256: {m.configSha256}
              <br />
              Source SHA-256: {m.sourceSha256}
              <br />
              Upstream: {m.upstreamCommit}
            </p>
            <p>
              Measured offline forward call: {m.inferenceSeconds} s on{" "}
              {m.software?.platform}; excludes loading and validation.{" "}
              {m.license}. {m.attribution}
            </p>
          </details>
          <button onClick={() => setCache(null)}>
            Disconnect prediction cache
          </button>
        </>
      )}
    </details>
  );
}
