import React, { useEffect, useRef, useState } from "react";
import { createScene } from "../hand/scene.mjs";
import {
  createRecordedPoseProvider,
  recordedSceneSource,
} from "./recordedPose.mjs";
// Static deterministic frame view only. Recording selection/clock belongs to Phase 05.
export default function ReferenceHandViewport({
  geometry,
  angles,
  side,
  valid,
  sampleIndex,
  sourceTimeSec,
}) {
  const host = useRef(null),
    [error, setError] = useState("");
  useEffect(() => {
    let scene, animation;
    setError("");
    try {
      const frame = createRecordedPoseProvider(geometry).sample(angles, {
        side,
        valid,
        sampleIndex,
        sourceTimeSec,
      });
      if (!frame.valid) {
        setError("Reference unavailable (invalid IK frame).");
        return;
      }
      scene = createScene(host.current, recordedSceneSource(frame));
      scene.view("detail");
      const draw = () => {
        scene.draw({ shell: true, opacity: 0.24, labels: false }, false);
        animation = requestAnimationFrame(draw);
      };
      animation = requestAnimationFrame(draw);
    } catch (e) {
      setError(e.message);
    }
    return () => {
      cancelAnimationFrame(animation);
      scene?.dispose();
    };
  }, [geometry, angles, side, valid, sampleIndex, sourceTimeSec]);
  return (
    <div>
      <p>
        Recorded reference · {side} · generic display geometry · unobserved
        wrist/root placement fixed
      </p>
      <div ref={host} style={{ height: 480, position: "relative" }} />
      {error && <p role="status">{error}</p>}
    </div>
  );
}
