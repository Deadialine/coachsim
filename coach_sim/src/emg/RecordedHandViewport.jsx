import React, { useEffect, useRef, useState } from "react";
import { createScene } from "../hand/scene.mjs";
import { recordedSceneSource } from "./recordedPose.mjs";

// A persistent scene: sample changes update transforms, never rebuild the camera.
export default function RecordedHandViewport({
  frame,
  active,
  band,
  opticalMarkers,
}) {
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
      if (!live.current && frame?.valid) {
        const source = recordedSceneSource(frame);
        const scene = createScene(host.current, source);
        scene.view("detail");
        live.current = { scene, source, side: frame.side };
      }
      if (live.current) {
        live.current.source.setFrame(
          frame ?? { valid: false, side: live.current.side },
        );
        live.current.scene.draw(
          {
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
  }, [frame]);
  useEffect(() => {
    if (!active) return;
    let id;
    const draw = () => {
      live.current?.scene.draw(
        {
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
      <div ref={host} className="emg-hand-canvas" />
      <p role="status">
        {error ||
          (!frame
            ? "No reference frame loaded."
            : frame.valid
              ? "Recorded reference · approximate display geometry"
              : "Reference missing — invalid IK frame. Hand hidden.")}
      </p>
    </div>
  );
}
