import AcquisitionPipeline from "./AcquisitionPipeline.jsx";
import React, { useEffect, useRef, useState } from "react";
import { createScene } from "../hand/scene.mjs";
import { EQUIPMENT, LAB_STEPS, LAB_SOURCE } from "./laboratory.mjs";
import "./laboratory.css";
export default function ExperimentalLaboratory({ active }) {
  const host = useRef(null),
    live = useRef(null);
  const [selected, setSelected] = useState("cameras"),
    [step, setStep] = useState(0),
    [error, setError] = useState("");
  useEffect(() => {
    try {
      live.current = createScene(host.current, {
        mode: "laboratory",
        onInspect: setSelected,
      });
      live.current.inspect("cameras");
    } catch (e) {
      setError(e.message);
    }
    return () => {
      live.current?.dispose();
      live.current = null;
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    let id;
    const draw = () => {
      live.current?.draw();
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [active]);
  function stage(index) {
    setStep(index);
    live.current?.focus(LAB_STEPS[index].equipment);
  }
  const item = EQUIPMENT.find((e) => e.id === selected);
  return (
    <section
      className="emg-acquisition"
      aria-label="Acquisition reconstruction"
    >
      <div className="emg-acquisition-heading">
        <h2>Inside the acquisition laboratory</h2>
        <p>
          <strong>Representative reconstruction · not recorded data</strong>
        </p>
        <p>
          Room dimensions, camera positions, body proportions and equipment
          placement are illustrative. No measured trajectories, simulated
          signals or calibrated coverage.
        </p>
      </div>
      <div className="emg-acquisition-grid">
        <div>
          <div className="emg-acquisition-stage">
            <div ref={host} className="emg-acquisition-canvas" />
            <span className="emg-acquisition-badge">
              SCHEMATIC · 26 cameras · two wristbands
            </span>
          </div>
          {error && <p role="alert">3D view unavailable: {error}</p>}
          <div role="group" aria-label="Laboratory camera controls">
            {["overview", "front", "top"].map((v) => (
              <button key={v} onClick={() => live.current?.view(v)}>
                {v[0].toUpperCase() + v.slice(1)} view
              </button>
            ))}
            <button onClick={() => live.current?.zoom(0.8)}>Zoom in</button>
            <button onClick={() => live.current?.zoom(1.25)}>Zoom out</button>
          </div>
          <p className="muted">
            Drag to orbit · scroll to zoom · click equipment to inspect. Buttons
            provide keyboard access.
          </p>
        </div>
        <aside>
          <h3>Equipment inspection</h3>
          <div className="emg-equipment-list">
            {EQUIPMENT.map((e) => (
              <button
                key={e.id}
                aria-pressed={selected === e.id}
                onClick={() => live.current?.focus(e.id)}
              >
                {e.title}
              </button>
            ))}
          </div>
          <div className="emg-equipment-detail" aria-live="polite">
            <h4>{item.title}</h4>
            <p>{item.fact}</p>
            <p>
              <strong>Reconstruction limit:</strong> {item.limit}
            </p>
          </div>
          <h3>Setup walkthrough</h3>
          <label>
            Procedure step{" "}
            <select
              value={step}
              onChange={(e) => stage(Number(e.target.value))}
            >
              {LAB_STEPS.map((s, i) => (
                <option key={s.title} value={i}>
                  {i + 1}. {s.title}
                </option>
              ))}
            </select>
          </label>
          <div aria-live="polite">
            <h4>
              {step + 1} / {LAB_STEPS.length} · {LAB_STEPS[step].title}
            </h4>
            <p>{LAB_STEPS[step].text}</p>
          </div>
          <button disabled={step === 0} onClick={() => stage(step - 1)}>
            Previous step
          </button>{" "}
          <button
            disabled={step === LAB_STEPS.length - 1}
            onClick={() => stage(step + 1)}
          >
            Next step
          </button>
        </aside>
      </div>
      <AcquisitionPipeline onFocus={(id) => live.current?.focus(id)} />
      <details>
        <summary>Research setup sources and reconstruction limits</summary>
        <p>
          <a href={LAB_SOURCE} target="_blank" rel="noreferrer">
            Salter et al., emg2pose (NeurIPS 2024), Appendix B
          </a>{" "}
          · verified 2026-12-08. Original procedural geometry; no paper images,
          recordings or restricted assets bundled.
        </p>
        <table>
          <thead>
            <tr>
              <th>Element</th>
              <th>Documented basis</th>
              <th>Unknown / representative</th>
            </tr>
          </thead>
          <tbody>
            {EQUIPMENT.map((e) => (
              <tr key={e.id}>
                <th>{e.title}</th>
                <td>{e.fact}</td>
                <td>{e.limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
