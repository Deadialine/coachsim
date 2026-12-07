# Sequential Codex prompts

Use one phase per session. Every prompt below includes the same mandatory execution contract. Phase dependencies are sequential unless Phase 0 establishes an explicitly safe alternative. If a gate fails, fix it or document the blocker before dependent work.

## Phase 00 — Repository audit

```text
Implement Phase 00 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Inspect actual route/controller, scene draw and skinning transform contract, physics links and joint IDs, sensor assets, test/evidence conventions, static deployment and local data privacy. Pin upstream paper/code and verify license of each component. Inventory reusable paths and baseline npm test/build. Design a separate deterministic pose provider and local import architecture; no production changes yet.

Acceptance gate: ARCHITECTURE.md with exact paths, interfaces, dependencies, baseline results, scientific sources and license gates; identify unresolved risks.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 01 — Dataset acquisition and inspection

```text
Implement Phase 01 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Download only official mini archive and metadata to ignored local directory; safe extraction, checksums, pinned manifest, inspect HDF5 actual fields, dtype, units, sample interval, side and mask with official loader; inspect real samples and stage coverage. Do not fetch full dataset or commit data.

Acceptance gate: DATASET_SCHEMA.md, reproducible installer/inspection command, schema report with actual file ID and counts; tests for malformed/invalid input.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 02 — Recording adapter and local import

```text
Implement Phase 02 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Implement immutable source access and offline Python conversion into indexed binary chunks with timestamps, 16 EMG, 20 angles and mask; browser local file import, time range access, available vs metadata-only filters, bounded memory, no public bundle or uploads. Reuse existing ZIP/typed array infrastructure where appropriate without changing legacy schema.

Acceptance gate: Real recording imported, values and timestamps compared to HDF5 across beginning/middle/end, corrupt/missing file errors and roundtrip tests.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 03 — Existing hand asset and rig audit

```text
Implement Phase 03 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Trace scene, skinning, surface, frame and link transforms. Identify all 25 axes, joint centers, units, rest pose, handedness, thumb order. Define minimal rendering interface for deterministic bone transforms, separate from Rapier. Preserve all legacy models.

Acceptance gate: KINEMATIC_MAPPING.md mapping candidates and exact source paths, visual rig inspection, proposed transform contract; no unverified mapping asserted.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 04 — Reference FK and retargeting

```text
Implement Phase 04 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Pin official joint definitions and FK; use permitted reference implementation or independently derived equivalent. Build 20-DOF deterministic provider for existing skin, verify signs/order/units, left/right, extra five display-only axes, no motor targets, filtering, clamp or contact. Test neutral, individual and combined rotations, random real samples; report reference and visual errors separately.

Acceptance gate: Independent numeric comparisons with official reference fixtures, tolerances justified, visual inspection of thumb and both hands, unchanged physics tests.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 05 — Real-data hand playback

```text
Implement Phase 05 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Integrate route/tab into workspace without resetting existing sessions. Implement recording clock, seek/play/pause/step/loop/speed, deterministic pose and invalid frame indication; local recording browser; show source/time/hand side and global pose assumption. No dummy fallback.

Acceptance gate: Real recording demo with reproducible timestamps and pose, tests for seeking/invalid labels/cross-tab preservation; screenshots or actual visual evidence.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 06 — Synchronized signals

```text
Implement Phase 06 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Render all 16 real channels with shared cursor, raw-as-released units, RMS and rectification, selected channel, time-range and min/max decimation. Implement frequency analysis if suitable. Test data/time alignment and memory limits; do not reuse four-channel schema as 16-channel data.

Acceptance gate: Source sample comparisons, waveform/pose synchronization at arbitrary seek, performance evidence, functional chart controls.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 07 — Wristband and electrodes

```text
Implement Phase 07 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Reuse existing sensor geometry and styling, add distinct Meta band variant, verify channel indexing, physical contacts vs differential pairs, gap, polarity and left/right. Individual selectable channels and RMS heatmap synchronized with traces. Unknown geometry clearly approximate.

Acceptance gate: Source-backed device mapping, 16 selections correct, real envelope values verified, legacy four-channel sensor layout unchanged.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 08 — Experimental laboratory

```text
Implement Phase 08 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Add interactive Three.js lab view using existing renderer: participant, 26 cameras, two wristbands, capture volume, instruction display, workstation, equipment inspection, orbit/zoom and procedural setup steps. Separate reconstruction from recorded data; label unknown dimensions/positions.

Acceptance gate: Research setup source table, visible reconstructed labels, functional camera controls and stage instructions, real playback still works.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 09 — Optical markers and acquisition pipeline

```text
Implement Phase 09 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Verify 19 marker locations per hand from paper/referenced protocol. Implement segment attachments, marker toggles, trajectory and simulated visibility; distinguish recorded vs FK vs synthetic, no false original trajectories. Illustrate calibration, 60 Hz capture, 2 kHz EMG, alignment, IK and interpolation.

Acceptance gate: Marker transform tests, documented provenance and timing, visible acquisition stages, invalid IK examples.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 10 — Official model inference

```text
Implement Phase 10 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Review checkpoint licenses and official configs; install only allowed weights locally, pin hashes, implement offline Python inference/cached binary predictions. Verify preprocessing and model names, regression EMG-only vs tracking initial pose. No label leakage; use official split.

Acceptance gate: Parity test against official outputs on real samples, provenance, timing and explicit failures; no claim of full benchmark from mini.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 11 — Comparison and metrics

```text
Implement Phase 11 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Side-by-side/overlay reference and prediction sharing geometry/clock/cameras; compute official metric definitions and separate extra MAE/RMSE/per-finger/fingertip errors, valid coverage and latency; exclude invalid frames. Export reproducible results.

Acceptance gate: Independent metric checks and real prediction demo, geometry and mask provenance, no fake scores.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 12 — Static posture and ambiguity research

```text
Implement Phase 12 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Implement timestamp-aware derivative, variance, duration and validity gates with configurable proposed thresholds, export intervals and EMG features. Nearest-neighbor comparisons same pose/different EMG and reverse; control temporal overlap, subject/session and train-only transforms. Sensitivity analysis; distinguish stationary inferred intervals from controlled holds.

Acceptance gate: Real interval exports, deterministic tests, threshold sensitivity, illustrative findings with sample sizes and limitations.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 13 — Ablation and virtual experiment

```text
Implement Phase 13 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Implement inference channel masking versus retraining as separate experiments, subset selection, noise and circular shift proxies, held-out evaluation. Add virtual protocol editor for target angles, tolerance, hold, repeats, load/rest metadata and acquisition gating; no fabricated physiological EMG. Preserve source adapters for future real hardware.

Acceptance gate: Actual ablation results where feasible, honest unrun states, functional protocol editor and export, recorded/synthetic labels.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```

## Phase 14 — Final integration and independent audit

```text
Implement Phase 14 only of docs/emg-hand-pose/PHASES.md in Deadialine/coachsim.

Review all requirements against actual code and evidence; execute Node/Python tests/build, browser interaction and performance/cleanup checks, licensing and deployment audit; reproduce real-data replay, inference and research outputs from clean setup. Repair failures within scope; document blockers.

Acceptance gate: Traceability matrix requirement -> code/test/evidence, exact setup commands, measured performance, known limitations, final report. No merge/deploy without user direction.

Before work read MASTER_SPECIFICATION.md, this file, IMPLEMENTATION_PROGRESS.md and relevant repo instructions. Inspect current code and git status; preserve user changes. Implement ONLY the selected phase, not later phases. Reuse existing assets and do not introduce a second renderer. Do not fabricate data, measurements, test results or scientific claims. Keep original recordings/weights out of Git and public bundles; respect upstream licenses. Run applicable tests and npm test / npm run build in coach_sim (and Python tests if applicable); record commands, exit results, real evidence and blockers. Update IMPLEMENTATION_PROGRESS.md, DESIGN_DECISIONS.md, VALIDATION_RESULTS.md, KNOWN_LIMITATIONS.md and phase-specific documents. Commit only scoped changes on the working branch if authorized by the user's prompt; never merge or deploy automatically. Stop after reporting phase acceptance, changed files, remaining risks and next phase. Do not mark incomplete gates complete.
```
