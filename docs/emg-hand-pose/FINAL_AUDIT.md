# Phase 14: final integration and independent audit

Audit date: 2026-12-10. Starting branch `docs/emg-hand-pose-lab`, clean commit `4ff7a95`. All six governing documents and Phase 00-13 acceptance evidence were reviewed. This report supersedes historical readiness statements; it does not erase historical failures or limitations. No Phase 15 is defined.

## Outcome and scope

The integrated local research workflow is implemented and the Phase 14 audit acceptance is complete, subject to the explicit release/scientific limits below. Existing hand graphics, pose providers, physics, legacy coaching/sensors/session code and deployment configuration were preserved. Changes comprise audit/reproduction harnesses, an independent-verifier correction, compatible dependency security updates and persistent documentation/evidence.

Independent means separate HDF5/NumPy numerical checks, official-reference comparisons, source/cache hash checks and a fresh checkout/install. It does not mean independent third-party peer review or scientific certification.

A new local clone at `%LOCALAPPDATA%/CoachSimResearch/phase14-clean` reproduced conversion, six official inference windows, independent posture fixtures, JavaScript tests and build. The updated lockfile was also tested there with a second `npm ci`, test and build. Data/weights and the pinned Python 3.12.10 EMG environment were reused and verified; this was not a pristine OS or a fresh download of the full dataset. The four legacy robotics tests exposed an undeclared local dependency on ignored `.model-tools`; installing their existing requirements into a new separate external target resolved that clean-checkout failure. Keep its NumPy 2.5.3 separate from the inference environment's NumPy 1.26.4.

## Requirement traceability

Paths below are relative to the repository root. Evidence paths are relative to this document. Historical evidence is explicitly labeled; current checks are in `evidence/phase14`.

| Requirement / phases | Current implementation | Test and evidence | Result / boundary |
| --- | --- | --- | --- |
| Audit, identity, provenance (00-01) | `scripts/emg_dataset.py`, `DATASET_SCHEMA.md` | Dataset unit tests; historical Phase 01 official loader on 30 files; current `conversion.json` | Mini/source hashes retained; no full-dataset claim |
| Immutable local import (02) | `scripts/emg_convert.py`, `src/emg/recording.mjs`, `importClient.mjs`, `import.worker.mjs` under coach_sim | Current exact HDF5 roundtrip of 285326 rows; corrupt-file/cancellation unit tests; playback browser | New external converted files; no uploaded recordings |
| Existing rig/surface preservation (03) | `src/hand/{scene,skinning,digitSurface,palmSurface,frames}.mjs` | Historical rig inventory; current playback/comparison screenshots and legacy tests | Application geometry/physics source unchanged in Phase 14 |
| Deterministic official FK (04) | `src/emg/referenceFK.mjs`, `recordedPose.mjs`, `RecordedHandViewport.jsx` | Current 188-fixture `fk-parity.json`; `artifacts.json` import graph | Max landmark error 8.53e-14 mm; recorded static graph contains no Rapier/physics adapter |
| Visual retargeting uncertainty (04) | Explicit approximate-display labels and unobserved axes | Current FK report and playback screenshots | Generic display distortion up to 65.435 mm; never an anatomical accuracy claim |
| Single-clock playback/navigation (05) | `RecordingPlayback.jsx`, `playback.mjs`, `LocalRecordingImport.jsx` | Current `playback/browser.json` | Both sides, masks, loop/step/seek, tabs, legacy session/export readiness |
| 16 synchronized recorded traces (06) | `signals.mjs`, signal views in recording playback | Current `signals/signals-browser.json`; 480 numeric comparisons | Raw identity exact; RMS/PSD/frequency errors below 1e-8; zero live hand/signal cursor mismatch |
| Wristband/electrode identity (07) | `src/hand/metaBand.mjs`, `electrodeGeometry.mjs` | Current band browser and unit tests | 16 channels distinct from legacy four MyoWare/one IMU; schematic contacts, no muscle/force inference |
| Representative laboratory (08) | `ExperimentalLaboratory.jsx`, `src/hand/laboratoryScene.mjs` | Current laboratory browser and unit tests | 26 authored cameras, participant/bands/equipment; no measured extrinsics |
| Markers/acquisition pipeline (09) | `OpticalMarkerPanel.jsx`, `src/hand/opticalMarkers.mjs`, `acquisitionProtocol.mjs` | Current optical browser and unit tests | Representative FK attachments/visibility, source invalidity preserved; no original marker tracks |
| Official model inference (10) | `scripts/emg_inference.py`, `predictionCache.mjs` | Six fresh cache runs in `inference-reproduction.json` | Exact official parity, no subsequent-label dependence, previous prediction bytes identical |
| Ground-truth comparison/metrics (11) | `PredictionCache.jsx`, `comparisonMetrics.mjs`, shared scene | Current six-cache comparison browser; metric unit tests; historical independent official/NumPy fixtures | One shared camera/geometry; valid mask; JSON/CSV; selected-window descriptive metrics |
| Static/ambiguity research (12) | `postureResearch.mjs`, `PostureResearch.jsx` | Fresh NumPy fixtures and `posture/posture-parity.json`; browser exports | 215 windows; 37776 comparisons; max difference 9.27e-12; default stationary count remains zero |
| Ablation versus retraining (13) | `scripts/emg_ablation.py`, `sensorAblation.mjs` | Existing 36 actual forwards independently rechecked in `ablation-parity.json`; current results UI | Frozen-model masking/noise/index-shift only; retraining explicitly unrun |
| Virtual acquisition protocol (13) | `virtualProtocol.mjs`, `SensorExperiments.jsx` | Current both-side editor/export/cancel/incomplete checks and independent HDF5 replay | Synthetic plan, recorded interval annotation; no hardware command/physiological EMG generation |
| Performance/cleanup/offline core (14) | Existing production runtime, new `scripts/audit-emg-runtime.mjs` | `runtime/runtime.json` and screenshot | Actual WebGL submission cadence/seek timing; 3 disconnect cycles return worker/RAF/canvas counts to baseline; remote fonts blocked successfully |
| License/bundle/deployment boundaries (14) | `scripts/audit-emg-artifacts.mjs`, existing local opt-in paths | `artifacts.json`, npm audits, pinned upstream licenses | No restricted filenames among 35 built artifacts; no deployment; release gates remain |

Implementation paths in the table under `src/` are within `coach_sim/`. The full current file inventory is captured by Git, not a claim that every historical artifact was independently regenerated.

## Actual validation and corrections

- 110 JavaScript tests pass after dependency changes, both in the working checkout and fresh audit checkout. Production build passes in 3.15 seconds in the working checkout.
- 28 EMG Python tests pass, including a new near-zero sentinel boundary test; 4 existing robotics tests pass in the clean checkout with the separate newly installed reference dependencies. Total: 32 tests, no skips.
- Fresh conversion compares every row of both new packages to immutable HDF5: 285326 exact rows. All six newly inferred prediction binary files are byte-identical to their Phase 10 counterparts; official-forward and subsequent-label perturbation differences remain zero.
- Fresh independent posture fixtures reproduce 215 windows across 0.5/1/2 seconds and both hands. Zero default stationary intervals is retained. The prior 30-degree/s diagnostic remains exploratory and unchanged.
- Phase 13's independent audit verifier incorrectly used exact zero rather than the official absolute 1e-8 sentinel tolerance. Corrected its independent predicate and added a boundary test; all 36 actual ablation metric sets and four protocol replay exports still match. Production source masking was already correct. The verifier now rejects an empty rehearsal-log directory rather than silently checking none.
- Browser harnesses now accept separate evidence destinations, preserving earlier phase evidence. Source-module test harnesses require Vite development serving; initial attempts against preview failed to import `/src/...` and were rerun against dev. The separate new performance/offline harness tests the actual production build on port 5179 without source imports. A temporary harness text-encoding error was corrected using explicit UTF-8. The historical optical screenshot selector also matched newer experiment panels; it now selects the optical panel by its visible title. Final runs pass.
- Fresh-install reference tests initially failed because MuJoCo was absent from the inference environment. Separate external reference requirements resolved this; no hidden ignored package directory is required by the documented clean command. Pip reports the separate target's NumPy conflicts with inference SciPy if combined; they must remain separate processes/import paths.

## Measured performance and cleanup

Windows/Edge 158.0.4370.61 headless, Intel i9-10900F (20 logical CPUs), NVIDIA RTX 3090 via ANGLE/D3D11, 1500x1100 viewport. Production observation: 236 unique animation timestamps with actual WebGL submissions in 4015.315 ms, **58.775 submission frames/s**; median/p95 frame intervals 16.7/16.8 ms. This is not compositor presentation FPS, clinical responsiveness or live sensor latency.

Twelve automated seek observations: median 76.032 ms, maximum 433.750 ms (initial cold seek). Includes Playwright click/locator overhead and waits for the published matching source index. Signal-worker check separately reports mean 5.845 ms, p95 10.8 ms, max 11.7 ms over 40 requests; that dev-harness measure is not directly comparable to production click-to-publication timing.

After three import/render/disconnect cycles, live workers, pending animation callbacks and DOM canvases each return to zero. Post-GC main-page JS heap: initial 3,659,280 bytes; after cycles 7,649,856 / 8,132,812 / 8,519,404 bytes. This includes lazy modules/caches and still rises; no steady-state memory bound or zero-leak claim is made. Worker heaps, native browser and GPU memory were not measured. A longer leak/soak investigation remains useful before prolonged experiments.

Existing optional Google Fonts CSS normally uses network GETs. Production replay still works when all HTTPS requests are intercepted and aborted; the blocked font attempt is recorded. No participant upload or non-GET request occurred in tested workflows. Do not describe the whole app as inherently network-free.

## Licensing, security and deployment

Pinned emg2pose commit `5f6f62b1a0a08426adffe55900842e75a8adb38c` is clean. Its [license](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/LICENSE) is CC-BY-NC-SA-4.0; [UmeTrack](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/UmeTrack/LICENSE) is CC-BY-NC-4.0. Rechecked primary license pages and local file hashes on the audit date. Official checkpoint archive has no separate checkpoint-specific license notice; retain the existing local noncommercial boundary, not a new redistribution clearance. Existing Allegro SimLab notice remains in the public model directory/build. Root repository still has no general tracked LICENSE grant.

Filename-based tracked/build inventory finds no HDF5, checkpoints, converted pose binaries, prediction binaries or generic upstream geometry. It is not a comprehensive forensic/DLP scan. No restricted artifact or original per-sample array is added in this phase; model/data files remain external. Existing procedural graphics are reused.

`npm audit` initially reported 17 findings (5 moderate, 11 high, 1 critical). Compatible lockfile updates and fflate 0.8.2 -> 0.8.4 reduced this to **5 findings (4 moderate, 1 high, no critical)**. Vite resolves to 5.4.21 without changing the declared major range. Remaining paths: Vite/esbuild and sucrase/glob/minimatch. The proposed Vite fix is a breaking upgrade; no forced major update or transitive-major override is folded into this audit. Both audit JSON reports are retained; this is not an exploitability assessment or security sign-off. Keep development serving bound to loopback. Broader tooling/security remediation is a release gate.

`netlify.toml` remains base `coach_sim`, build `npm run build`, publish `dist`. Python/data/model acquisition is not a deployment step. Legacy tracked dist was not updated; audit builds are separate and ignored. No remote deployment configuration/account settings were changed or tested. No push, merge or deployment occurred.

## Readiness and remaining limits

Ready for local noncommercial research workflows under documented limits. No remaining Phase 14 implementation/test blocker. **Not a publication/clinical/anatomical certification or unrestricted public-release approval.** Before broader release: resolve or explicitly assess the remaining dependency advisories, complete appropriate licensing review, and perform longer performance/memory/browser coverage testing. Before scientific generalization: use adequate official held-out data and a prespecified protocol; these two recordings are one user/session and selected validation windows. Retraining, physical hardware acquisition, participant calibration, measured electrode relocation and causal ambiguity claims remain unperformed. The visual skin's large retargeting discrepancy remains explicit.

There is no next implementation phase in PHASES.md. Further scope, merge or deployment requires a new request.

Exact setup and executed command families: [REPRODUCTION_PHASE14.md](REPRODUCTION_PHASE14.md).
