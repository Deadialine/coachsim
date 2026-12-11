import React, { useState } from "react";
import {
  ACQUISITION_STAGES,
  illustrativeTiming,
} from "./acquisitionProtocol.mjs";
export default function AcquisitionPipeline({ onFocus }) {
  const [stage, setStage] = useState(0),
    [offset, setOffset] = useState(0);
  const timing = illustrativeTiming(offset);
  function select(i) {
    setStage(i);
    onFocus(ACQUISITION_STAGES[i].equipment);
  }
  return (
    <section className="emg-pipeline" aria-label="Acquisition pipeline">
      <h3>From acquisition to released angles</h3>
      <p>
        Protocol illustration, not an active acquisition or processing job. Use
        Recorded playback for actual rows and reconstructed hand markers.
      </p>
      <label>
        Pipeline stage{" "}
        <select
          aria-label="Pipeline stage"
          value={stage}
          onChange={(e) => select(Number(e.target.value))}
        >
          {ACQUISITION_STAGES.map((s, i) => (
            <option key={s.title} value={i}>
              {i + 1}. {s.title}
            </option>
          ))}
        </select>
      </label>
      <div role="status">
        <h4>
          {stage + 1} / 7 - {ACQUISITION_STAGES[stage].title}
        </h4>
        <p>{ACQUISITION_STAGES[stage].text}</p>
      </div>
      <button disabled={stage === 0} onClick={() => select(stage - 1)}>
        Previous pipeline stage
      </button>{" "}
      <button disabled={stage === 6} onClick={() => select(stage + 1)}>
        Next pipeline stage
      </button>
      <details>
        <summary>Illustrative sampling and arrival timing</summary>
        <p>
          <strong>Synthetic idealized timing diagram.</strong> A 100 ms
          illustration with uniform sampling. Zero is arbitrary, and the offset
          below is an authored example, not an estimate for the imported
          recording.
        </p>
        <svg
          viewBox="0 0 620 135"
          role="img"
          aria-label="Synthetic 60 Hz optical and 2 kHz EMG timing diagram"
          style={{
            width: "100%",
            maxWidth: 800,
            background: "#102533",
            borderRadius: 8,
          }}
        >
          <text x="10" y="28" fill="#d0e9e8" fontSize="13">
            Optical 60 Hz
          </text>
          <text x="10" y="82" fill="#d0e9e8" fontSize="13">
            EMG 2 kHz
          </text>
          {timing.optical.map((t, i) => (
            <line
              key={`o${i}`}
              x1={140 + t * 4.6}
              x2={140 + t * 4.6}
              y1="14"
              y2="42"
              stroke="#edc777"
              strokeWidth="2"
            />
          ))}
          {timing.emg.map((t, i) => (
            <line
              key={`e${i}`}
              x1={140 + t * 4.6}
              x2={140 + t * 4.6}
              y1="65"
              y2="92"
              stroke="#68cfbb"
            />
          ))}
          {[0, 25, 50, 75, 100].map((t) => (
            <text
              key={t}
              x={140 + t * 4.6}
              y="120"
              textAnchor="middle"
              fill="#d0e9e8"
              fontSize="12"
            >
              {t} ms
            </text>
          ))}
        </svg>
        <label>
          Illustrative EMG arrival offset{" "}
          <input
            aria-label="Illustrative EMG arrival offset"
            type="range"
            min="0"
            max="9"
            step="1"
            value={offset}
            onChange={(e) => setOffset(Number(e.target.value))}
          />
          {offset} ms
        </label>
        <p>
          Optical interval: approximately 16.67 ms. EMG interval: 0.5 ms. The
          slider illustrates relative delay only; no resampling, alignment
          correction, filtering or file generation runs here.
        </p>
      </details>
    </section>
  );
}
