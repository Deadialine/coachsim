import React from "react";
import { heatLevel } from "./band.mjs";
export default function WristbandPanel({
  data,
  side,
  selected,
  onSelect,
  visible,
  onVisible,
  ceiling,
  onCeiling,
}) {
  const values = data?.channels.map((c) => c.cursorRms);
  return (
    <section
      className="emg-wristband"
      aria-label="Meta wristband and electrodes"
    >
      <h3>Meta sEMG-RD · {side} wrist</h3>
      <p>
        16 differential channels · 32 sensing contacts. Related sEMG-RD hardware
        reports 48 total contacts including shield/ground; auxiliary positions
        shown here are schematic.
      </p>
      <div className="emg-transport">
        <label>
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => onVisible(e.target.checked)}
          />{" "}
          Show Meta band in 3D
        </label>
        <label>
          RMS color ceiling{" "}
          <select
            value={ceiling}
            onChange={(e) => onCeiling(Number(e.target.value))}
          >
            {[1, 5, 10, 50, 100].map((v) => (
              <option key={v} value={v}>
                {v} raw units
              </option>
            ))}
          </select>
        </label>
      </div>
      <p
        data-testid="band-cursor"
        data-index={data?.cursorIndex ?? ""}
        data-time={data?.cursorTime ?? ""}
      >
        Shared source row:{" "}
        {data
          ? data.cursorIndex + " · " + data.cursorTime + " s"
          : "unavailable"}
        . Trailing RMS {data ? data.options.rms * 1000 : "—"} ms, independent of
        trace mode.
      </p>
      <div className="emg-band-grid" aria-label="Unwrapped channel selector">
        {Array.from({ length: 16 }, (_, ch) => {
          const rms = values?.[ch],
            level = heatLevel(rms, ceiling);
          return (
            <button
              key={ch}
              aria-label={"Band channel " + ch}
              aria-pressed={selected === ch}
              onClick={() => onSelect(ch)}
              data-channel={ch}
              data-rms={rms ?? ""}
              style={{
                borderColor: selected === ch ? "#166d87" : "#adb8c0",
                background:
                  level === null
                    ? "#eef1f4"
                    : "rgb(" +
                      Math.round(239 + level * 15) +
                      "," +
                      Math.round(225 - level * 130) +
                      "," +
                      Math.round(174 - level * 100) +
                      ")",
              }}
            >
              <span>CH {ch}</span>
              <span aria-hidden="true">● · ●</span>
              <small>
                {Number.isFinite(rms) ? rms.toPrecision(4) : "No data"}
              </small>
            </button>
          );
        })}
      </div>
      <p>
        Unwrapped order 0 → 15; seam 15 | 0 is the ulnar gap. Gold pairs
        represent sensing; gray middle contacts represent unspecified auxiliary
        placement. Color: 0 to {ceiling} raw RMS units, saturated above the
        ceiling—not force or activation percentage.
      </p>
      <details>
        <summary>Geometry, side and polarity assumptions</summary>
        <p>
          Band radius, gap width, angular spacing and auxiliary positions are
          approximate. The source establishes the ulnar seam and same anatomical
          channel correspondence on both hands; exact per-channel anatomical
          coordinates and terminal +/− assignment are not released. Left display
          mirrors positions without reordering channels. Released left-hand
          signals are already polarity-corrected; no second sign flip is
          applied. No muscle labels.
        </p>
        <p>
          When IK is missing, the 3D hand and attached band are hidden; this
          selector still shows measured EMG. Select a channel here, in traces,
          or by clicking a visible sensing contact in 3D.
        </p>
      </details>
    </section>
  );
}
