import React, { useEffect, useRef, useState } from "react";
import {
  DEFAULT_THRESHOLDS,
  neighbors,
  researchCSV,
} from "./postureResearch.mjs";
function download(name, value, type) {
  const url = URL.createObjectURL(new Blob([value], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function PostureResearch({ client, onPause, onSeek }) {
  const [options, setOptions] = useState(DEFAULT_THRESHOLDS),
    [report, setReport] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [query, setQuery] = useState(""),
    [feature, setFeature] = useState("rms"),
    [direction, setDirection] = useState("pose"),
    [pool, setPool] = useState("all"),
    [guard, setGuard] = useState(1);
  const control = useRef(null);
  useEffect(() => () => control.current?.abort(), []);
  async function scan() {
    onPause();
    control.current?.abort();
    const c = new AbortController();
    control.current = c;
    setReport(null);
    setBusy(true);
    setError("");
    try {
      const r = await client.call("postureResearch", options, c.signal);
      if (!c.signal.aborted) {
        setReport(r);
        setQuery(String(r.windows[0]?.start ?? ""));
      }
    } catch (e) {
      if (!c.signal.aborted) setError(e.message);
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  function change(key, value) {
    control.current?.abort();
    setBusy(false);
    setReport(null);
    setError("");
    setOptions({ ...options, [key]: value });
  }
  let nearest = null,
    neighborError = "";
  if (report && query !== "")
    try {
      nearest = neighbors(report, {
        queryStart: Number(query),
        feature,
        direction,
        pool,
        guardSec: guard,
      });
    } catch (e) {
      neighborError = e.message;
    }
  return (
    <details className="emg-optical-panel">
      <summary>Static posture and ambiguity research</summary>
      <p>
        Inferred stationary windows, not controlled holds. Labels are
        interpolated optical IK. Proposed thresholds are exploratory; no
        physiological or causal conclusion follows.
      </p>
      {Object.entries({
        speedDeg: "Maximum joint speed (deg/s)",
        sdDeg: "Maximum joint SD (deg)",
        durationSec: "Minimum window duration (s)",
        gapSec: "Gap split threshold (s)",
      }).map(([key, label]) => (
        <label key={key} style={{ display: "block" }}>
          {label}{" "}
          <input
            aria-label={label}
            type="number"
            step="any"
            value={options[key]}
            onChange={(e) => change(key, Number(e.target.value))}
          />
        </label>
      ))}
      <p>
        All samples must have valid reference. Non-overlapping windows restart
        after invalid rows or gaps; incomplete tails are discarded. Scan is
        limited to 2 million source rows and 2000 windows.
      </p>
      <button disabled={busy} onClick={scan}>
        Analyze recording postures
      </button>
      {busy && (
        <>
          <p role="status">Scanning source data and computing features...</p>
          <button
            onClick={() => {
              control.current?.abort();
              setBusy(false);
            }}
          >
            Cancel posture analysis
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {report && (
        <section
          aria-label="Posture research results"
          data-testid="posture-results"
          data-windows={report.counts.windows}
          data-stationary={report.counts.stationaryWindows}
        >
          <p>
            {report.counts.stationaryWindows} inferred stationary /{" "}
            {report.counts.windows} eligible windows;{" "}
            {report.counts.dynamicWindows} fail speed or variation gates.
            Invalid rows: {report.counts.invalidRows}; gaps:{" "}
            {report.counts.gaps}; discarded valid tail rows:{" "}
            {report.counts.incompleteValidRows}.
          </p>
          <p>
            Fixed-duration candidates are not maximal stationary bouts. A failed
            gate is a descriptive “dynamic” category, not a verified movement
            task.
          </p>
          <details>
            <summary>Threshold sensitivity</summary>
            <table>
              <thead>
                <tr>
                  <th>Speed deg/s</th>
                  <th>SD deg</th>
                  <th>Duration s</th>
                  <th>Stationary windows</th>
                </tr>
              </thead>
              <tbody>
                {report.sensitivity.map((s, i) => (
                  <tr key={i}>
                    <td>{s.speedDeg}</td>
                    <td>{s.sdDeg}</td>
                    <td>{s.durationSec}</td>
                    <td>{s.stationaryWindows}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              These rows vary speed and SD together at fixed duration. Change
              duration and rerun to examine window-boundary sensitivity; no
              optimum is selected using validation data.
            </p>
          </details>
          {report.windows.length > 0 ? (
            <>
              <label>
                Query posture window{" "}
                <select
                  aria-label="Query posture window"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                >
                  {report.windows.map((w) => (
                    <option key={w.start} value={w.start}>
                      Row {w.start} · {w.stationary ? "stationary" : "dynamic"}{" "}
                      · {w.durationSec.toFixed(3)} s
                    </option>
                  ))}
                </select>
              </label>{" "}
              <button onClick={() => onSeek(Number(query))}>
                Show query posture
              </button>
              <p>
                Nearest neighbors use this same recording, subject, session,
                hand and official split. No fitted transforms or normalization:
                train-only fitting is required before any future benchmark
                standardization.
              </p>
              <label>
                Rank by{" "}
                <select
                  aria-label="Neighbor direction"
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                >
                  <option value="pose">
                    Similar pose, inspect EMG difference
                  </option>
                  <option value="emg">
                    Similar EMG, inspect pose difference
                  </option>
                </select>
              </label>{" "}
              <label>
                EMG feature{" "}
                <select
                  aria-label="Neighbor EMG feature"
                  value={feature}
                  onChange={(e) => setFeature(e.target.value)}
                >
                  <option value="rms">RMS (raw units)</option>
                  <option value="mav">MAV (raw units)</option>
                  <option value="logVariance">
                    Log variance (floor 1e-12)
                  </option>
                </select>
              </label>{" "}
              <label>
                Candidate windows{" "}
                <select
                  aria-label="Neighbor candidate class"
                  value={pool}
                  onChange={(e) => setPool(e.target.value)}
                >
                  <option value="all">All</option>
                  <option value="stationary">Stationary</option>
                  <option value="dynamic">Dynamic</option>
                </select>
              </label>{" "}
              <label>
                Temporal guard (s){" "}
                <input
                  aria-label="Temporal guard (s)"
                  type="number"
                  min="0"
                  max="60"
                  step=".1"
                  value={guard}
                  onChange={(e) => setGuard(Number(e.target.value))}
                />
              </label>
              {neighborError && <p role="alert">{neighborError}</p>}
              {nearest && (
                <>
                  <p data-testid="neighbor-count">
                    Eligible time-separated candidates:{" "}
                    {nearest.eligibleCandidates}. Nearest is not identical;
                    proximity does not prove ambiguity or cause.
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Candidate row</th>
                        <th>Class</th>
                        <th>Pose RMS distance deg</th>
                        <th>EMG RMS distance</th>
                        <th>Inspect</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nearest.pairs.map((p) => (
                        <tr key={p.candidateStart}>
                          <td>{p.candidateStart}</td>
                          <td>
                            {p.candidateStationary ? "stationary" : "dynamic"}
                          </td>
                          <td>{p.poseDistanceDeg.toPrecision(6)}</td>
                          <td>{p.emgDistance.toPrecision(6)}</td>
                          <td>
                            <button onClick={() => onSeek(p.candidateStart)}>
                              Show candidate {p.candidateStart}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!nearest.pairs.length && (
                    <p>No eligible neighbors under these controls.</p>
                  )}
                </>
              )}
            </>
          ) : (
            <p>
              No eligible windows. This is an actual empty result; adjust
              proposed thresholds or duration explicitly to explore sensitivity.
            </p>
          )}
          <p>
            Exports include mean/SD angles, maximum speed, RMS, MAV, waveform
            length/s, log variance and final-256-sample spectral summaries with
            explicit unavailable states. Values are raw-as-released; no
            muscle-force inference.
          </p>
          <button
            onClick={() =>
              download(
                "coachsim-posture-research.json",
                JSON.stringify({ ...report, neighbors: nearest }, null, 2),
                "application/json",
              )
            }
          >
            Export posture JSON
          </button>{" "}
          <button
            onClick={() =>
              download(
                "coachsim-posture-intervals.csv",
                researchCSV(report),
                "text/csv",
              )
            }
          >
            Export posture CSV
          </button>
          <p>
            Keep both files together for thresholds, metadata, masks policy and
            source hash. Exports contain derived interval features, not raw
            recordings.
          </p>
        </section>
      )}
    </details>
  );
}
