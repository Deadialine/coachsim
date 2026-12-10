import React, { useEffect, useRef, useState } from "react";
import { createScene } from "../hand/scene.mjs";
import { recordedSceneSource } from "./recordedPose.mjs";

// A persistent scene: sample changes update transforms, never rebuild the camera.
export default function RecordedHandViewport({
  frame,
  active,
  band,
  opticalMarkers,
  comparison,
}) {
  const comparisonRef = useRef(comparison);
  comparisonRef.current = comparison;
  const markerRef = useRef(opticalMarkers);
  markerRef.current = opticalMarkers;
  const bandRef = useRef(band);
  bandRef.current = band;
  const host = useRef(null),
    live = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      setError("");
      if (live.current && frame && live.current.side !== frame.side) {
        live.current.scene.dispose();
        live.current = null;
      }
      if (!live.current && (frame?.valid || comparison?.valid)) {
        const source = recordedSceneSource(frame?.valid ? frame : comparison);
        const scene = createScene(host.current, source);
        scene.view("detail");
        live.current = { scene, source, side: (frame ?? comparison).side };
      }
      if (live.current) {
        live.current.source.setFrame(
          frame ?? { valid: false, side: live.current.side },
        );
        live.current.scene.draw(
          {
            comparison: comparisonRef.current,
            shell: true,
            opacity: 0.24,
            labels: false,
            metaBand: bandRef.current,
            opticalMarkers: markerRef.current,
          },
          false,
        );
      }
    } catch (e) {
      live.current?.scene.dispose();
      live.current = null;
      setError(e.message);
    }
  }, [frame, comparison]);
  useEffect(() => {
    if (!active) return;
    let id;
    const draw = () => {
      live.current?.scene.draw(
        {
          comparison: comparisonRef.current,
          shell: true,
          opacity: 0.24,
          labels: false,
          metaBand: bandRef.current,
          opticalMarkers: markerRef.current,
        },
        false,
      );
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [active]);
  useEffect(
    () => () => {
      live.current?.scene.dispose();
      live.current = null;
    },
    [],
  );
  return (
    <div>
      {comparison && (
        <div
          className="emg-comparison-legend"
          data-testid="comparison-view"
          data-reference={frame?.valid ? frame.sampleIndex : ""}
          data-prediction={comparison.valid ? comparison.sampleIndex : ""}
        >
          <span>Reference (optical IK){!frame?.valid && " - missing"}</span>
          <span>
            Prediction (model estimate){!comparison.valid && " - unavailable"}
          </span>
        </div>
      )}
      <div ref={host} className="emg-hand-canvas" />
      <p role="status">
        {error ||
          (comparison
            ? "Reference and model estimate share one camera, geometry and source row. Missing views remain blank."
            : !frame
              ? "No reference frame loaded."
              : frame.valid
                ? "Recorded reference · approximate display geometry"
                : "Reference missing — invalid IK frame. Hand hidden.")}
      </p>
    </div>
  );
}
