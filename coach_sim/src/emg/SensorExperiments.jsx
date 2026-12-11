import React, { useEffect, useRef, useState } from "react";
import { JOINT_NAMES } from "./predictionCache.mjs";
import { ablationPlan, readAblationReport } from "./sensorAblation.mjs";
import { PROTOCOL_FORMAT, validateProtocol } from "./virtualProtocol.mjs";
const all = () => Array.from({ length: 16 }, (_, i) => i);
const target = () => ({
  label: "Target 1",
  anglesDeg: Array(20).fill(0),
  toleranceDeg: 5,
  holdSec: 1,
  restSec: 1,
  repeats: 1,
  load: "Unspecified planned load; not measured",
});
function save(name, value) {
  const url = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function SensorExperiments({
  client,
  manifest,
  sample,
  onPause,
}) {
  const [channels, setChannels] = useState(all),
    [noise, setNoise] = useState(0),
    [shift, setShift] = useState(0),
    [seed, setSeed] = useState(13013),
    [ablation, setAblation] = useState(null),
    [ablationError, setAblationError] = useState("");
  const [protocol, setProtocol] = useState({
      format: PROTOCOL_FORMAT,
      kind: "synthetic-plan",
      targets: [target()],
    }),
    [armed, setArmed] = useState(false),
    [result, setResult] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const request = useRef(null),
    imports = useRef(0),
    protocolImports = useRef(0);
  useEffect(
    () => () => {
      request.current?.abort();
      imports.current++;
      protocolImports.current++;
    },
    [],
  );
  function update(next) {
    protocolImports.current++;
    request.current?.abort();
    setBusy(false);
    setProtocol(next);
    setResult(null);
    setError("");
    setArmed(false);
  }
  function patch(index, value) {
    update({
      ...protocol,
      targets: protocol.targets.map((t, i) =>
        i === index ? { ...t, ...value } : t,
      ),
    });
  }
  async function run() {
    onPause();
    request.current?.abort();
    const c = new AbortController();
    request.current = c;
    setBusy(true);
    setResult(null);
    setError("");
    try {
      const p = validateProtocol(protocol);
      if (!armed) throw Error("Arm the recorded-data rehearsal first");
      const r = await client.call("virtualProtocol", { protocol: p }, c.signal);
      if (!c.signal.aborted) setResult(r);
    } catch (e) {
      if (!c.signal.aborted) setError(e.message);
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  return (
    <>
      <details className="emg-optical-panel">
        <summary>Sensor ablation experiments</summary>
        <p>
          Frozen-model inference perturbations, separate from retraining. Export
          a plan for the local Python runner; import its real results below. No
          inference or synthetic physiological EMG is generated in the browser.
        </p>
        <div className="emg-band-grid">
          {all().map((c) => (
            <button
              key={c}
              aria-label={"Ablation channel " + c}
              aria-pressed={channels.includes(c)}
              onClick={() =>
                setChannels(
                  channels.includes(c)
                    ? channels.filter((x) => x !== c)
                    : [...channels, c],
                )
              }
            >
              {c}
            </button>
          ))}
        </div>
        <button onClick={() => setChannels(all())}>All 16</button>{" "}
        <button onClick={() => setChannels(all().filter((c) => c % 2 === 0))}>
          Distributed 8
        </button>{" "}
        <button onClick={() => setChannels(all().slice(0, 8))}>
          Adjacent 8
        </button>{" "}
        <button onClick={() => setChannels([])}>Zero-input diagnostic</button>
        <label style={{ display: "block" }}>
          Gaussian noise SD (raw units){" "}
          <input
            aria-label="Ablation noise SD"
            type="number"
            min="0"
            max="100"
            step=".1"
            value={noise}
            onChange={(e) => setNoise(Number(e.target.value))}
          />
        </label>
        <label style={{ display: "block" }}>
          Circular channel shift{" "}
          <input
            aria-label="Ablation circular shift"
            type="number"
            min="-15"
            max="15"
            value={shift}
            onChange={(e) => setShift(Number(e.target.value))}
          />
        </label>
        <label style={{ display: "block" }}>
          Noise seed{" "}
          <input
            aria-label="Ablation seed"
            type="number"
            min="0"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
          />
        </label>
        <p>
          Order: shift, add artificial noise, then zero inactive input slots. A
          circular shift is an index-permutation proxy, not measured band
          displacement. Subsets are input slots, not inferred muscle locations.
        </p>
        <button
          onClick={() => {
            try {
              save(
                "coachsim-ablation-plan.json",
                ablationPlan(channels, noise, shift, seed),
              );
              setAblationError("");
            } catch (e) {
              setAblationError(e.message);
            }
          }}
        >
          Export ablation plan
        </button>
        <p>
          Run scripts/emg_ablation.py locally with --plan and the documented
          external weights/data paths. Retraining: not run; local mini files
          have no official training split. Masking results do not predict
          retrained performance.
        </p>
        <label>
          Local ablation results{" "}
          <input
            aria-label="Local ablation results"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files[0];
              e.target.value = "";
              if (!f) return;
              const token = ++imports.current;
              setAblation(null);
              setAblationError("");
              try {
                const r = await readAblationReport(f, manifest);
                if (token === imports.current) setAblation(r);
              } catch (err) {
                if (token === imports.current) setAblationError(err.message);
              }
            }}
          />
        </label>
        {ablationError && <p role="alert">{ablationError}</p>}
        {ablation && (
          <div data-testid="ablation-results" data-count={ablation.length}>
            <p>
              Recorded held-out validation windows; frozen checkpoints, not
              full-benchmark or retraining results. Only this recording's rows
              are shown. Hashes are integrity claims, not signed execution
              proof.
            </p>
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Model / condition</th>
                    <th>MAE rad</th>
                    <th>Change vs baseline</th>
                    <th>Valid rows</th>
                  </tr>
                </thead>
                <tbody>
                  {ablation.map((r, i) => (
                    <tr key={i}>
                      <td>
                        {r.model} / {r.condition.id}
                      </td>
                      <td>{r.maeRad.toPrecision(7)}</td>
                      <td>{r.deltaMaeRad.toPrecision(7)}</td>
                      <td>{r.validRows}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </details>
      <details className="emg-optical-panel">
        <summary>Virtual protocol editor</summary>
        <p>
          Synthetic plan, evaluated against recorded optical IK. This annotates
          replay intervals; it does not start a sensor, measure load, or
          generate physiological EMG.
        </p>
        {protocol.targets.map((t, i) => (
          <fieldset key={i}>
            <legend>Target {i + 1}</legend>
            <label>
              Target label{" "}
              <input
                aria-label={"Target label " + i}
                value={t.label}
                onChange={(e) => patch(i, { label: e.target.value })}
              />
            </label>
            <details>
              <summary>20 target angles (degrees)</summary>
              {JOINT_NAMES.map((name, j) => (
                <label key={name} style={{ display: "block" }}>
                  {name}{" "}
                  <input
                    aria-label={`Target ${i} angle ${j}`}
                    type="number"
                    min="-180"
                    max="180"
                    step=".1"
                    value={t.anglesDeg[j]}
                    onChange={(e) =>
                      patch(i, {
                        anglesDeg: t.anglesDeg.map((x, k) =>
                          j === k ? Number(e.target.value) : x,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </details>
            <button
              disabled={!sample?.valid[0]}
              onClick={() =>
                patch(i, {
                  anglesDeg: Array.from(
                    sample.angles,
                    (a) => (a * 180) / Math.PI,
                  ),
                })
              }
            >
              Use current recorded reference for target {i + 1}
            </button>
            {Object.entries({
              toleranceDeg: "Tolerance deg",
              holdSec: "Hold seconds",
              restSec: "Rest seconds",
              repeats: "Repeats",
            }).map(([key, label]) => (
              <label key={key} style={{ display: "block" }}>
                {label}{" "}
                <input
                  aria-label={`${label} ${i}`}
                  type="number"
                  step={key === "repeats" ? 1 : 0.1}
                  value={t[key]}
                  onChange={(e) => patch(i, { [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <label>
              Planned load metadata{" "}
              <input
                aria-label={"Planned load " + i}
                value={t.load}
                onChange={(e) => patch(i, { load: e.target.value })}
              />
            </label>
          </fieldset>
        ))}
        <button
          disabled={protocol.targets.length >= 12}
          onClick={() =>
            update({
              ...protocol,
              targets: [
                ...protocol.targets,
                {
                  ...target(),
                  label: "Target " + (protocol.targets.length + 1),
                },
              ],
            })
          }
        >
          Add target
        </button>{" "}
        <button
          disabled={protocol.targets.length === 1}
          onClick={() =>
            update({ ...protocol, targets: protocol.targets.slice(0, -1) })
          }
        >
          Remove last target
        </button>
        <p>
          Gate: armed, valid source, every angle within tolerance continuously
          for the hold duration. Missing rows, gaps longer than 2 ms or
          tolerance failures reset the hold. Rest is elapsed source time, not
          measured physiological rest.
        </p>
        <label>
          <input
            type="checkbox"
            aria-label="Arm recorded-data rehearsal"
            checked={armed}
            onChange={(e) => {
              request.current?.abort();
              setBusy(false);
              setArmed(e.target.checked);
              setResult(null);
            }}
          />{" "}
          Arm recorded-data rehearsal
        </label>{" "}
        <button disabled={!armed || busy} onClick={run}>
          Run recorded-data rehearsal
        </button>
        {busy && (
          <>
            <p role="status">Evaluating recorded acquisition gates...</p>
            <button
              onClick={() => {
                request.current?.abort();
                setBusy(false);
              }}
            >
              Cancel rehearsal
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          onClick={() => {
            try {
              save(
                "coachsim-virtual-protocol.json",
                validateProtocol(protocol),
              );
              setError("");
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          Export virtual protocol
        </button>{" "}
        <label>
          Import virtual protocol{" "}
          <input
            aria-label="Import virtual protocol"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files[0];
              e.target.value = "";
              if (!f) return;
              const token = ++protocolImports.current;
              try {
                if (f.size > 128 * 1024) throw Error("Protocol file too large");
                const next = validateProtocol(JSON.parse(await f.text()));
                if (token === protocolImports.current) update(next);
              } catch (err) {
                if (token === protocolImports.current) setError(err.message);
              }
            }}
          />
        </label>
        {result && (
          <div
            data-testid="protocol-results"
            data-status={result.status}
            data-completed={result.completedTrials}
          >
            <p>
              Recorded replay: {result.status}; {result.completedTrials} /{" "}
              {result.plannedTrials} trials met the gate.{" "}
              {result.invalidGateRows} invalid gate rows;{" "}
              {result.outsideToleranceRows} outside tolerance. No
              controlled-hold or hardware-acquisition claim.
            </p>
            <button
              onClick={() => save("coachsim-protocol-rehearsal.json", result)}
            >
              Export rehearsal log
            </button>
            <details>
              <summary>Accepted source intervals</summary>
              {result.accepted.map((r, i) => (
                <p key={i}>
                  Trial {r.trial + 1}: rows {r.start}-{r.endExclusive - 1};{" "}
                  {r.heldSec.toFixed(6)} s. Planned load: {r.load}
                </p>
              ))}
            </details>
          </div>
        )}
      </details>
    </>
  );
}
