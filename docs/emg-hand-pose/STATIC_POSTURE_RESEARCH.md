# Static posture and ambiguity research - Phase 12

Implemented 2026-12-10 on `docs/emg-hand-pose-lab`, starting from `a78bdc6`. Phases 00-11 are prerequisites and were verified from committed evidence and current source interfaces. This phase adds descriptive stationary-window extraction, EMG features, nearest-neighbor exploration and local exports. No ablation, virtual experiment, retraining or Phase 13 implementation.

## Workflow and boundaries

Open a real converted recording in the existing EMG Hand Pose Lab, then expand **Static posture and ambiguity research**. Select proposed thresholds and **Analyze recording postures**. Playback pauses, and the existing import worker scans all source chunks with cancellation. The hand, prediction comparison, signals, coaching, physics and session formats remain unchanged.

The report contains all eligible windows, with an explicit stationary/dynamic classification. **Show query posture** and **Show candidate** seek the same existing playback clock to an original source row; they do not synthesize a mean posture or alter the recording. Geometry is needed to display a hand, not to calculate angle/EMG summaries. Results survive ordinary tab navigation while the selected recording remains mounted; changing recording/disconnecting disposes the analysis. Changing a threshold immediately clears old results. Cancellation produces no partial result.

## Stationarity protocol

Proposed defaults are **3 degrees/s maximum joint speed, 1 degree maximum joint population SD, 1 second minimum duration**, with a **2 ms gap split**. These are exploratory engineering thresholds from the project specification, not validated physiological criteria.

1. Inspect original source timestamps, 20 angles, 16 EMG channels and the existing reference-valid mask. Reject nonfinite values, malformed arrays and non-increasing timestamps. Invalid reference rows and gaps larger than the selected threshold break runs; never bridge missing rows or substitute a neutral hand.
2. Starting at the first row of each uninterrupted valid run, accumulate until `lastTime - firstTime >= durationSec`. Include that endpoint; start the next window at the following row. Incomplete tails are discarded and counted. Windows are non-overlapping fixed-duration candidates, **not maximal stationary bouts**.
3. Compute adjacent angular differences divided by each actual timestamp difference, in degrees/s. Gate the maximum absolute speed across every joint and every internal edge. No smoothing, circular wrapping, assumed 2 kHz clock or derivative across invalid/gap boundaries is introduced. Interpolated 2 kHz IK labels are not independent optical measurements, and isolated derivative spikes can reject an otherwise low-variation interval.
4. Compute population mean/SD for each joint, sample-weighted, using stable online moments. An interval qualifies only when every joint's SD and every internal speed meet their respective thresholds. Valid fraction is always 1: this implementation intentionally allows no missingness inside an accepted window. Endpoint edges between neighboring windows are not included in either window's speed statistic.

The word **stationary** always means *inferred stationary under the declared gates*. No mechanically constrained or deliberately held posture is established. The complementary **dynamic** label means a gate failed, not a verified task class or ground-truth motion annotation.

Bounds: at most 2 million source rows, 2000 candidate windows, 8192 rows per adapter read and 32768 rows in a pending window. The scanner yields every 512 rows and checks cancellation; raw data are retained only for the current adapter read and candidate window. These are algorithmic bounds, not measured whole-browser memory or runtime guarantees.

## Feature definitions

Each interval exports source indices `[start,endExclusive)`, inclusive first/last timestamps, elapsed duration, row count, validity, 20 mean/SD angles and maximum speed. All EMG features retain original channel ordering and raw-as-released amplitude units:

| Feature | Definition |
| --- | --- |
| RMS | Square root of sample mean squared amplitude, separately for 16 channels |
| MAV | Sample mean absolute amplitude |
| Waveform length/s | Sum of absolute consecutive EMG differences divided by actual interval duration |
| Log variance | Natural log of population variance, with explicit numerical floor `1e-12` in raw-unit squared scale |
| Mean/median frequency | Power-weighted mean and half-power crossing frequency from the **last 256 samples** of each interval |

Spectral summaries reuse the independently validated Phase 06 periodogram: mean removal, periodic Hann window, one-sided spectrum, actual mean timestamp spacing and a 1% spacing-uniformity gate. Short/irregular windows or zero centered spectral power return explicit unavailable status; no resampling or invented frequency. Spectra describe the final short segment, not a Welch estimate over the entire interval. No microvolt calibration, muscle activation, fatigue or force interpretation is asserted.

## Ambiguity explorer and leakage controls

Choose a query window, RMS/MAV/log-variance feature, candidate class and temporal guard. **Similar pose, inspect EMG difference** ranks candidates by root-mean-square difference between their 20 mean angles in degrees. **Similar EMG, inspect pose difference** ranks by root-mean-square difference between the 16 chosen feature values. Both distances are displayed. Ties use ascending source start index.

The pool is limited to the **same source recording**, thereby fixing participant, session, stage, side and official split. Self and overlapping windows are excluded. Candidate endpoints must be at least the selected guard away from query endpoints (default 1 second, range 0-60). The query's own class is visible; the candidate class filter supports stationary, dynamic or all. Empty pools are explicitly reported.

No learned transform or normalization is fitted, on training or validation data. Distances operate in declared units within a single recording. This avoids fitting on the mini's validation samples; it does **not** implement a standardized cross-subject benchmark. Any future fitted scaler must be estimated on official training data only, frozen before validation/test use, and given separate provenance. No mini smoke split is substituted for the official catalog split.

Nearest means nearest among this finite pool, **not identical pose or EMG**. Mean-pose descriptors can conceal dynamic trajectories; even a time guard does not establish statistical independence. These controls support descriptive comparisons, not causal identification, proof of non-identifiability or a prediction-performance claim.

## Sensitivity and actual findings

The UI reports jointly half/default/double speed and SD thresholds at fixed duration. Duration changes require a new scan because they change candidate boundaries. Independent validation actually evaluated **0.5, 1 and 2 seconds** on both available converted recordings. All use the same user/session, stage `ThumbsUpDownThumbRotationsCWCCWP`, official `val` split, with both hands prompted to move.

| Side | Source rows | Missing reference rows | 0.5 s windows | 1 s windows | 2 s windows |
| --- | ---: | ---: | ---: | ---: | ---: |
| Left | 142674 | 62233 | 67 | 28 | 12 |
| Right | 142652 | 66960 | 67 | 29 | 12 |

There were no >2 ms gaps. At all three durations, **zero** windows met the default 3 degrees/s and 1 degree SD gates, including the joint half/double threshold sensitivity variants. This is an actual empty stationary result, not an extraction failure. Valid incomplete tails are counted: 24389 left and 17636 right rows at the one-second setting.

An explicitly separate **diagnostic relaxation to 30 degrees/s**, retaining 1 degree SD and 1 second duration, yielded two qualifying intervals per hand. This check followed the empty default result and is therefore exploratory, not a prespecified optimized threshold. The default remains unchanged.

| Side | Source rows (half-open) | Max speed deg/s | Max SD deg |
| --- | --- | ---: | ---: |
| Left | 4104-6106 | 22.384152 | 0.411429 |
| Left | 6106-8108 | 25.343546 | 0.401888 |
| Right | 2102-4104 | 25.133503 | 0.420898 |
| Right | 6106-8108 | 29.638339 | 0.451772 |

Full timestamps and hashes are in [illustrative-findings.json](evidence/phase12/illustrative-findings.json). Full interval features remain in local JSON/CSV exports outside Git. The adjacent qualifying intervals are not independent observations or confirmed holds.

All 28 left and 29 right one-second query windows had eligible neighbors with a 1-second guard. Selected descriptive examples use the largest secondary distance among each query's nearest neighbor; selection is disclosed and is not inferential evidence. For example, the left EMG-nearest example at rows 124870 and 26126 had pose RMS distance **36.0114 degrees** and raw-RMS feature distance **3.49912**. The right example at rows 20120 and 118663 had **39.3088 degrees** and **7.43811**. These are not identical EMG signals and do not prove ambiguity. Conversely the selected pose-nearest examples still differ by 12.0606 degrees left and 6.67476 degrees right, so they cannot be called the same pose. Counts, exact values and deterministic selection rules are preserved in the evidence.

## Exports and reproduction

**Export posture JSON** contains source identity/metadata, thresholds, protocol, counts, sensitivity, all interval summaries and the current neighbor query/results. **Export posture CSV** contains 149 columns of source identity, interval boundaries, classification and feature values; unavailable spectral values are blank. Keep the JSON alongside the CSV for full units, threshold and mask definitions. Neither export contains original per-sample recordings. No files are uploaded.

From the repository root, using the existing isolated environment and converted recordings:

```powershell
$research = "$env:LOCALAPPDATA/CoachSimResearch"
$geometry = "$env:TEMP/coachsim-emg2pose-audit/emg2pose/UmeTrack/dataset/generic_hand_model.json"
& "$research/python312/python.exe" scripts/emg_posture_reference.py --data "$research/emg2pose" --output "$research/phase12-posture-fixtures"
node scripts/verify-emg-posture.mjs "$research/phase02-converted" "$research/phase12-posture-fixtures" "$research/phase12-posture-exports"
```

The reference generator requires a new external output directory. It reads immutable HDF5 files and independently calculates NumPy duration windows, derivatives, variance and FFT features; source SHA is checked before/after. The JS verifier uses the production adapter/scanner, compares all generated interval values and validates neighbor ranking against independently calculated distances on NumPy reference windows. It writes complete derived exports externally and only summary validation evidence into Git.

With Vite running locally on port 5178:

```powershell
node scripts/verify-emg-posture-browser.mjs "$research/browser-tools/node_modules" "$research/phase02-converted" $geometry "$research/phase12-posture-exports"
node scripts/summarize-posture-findings.mjs "$research/phase12-posture-exports"
npm test --prefix coach_sim
npm run build --prefix coach_sim -- --outDir ../.verification-build
```

Independent interval-feature maximum discrepancy was **9.265477274311706e-12** against the 1e-8 tolerance, with exact window boundaries, validity counts and neighbor indices. Browser exports differed from Node by at most **1.7053025658242404e-13**. See [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md) for all tests/regressions and actual limitations.

Phase 12 acceptance is complete without a controlled-hold or causal result. No technical blocker remains; scientific generalization requires different data and experimental design. Phase 13 is not started. No merge, push, deployment, full-dataset download or restricted original-array/weight bundling.
