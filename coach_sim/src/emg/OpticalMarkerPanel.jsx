import React from "react";
import { MARKER_SITES } from "./opticalMarkers.mjs";
export default function OpticalMarkerPanel({
  frame,
  options,
  onChange,
  positions,
  visibility,
  trajectory,
  building,
  error,
  onBuild,
  onInvalid,
  invalidCount,
  playing,
}) {
  const marker = positions.find((m) => m.id === options.selected);
  return (
    <details className="emg-optical-panel">
      <summary>Optical markers and source validity</summary>
      <p>
        <strong>
          FK-derived display markers, not recorded optical trajectories.
        </strong>{" "}
        19 representative attachments on generic display segments. Original
        calibrated marker coordinates are unavailable in the inspected mini
        files.
      </p>
      <label>
        <input
          type="checkbox"
          checked={options.visible}
          onChange={(e) => onChange({ ...options, visible: e.target.checked })}
        />{" "}
        Show 19 reconstructed markers
      </label>
      <label>
        Inspect marker{" "}
        <select
          aria-label="Inspect marker"
          value={options.selected}
          onChange={(e) => onChange({ ...options, selected: e.target.value })}
        >
          {MARKER_SITES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.id} - {m.description}
            </option>
          ))}
        </select>
      </label>
      <p
        data-testid="optical-marker-status"
        data-index={frame?.sampleIndex ?? ""}
        data-count={positions.length}
      >
        {marker
          ? `${marker.id} on ${marker.segment}; display metres: ${Object.values(
              marker.position,
            )
              .map((v) => v.toFixed(5))
              .join(", ")}`
          : "No valid reference: reconstructed markers and trajectory hidden."}
      </p>
      <label>
        <input
          type="checkbox"
          checked={options.simulate}
          onChange={(e) => onChange({ ...options, simulate: e.target.checked })}
        />{" "}
        Synthetic one-camera visibility
      </label>
      {options.simulate && (
        <>
          <label>
            Virtual camera azimuth{" "}
            <input
              type="range"
              min="-180"
              max="180"
              step="15"
              value={options.azimuth}
              onChange={(e) =>
                onChange({ ...options, azimuth: Number(e.target.value) })
              }
            />
            {options.azimuth} degrees
          </label>
          <p data-testid="optical-visibility">
            {visibility
              ? `${visibility.visible.filter(Boolean).length} / 19 pass the illustrative visibility test`
              : "Visibility unavailable without valid reference"}
            . Gold: passes; red: blocked/back-facing. The orange line points to
            the selected marker.
          </p>
          <p>
            Authored camera and capsule occluders; dorsal-facing hemisphere
            rule. No original camera calibration, observed occlusion,
            triangulation or IK confidence is inferred.
          </p>
        </>
      )}
      <button disabled={!frame?.valid || playing || building} onClick={onBuild}>
        Build preceding 0.5 s marker trajectory
      </button>
      <p
        data-testid="optical-trajectory"
        data-points={trajectory?.reduce((n, s) => n + s.length, 0) ?? 0}
      >
        {building
          ? "Reading source interval..."
          : trajectory
            ? `${trajectory.reduce((n, s) => n + s.length, 0)} source-timestamped points in ${trajectory.length} valid segments`
            : "Pause playback and build a trajectory for the selected marker."}
      </p>
      <p>
        Trajectory preview uses source rows at approximately 60 points/s; this
        is display decimation, not recovered 60 Hz optical frames. Invalid rows
        and timestamp gaps break the path. Seeking or changing markers clears
        it.
      </p>
      <button disabled={playing || !invalidCount} onClick={onInvalid}>
        Find next invalid reference
      </button>
      <p>
        {invalidCount.toLocaleString()} source-invalid rows. This searches the
        actual released validity mask; it does not simulate an IK failure.
      </p>
      {error && <p role="alert">{error}</p>}
      <details>
        <summary>Marker placement provenance</summary>
        <p>
          emg2pose Appendix B.2: 3 mm markers; 12 finger sites, four thumb sites
          and three dorsal sites. Mid-segment fractions, thumbnail-base
          interpretation, dorsal triangle coordinates and skin offsets here are
          representative. 3 mm is the rendered sphere diameter; the selected
          sphere is enlarged 1.8 times for inspection. Left-hand coordinates
          mirror the display geometry once. No attachment is a benchmark
          landmark or a measured skin location.
        </p>
      </details>
    </details>
  );
}
