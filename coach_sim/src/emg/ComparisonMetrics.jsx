import React, { useEffect, useRef, useState } from "react";
import { compareCache, metricsCSV } from "./comparisonMetrics.mjs";
const number = (v) => (v === null ? "Unavailable" : v.toPrecision(7));
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function ComparisonMetrics({
  cache,
  client,
  geometry,
  onPause,
}) {
  const [report, setReport] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const request = useRef(null);
  useEffect(() => {
    request.current?.abort();
    setReport(null);
    setBusy(false);
    setError("");
    return () => request.current?.abort();
  }, [cache, geometry]);
  async function compute() {
    onPause();
    request.current?.abort();
    const control = new AbortController();
    request.current = control;
    setReport(null);
    setBusy(true);
    setError("");
    try {
      const m = cache.manifest,
        rows = await client.call(
          "range",
          { start: m.outputStart, end: m.outputStart + m.count },
          control.signal,
        );
      const next = await compareCache(cache, rows, geometry, {
        signal: control.signal,
      });
      if (!control.signal.aborted) setReport(next);
    } catch (e) {
      if (!control.signal.aborted) setError(e.message);
    } finally {
      if (!control.signal.aborted) setBusy(false);
    }
  }
  return (
    <section aria-label="Reference comparison metrics">
      <h4>Cached-window comparison</h4>
      <p>
        Reference labels are optical inverse-kinematics estimates, not
        independently measured anatomical truth. This window is not a full
        benchmark.
      </p>
      <button disabled={!geometry || busy} onClick={compute}>
        Compute window metrics
      </button>
      {!geometry && (
        <p>Import verified reference geometry to compute metrics.</p>
      )}
      {busy && (
        <>
          <p role="status">Computing valid-row metrics...</p>
          <button
            onClick={() => {
              request.current?.abort();
              setBusy(false);
            }}
          >
            Cancel metrics
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {report && (
        <div
          data-testid="comparison-metrics"
          data-valid={report.coverage.validRows}
        >
          <p>
            Valid reference coverage: {report.coverage.validRows} /{" "}
            {report.coverage.outputRows} (
            {(100 * report.coverage.validFraction).toFixed(2)}%). Missing rows
            excluded: {report.coverage.invalidRows}.
          </p>
          <p>
            Generic reference skeleton, not the visual skin or
            participant-calibrated anatomy. Positions:{" "}
            {report.coverage.positionalRows} valid rows at stride 40, anchored
            at output start.
          </p>
          <table>
            <thead>
              <tr>
                <th>Official definition</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(report.official).map(([key, value]) => (
                <tr key={key}>
                  <td>{key}</td>
                  <td data-metric={key}>{number(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Angles: radians. Distances: mm. vel/acc/jerk: official
            prediction-only finite differences, each multiplied by 2000;
            acc/jerk are not physical rad/s² or rad/s³. They are not reference
            errors.
          </p>
          <p>
            Supplemental overall RMSE:{" "}
            <span data-metric="rmseRad">{number(report.extra.rmseRad)}</span>{" "}
            rad.
          </p>
          <details>
            <summary>Supplemental joint and finger errors</summary>
            <table>
              <thead>
                <tr>
                  <th>Joint</th>
                  <th>MAE rad</th>
                  <th>RMSE rad</th>
                </tr>
              </thead>
              <tbody>
                {report.extra.perJoint.map((j) => (
                  <tr key={j.joint}>
                    <td>{j.joint}</td>
                    <td>{number(j.maeRad)}</td>
                    <td>{number(j.rmseRad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table>
              <thead>
                <tr>
                  <th>Finger</th>
                  <th>MAE rad</th>
                  <th>RMSE rad</th>
                  <th>Tip mm (stride 40)</th>
                </tr>
              </thead>
              <tbody>
                {report.extra.perFinger.map((f) => (
                  <tr key={f.finger}>
                    <td>{f.finger}</td>
                    <td>{number(f.maeRad)}</td>
                    <td>{number(f.rmseRad)}</td>
                    <td>{number(f.fingertipMm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <p>
            Offline model forward time: {report.latency.offlineForwardSeconds}{" "}
            s. Streaming / sensor-to-display latency: unavailable. Setup, I/O
            and rendering excluded.
          </p>
          <button
            onClick={() =>
              download(
                "coachsim-comparison.json",
                JSON.stringify(report, null, 2),
                "application/json",
              )
            }
          >
            Export metrics JSON
          </button>{" "}
          <button
            onClick={() =>
              download(
                "coachsim-comparison.csv",
                metricsCSV(report),
                "text/csv",
              )
            }
          >
            Export metrics CSV
          </button>
          <p>
            JSON includes complete cache configuration, masks policy, interval,
            timing and geometry provenance; CSV contains metric values and
            identity hashes. No source arrays are exported.
          </p>
        </div>
      )}
    </section>
  );
}
