# Sensor ablation and virtual experiments

Phase 13 only, 2026-12-10. Prerequisites 00-12 were accepted at clean starting commit `764bf7e`; the six governing documents were reviewed. This phase adds two collapsed panels to existing recording playback, without changing hand geometry, graphics, Rapier, recording adapters, source arrays, legacy sensors or sessions.

## Frozen-model ablation

`scripts/emg_ablation.py` runs the three pinned official checkpoints on the same two external mini recordings used in Phase 10. Each model/side has an unchanged baseline and five predeclared perturbations. Conditions are distributed even input slots, adjacent slots 0-7, all-zero diagnostic input, additive Gaussian noise with SD 1 raw unit, and circular shift +1. Seed 13013 is fixed before inference. No subset is selected by its observed performance. Custom UI subsets export a paired baseline/custom plan; exported plans can be rerun offline.

Order is circular shift, seeded artificial noise, then inactive input slots set to zero. Shift maps original c to input (c + shift) modulo 16. Noise uses NumPy default_rng and float32 addition, without a fitted normalization or physiological synthesis claim. Noise is an absolute raw-unit perturbation, not a specified SNR. These are frozen-model robustness experiments, not measured sensor removal/displacement or retrained model results.

Retraining is a separate explicitly **not-run** experiment: the inspected mini has no official training split. No training, learned subset selection or test-set optimization was performed. Future retraining needs official train-only data and independently evaluated validation/test splits, a declared seed/configuration and separately identified weights/results. The browser does not run inference or train models.

All 36 forwards used held-out-user **validation** metadata, one user/session and movement stage. This is not a new held-out test or full benchmark. VM models use source rows [1790,11790); NeuroPose uses [0,10000), excluding its 100 invalid reference rows. Tracking gets the single valid reference seed at row 1790; regression gets no reference seed. Cross-family differences are not a controlled ranking. Baseline predictions match official forward exactly and prior Phase 10 cache bytes exactly. Source SHA checks passed before and after runs.

MAE in radians, computed across valid rows and all 20 released IK angles (descriptive selected-window results):

| Model / side | Baseline | Distributed 8 | Adjacent 8 | Zero input | Noise SD 1 | Shift +1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| regression_vemg2pose / left | 0.141533 | 0.131989 | 0.133779 | 0.150607 | 0.137036 | 0.135964 |
| regression_vemg2pose / right | 0.182398 | 0.175031 | 0.175931 | 0.190064 | 0.198564 | 0.189744 |
| tracking_vemg2pose / left | 0.022718 | 0.021389 | 0.018934 | 0.019800 | 0.021707 | 0.022929 |
| tracking_vemg2pose / right | 0.086066 | 0.080115 | 0.074762 | 0.088130 | 0.085852 | 0.087077 |
| regression_neuropose / left | 0.140738 | 0.142204 | 0.214768 | 0.169159 | 0.146407 | 0.141539 |
| regression_neuropose / right | 0.162663 | 0.170555 | 0.249283 | 0.184136 | 0.163480 | 0.163564 |

Full precision, RMSE, per-joint MAE, paired deltas, source/checkpoint/config/input/output hashes, software and forward-only timings are in [ablation-results.json](evidence/phase13/ablation-results.json). Some perturbations can improve a selected window's metric; this does not establish a superior subset or causal sensor importance. Repeated conditions on one session are not independent participants.

## Virtual protocol and gate

The editor supports 1-12 planned targets, 20 angles in degrees, tolerance (0.1-90 degrees), continuous hold (0.1-10 seconds), repetitions (1-20), rest (0-60 seconds), descriptive planned load, and local JSON import/export. Copying the current valid reference is explicit; it creates a synthetic plan, not another observed recording. No force is inferred from load text.

Armed replay requires every reference angle within tolerance and a valid reference on consecutive samples for the hold duration. Invalid rows, out-of-tolerance values, index gaps or timestamp gaps above 2 ms reset the hold. Time comes from stored source timestamps; no angle wrapping, smoothing, gap repair or nominal-clock assumption. Rest is elapsed source time between trials, not verified physiological rest. Acquisition here means recording accepted replay intervals only; no hardware command is issued.

`virtualProtocol.mjs` exposes an independent arm/push state machine for future adapters; this phase supplies only the existing local recorded-source worker adapter. Scans are bounded to two million rows, use 8192-row chunks, yield every 512 rows and support cancellation. Event overflow above 10000 is an error, never silent truncation. Edits disarm and invalidate results. Unmounts and newer imports suppress stale asynchronous responses. Results record completed/incomplete status, accepted half-open source intervals, event chronology, planned settings, source hash/metadata and recorded-versus-synthetic labels. Unsupported hardware and generated physiological EMG are not presented as available.

Browser validation used reference row 1000, tolerance 20 degrees, 0.1 s hold/rest and two repetitions as an intentionally permissive functional check. Both hands accepted [121,323) and [523,725); these are not claimed as controlled stationary holds. A target of 180 degrees at every joint with tolerance 0.1 produced no accepted interval over either full recording. An initial check using reference row 100 near tracking onset remained incomplete; no production threshold or scientific default was changed to force acceptance. An independent HDF5 implementation reproduces the final exported boundaries and completion states exactly.

## Reproduction

Follow Phase 01/02 local acquisition/conversion and Phase 10 checkpoint/license setup first. Original arrays, converted recordings, weights, predicted angles and full rehearsal exports stay outside Git and public bundles. Existing noncommercial restrictions remain. Using the same pinned upstream/environment:

```powershell
$p = "$env:LOCALAPPDATA/CoachSimResearch/python312/python.exe"
$r = "$env:LOCALAPPDATA/CoachSimResearch"
& $p scripts/emg_ablation.py --upstream "$env:TEMP/coachsim-emg2pose-audit" --weights "$r/phase10-models" --data "$r/emg2pose" --output "$r/phase13-ablation-new" --accept-noncommercial
# For a custom exported UI plan, append --plan <local-plan.json>.
# Output must be a new external directory. Import its ablation-results.json in the UI.
node scripts/verify-emg-experiments-browser.mjs "$r/browser-tools/node_modules" "$r/phase02-converted" "$r/phase13-ablation/ablation-results.json" "$r/phase13-protocol-exports"
& $p scripts/verify_emg_ablation.py --data "$r/emg2pose" --output "$r/phase13-ablation" --caches "$r/phase10-predictions" --logs "$r/phase13-protocol-exports"
```

Browser verification expects local Vite on 127.0.0.1:5178. The independent verifier reads HDF5 directly, recomputes all 36 metric vectors, independently constructs 30 non-noise inputs by channel indexing, compares six baseline cache byte ranges and replays exported protocol gates. It does not independently implement NumPy's random generator; seed/noise/mask behavior has unit tests. Imported browser reports have schema/provenance checks, not signed proof that their reported execution occurred.

Phase 13 acceptance is complete. No technical blocker remains for separately requested Phase 14; Phase 14 has not begun. Retraining, hardware acquisition, physical electrode relocation and broader-population scientific validation remain unperformed.
