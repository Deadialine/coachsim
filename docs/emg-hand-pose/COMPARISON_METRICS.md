# Reference comparison and metrics - Phase 11

Implemented 2026-12-09 on `docs/emg-hand-pose-lab`, starting at `f8bd047`. Prerequisite phases 00-10 were verified from committed progress, source contracts, official inference provenance and evidence. This phase adds reference/prediction visualization, valid-row metrics and reproducible summary exports only. Phase 12 static posture and ambiguity research is not started.

## Using the comparison

Open an actual local converted recording in the EMG Hand Pose workspace, load the verified external generic reference geometry, then import the matching Phase 10 `prediction.json` and `predictions.bin` under **Official model prediction cache**.

- **Compare hands side by side** shows the recorded optical-IK reference on the left and the model estimate on the right. Both views use one Three.js renderer, the same existing surfaces, one camera and the same completed source row. Orbit and zoom apply identically. This implements the phase's side-by-side option; no overlay mode is claimed.
- Missing reference leaves its view blank while an available prediction remains visible. Outside the cache/context interval, the prediction view is blank. A legitimate zero-valued prediction is not interpreted as the reference's all-zero missing-IK sentinel.
- Sensor/optical overlays and contact picking are temporarily hidden in comparison to avoid implying predicted sensor measurements or measured marker positions. Turning comparison off restores the original controls. Original geometry, physics, coaching and legacy session paths remain intact.
- **Compute window metrics** pauses playback and evaluates the entire imported output interval, not only the displayed sample. Computation is bounded to 10000 rows, yields between batches and can be cancelled. New cache/geometry selection clears old results and aborts pending work.
- **Export metrics JSON** saves the complete report with model configuration, source/cache/checkpoint/geometry hashes, interval, mask policy and timing. **Export metrics CSV** saves 71 metric rows with identity hashes, coverage counts and format version. These are local downloads; no source arrays, weights or participant uploads are involved. Keep the JSON beside the CSV for full definitions/provenance.

## Definitions and scientific boundaries

The reference is filtered/interpolated optical inverse-kinematics output, not independently measured anatomical truth. Source reference-valid flags and exact timestamp equality gate comparison. No missing targets are interpolated, replaced by neutral or silently paired with nearby timestamps. Empty valid sets return unavailable (`null`), never a zero error. All reductions weight valid samples equally rather than weighting elapsed time.

The definitions were checked against [official metrics.py at the pinned commit](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/metrics.py) and [joint/landmark constants](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/constants.py). Metrics source SHA-256: `0af517aa21922131864e24657bbd768438d73c7cc00d92313eca3f37b4b6a7e5`. No upstream implementation was copied into the application.

| Report field | Definition |
| --- | --- |
| official.mae | Mean absolute unwrapped prediction-minus-reference angle over all valid rows and 20 joints, radians |
| official.mae_thumb/index/middle/ring/pinky | Same mean over each official four-joint finger group |
| official.mae_proximal/mid/distal | Official groups: first two / third / fourth angle per finger |
| official.vel/acc/jerk | Mean absolute first/second/third finite differences of predictions; every participating row must have valid reference; **each order multiplied by 2000** to reproduce upstream |
| official.fingertip_distance | Mean Euclidean distance over five official fingertips and valid stride-selected rows, mm |
| official.landmark_distance | Mean over the official 17-landmark set: excludes indices 8,11,14,17, but retains static wrist and palm landmarks, mm |
| extra.rmseRad | Square root of mean squared angle error over valid rows and joints |
| extra.perJoint / perFinger | Per-joint and per-finger angular MAE/RMSE; per-finger fingertip mean distance at the same stride |
| coverage | Valid/invalid output rows, valid fraction, positional rows and available derivative rows |
| latency | Recorded offline forward-call seconds; streaming latency explicitly unavailable |

Position sampling uses rows `outputStart + 40*k`, selecting the stride **before** the validity mask, as upstream does. Geometry is the hash-verified generic UmeTrack reference model, with independent Phase 04 FK in canonical coordinates. Display handedness does not change metric coordinates or produce participant calibration. Distances never use CoachSim skin vertices, representative markers or engineering-rig fingertips. Geometry SHA-256: `96649ddf7d036be3357dadd7c13db325a18638c6713583fbbbdd71446ce07564`.

The derivative fields are prediction smoothness quantities, not prediction-versus-reference errors. In particular, upstream's acc/jerk scaling is **not** a physical rad/s² or rad/s³ derivative. Fixed nominal sample scaling is retained for definition parity, not asserted to compensate timestamp variability. No physical derivative or static-posture analysis is introduced here.

Offline forward timing excludes loading, verification, file I/O and rendering. The cached full-window operation is not a causal stream; sensor-to-display latency cannot be measured from these files. Existing geometry is illustrative and global wrist/root posture remains unobserved.

## Independent validation and actual window results

`scripts/emg_metrics_reference.py` reads immutable HDF5 labels and existing prediction binaries externally, checks source/cache/geometry identities, executes the **actual pinned official metric classes** in float64, and independently computes NumPy MAE/RMSE summaries. Python 3.12 requires the already documented deferred-annotation workaround when loading upstream kinematics; no numerical upstream code is edited. Original cached predictions and labels remain float32 values; float64 reduction isolates definition/FK parity from float32 accumulation error. This is not a reproduction of training's float32 reduction or complete benchmark aggregation.

`scripts/verify-emg-metrics.mjs` then imports the validated caches through the production importer and checks every official metric, supplemental joint MAE/RMSE, finger RMSE, coverage, source identity and geometry identity. Maximum absolute discrepancy across six windows: **1.0658141036401503e-14**, tolerance **1e-8**. Browser JSON values independently agree with these reports within **7.105427357601002e-15**; metadata matches exactly.

| Model / side | Valid output rows | Angular MAE rad | Angular RMSE rad | Fingertip distance mm |
| --- | ---: | ---: | ---: | ---: |
| regression_vemg2pose / left | 10000 | 0.141533 | 0.164768 | 19.401979 |
| tracking_vemg2pose / left | 10000 | 0.022718 | 0.030747 | 1.954003 |
| regression_neuropose / left | 9900 | 0.140738 | 0.165866 | 14.557433 |
| regression_vemg2pose / right | 10000 | 0.182398 | 0.257449 | 21.703814 |
| tracking_vemg2pose / right | 10000 | 0.086066 | 0.229763 | 10.053230 |
| regression_neuropose / right | 9900 | 0.162663 | 0.198481 | 16.844756 |

These are observed **window-specific descriptive errors**, not model rankings or full-benchmark results. Both records are from the mini's same user/session, official `val` split. Tracking receives one reference seed; regression does not. NeuroPose covers rows 0-9999 whereas vemg2pose covers 1790-11789; these are not identical evaluation intervals. NeuroPose excludes the first 100 missing references, leaving 247 positional rows; vemg2pose windows have 250 positional rows. The bounded Phase 10 window selection does not implement the benchmark's full valid-block sampling or dataset-level weighting. No new training, tuning, model download or held-out generalization claim.

## Reproduction

Use the external environment and caches described in OFFICIAL_INFERENCE.md. From the repository root:

```powershell
$research = "$env:LOCALAPPDATA/CoachSimResearch"
$geometry = "$env:TEMP/coachsim-emg2pose-audit/emg2pose/UmeTrack/dataset/generic_hand_model.json"
& "$research/python312/python.exe" scripts/emg_metrics_reference.py --upstream "$env:TEMP/coachsim-emg2pose-audit" --data "$research/emg2pose" --caches "$research/phase10-predictions" --output "$research/phase11-metric-fixtures"
node scripts/verify-emg-metrics.mjs "$research/phase10-predictions" "$research/phase11-metric-fixtures" $geometry
npm test --prefix coach_sim
npm run build --prefix coach_sim -- --outDir ../.verification-build
```

The fixture generator requires a new external output directory; reuse the existing verified fixture directory for the verifier or choose a new path for regeneration. It never commits target arrays. For browser acceptance, start Vite on loopback port 5178, then run:

```powershell
node scripts/verify-emg-comparison-browser.mjs "$research/browser-tools/node_modules" "$research/phase02-converted" "$research/phase10-predictions" $geometry
```

The browser harness expects the Phase 10 `v3-{model}-{side}` caches and the independently generated Phase 11 reports. It checks all six imports, displayed metrics, JSON/CSV downloads, one canvas, common source indices, invalid/outside-window states, orbit, mobile overflow, stale-result cleanup and disconnect. Existing playback and signal acceptance harnesses were also rerun. See [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md) and [evidence/phase11](evidence/phase11) for logs and screenshots.

## Readiness

Phase 11 acceptance is complete with the limitations above. Existing dependency advisories, noncommercial licensing and participant/generalization limits remain. Phase 12 may proceed only as a separately requested scope; no static extraction or ambiguity study is implemented here. No merge, push or deployment.
