# Optical markers and acquisition pipeline - Phase 09

Completed scope: marker attachments on the existing recorded hand, selected-marker trajectory preview, synthetic visibility, actual invalid-reference search and an interactive acquisition explanation. No model inference or Phase 10 implementation.

## Sources and prerequisite evidence

Started from clean `docs/emg-hand-pose-lab` at Phase 08 commit `d566f36`; Phases 00-08 have acceptance records in IMPLEMENTATION_PROGRESS.md and evidence/phase00 through phase08. The six governing documents and current pose, scene, worker, validity and lab interfaces were reviewed.

Primary: [Salter et al., emg2pose (2024), Appendix A and B.2](https://proceedings.nips.cc/paper_files/paper/2024/file/64f8884f6ba3d9ace5bb647c4f917896-Paper-Datasets_and_Benchmarks_Track.pdf), directly re-read 2026-12-08. Referenced method: [Han et al., Online Optical Marker-based Hand Tracking with Deep Labels (2018)](https://ai.meta.com/research/publications/online-optical-marker-based-hand-tracking-with-deep-labels/). The author-hosted PDF request was unavailable; no unverified figure coordinates or assets were copied. The emg2pose text supplies the placement topology below. Existing Phase 01 inspection found no original optical trajectories, camera calibration or personalized marker coordinates in the 30 mini files. This is not a claim about every possible upstream artifact.

| Sites | Count per hand | Paper placement | Display attachment |
| --- | --- | --- | --- |
| Non-thumb proximal phalanges | 4 | Between MCP and PIP | Corresponding MCP segment, midpoint |
| Non-thumb middle phalanges | 4 | Between PIP and DIP | Corresponding PIP segment, midpoint |
| Non-thumb nail bases | 4 | Base of each fingernail | DIP segment, 60% length |
| Thumb metacarpal | 1 | Between CMC and MCP | Thumb CMC segment, midpoint |
| Thumb knuckle | 1 | On MCP | Thumb MCP origin |
| Thumb proximal phalanx | 1 | Between MCP and IP | Thumb MCP segment, midpoint |
| Thumbnail base | 1 | Fingernail-base rule includes thumb | Thumb IP segment, 60% length |
| Dorsal triangle | 3 | Triangle on hand dorsum | Palm/deviation segment |
| Total | **19** | 3 mm reflective markers | Representative 1.5 mm-radius spheres |

IDs are CoachSim descriptive names, not original marker labels. Four thumb sites follow the fingernail-base rule plus three thumb-specific sites; this reconciles the stated total of 19. Numeric fractions, skin offsets and dorsal triangle are authored approximations, not published calibrated coordinates. Finger marker z offset is display radius x 1.25 + 1.5 mm; dorsal local points are (-18,25,17), (18,25,17), (0,60,17) mm. Thumb endpoints follow the existing oblique segment offsets. Selected marker is enlarged 1.8x for legibility.

## Controls and data distinctions

In **EMG Hand Pose Lab -> Recorded playback**, import a converted local recording and verified geometry as before. Expand **Optical markers and source validity**. Enable markers, choose an attachment, optionally enable synthetic one-camera visibility and change camera azimuth. Pause to build the preceding 0.5 s trajectory. **Find next invalid reference** searches actual source masks, wrapping once, and seeks the first result. Invalid reference hides the hand, markers and trail while keeping released EMG available. If the recording has no invalid rows the action is disabled; worker search also rejects unavailable examples explicitly.

- **Recorded:** original timestamps, EMG, angle rows and their validity; no modification or additional filtering.
- **FK-derived display markers:** rigid transforms of representative offsets on the Phase 04 retargeted hand segments. These are neither original optical marker trajectories nor official reference landmarks. Existing display distortion still applies; wrist/global motion is unobserved and fixed.
- **Synthetic:** one authored virtual camera, capsule/hemisphere visibility heuristic and the separate idealized timing diagram. None can change source validity or angle/EMG values.

## Transform, trajectory and rendering contract

`emg/opticalMarkers.mjs` defines version `display-markers-1`. Each marker is transformed by its segment pose, not a solver motor. Left local x and segment poses are mirrored once; the render layer converts back to the scene's canonical coordinates before the scene's existing left reflection. `hand/opticalMarkers.mjs` reuses the existing renderer and material conventions. No second renderer or Rapier path is introduced.

Trajectory access uses the existing worker's bounded half-open time-range API over [max(first timestamp, cursor - 0.5 s), cursor + 1 microsecond). Original microsecond-scale timestamp precision is retained. Every source validity row and gap is checked before decimation. The first valid row after each break is retained, subsequent rows are selected at intervals of at least 1/60 s, and a valid final row is included. This is a display sampling rule, **not recovery of original 60 Hz optical frames**. All missing-reference rows and gaps >2 ms break the line. The threshold is an engineering choice. The existing 32,768-row adapter bound rejects excessive source windows rather than unbounded allocation.

Trajectories are on demand while paused. Source row, selected marker, provider or workspace changes abort pending reads and clear the path. Display additionally checks the trajectory's row/marker identity to avoid transient stale geometry. Frames still come from the single atomic recording publication. The line draws only within segments; it does not interpolate over missing references. A single-point segment is counted but has no drawable line.

Visibility uses a camera at (0.4 sin(a), 0.08, 0.4 cos(a)) display metres. A marker passes only if its transformed dorsal normal faces the camera and the ray is not blocked by another display-rig capsule before the marker (2 mm endpoint exclusion). Capsules approximate fingers/forearm; no actual skin mesh, palm box, marker reflectance, camera field of view, lens, triangulation or 26-camera coverage is modeled. Red means failed heuristic, not observed occlusion or missing IK. This demonstration is intentionally separate from source validity. The orange sightline targets the selected marker.

## Acquisition explanation and timing

The laboratory reconstruction now has seven selectable stages: calibration, optical capture, EMG capture, timestamp alignment, marker labeling/IK, filtering/interpolation and released recording/validity. Selecting stages focuses the relevant existing equipment.

The source reports 17 calibration gestures per hand; optical capture at 60 Hz and EMG at 2 kHz; software arrival timestamps with internally assessed relative-path latency below 10 ms; marker labeling and IK using personalized geometry; 15 Hz angle filtering and interpolation to EMG timestamps. Exact calibration gesture sequences, per-session delays and original marker tracks are not established here. These steps are explained, not re-executed. Stored angle rows are not independent 2 kHz optical measurements.

The 100 ms timing diagram uses ideal 16.67 ms optical intervals and 0.5 ms EMG intervals. Its 0-9 ms EMG offset slider is explicitly synthetic, with arbitrary zero and no jitter model. It is not an alignment estimate or correction for the imported recording. File generation is described by its released schema, not performed by the diagram.

## Validation and remaining limitations

See VALIDATION_RESULTS.md and evidence/phase09. Tests distinguish rigid-transform correctness from anatomical accuracy. Synthetic unit inputs are labeled software fixtures; real browser tests use external mini files and verified geometry. No dataset, geometry, weights or paper imagery is bundled.

Unknown calibrated attachments, global trajectories, optical camera parameters and skin motion prevent claims of measured marker accuracy or optical visibility. The model is suitable for inspecting the documented protocol and clearly labeled reconstructions. Phase 10 still requires independent checkpoint/license/configuration review and official inference parity; this phase does not clear those gates.
