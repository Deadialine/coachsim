# Implementation progress

| Phase | Status | Evidence |
| --- | --- | --- |
| 00 Repository audit | **Documentation acceptance complete, 2026-12-07** | [ARCHITECTURE.md](ARCHITECTURE.md), [UPSTREAM_REVIEW.md](UPSTREAM_REVIEW.md), [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md) |
| 01 Dataset acquisition and inspection | **Acceptance complete, 2026-12-07** | [DATASET_SCHEMA.md](DATASET_SCHEMA.md), [actual inspection](evidence/phase01/inspection.json) |
| 02 Recording adapter and local import | **Acceptance complete, 2026-12-07** | [RECORDING_ADAPTER.md](RECORDING_ADAPTER.md), [roundtrip](evidence/phase02/roundtrip.json), [browser](evidence/phase02/browser.json) |
| 03 Existing hand asset and rig audit | **Acceptance complete, 2026-12-07** | [KINEMATIC_MAPPING.md](KINEMATIC_MAPPING.md), [rig inventory](evidence/phase03/rig-inventory.json), [visual evidence](evidence/phase03/visual.json) |
| 04 Reference FK and retargeting | **Acceptance complete, 2026-12-08** | [REFERENCE_KINEMATICS.md](REFERENCE_KINEMATICS.md), [parity](evidence/phase04/fk-parity.json), [visual evidence](evidence/phase04/visual.json) |
| 05 Real-data hand playback | **Acceptance complete, 2026-12-08** | [PLAYBACK.md](PLAYBACK.md), [browser acceptance](evidence/phase05/browser.json) |
| 06 Synchronized EMG signals | **Acceptance complete, 2026-12-08** | [SYNCHRONIZED_SIGNALS.md](SYNCHRONIZED_SIGNALS.md), [browser evidence](evidence/phase06/signals-browser.json) |
| 07 Wristband and electrodes | **Acceptance complete, 2026-12-08** | [WRISTBAND_MAPPING.md](WRISTBAND_MAPPING.md), [browser evidence](evidence/phase07/browser.json) |
| 08 Experimental laboratory | **Acceptance complete, 2026-12-08** | [EXPERIMENTAL_LABORATORY.md](EXPERIMENTAL_LABORATORY.md), [browser evidence](evidence/phase08/laboratory-browser.json), [playback regression](evidence/phase08/playback-regression/browser.json) |
| 09 Optical markers and acquisition pipeline | **Acceptance complete, 2026-12-09** | [OPTICAL_MARKERS.md](OPTICAL_MARKERS.md), [browser evidence](evidence/phase09/optical-browser.json), [validation](VALIDATION_RESULTS.md) |
| 10 Official model inference | **Acceptance complete, 2026-12-09** | [OFFICIAL_INFERENCE.md](OFFICIAL_INFERENCE.md), [validation](VALIDATION_RESULTS.md), [browser](evidence/phase10/prediction-browser.json) |
| 11 Comparison and metrics | **Acceptance complete, 2026-12-09** | [COMPARISON_METRICS.md](COMPARISON_METRICS.md), [independent parity](evidence/phase11/metric-parity.json), [browser](evidence/phase11/comparison-browser.json) |
| 12 Static posture and ambiguity research | **Acceptance complete, 2026-12-10** | [STATIC_POSTURE_RESEARCH.md](STATIC_POSTURE_RESEARCH.md), [independent parity](evidence/phase12/posture-parity.json), [browser](evidence/phase12/posture-browser.json) |
| 13 Sensor ablation and virtual experiments | **Acceptance complete, 2026-12-10** | [Implementation](SENSOR_ABLATION_VIRTUAL_EXPERIMENTS.md), [independent verification](evidence/phase13/independent-verification.json), [browser](evidence/phase13/browser.json) |
| 14 Final integration and independent audit | **Audit acceptance complete, 2026-12-10; release gates remain** | [Final audit](FINAL_AUDIT.md), [reproduction](REPRODUCTION_PHASE14.md), [evidence](evidence/phase14) |

Phase 00 audited baseline `77f85bb55022f9d43c124941e01ece7e62c2dc26` on `docs/emg-hand-pose-lab`. Initial completion commit: `90bad206c494615f49450fe88049cdd77c47d3c9`, **`docs: complete Phase 00 EMG hand pose audit`**. The requested Phase 00 recheck is committed separately with subject **`docs: revalidate Phase 00 and resolve Python audit blocker`**.

Delivered exact reusable paths, current transform/physics dependencies, proposed deterministic pose/render and local import contracts, component license gates, source hashes and scientific caveats. All six original documents were read; MASTER_SPECIFICATION and PHASES remain unchanged. No production implementation, new dependency, recording download, weight download, inference, merge, push or deployment.

Baseline checks: clean `npm ci` succeeded; 56/56 JS tests passed; production build passed. `npm audit` exit 1 reports 17 advisories. Python reference test exit 1 before execution due to local Python 3.14 / cp312 MuJoCo mismatch. Full outputs are linked in VALIDATION_RESULTS; these failures remain explicit and do not masquerade as green checks.

Accepted decisions: preserve existing graphics; decouple recorded transforms from Rapier at construction and draw time; separate reference geometry from display geometry; retain legacy four-channel/IMU schema and six workspaces; use one recording clock and local chunked files with provenance. Unknown reference is missing, never neutral. Five absent axes and global placement are display-only. See [DESIGN_DECISIONS.md](DESIGN_DECISIONS.md).

Blockers/limitations: actual schema/dtypes/units require Phase 01 files; thumb/left-hand/geometry-scale parity requires Phase 04; checkpoint-specific notice/inference parity requires Phase 10; existing dependency advisories and Python ABI need separate remediation. No emg2pose accuracy, FPS, latency or anatomical validation exists yet.

**Ready to proceed to Phase 01's scoped local acquisition/inspection**, with external storage, compatible Python environment, safe extraction and hashes. This readiness does not clear public artifact distribution or later gates. Stop here; no Phase 01 work is included.

### Phase 00 recheck — 2026-12-07

Read all six governing documents again; verified Phase 00 has no prerequisite implementation phases. Worktree was clean at `90bad20`; current source/graphics, lockfile, CI and deployment configuration remain identical to original baseline. Rechecked viewport/scene/gizmo/skinning dependencies; architecture decisions remain unchanged. Corrected the source-path base convention in ARCHITECTURE.

Resolved the local Python validation blocker with official isolated CPython 3.12.10, without modifying production code or system Python. **4/4 reference tests pass**, **56/56 JavaScript tests pass**, and production build passes (output redirected to ignored verification directory). Original failure and new successful outputs are both retained; see VALIDATION_RESULTS. Dependency advisories and later scientific/license gates remain open. No dataset/weight acquisition, push, merge, deployment or Phase 01 work.


### Phase 01 — 2026-12-07

Prerequisite Phase 00 verified complete at `9fdb6c3b0b41ef1d822312560f3397dad60e3ae2`; branch initially clean. All six governing documents and current inspection/reference test interfaces reviewed. Earlier paragraphs describe historical Phase 00 status, not current acquisition status.

Downloaded only official mini and metadata into ignored nonsynced external storage; pinned both hashes and all extracted files. Added safe acquisition and read-only HDF5 inspection, isolated dependency requirements and 15 malformed/schema tests. Executed the actual pinned official loader on all 30 files: 4,218,756 rows, 659,172 invalid IK rows, 90 exact sample probes and full-mask agreement. Documented 15 stages, both hands, catalog versus smoke splits, raw EMG unit uncertainty and timestamp variability.

Validation: 15/15 acquisition/schema tests, 4/4 existing Python reference tests, 56/56 JavaScript tests; production build passed. See VALIDATION_RESULTS for commands, evidence and setup corrections. No application, graphics, physics, lockfile, public data, weights, merge, push or deployment changes. Commit scope: inspection scripts/tests/requirements, environment ignore and phase documentation/evidence.

**Phase 01 acceptance complete; ready for Phase 02 local conversion/import. Phase 02 remains not started.** Physical EMG scaling is unresolved; import must retain raw-as-released units. The mini set cannot establish benchmark generalization. No pose/FK, inference, browser performance or anatomical validation is claimed.


### Phase 02 — 2026-12-07

Started from clean Phase 01 commit `997a9c0` on the requested branch. Read all six governing documents, prior architecture/schema/evidence and current Experiment/legacy import interfaces. Phase 00 and 01 prerequisites are complete. Historical phase narratives above remain historical.

Delivered immutable-source offline conversion, versioned indexed binary recording files, an independent bounded browser adapter and worker, and a local folder/sample inspector inside Data Logs. Full source metadata, timestamps, channel/joint order, validity, SHA-256 and license provenance are preserved. Existing graphics, physics, legacy four-channel sessions and exports are unchanged. No new laboratory route, playback/FK implementation or Phase 03 work.

Acceptance: two real recordings converted, every one of 285,326 rows roundtripped exactly to HDF5, original hashes unchanged; 10 HDF5 probes compared exactly through browser adapter and worker, including chunk boundaries. Actual browser folder import, availability/side filters, timestamp/sample access, invalid-index recovery, tab state preservation and disconnect passed. Tests cover corrupt/missing files, identity/units/index disagreement, nonfinite values, invalid masks, cancellation, cache bounds, read-only behavior and failed conversion cleanup.

Tests/build and actual browser/network observations are recorded in VALIDATION_RESULTS. No recordings, converted binaries, raw probes or weights are committed. No merge, push or deployment. **Ready for Phase 03 rig audit; Phase 03 has not started.** Physical EMG scaling, later FK/inference validation, benchmark coverage, browser portability and existing dependency advisories remain explicit limitations.


### Phase 03 — 2026-12-07

Started from clean `803cb4a` on the requested branch. Read all six governing documents and verified Phase 00 architecture, Phase 01 source/schema evidence and Phase 02 exact roundtrip/browser acceptance. Current hand, renderer, physics and Phase 02 adapter remain unchanged.

Delivered KINEMATIC_MAPPING: 25 axes, parent-local centers, runtime world bind poses, units, limits, handedness and thumb order; 20 official-label correspondence candidates with signs/bases explicitly unverified; construction/draw dependency inventory and proposed value-only transform interface. Added reproducible read-only rig and browser audit scripts plus actual screenshots, source hashes and test evidence. The local official source checkout is clean at the existing pinned commit.

Actual inventory: 25 unique joints, five finite digit bind meshes, no physics steps in the inventory. Actual UI inspection: open anatomy, opaque palmar surface and curled side anatomy, no page errors/viewport alerts. Visible surface seams and label overlap documented; no anatomical or left-hand accuracy inferred. 62 JavaScript and 22 Python tests passed; production build passed. Full commands/results in VALIDATION_RESULTS.

**Phase 03 acceptance complete; ready for Phase 04 reference FK/retargeting when requested. Phase 04 has not started.** Thumb mapping, side mirroring, reference units/geometry and independent numerical parity remain required gates. No production changes, data/weight copies, merge, push or deployment.


### Phase 04 — 2026-12-08

Started clean at `f4e60ac`; prerequisites 00–03 verified. Implemented independent source-axis FK, deterministic pose provider, explicit bind/pose scene boundary and physics adapter while retaining existing geometry/physics behavior. Upstream geometry and all real fixtures remain external. Native/reflected reference conventions are distinguished from left/right display side; no undocumented native-hand assumption enters metric output.

188 actual official numerical fixtures pass (synthetic and seeded valid real samples). Maximum reference landmark error 8.53e-14 mm; generic display fingertip distortion up to 65.44 mm is separately reported and prohibits anatomical measurement claims from the skin. Both-side neutral/combined and legacy rendering visually checked, no solver import during reference display. 68 JavaScript tests, 22 Python tests and production build pass. See REFERENCE_KINEMATICS and VALIDATION_RESULTS for exact results and compatibility corrections.

Ready for Phase 05 playback integration, not begun. Future UI must retain missing-reference labels, canonical reference coordinates, unobserved wrist/root status, geometry provenance and prominent approximate-display warning. No merge, push, deployment, dataset/weight bundling or inference.

### Phase 05 — 2026-12-08

Started clean at 8106560; verified prerequisite phases 00–04 and read all six governing documents. Added the EMG Hand Pose Lab workspace tab, a single recording-relative clock, worker timestamp sample lookup, transport controls, verified local geometry import and persistent existing-scene playback. Recorded poses remain separate from physics; legacy coaching and Data Logs state are retained.

Actual two-recording browser acceptance verifies source timestamp/mask against ten HDF5 probes, both display sides, invalid reference hiding, sample steps, rapid seeks, loop/restart, speed, tab preservation and disconnect. Legacy session identity/duration/export availability and original importer regression passed. 72 JavaScript tests, 22 Python tests and production build passed. See VALIDATION_RESULTS and PLAYBACK for evidence and limitations, including nonidentical screenshot hashes.

Phase 05 acceptance complete; ready for Phase 06 synchronized signals, not begun. No data/geometry/weights bundled, no inference, merge, push or deployment.

### Phase 06 — 2026-12-08

Started clean at 81a5c5d on the requested branch; prerequisite phases 00–05 and all six governing documents verified. Implemented atomic source-row/16-channel signal windows on the existing playback clock, raw/rectified/trailing RMS views, min/max envelopes, source-channel isolation, time-span controls, chart seeking and conditional short-window PSD. Existing graphics, solver, legacy four-channel schema and coaching functionality remain unchanged.

Actual HDF5/NumPy acceptance covers two real recordings, ten source probes and 480 channel/RMS comparisons; raw values exact, RMS/PSD/frequency discrepancies below the stated 1e-8 tolerance. Live browser check found zero hand/signal cursor mismatches. Performance and bounded-array/cache evidence are recorded with machine/scope limitations. 77 JavaScript tests, 22 Python tests, production build, signal UI tests, playback/legacy-session and importer regressions pass.

Phase 06 acceptance complete; ready for Phase 07 wristband/electrodes, not begun. See SYNCHRONIZED_SIGNALS and VALIDATION_RESULTS. No data/geometry/weight bundling, inference, merge, push or deployment.

### Phase 07 — 2026-12-08

Started clean at 2fb9ebc; phases 00–06 and governing documents verified. Rechecked publication device topology and release polarity treatment. Added a distinct recorded-only Meta band using existing renderer/materials and a shared, vertex-identical legacy electrode primitive. Same source-channel identity drives the band selector, 3D contact picking and traces; RMS heat values remain independent of trace mode and use the single published recording row.

Actual both-side browser acceptance: all 16 selections, contact picking, 1,440 independent NumPy RMS comparisons, unchanged raw signs, invalid IK handling, display controls and legacy four-MyoWare/one-MPU6050 layout. Tests/build and signal regressions are recorded in VALIDATION_RESULTS. No original data, geometry, weights or CAD assets bundled.

Phase 07 complete; ready for Phase 08, not begun. Physical geometry, channel angular coordinates, terminal polarity assignment and auxiliary wiring are explicitly schematic/unknown. The related 48-contact device description is not asserted to identify each emg2pose acquisition unit. No merge, push or deployment.


### Phase 08 - 2026-12-08

Verified Phase 00-07 prerequisite evidence and branch at `696201a`. Added a separate interactive acquisition reconstruction using the existing renderer factory and wristband primitives: generic participant, 26 cameras, two bands, capture box, instruction display, workstation, equipment inspection, camera controls and six setup steps. Published the source/uncertainty table in the UI and EXPERIMENTAL_LABORATORY.md. All room geometry is explicitly representative; no source recordings drive the mannequin and no signals/calibration/trajectories are fabricated.

Preserved the existing recorded subtree and corrected last-row restoration across reconstruction/tab switches. Validation: 84 JavaScript tests, 22 Python tests and production build passed; laboratory UI and two-recording playback/signal regressions passed. Details, actual measurements and limitations are in VALIDATION_RESULTS.md and evidence/phase08. Ready for separately requested Phase 09; marker/pipeline work has not begun. Scoped local commit only; no merge, push or deployment.

### Phase 09 - 2026-12-09

Verified Phase 00-08 prerequisites and clean starting commit `d566f36`. Added 19 segment-attached markers to the existing recorded-hand renderer, descriptive site selection, paused source-window trajectories, explicitly synthetic single-camera visibility and an actual invalid-reference search. Added seven acquisition stages and an idealized timing diagram to the existing laboratory. Original marker tracks are not available in the inspected mini files; all representative attachment coordinates and synthetic assumptions remain visible/documented.

Validation: 91 JavaScript tests, 22 Python tests and production build passed. Both-side browser checks covered all marker selectors, 31-point trajectory previews, source invalid rows 28969/24901, missing-reference hiding, pipeline controls and mobile layout. Existing real-data playback, legacy-session and HDF5/NumPy signal regressions pass. See OPTICAL_MARKERS.md and VALIDATION_RESULTS.md for evidence and exact limits.

Phase 09 complete. Ready for separately requested Phase 10, subject to its checkpoint licensing/configuration/official parity gates; no inference work begun. No merge, push, deployment, restricted artifact bundling or scientific accuracy claim.

## Phase 10 - 2026-12-09

Verified phases 00-09 at clean starting commit a849128 and all six governing documents. Added local hash-pinned acquisition for three official models, offline CPU inference, binary caches and an existing-clock numeric inspector. Existing graphics, physics and legacy sessions are preserved.

Six real windows across both hands produce 60000 output rows, exact official-forward parity and no subsequent-label dependence. 95 JS tests, 27 Python tests, production build and prediction/playback/signal browser checks pass. See OFFICIAL_INFERENCE.md and VALIDATION_RESULTS.md.

Phase 10 acceptance complete with no remaining technical blocker. Ready for separately requested Phase 11, not begun. No accuracy metrics, prediction overlay, full benchmark claim, restricted artifact bundling, push, merge or deployment.

## Phase 11 - 2026-12-09

Verified phases 00-10 and clean starting commit f8bd047 on docs/emg-hand-pose-lab; read the six governing documents. Added side-by-side reference/prediction through one existing renderer, identical geometry and camera, with source-row synchronization and explicit missing views. Added official metric definitions plus supplemental joint/finger RMSE, coverage, offline timing and local JSON/CSV exports. Geometry, checkpoint, interval, source and mask provenance remain explicit.

Independent actual official-metric and NumPy checks across six real cached windows pass (max absolute difference 1.0658141036401503e-14, tolerance 1e-8). All six browser comparisons and exports pass; both sides and missing-reference/outside-cache views inspected. 100 JS tests, 27 Python tests, production build and existing playback/signal regressions pass.

Phase 11 complete with no unresolved implementation blocker. Results describe selected mini validation windows only, not model ranking or full benchmark; tracking seed and unequal model intervals are disclosed. Ready for separately requested Phase 12, not begun. No restricted array/weight bundling, push, merge or deployment.

## Phase 12 - 2026-12-10

Verified phases 00-11 at clean starting commit a78bdc6, branch docs/emg-hand-pose-lab, and reviewed the six governing documents. Added bounded worker-based contiguous-valid window analysis, timestamp-aware speed, population SD, duration/gap gates, 16-channel EMG features, configurable sensitivity, same-recording nearest-neighbor controls and local interval JSON/CSV exports. Original graphics, physics, source arrays, comparison and session paths are preserved.

Independent HDF5/NumPy checks cover both full converted recordings and 0.5/1/2 s windows: 215 windows, 37776 numeric comparisons, max difference 9.265477274311706e-12, exact boundaries/counts/rankings. Default thresholds produce zero stationary windows; a separately labeled 30 deg/s sensitivity run yields two one-second windows per hand without changing defaults. Browser exports/controls/cancellation/seeking pass. 105 JS tests, 27 Python tests, build and existing comparison/playback regressions pass.

Phase 12 complete with no unresolved technical blocker. Findings are descriptive within one user/session/movement stage, not controlled holds, causal ambiguity or benchmark generalization. Ready for separately requested Phase 13, not begun. No push, merge, deployment or raw recording/weight bundling.

## Phase 13 - 2026-12-10

Verified phases 00-12 and clean starting commit 764bf7e on docs/emg-hand-pose-lab; read all six governing documents. Added paired frozen-checkpoint channel subset/noise/index-shift experiments, explicit unrun retraining, local result inspection, virtual protocol editor/import/export and cancellable recorded-source acquisition gates. Existing rendering, physics, source adapters and legacy sessions remain intact.

36 real forwards across three models/two recordings/six conditions; independent HDF5 metrics match exactly, six baseline predictions match previous cache bytes, 30 non-noise input hashes independently match. Both-hand browser protocol/export/cancel/rejection checks and prior comparison/playback regressions pass. 110 JavaScript tests, 31 Python tests and production build pass. Full evidence and reproduction are in SENSOR_ABLATION_VIRTUAL_EXPERIMENTS.md and VALIDATION_RESULTS.md.

Phase 13 complete; no implementation blocker. Data are held-out-user validation windows from one user/session, not a new test set or full benchmark. Retraining remains not run (no official training split locally); protocol results annotate recorded replay and do not acquire hardware data or establish controlled holds. Ready for separately requested Phase 14, not begun. No push, merge or deployment.

## Phase 14 - 2026-12-10

Verified Phase 00-13 acceptance at clean 4ff7a95. Audited requirements against code and evidence, reproduced conversion/inference/posture checks from a fresh checkout with external verified inputs, measured production performance/cleanup, checked pinned licenses and bundle boundaries, and exercised the integrated browser workflows. See FINAL_AUDIT.md for the traceability matrix and REPRODUCTION_PHASE14.md for exact commands.

110 JS tests and 32 Python tests pass; clean and working production builds pass. All six fresh predictions match old bytes; 285326 converted rows match HDF5; 188 FK fixtures pass; posture/ablation/protocol independent checks and playback/signal/band/lab/optical/comparison/research browser checks pass. Recorded poses remain outside Rapier; existing graphics/legacy application code is unchanged.

Corrected the independent ablation mask oracle, empty-log false success and stale optical harness selector; isolated evidence destinations. Compatible dependency updates, including fflate 0.8.4, reduce npm audit findings from 17 to 5 (no critical, one high remains). This is not security sign-off. Three disconnect cycles return worker/RAF/canvas counts to zero; retained JS heap increases, so no zero-leak claim.

Phase 14 audit acceptance complete. Local research use is ready within limits; broad release remains gated by remaining dependency findings, licensing/distribution review and broader/longer validation. No further phase is defined. No push, merge or deployment.
