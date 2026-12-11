# Phase 00 architecture and repository audit

Audit date: **2026-12-07**. CoachSim baseline: `77f85bb55022f9d43c124941e01ece7e62c2dc26`, branch `docs/emg-hand-pose-lab`. All six governing documents were read. This is a source-level architecture audit with executable baseline tests, not a new visual, data, FK or inference implementation. No production files or dependencies are changed. Phase 01 has not begun.

## 1. Acceptance and boundaries

| Phase 00 requirement | Evidence / disposition |
| --- | --- |
| Audit actual routes, renderer, skinning, physics, sensors, sessions | Sections 2–4, exact source paths and symbols below |
| Reuse graphics without recorded poses passing through physics | Sections 5–6, proposed contracts and dependency removal list |
| Pin scientific sources, data structure, joint definitions, models and licenses | Section 7 and [UPSTREAM_REVIEW.md](UPSTREAM_REVIEW.md); machine-readable source manifest |
| Baseline tests and build | [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md): 56/56 JS tests, build exit 0; 4/4 Python reference tests on compatible runtime; initial failure retained |
| Local import and static deployment design | Section 6, no data/weights in source or public bundle |
| Unresolved risks and next gate | [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md), Phase 01 handoff below |

**Phase 00 documentation gate is satisfied.** This does not certify anatomical accuracy, FK parity, inference performance, dependency security or a functioning EMG Hand Pose Laboratory. The initial Python ABI blocker was resolved during the Phase 00 recheck using an isolated Python 3.12.10 runtime: all four reference tests now pass. The original failure evidence remains preserved.

Prerequisites: Phase 00 is the first phase and has no prerequisite implementation phases. The six governing documents, clean requested branch and original source baseline were rechecked at `90bad206c494615f49450fe88049cdd77c47d3c9`. Production source is unchanged from `77f85bb`; no later-phase work is required or claimed for this gate.

## 2. Entry points, workspace and session ownership

Paths beginning `src/` or `public/` are relative to `coach_sim/`; paths beginning `scripts/`, `docs/`, `evidence/`, `.github/` or `coach_sim/` are relative to the repository root. Bare filenames in a row refer to that row's stated directory. These paths refer to the audited commit.

| Area | Actual implementation | Reuse and constraint |
| --- | --- | --- |
| Application root | `coach_sim/src/main.jsx` mounts `Experiment` under React StrictMode | Retain this root; no standalone replacement application |
| Navigation | `src/experiment/Experiment.jsx`: `TABS`, `initialTab`, `navigate`; query `view`, `history.replaceState`; `concept` aliases Overview | Six existing tabs remain. Proposed `view=emg-pose` is a seventh tab in Phase 05, not an implementation now. Current navigation is not a router with a verified browser back-stack contract |
| Human/robot modes | `src/App.jsx`: `App`, `HumanHandApp`; query `model` selects human, Allegro or manipulation | Keep model selection independent of recording selection. Switching model currently unmounts/resets that lab |
| Persistent hand | `Experiment.jsx`: `visitedHand` and hidden HandLab, `active={tab === "hand"}` | Reuse mount-on-first-visit/state-preservation pattern; do not rebuild graphics or recordings on tool changes |
| Compact UI | `src/hand/workspace.css`, `src/App.jsx` seven mounted tool panels, fullscreen toolbar; `src/experiment/workspace.css` | Reuse tools/stage layout, labels, camera buttons and accessibility patterns. New panels need recording-specific controls and provenance |
| Legacy session | `Experiment.jsx` refs `data`, `plan`, `clock`, `gate`; recording/replay/cursor state; `core.mjs` `newSession`, `appendSimulation`, `atTime`, bundle parsing | Keep separate from new laboratory store and clock. No shared mutable cursor or schema extension by changing channel count |
| Export/import | `Experiment.jsx` `importFile` and ZIP download; `core.mjs` `bundleFiles`, `readBundleFiles`, `validateBundle`, `migrateV1` | Existing ZIP/CSV workflow is whole-file, synchronous fflate; 80 MB archive and 240 MB declared unpacked caps. Useful patterns, unsuitable unchanged for large HDF5 or chunked data |
| Coaching/sensor placement | `workspace.mjs`: `normalizeLayout`, `coachingDecision`, `addOperatorNote`; `WorkspacePanels.jsx` | Keep seven-class quality/stability gating, operator notes and placement exports. These do not estimate 20 finger angles |
| Signals | `Experiment.jsx` `Trace` SVG window renderer and `prefix` | Existing rendering is not a bounded-memory 16-channel min/max decimator. Reuse styling, not an assumption that this already solves Phase 06 |

`src/experiment/core.mjs` freezes a four-channel, 2 kHz, ADC-count EMG schema, 100 Hz IMU, and seven wrist/forearm classes. It includes seeded synthetic generation and v1 migration. The new adapter must not identify Meta recordings as this hardware, apply its 0–4095 clipping gate to Meta values, invent an IMU, or convert continuous finger pose into these seven labels without a separately validated task.

Existing local session state is in memory, not durable IndexedDB persistence. Source search found no participant-data upload path in `src`; network fetches retrieve Allegro assets. `OrientationPanel.jsx` also has opt-in Web Serial at 115200 baud. This source audit is not a network-capture or security certification.

## 3. Human rig, surfaces and graphics inventory

### Current articulated model

`src/hand/physics.mjs` `createHand`, nested `link`, `step`, `advance`, `renderPose`, `setObservedPalmOrientation` own the human rig. Units: metres, seconds, UI joint targets in degrees converted using `RAD`; right hand, +Y distal, +X thumbward, +Z dorsal at rest. Bind transforms include applied base placement. Links retain `body`, `parent`, `joint`, `collider`, `shape`, `anchor`, `axis`, `range`, `kind`, and command state.

| Joint IDs | Count | Hierarchy / local axes |
| --- | ---: | --- |
| `rotation`, `flex`, `deviation` | 3 | Fixed base → forearm rotation (+Y) → flexion carrier (−X) → palm deviation (−Z) |
| `ring_CMC`, `little_CMC` | 2 | Palm → cupping metacarpals; axis (−0.8, −0.6, 0) |
| `{index,middle,ring,little}_spread` | 4 | Palm or cupping metacarpal → spread carrier, −Z |
| `{index,middle,ring,little}_{MCP,PIP,DIP}` | 12 | Spread carrier → serial phalanges, −X flexion |
| `opposition`, `thumb_CMC`, `thumb_MCP`, `thumb_IP` | 4 | Palm → +Y opposition → +Z CMC → two flexions about (−0.694, 0.72, 0); thumb display direction (0.72, 0.694, 0) |

Total 25 axes. `controls.mjs`/`motion.mjs` supply presets, curl synergies, wrist coupling and velocity/acceleration-limited targets. `step` clamps ranges and sets Rapier position motors with stiffness/damping before `world.step`. `advance` uses a fixed 1/120 s step and bounded elapsed time; `renderPose` interpolates previous/current solver poses with accumulator alpha. These are intentional simulation behaviors, **not reference reconstruction**.

### Renderer and retained assets

`src/hand/scene.mjs` `createScene(host, model)` creates a Three.js WebGL renderer, perspective camera, OrbitControls, CSS2D labels, lighting, shadow materials, fog, grid and body groups. `view` implements camera presets; `draw` updates geometry and overlays; `dispose` disconnects ResizeObserver, disposes controls/geometries/materials/renderer and removes DOM. Retain this rendering implementation and disposal lifecycle.

Reusable high-quality pieces:

- Procedural radius/ulna, eight named carpal forms, metacarpals, phalanges, joints, forearm shell, nail/details and translucent materials in `scene.mjs`.
- `digitSurface.mjs` `createDigitSurface(links)`: closed continuous digit envelope. It captures bind positions/rotations from three link bodies plus the first parent, uses shape length/radius/direction, and updates from four current world transforms. This construction-time body dependency must also be removed; changing only `draw` is insufficient.
- `skinning.mjs`: `skinTransform(bind,current)` calculates current × inverse-bind rigid displacement; `dualTransform`, `blendDual`, `transformPoint` perform normalized, sign-consistent dual-quaternion blending. This is already independent of Rapier. Input rotations are `{x,y,z,w}` and translations are `{x,y,z}`.
- `palmSurface.mjs` `createPalmSurface().update(bases,heads,dorsal)`: closed Catmull–Rom display envelope from four base/head points and dorsal direction, independent of collision response. Those points are currently assembled in `scene.draw` from palm/spread bodies.
- Tendon lines, connection tracing, fingertip trails, joint inspector/gizmo, camera controls and appearance toggles. Tendons and skin are illustrative display geometry, not measured anatomy or simulated tendon force.
- Four paired forearm electrode graphics and dorsal MPU6050 board/axes in `scene.mjs`; IDs `emg_ch1`…`emg_ch4`, `imu`. Positions respond to existing normalized sensor layout. Reuse materials/primitive builders later, with a **separate Meta band variant**. These are not optical motion-capture markers despite internal `markers` variable names.

### Hidden physics dependencies that must be separated later

1. `HandViewport.jsx` always initializes Rapier and `createHand`, even in IMU observation mode. Its RAF chooses trial advancement, observed orientation, or physics advancement, then `scene.draw`. Reset recreates model and scene.
2. `scene.mjs` imports `worldPoint`/`DIGITS` from `physics.mjs`. Camera targeting, static forearm, body groups, digit binds, palm mesh, connection paths and tendons use bodies or `renderPose`.
3. Collider wireframes call `collider.halfExtents/radius/halfHeight/translation/rotation`; object display always reads `model.ball`/`objectConfig`; contacts call `contactTelemetry`. Merely hiding overlays does not eliminate construction-time or unconditional ball dependencies.
4. `jointGizmo.mjs` imports `jointAngle` and `worldPoint` from physics; pointer angle comes from solver state even though pose callback is already injectable.
5. `setObservedPalmOrientation` rigidly rotates a **frozen solved hand** about the palm and mutates Rapier bodies. It does not reconstruct independent finger angles or global position.
6. `ExperimentHand.jsx` converts cue/stable class to motor presets with an independent physics clock; uncertainty produces a labeled neutral illustration. Do not reuse that fallback for missing recorded reference.
7. Trails currently append in draw order. A seekable deterministic replay must derive trails from a timestamp interval or clear/rebuild on seek; render history is not scientific data.

## 4. Robotics, scientific tests and deployment

`src/robot/{model,physics,scene,trial,manipulation}.mjs`, `RobotLab.jsx`, `ManipulationLab.jsx` are a separate Allegro V3 16-actuator implementation. `public/models/allegro/manifest.json`, source XML, CAD and LICENSE have pinned mass/inertia/FK fixtures and retained SimLab terms. These are robot graphics and dynamics, not a human EMG angle mapping. Do not alter them to accommodate Meta data.

`scripts/reference_backend.py` provides the offline MuJoCo adapter; `scripts/requirements-reference.txt` pins MuJoCo 3.6.0 and NumPy 2.5.3. `test_reference_backend.py`, both backend benchmark scripts and `compare-backends.mjs` support independent physics checks. Existing `evidence/REFERENCE_BACKEND.md` reports **42/48 qualification cases passing**, with drift/limit failures; this is historical evidence, not rerun here. A green software test suite does not override those failures or establish biological truth. Historical manipulation evidence retains the failed grasp baseline.

The 12 `coach_sim/tests/*.test.mjs` files cover experiment schema/quality, workspace coaching/placement, articulated hand connectivity/limits/contact, frame/IMU behavior, motion, skin/palm geometry, research scoring, robotics, Allegro, manipulation and backend fixtures. `hand/{validation,trials,roboticsEnvironment,imu,frames}.mjs` provide relevant pure math, export and protocol patterns. None presently validates emg2pose schema, its FK, replay synchronization, left-hand retargeting or inference. Existing screenshot/evidence files are historical and not a new runtime visual check.

CI: `.github/workflows/verify.yml` runs Node 22, `npm ci`, tests and build; `reference.yml` runs Python 3.12 reference tests and comparison pipelines. Local results/versions are in VALIDATION_RESULTS. `netlify.toml` builds `coach_sim`, publishes `dist`, and has no Python service. Build output includes Rapier/Three hand chunk ~2.81 MB (~985 kB gzip); do not add datasets or ML weights to it.

Although `.gitignore` lists `coach_sim/dist/`, legacy dist files remain tracked. The baseline build modified them; only generated changes were restored to HEAD. The recheck directs output to ignored `.verification-build/`. Existing ignored `.model-tools` contains CPython 3.12 MuJoCo binaries whereas `.model-venv` is Python 3.14. An isolated Python 3.12.10 runtime successfully ran the four reference tests against MuJoCo 3.6.0 / NumPy 2.5.3 without changing source. The default Python 3.14 invocation remains incompatible; see the explicit reproduction command in VALIDATION_RESULTS.

## 5. Accepted architecture (contracts proposed, not implemented)

One renderer implementation, two explicit posture sources:

```text
Existing controls → existing Rapier model → PhysicsPoseAdapter ─┐
                                                              ├→ existing scene/surfaces
RecordingAdapter → RecordingClock → official FK → retargeter ──┘
                         └→ EMG / validity / predictions / metrics cursor
```

`RigDefinition` is immutable display geometry: stable link IDs, parent IDs, anchors, bind world transforms, dimensions, local display axes, handedness and geometry version. Extract existing human definitions without changing their values in Phase 03/04. Keep official metric skeleton separate: CoachSim envelope dimensions must never substitute for upstream FK geometry in benchmark metrics.

Proposed interface, design notation only:

```ts
type RigidPose = { position: {x:number,y:number,z:number},
                   rotation: {x:number,y:number,z:number,w:number} };
type PoseFrame = {
  recordingId?: string; sampleIndex?: number; sourceTimeSec?: number;
  relativeTimeSec: number; source: 'physics'|'reference'|'prediction';
  valid: boolean; invalidReason?: string;
  transforms: ReadonlyMap<string, RigidPose> | null; // world, metres
  anglesRad?: Float64Array; // official order; unmodified source values
  geometryId: string; mappingVersion: string;
  side: 'left'|'right'; displayRoot: RigidPose;
};
interface RecordedPoseProvider {
  sampleAt(index: number): Promise<PoseFrame>; // pure for immutable recording/config
  dispose(): void;
}
// Intended scene boundary:
// createScene(host, rigDefinition, optionalPhysicsOverlay)
// scene.draw(poseFrame, appearance); scene.view(...); scene.dispose()
```

The physics adapter retains solver interpolation and diagnostics. The recorded provider never imports `physics.mjs`, initializes Rapier, advances time, clamps angles, calls motors, smooths commands, uses presets/synergies or solves collisions. Separate pure frame helpers from their current physics import paths. Renderer consumes resolved transforms and explicit angles; physics-only collider/ball/contact/gravity overlays are optional objects, not fake bodies required by a recording.

Five axes absent from Meta targets (`rotation`, `flex`, `deviation`, `ring_CMC`, `little_CMC`) default to **0 degrees, display-only**, plus a documented fixed root transform. User changes to root placement change presentation only, not reference pose, metadata or scores. Meta thumb CMC order and axes are not interchangeable with CoachSim `opposition` then `thumb_CMC`; no numeric mapping is accepted before Phase 04 fixtures.

Keep source-angle validation, FK error, mesh-retargeting distortion and anatomical uncertainty separate. An out-of-range reference is reported, not clamped into the engineering rig. Invalid reference yields `transforms:null` and a missing-reference indication; any retained last pose is explicitly stale and never scored. No neutral replacement. Optional between-sample display interpolation is separately labeled and cannot bridge invalid intervals. Left-hand rendering requires correct reflected axes, normals and triangle winding, with independent tests; negative object scale alone is not a validated mapping.

## 6. Local data/import and time design

- Phase 01: official mini archive and metadata only, user-local directory **outside the checkout and all synced/public directories**, safe extraction and manifest. Reject path traversal, absolute/drive paths, symlinks/hardlinks, duplicate names, unsupported members, excessive counts/expanded bytes. Keep originals immutable; capture actual SHA-256 (multipart ETag is not a checksum substitute).
- Phase 02: independent Python converter using isolated h5py/NumPy (SciPy only if needed). Read bounded HDF5 windows and emit versioned manifest plus indexed typed-array chunks. Do not install upstream training stack merely to inspect HDF5. Source dtypes and EMG units must first be established in Phase 01; preserve them rather than assuming ADC counts or microvolts.
- Proposed adapter manifest: format/version, original hash and filename, user/session/stage/side, split and generalization flags, source timestamp units/origin, nominal/measured rates, field order/dtypes/endian/shapes, raw-as-released EMG units, angle radians, invalid rule/version, chunk offsets/time bounds and hashes, source/code/converter versions. Distinguish catalog metadata from locally available bytes.
- `RecordingAdapter.readRange(startIndex,endIndex,signal)` returns bounded 16-channel EMG, 20-angle arrays, Float64 timestamps and validity/reason arrays. Preserve source Unix seconds and relative seconds; never round timestamps into a fabricated 2 kHz grid. Validate bounds, finite values, lengths and hash/schema consistency before activation. Preserve invalid source rows; finite EMG and valid IK are different gates.
- Browser imports explicitly selected local manifest/chunk files; bounded LRU cache and worker parsing, cancellable reads on seek/replacement, generation token to discard stale responses. Explicit disconnect releases buffers, object URLs and file references. Reuse fflate selectively for small exports, not existing whole-file unzip for large recordings; audit flagged fflate before introducing a new untrusted archive path.
- `RecordingClock` alone owns play/pause/seek/step/loop/speed. Display RAF reads clock time; it does not integrate pose. Binary-search stored timestamps; exact-sample stepping, defined duplicate timestamp handling and half-open intervals; report gaps rather than synthesizing continuity. Default background/tab behavior pauses with no hidden catch-up. Persist store when tab is hidden, suspend rendering, retain cursor/camera.
- The same resolved sample/time/mask drives reference hand, 16 traces, selected channel RMS and inspector. Prediction caches retain their own input/output intervals and context offset; never align by array length alone. Reject cache hash/model/config/recording mismatch. Official tracking initial reference pose is privileged, explicitly labeled; regression cannot receive reference pose as a predictor input.
- No uploads, remote participant URLs, automatic service or browser ML dependency. Optional local service is deferred and not required for the offline core. No recordings, checkpoints or UmeTrack geometry copied into `public`, Git, tests or browser bundle in this phase. Offline installation does **not** waive licensing duties.

## 7. Sources, licenses and next gate

Scientific/code audit and source links: [UPSTREAM_REVIEW.md](UPSTREAM_REVIEW.md). Exact paper SHA, official commit, code hashes and HEAD-only endpoint checks: [upstream-manifest.json](evidence/phase00/upstream-manifest.json). License decisions are component-specific: emg2pose CC-BY-NC-SA-4.0, UmeTrack CC-BY-NC-4.0, copied PyTorch3D helper BSD; model archive-specific notices have not been inspected. No upstream implementation was vendored.

Phase 01 is **ready for a scoped acquisition/inspection execution**, not started: establish isolated compatible Python environment, external data location, safe extraction, source/license manifest and real schema evidence. The mini endpoint is reachable. Do not download the full dataset or weights. Resolve actual dtype/units/handedness/zero-mask behavior from files and official loader, document conflicts and malformed-input tests. FK/visual mapping stays deferred to Phases 03–04; inference/checkpoint-specific licensing to Phase 10. Existing Python ABI and JS advisories remain explicit parallel remediation items; neither permits claiming the new lab validated.

## Phase 02 implementation note — 2026-12-07

This document retains the original Phase 00 audit above. Local conversion/import is now implemented as described in [RECORDING_ADAPTER.md](RECORDING_ADAPTER.md): independent format and immutable source, indexed File slices, bounded worker reads, cancellation/generation guards and local inspector inside Data Logs. The legacy ZIP/session schema and physics/renderer are unchanged. Recorded pose providers, clock and rig mapping remain future work, not implied by the adapter. Phase 01 and 02 acceptance results are in IMPLEMENTATION_PROGRESS and VALIDATION_RESULTS.

## Phase 03 audit follow-up — 2026-12-07

[KINEMATIC_MAPPING.md](KINEMATIC_MAPPING.md) now gives the complete 25-axis inventory, source paths, skin construction/draw dependency trace, official-label candidates and a proposed minimal transform contract. Its actual zero-step runtime inventory and existing-UI screenshots support Phase 03 acceptance only. No renderer extraction, recorded pose provider or Phase 04 reference mapping has been implemented. All earlier audit narratives above retain their historical scope.

## Phase 04 implemented boundary

The existing scene now consumes link IDs, explicit bind poses and current world poses. The legacy HandViewport supplies physicsSceneSource, which alone adapts bodies, joint angles and contact telemetry. The recordedPose provider supplies deterministic transforms from referenceFK without importing the solver. Both paths reuse the same scene, surfaces, materials and camera infrastructure.

ReferenceHandViewport is a static-frame integration component, not a workspace route or recording clock. Playback remains Phase 05. Canonical reference landmarks and approximate display transforms remain separate outputs; see [REFERENCE_KINEMATICS.md](REFERENCE_KINEMATICS.md) for measured errors, coordinate conventions and external geometry requirements.

## Phase 05 implemented playback

The emg workspace tab mounts LocalRecordingImport in playback mode alongside the unchanged Data Logs mode. RecordingPlayback owns a RecordingClock, local verified geometry and the current worker result; sampleAt resolves absolute source times through the existing adapter. RecordedHandViewport retains the single existing scene and updates explicit poses without solver imports. Hidden tabs pause playback while retaining local selection, geometry and camera. See PLAYBACK.md for semantics and validation; synchronized signal charts remain Phase 06.

## Phase 06 implemented signals

RecordingPlayback sends its current signal settings with each source sample request. The same import worker performs a bounded time-window read and full-resolution analysis before returning the row plus summarized signals. SignalPanel and RecordedHandViewport consume that single published result. The source timestamp drives both displays; clock cursor and completed source timestamp retain their distinct meanings. See SYNCHRONIZED_SIGNALS.md for exact RMS/PSD/gap/decimation definitions and measured bounds. No legacy sensor schema or renderer changes.

## Phase 07 implemented sensor variant

signals.mjs supplies cursorRms independent of trace mode in the same worker result. RecordingPlayback shares source-channel selection between WristbandPanel, SignalPanel and RecordedHandViewport. The existing scene creates metaBand only for recorded mode, attaches it to the existing forearm group, handles contact ray picking and disposes listeners/resources. electrodeGeometry shares the original cylinder primitive without changing legacy dimensions/placements. No second renderer or physics path was introduced; WRISTBAND_MAPPING documents approximate geometry and source topology.

## Phase 08 acquisition reconstruction boundary

The existing `hand/scene.mjs` renderer factory accepts `mode: laboratory`, branching to procedural `hand/laboratoryScene.mjs` before solver/reference-pose access. It reuses Meta wristband graphics without feeding them recording values. `emg/ExperimentalLaboratory.jsx` offers equipment inspection, camera controls and procedural guidance; `emg/laboratory.mjs` holds source/uncertainty descriptions. The recorded subtree remains mounted and inactive while reconstruction draws; returning retains the last completed atomic sample and disposes the lab context. Legacy physics and four-channel coaching schemas are unchanged. See EXPERIMENTAL_LABORATORY.md.

## Phase 09 marker/acquisition boundary

`emg/opticalMarkers.mjs` transforms representative local marker offsets using the deterministic recorded display poses and computes optional synthetic visibility and source-window trajectories. `hand/opticalMarkers.mjs` supplies marker meshes and line buffers to the existing scene only in recorded mode. `OpticalMarkerPanel.jsx` clearly separates those layers from source rows/masks. `invalidReference.mjs` searches the adapter mask via the worker; no validity is synthesized. `AcquisitionPipeline.jsx` and `acquisitionProtocol.mjs` provide explanatory stages and synthetic timing in the existing lab reconstruction. No Rapier, inference or hardware acquisition path is added. See OPTICAL_MARKERS.md for transform/retention/provenance contracts.

## Phase 10 offline inference boundary

scripts/emg_inference.py verifies external upstream, weights and source before official CPU inference. Regression accepts EMG only; tracking adds one valid reference seed. Public-forward parity and perturbation are separate checks.

emg/predictionCache.mjs verifies cache identities, hashes and every timestamp/mask through the existing worker. PredictionCache.jsx is mounted in RecordingPlayback, pauses transport during import and reads the existing published source index. Numeric predictions never enter the hand renderer, Rapier, coaching or legacy session schema. See OFFICIAL_INFERENCE.md.

## Phase 11 comparison boundary

RecordingPlayback retains the validated cache and derives a prediction frame from exactly the same completed source sample as reference/signals. recordedPose.prediction uses the existing FK/retargeting path but does not apply the reference missing-zero sentinel. RecordedHandViewport passes an optional comparison frame into the existing scene.

hand/scene.mjs draws two scissored views using one WebGLRenderer, the same surface meshes and shared camera; the source frame, projection and viewport are restored in finally. Orbit damping advances once. Comparison suppresses band/marker overlays and picking; ordinary recorded and physics draws remain the existing path.

ComparisonMetrics.jsx reads the full bounded cache interval via the existing worker, then calls comparisonMetrics.mjs with verified local geometry. It yields every 256 rows and supports cancellation. The independent FK skeleton supplies position metrics; skin geometry is never measured. Local JSON/CSV exports contain summary values and provenance, not source arrays. See COMPARISON_METRICS.md.

## Phase 12 posture research boundary

PostureResearch.jsx mounts as a collapsed panel in RecordingPlayback, sharing its pause and source-row seek actions. import.worker.mjs accepts postureResearch and calls postureResearch.mjs using the current verified adapter and cancellation signal. Scan generation is checked before publication. No geometry, renderer, physics, coaching or session-schema change.

The scanner reads 8192-row chunks, retains at most one candidate window, and returns only derived summaries. It splits on source invalidity/gaps, computes actual-time derivatives and window features, and enforces 2-million-row/2000-window/32768-pending-row limits. Nearest-neighbor ranking operates on the returned same-recording summaries with a temporal guard and no fitted normalization. Local JSON/CSV downloads preserve source/threshold provenance; raw arrays are not returned in the report. The Phase 11 browser verifier accepts an optional evidence directory so regression runs preserve historical evidence.
