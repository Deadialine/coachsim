# Design decisions

Accepted in Phase 00 on 2026-12-07; contracts are documented, not implemented. See [ARCHITECTURE.md](ARCHITECTURE.md).

| ID | Decision | Rationale / rejected alternative |
| --- | --- | --- |
| D00-01 | Separate deterministic reference/prediction providers from Rapier | Motor targets, command smoothing, range clamps, contact correction and solver interpolation alter recorded pose. Reject feeding 20 angles into `jointTargets` or the existing cue/preset path |
| D00-02 | Reuse existing Three.js scene, materials, procedural anatomy and skinning | Extract rig/transform boundary and make physical overlays optional. Reject second renderer and fake Rapier bodies required by recordings |
| D00-03 | Separate official metric skeleton from visual retargeting | Generic upstream FK and illustrative CoachSim dimensions have different roles. Reject measuring benchmark accuracy using skin vertices or engineering-rig fingertips |
| D00-04 | One recording-relative clock with source timestamps retained | Hand, waveforms, reference masks and predictions resolve the same time. Reject the legacy independent physics clock for replay; prevent seek-history-dependent trails |
| D00-05 | Independent local recording adapter/schema | Meta 16-channel/20-angle data is not legacy four-channel/IMU schema v2. Preserve source units, side, split, masks, original hashes and converter version |
| D00-06 | Offline conversion and cached inference; local browser file import | Compatible with static Netlify and bounded-memory access. No mandatory server, upload, browser PyTorch or public data/weight bundle |
| D00-07 | Invalid reference is missing, never neutral | Mirror official near-zero IK mask, add separate nonfinite/gap checks; no silent repair/interpolation across invalid intervals |
| D00-08 | Five absent axes fixed to zero as display-only defaults | Forearm rotation, two wrist axes and ring/little cupping are not targets. Root placement is presentation only, not measured global motion |
| D00-09 | Keep upstream initial-state and regression modes explicit | Tracking may consume the initial reference at context boundary; regression must not receive it. Cached model predictions require context/reset provenance |
| D00-10 | Original S3 mini is Phase 01 authority | NEMAR is a separately versioned conversion, not automatically schema/units equivalent |
| D00-11 | Licensing gates by component, no upstream vendoring now | Code/data, checkpoint notices, UmeTrack and PyTorch3D helper require separate provenance; local use does not waive terms |
| D00-12 | Documentation and local commit only | User prohibited deployment. Do not push to a Netlify-connected branch as an implicit publishing step. Preserve production files, lockfile and historical evidence |
| D00-13 | Resolve reference-test ABI mismatch with an isolated compatible interpreter | Python 3.12.10 successfully runs the existing cp312 MuJoCo extensions; no source patch, system interpreter replacement or dependency upgrade. Preserve the initial failed run and record the successful recheck separately |

Deferred: exact axis/sign/basis and thumb mapping; source geometry scale and left-hand parity; actual HDF5 dtype/units; chunk sizes/performance budgets; checkpoint integrity and inference parity. These require their specified later-phase evidence, not guesses in Phase 00.

## Phase 01 decisions — 2026-12-07

| ID | Decision | Evidence / consequence |
| --- | --- | --- |
| D01-01 | External nonsynced originals, pinned hashes and no overwrite | Local acquisition manifest covers official mini, metadata and every extracted file; no data in Git/public bundle |
| D01-02 | Run the actual official loader at the Phase 00 pinned commit | 90 exact sample probes and all 4,218,756 mask rows agree; isolated Python 3.12 / NumPy 1.26.4 environment |
| D01-03 | Keep source timestamps and raw-as-released EMG units | Real intervals vary; physical EMG scaling is not established. Do not fabricate a uniform clock or microvolt conversion |
| D01-04 | Preserve catalog and smoke splits independently | All mini files are catalog val; example YAML selects two files each for smoke train/val/test. No benchmark or user-generalization claim |
| D01-05 | Read-only block inspection, no recording adapter yet | 65,536-row numeric scans; official mask parity loads per-file arrays. Phase 02 owns conversion and browser memory guarantees |
| D01-06 | Treat absence and invalidity explicitly | 25,223 catalog entries are metadata-only; 659,172 mini rows have invalid reference. No synthetic substitute or neutral replacement |

Actual dtype/interval/side/mask questions deferred in Phase 00 are now resolved for these pinned mini files; see DATASET_SCHEMA. Physical scaling, reference FK mapping and model validation remain unresolved. Deterministic pose/physics separation is unchanged; no renderer or solver modifications.

## Phase 02 decisions — 2026-12-07

| ID | Decision | Evidence / consequence |
| --- | --- | --- |
| D02-01 | Separate versioned catalog, manifest and indexed binary arrays | Read-only source, 8,192-row chunks and hashes; original float64 times / float32 signals/angles and derived mask preserved |
| D02-02 | Browser File slices and two-chunk LRU in a module worker | 32,768-row request cap, bounded metadata, explicit cancellation/generation guards, transferable results; no whole-recording JSON or ZIP decoding |
| D02-03 | Local inspector inside existing Data Logs | Meets Phase 02 import acceptance without implementing Phase 05 navigation/playback or changing legacy sessions; preserves mount across tabs |
| D02-04 | Catalog split remains authoritative | Browser availability means selected converted bytes, not metadata existence. No mini smoke training split is substituted for the catalog split |
| D02-05 | Half-open ranges, source-time lower bound and no interpolation | Duplicate timestamp handling is first match. Oversized requests fail; missing/invalid/corrupt data is never filled with synthetic values |
| D02-06 | Immutable source and output snapshots, newly allocated returned arrays | Source hash checked before/after conversion; frozen manifest and copy-out protect cached values. Existing output is never overwritten |
| D02-07 | Avoid new fflate input exposure | Existing ZIP path/dependencies unchanged; custom indexed files need no archive decompression. Existing advisories remain separately tracked |
| D02-08 | Chunk validation is lazy in browser, exhaustive offline | Opening verifies manifest/index and first chunk; every accessed chunk validates hash/content. Offline roundtrip verifies all converted rows. Do not claim unread chunks were verified by opening alone |

See RECORDING_ADAPTER for implemented contracts. Phase 00's proposed recorded-pose/physics separation is preserved: this adapter has no renderer or physics dependency. Worker parsing and generation-token cancellation are now implemented; recording clock, FK and shared playback synchronization remain later-phase work.

## Phase 03 decisions — 2026-12-07

| ID | Decision | Evidence / consequence |
| --- | --- | --- |
| D03-01 | Record construction bind independently of solved UI pose | Actual zero-step rig inventory contains all 25 anchors/axes/poses; screenshots are qualitative solved states, not reference fixtures |
| D03-02 | Keep body joint origins separate from shape/skin axes | Thumb collider offsets/rotations and oblique segment direction are not its body orientation; preserve exact constants and measure discrepancies later |
| D03-03 | Treat thumb base mapping as a coupled two-axis problem | Existing +Y opposition then +Z CMC does not establish equivalence to official CMC FE/AA. No direct source-index assignment accepted |
| D03-04 | Retain pure skinning; replace constructor and draw body dependencies later | Explicit world bind/current transforms, IDs and immutable visual definitions; no fake Rapier body objects or second renderer |
| D03-05 | Separate declared candidate correspondence from accepted numerical mapping | Official 20-label order verified, all signs/rest/basis and both sides still require Phase 04 reference fixtures |
| D03-06 | Preserve whole-hand visual limitations honestly | Individually closed digit envelopes are not a unified watertight hand. Surface seams and label crowding observed; no anatomy/force claim |

Proposed contract and extraction paths are in KINEMATIC_MAPPING. This phase implements audit tooling only; deterministic FK, scene refactoring, mirrored rig and recorded playback remain unimplemented.

## Phase 04 decisions — 2026-12-08

| ID | Decision | Evidence / consequence |
| --- | --- | --- |
| D04-01 | Independent Rodrigues/composition/landmark evaluation with externally supplied geometry | Matches actual pinned official functions; no upstream geometry or numerical code in public bundle |
| D04-02 | Preserve official small-angle coefficients in reference math | Display projects to unit quaternions; tiny projection difference measured separately |
| D04-03 | Canonical metric coordinates independent of display side | Reference mirror flag explicitly mathematical; do not infer undocumented native handedness or world motion from file side |
| D04-04 | Retarget cumulative segment rotations, including ordered thumb base | No guessed scalar motor mapping, filters, clamps or contacts; five unobserved axes fixed/display-only |
| D04-05 | Single renderer consumes explicit poses/binds; physics adapter isolated | Recorded path imports no solver, constructs no ball/colliders and uses no fake body protocol |
| D04-06 | Retain generic display dimensions and report distortion honestly | Maximum tested tip distortion 65.44 mm; use reference landmarks, never skin, for scientific metrics |
| D04-07 | Local official execution with deferred annotations only | Works around upstream Python 3.12 type-annotation error without editing source/numerical functions |

Detailed interface, provenance, tolerances, mirroring/normal behavior and limits are in REFERENCE_KINEMATICS. Phase 05 route/clock/playback remains unimplemented.

## Phase 05 decisions — 2026-12-08

| ID | Decision | Reason |
| --- | --- | --- |
| D05-01 | Reuse workspace navigation with a mounted emg tab | Preserve coaching, inspector and playback state without a second router |
| D05-02 | Monotonic elapsed-time cursor; timestamp lower-bound sample lookup | Recorded irregular times remain authoritative; no synthetic uniform sample clock or interpolation |
| D05-03 | Abort/revision guards and one pending sample read | Rapid seeks cannot publish older results; slow IO does not redefine playback speed |
| D05-04 | Keep completed source timestamp separate from advancing cursor | No assertion that every acquisition row is rendered; invalid/error results clear the pose |
| D05-05 | Exact local geometry hash gate | Phase 04 numerical provenance cannot silently accept another model; no restricted public asset |
| D05-06 | Persistent existing scene, pause when hidden | Preserve orbit and local state; redraw is presentation, not a second source clock |
| D05-07 | Separate Data Logs inspector and playback imports | Preserve existing workflow and four-channel session semantics; no channel relabeling |
| D05-08 | Report numeric determinism separately from screenshot hashes | Actual screenshots differed; no pixel-repeatability or anatomical accuracy claim |

## Phase 06 decisions — 2026-12-08

| ID | Decision | Reason |
| --- | --- | --- |
| D06-01 | Publish source hand row and signal summary in one worker result | One React state update prevents old/new cursor mismatch without a second clock |
| D06-02 | Timestamp-bounded, sample-weighted trailing RMS before display reduction | Explicit derived quantity; preserve raw values and irregular timestamps; no invented uniform rows |
| D06-03 | Min/max bars per time bin, independent channel scales | Preserve extrema within bounded rendering work; exact selected sample shown separately |
| D06-04 | Source-indexed channels 0–15 | No reinterpretation as four MyoWare sensors or unverified muscle assignments |
| D06-05 | Optional 256-sample Hann PSD with 1% spacing gate | Exploratory spectrum for nearly uniform data; reject unsupported windows instead of silent resampling |
| D06-06 | Reset RMS after >2 ms gaps; show partial start windows | Transparent engineering threshold, not physiological signal-quality validation |
| D06-07 | Measure bounded buffers, request latency and live cursor agreement | Distinguish observed machine-specific evidence from peak memory/FPS guarantees |

## Phase 07 decisions — 2026-12-08

| ID | Decision | Reason |
| --- | --- | --- |
| D07-01 | Distinct Meta band only on recorded scene path | Do not replace/relabel the four-channel MyoWare/IMU system |
| D07-02 | Source index maps identically to trace, selector and visual pair | Mirror geometry only; released left-hand data is already sign-corrected |
| D07-03 | Distinguish 16 differential channels from sensing and auxiliary contacts | No invented independent voltages or shield/ground activity |
| D07-04 | Explicit schematic dimensions, angular direction and auxiliary layout | Paper topology does not supply participant geometry or terminal wiring |
| D07-05 | Always expose true trailing cursor RMS regardless of trace mode | One atomic row and RMS definition for band and plots; fixed visible color ceiling |
| D07-06 | Reuse exact legacy cylinder geometry and existing materials/scene | Preserve original appearance; verify vertex identity and four-channel regression |
| D07-07 | Keep real EMG visible in selector when IK is absent | Hide the 3D hand/band without substituting a neutral pose |

## Phase 08 decisions — 2026-12-08

| ID | Decision | Reason |
| --- | --- | --- |
| D08-01 | Add a separate acquisition reconstruction mode within the EMG workspace | Avoid implying that a rendered room or mannequin is recorded reference data |
| D08-02 | Branch existing scene factory before model pose lookup; reuse Meta band primitives | Retain renderer implementation, hand surfaces and physics architecture |
| D08-03 | Label all room positions and dimensions as authored, with a visible source/limits table | Published equipment counts do not establish camera extrinsics or a calibrated capture volume |
| D08-04 | Pause/cancel playback on departure and retain its atomic row on return | Wall-clock progress during worker IO must not change the restored source sample |
| D08-05 | Use a static, signal-free schematic and bounded procedure walkthrough | No fabricated calibration, marker trajectories, measured body pose or acquisition claims |
| D08-06 | Keep original recordings/geometry external and preserve legacy sensor identity | No data/license distribution changes or four-channel/16-channel conflation |

## Phase 09 decisions - 2026-12-09

| ID | Decision | Reason |
| --- | --- | --- |
| D09-01 | Use 19 named, representative rigid attachments on existing display segments | The paper establishes topology, not participant-specific local coordinates |
| D09-02 | Label overlays and trajectories as FK-derived display reconstructions | Mini files contain angles, not original optical trajectories; existing visual distortion remains |
| D09-03 | Build a bounded paused 0.5 s source-window trajectory; inspect validity before decimation | Deterministic source-time paths with no invented optical-frame times or bridges over missing IK |
| D09-04 | Use an explicitly synthetic single-camera capsule/hemisphere visibility test | No camera calibration or original occlusion labels; simulation must not alter recorded validity |
| D09-05 | Search actual source-invalid rows with cancellable chunk reads | Demonstrate real missing-reference behavior without fabricated examples |
| D09-06 | Separate explanatory pipeline and idealized timing controls from data processing | Do not imply re-executed calibration, IK, synchronization or filtering |
| D09-07 | Reuse scene factory and retain legacy physics/coaching behavior | No new renderer, solver coupling, inference dependency or restricted asset distribution |

## Phase 10 decisions

| ID | Decision | Reason |
| --- | --- | --- |
| D10-01 | Offline official Python with exact upstream/config/checkpoint pins | No browser inference service or bundled weights |
| D10-02 | Strict state loading and official Hydra conversion | Prevent architecture substitutions and NeuroPose config incompatibility |
| D10-03 | Hash before trusted checkpoint deserialization | Official OmegaConf files require it; arbitrary checkpoints unsupported |
| D10-04 | Target-free predictor; tracking gets one valid seed | Prevent subsequent-label leakage |
| D10-05 | Independent window with source timestamps/masks and catalog val/test split | No full benchmark or streaming claim |
| D10-06 | Binary cache and existing-clock numeric inspector | Leave overlays/metrics to Phase 11 |
| D10-07 | Shared-backend official parity plus perturbation tests | Integration evidence, not independent accuracy |
| D10-08 | External noncommercial artifacts and attribution | No broader redistribution clearance |

See OFFICIAL_INFERENCE.md for exact contracts, hashes and reproduction.

## Phase 11 decisions

| ID | Decision | Reason |
| --- | --- | --- |
| D11-01 | Two scissored passes of one existing renderer, one camera, one mutable scene source restored after drawing | Preserve identical surfaces and camera without a second renderer or physics path |
| D11-02 | Separate prediction provider entry point accepts zero vectors | Reference sentinel semantics do not apply to model estimates |
| D11-03 | Preserve exact source row/time/mask; empty valid sets are unavailable | No interpolation, nearest-time substitution or falsely perfect missing data |
| D11-04 | Independent JavaScript metric formulas and existing reference FK | Compare against actual official Python classes and NumPy, not self-generated expected values |
| D11-05 | Official position stride before masking and official landmark exclusion set | Preserve definition parity, including static landmarks retained upstream |
| D11-06 | Label official derivative scaling exactly and separately from physical derivatives | Upstream multiplies every difference order by 2000; do not silently change it |
| D11-07 | Bounded cancellable full-cache computation; summary JSON and CSV | Reproducible provenance without exporting source arrays or adding services |
| D11-08 | Report offline forward time; streaming latency unavailable | Full-window caches cannot establish sensor-to-display timing |
| D11-09 | Hide sensor/optical overlays during side-by-side comparison, restore afterwards | Avoid treating model-derived views as measured signals/markers |
| D11-10 | Window-specific descriptive scores only | Tracking initialization and NeuroPose interval differ; mini cannot rank models or reproduce the benchmark |

See COMPARISON_METRICS.md for exact definitions, usage and evidence.

## Phase 12 decisions

| ID | Decision | Reason |
| --- | --- | --- |
| D12-01 | Greedy non-overlapping duration windows within contiguous valid runs | Explicit reproducible candidates; no fabricated continuity across missing IK or gaps |
| D12-02 | Adjacent derivatives use actual timestamp deltas; every joint must meet speed and SD gates | Avoid nominal-clock derivative errors and single-finger masking |
| D12-03 | Strict 100% validity; count discarded tails | Do not silently trade missingness for an apparent hold |
| D12-04 | Proposed thresholds are configurable, defaults unchanged after empty real result | Preserve honest negative findings and label diagnostic relaxation explicitly |
| D12-05 | Same-recording neighbor pool with temporal guard and class filters | Fix subject/session/side/split, exclude self/overlap, disclose residual autocorrelation |
| D12-06 | Unfitted RMS/MAV/log-variance distances | No validation-data normalization; no standardized benchmark or cross-subject claim |
| D12-07 | Bounded cancellable worker scan, reusable source adapter and existing playback seek | Preserve graphics/clock and avoid a second renderer or uploaded analysis |
| D12-08 | Reuse Phase 06 short-window spectral definition and explicit unavailable states | Avoid relabeling tail spectra as whole-interval spectra or inventing missing values |
| D12-09 | Full derived exports external; committed evidence contains aggregate checks and selected examples | Respect original-array restrictions while retaining reproducible interval exports |
| D12-10 | Compare JS windows/features against independent NumPy HDF5 analysis | Scientific checks do not merely mirror UI output |

See STATIC_POSTURE_RESEARCH.md for formulas, thresholds and sample-size limits.

## Phase 13 decisions

- D13-01: Frozen-checkpoint perturbations and retraining are separate experiments; retraining stays not-run without training data. No outcome-based subset optimization.
- D13-02: Pair every condition with the same model/source baseline, seed and initialization. Keep official masks and unequal model-family intervals explicit.
- D13-03: Channel index shifts are proxies; raw additive noise is artificial. Neither implies physical displacement, calibrated noise or physiological synthesis.
- D13-04: Use external offline inference and local summary import; preserve restricted arrays/weights outside the repo. Browser provenance validation is not execution authentication.
- D13-05: Synthetic protocol targets drive a source-time arm/push replay gate, not Rapier or a second renderer. Retain existing adapters for future hardware integration.
- D13-06: Invalid/out-of-tolerance/nonconsecutive/gapped source resets continuous hold; planned rest/load are metadata/timing, not measured physiology. Edits disarm and clear stale results.
- D13-07: Verify metrics and protocol boundaries independently from HDF5; preserve honest incomplete trials. See SENSOR_ABLATION_VIRTUAL_EXPERIMENTS.md.

## Phase 14 decisions

- D14-01: Audit a fresh local checkout and new derived outputs while reusing hash-verified external originals/weights; disclose that the OS and EMG Python installation were not recreated.
- D14-02: Install legacy reference dependencies into a separate external target; do not combine incompatible NumPy environments or depend on ignored .model-tools.
- D14-03: Apply compatible security updates and pinned fflate 0.8.4; retain explicit unresolved Vite/tooling upgrade findings rather than force a major migration.
- D14-04: Keep production performance instrumentation outside application code. Distinguish actual WebGL submissions, source publication timing and main-page heap from GPU presentation, sensor latency and total memory.
- D14-05: Preserve historical evidence through optional output destinations. Correct independent sentinel semantics and reject empty verification inputs; no real metric result changed.
- D14-06: Treat final local audit acceptance separately from publication, anatomical, clinical, security and public redistribution approval. No next phase or deployment is inferred.
