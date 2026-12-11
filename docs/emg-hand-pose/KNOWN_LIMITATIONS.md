# Known limitations

Updated after Phase 12, 2026-12-10. Historical phase sections below retain the limits at their original milestones. The source architecture and component notices are audited; [UPSTREAM_REVIEW.md](UPSTREAM_REVIEW.md) distinguishes verified facts from assumptions.

| Risk / limitation | Impact and next owner/gate |
| --- | --- |
| Mini schema verified, physical EMG scaling unresolved | 30 files inspected with actual official loader. Keep raw-as-released EMG units; no microvolt or physiological conversion claim |
| Local import, FK, official inference and window comparisons implemented | Numerical parity and descriptive window errors are verified, not anatomical accuracy or full-benchmark performance |
| Recorded scene uses explicit bind/pose values; physics is a separate adapter | Reference-mode browser check loaded no solver. Persistent recorded viewport is now integrated in the emg workspace; synchronized signals are implemented; local cached prediction comparison is now implemented |
| Preserved display geometry is illustrative, not calibrated | Maximum reference-to-display tip displacement is 65.435 mm in tested cases. Do not compute scientific position metrics from the visual skin |
| Missing wrist/global and cupping targets | Five extra axes and root placement are display-only; cannot recover world posture from the 20 angles |
| Upstream hand mirroring functions disagree on mesh x reflection | No upstream mesh is used. Skeleton reflection, pose reflection and existing skin rendering are independently checked; generic display mirroring is not participant-specific calibration |
| Reference geometry is external, not bundled | Pinned source establishes mm units; numerical comparison and basis/order tests pass. Callers must verify geometry bytes/provenance; a caller-supplied provenance string is not authentication |
| Reference labels are filtered/interpolated IK estimates, with occlusion failures | 2 kHz label rows are not independent optical observations; unknown true anatomical error; mask near-zero sentinels without masking individual zero joints |
| Original marker trajectories, camera extrinsics, exact equipment/contact dimensions and participant calibrated models not established as released | Acquisition scene must be representative unless later file evidence establishes recorded quantities |
| Official checkpoint archive inspected and hashes pinned in Phase 10 | Local noncommercial inference verified; broader redistribution remains uncleared |
| Noncommercial/share-alike notices and mixed upstream licenses | Retain component notices and review distribution boundaries before copying assets/code or sharing derivatives |
| Existing repository has no tracked root license | User-authorized development does not establish a general public redistribution grant |
| JS dependency audit reports 17 advisories (5 moderate, 11 high, 1 critical) | Raw audit retained. Includes fflate/import and Vite/build ecosystem; not an exploitability assessment. Resolve in separate dependency work before exposing new untrusted import paths; no auto-upgrades in Phase 00 |
| Default Python environment is incompatible with cached MuJoCo binaries | **Validation blocker resolved in recheck:** isolated Python 3.12.10 passes all four reference tests using MuJoCo 3.6.0 / NumPy 2.5.3. Default Python 3.14 still fails; use the documented compatible interpreter. This does not establish a clean package installation or rerun physics qualification benchmarks |
| Historical physics qualification only 42/48; failed manipulation baseline retained | Software tests do not establish engine equivalence, real grasp performance or biological validation |
| Tracked legacy dist despite ignore rule | Builds alter tracked artifacts. Baseline-generated dist changes were restored; avoid accidental artifact commits/deployments |
| Import UI tested in Edge, no rendering/performance benchmark | Actual folder import and worker parity passed. Algorithmic buffer bounds are not whole-browser memory/FPS/latency measurements |
| Static deployment and separate clocks | Bounded local conversion/chunk access now implemented independently. Single recording clock now drives real-data hand replay; legacy session import/trace clocks remain independent |

**Current readiness:** Phase 14 audit acceptance is complete. Local research workflows pass; remaining release/scientific gates are in FINAL_AUDIT.md. Earlier phase-specific statements below are historical. No next phase is defined.


Additional Phase 01 limits:

- Mini covers only one user/session and 15 stages, not the full 193-participant study. All local files are official catalog val; six-file smoke split is separate and cannot establish benchmark generalization.
- 659,172 rows are invalid reference under official near-zero IK semantics. These are not neutral hand measurements. No repair or interpolation was performed.
- No wrist/global orientation, original optical markers, camera poses or personal calibrated hand model was found in the mini HDF5 structure. This is not a claim about all release artifacts.
- Inspection scans in blocks, but official parity materializes the per-file mask. Phase 02 now provides browser import and bounded conversion/read buffers; whole-process memory/performance measurements remain unperformed.
- Checksums are observed integrity pins, not authenticated publisher signatures. Cached original integrity assumes the local manifest itself has not been maliciously altered.
- Known sync path rejection cannot identify every cloud client. Store originals outside repositories and synchronization roots. No data was uploaded.


Additional Phase 02 limits:

- Converted/browser-validated subset is two real recordings (285,326 rows), not all 30 mini files or the full benchmark. No generalized model/scientific accuracy claim follows.
- Browser uses local directory selection; Edge was exercised, other browsers/mobile were not. File references survive workspace tab changes but not reload. No persistent storage or uploads.
- Up to two 8,192-row chunks are cached; callers must release returned ranges. Catalog parsing and browser/hash internals add memory beyond explicit array limits. No measured whole-browser peak RAM or latency claim.
- Browser integrity checks are per accessed chunk; corruption in unread chunks is discovered when read. Offline verification compared every converted row. Local manifests are integrity records, not authenticated publisher signatures.
- The existing site requests Google Fonts CSS/font resources. Browser evidence reports those GETs and zero non-GET requests; no participant bytes were uploaded. Do not call the whole application network-free.
- Existing fflate/dependency advisories were not upgraded here. New import does not use ZIP/fflate or accept remote dataset URLs. Existing application and dependency security remains separate work.


Historical Phase 03 findings (reference extraction and mirror validation subsequently addressed in Phase 04):

- Full 25-axis inventory and explicit world bind transforms now exist, but they describe the engineering rig, not calibrated participant anatomy. UI solver poses are not exact construction rest poses.
- Official 20-angle ordering is verified; correspondence candidates are documented without accepting signs, offsets or basis. Thumb +Y/+Z base order requires a reference-based coupled transform, not guessed FE/AA assignment.
- Left-hand geometry is not implemented. A palmar camera view does not establish left-hand parity; mirrored axes, normals, winding and thumb order remain unvalidated.
- Thumb direction/axis constants are slightly nonunit and collider/skin construction uses distinct direction formulas. Preserve during extraction and quantify later; no silently corrected geometry or new accuracy claim.
- Closed individual digit surfaces do not make a watertight whole hand. Actual screenshots show palm/digit/thenar seams and crowded labels. This audit preserves assets; it does not improve or certify anatomical surfaces.
- Visual checks covered three existing right-hand views in Edge only, with zero page errors. No new physics qualification, full-model visual matrix, numerical retargeting, FPS/latency or tissue mechanics result.

## Phase 04 limits

- Official comparison uses float64 reference evaluation and 188 fixtures, including 32 sampled real rows in each reflection variant. It is not exhaustive over all recordings or a reproduced float32 inference benchmark.
- Numerical reference landmarks remain in upstream canonical coordinates. Display handedness, root placement and the five absent wrist/cupping axes do not add measured information.
- The upstream Python module needs deferred annotation evaluation under the validation interpreter. Numerical code is unchanged; this compatibility workaround is explicit in the fixture generator.
- Display rotations use normalized quaternions; maximum tested matrix projection difference is 3.449e-10. Preserved link offsets/lengths introduce far larger positional distortion (65.435 mm maximum tested).
- No geometry, real fixture angles or weights are committed. Reference display requires caller-supplied local geometry. The default provenance label is unverified; the exported expected hash does not itself authenticate input.
- Both generic sides and thumb configurations were visually inspected in Edge; no personalized calibration, whole-hand watertightness, tissue/contact mechanics, performance or clinical validation is implied.

## Phase 05 limits

- Two real mini recordings and ten HDF5 probes were exercised, not the full dataset. Playback is display-rate sample selection, not a guarantee that every 2 kHz acquisition row is rendered.
- The slider uses the first timestamp at or after the cursor. The completed source timestamp is displayed separately; while IO is pending the last completed frame remains labeled with its own source time.
- Exact geometry must be selected locally per opened recording. Files and selection survive tab navigation, not reload; the Data Logs inspector has an independent local import.
- Both-side/invalid screenshots were inspected. Repeated screenshot byte hashes differed; only source/pose determinism is asserted, not pixel-identical rendering. No FPS, latency or whole-browser memory measurements.
- Geometry is pinned and checked, but original file SHA provenance is integrity evidence, not a publisher signature. No dataset/geometry/weight redistribution is cleared by this implementation.
- Existing dependency advisories and build warnings remain. Playback uses no ZIP decompression, remote dataset fetch or upload.

## Phase 06 limits

- Source-indexed 16-channel displays retain raw-as-released units. No microvolt calibration, muscle mapping, physiological quality, force, fatigue or inference claim.
- Min/max bars preserve bin extrema but not exact peak time or all individual samples. Each channel autoscales independently; use numeric scales/cursor values when comparing amplitudes.
- RMS is sample-weighted over the trailing timestamp interval, shortened at recording start, and restarted at >2 ms gaps. The gap threshold is an engineering choice.
- PSD uses 256 samples, mean removal and a periodic Hann window, with <=1% timestamp-spacing deviation required. No resampling; short/irregular windows report unavailable. Approximate uniformity and finite-window resolution limit interpretation.
- Real validation covers two mini recordings, ten HDF5 probes and one Windows/Edge machine. Measured worker latency/callback cadence and final main-page JS heap are not whole-browser peak memory, GPU FPS, painted latency or universal performance guarantees. Exact measurements and buffer bounds are in SYNCHRONIZED_SIGNALS.md.
- Independent NumPy fixtures and raw source arrays remain external. Existing dependency advisories, visual hand distortion and redistribution gates remain unchanged.

## Phase 07 limits

- Ulnar gap, 16 differential channel IDs and release-side polarity treatment are source-backed. Radius, gap angle, angular direction, contact spacing and auxiliary placement are illustrative, not participant calibration.
- The 48-contact arrangement is a related sEMG-RD device-family schematic. emg2pose describes three sizes; the later publication describes four. Exact acquisition hardware revision and per-contact auxiliary/terminal wiring are not established.
- No +/− contact assignment, muscle mapping, individual contact voltage, shield activity, contact impedance or force is inferred. Both sensing contacts share their channel's RMS color.
- Color ceilings are user-selected raw-unit scales with saturation, not calibrated activation percentages. RMS remains the Phase 06 trailing sample-weighted quantity.
- Same-row source indices and signs are preserved for both hands. Left display is a geometry mirror; release documentation reports sign correction already performed.
- Real verification still covers two mini recordings, not the full benchmark. No new performance/clinical/anatomical validation or redistribution clearance is implied. Existing dependency advisories remain.

## Phase 08 limits

- The acquisition view is a representative reconstruction. Camera rings, room scale, capture box, body dimensions, computer/screen placement and wristband fit are authored display choices, not measured/calibrated geometry.
- No camera frusta, optical visibility, marker motion, measured global body/wrist pose, live sensor acquisition or synthetic EMG is produced. Marker/pipeline work is deferred to Phase 09.
- Procedure steps summarize the published protocol; the exact 17-gesture calibration sequence and original instruction videos are not reproduced. No personalized model is estimated.
- Switching to reconstruction pauses real playback and retains its last atomic row. The hidden hand context remains allocated to preserve its camera; the acquisition scene is disposed on return. No whole-browser/GPU memory bound is claimed.
- Browser evidence is one Windows/Edge environment and two mini recordings, not the full benchmark. Existing dependency advisories, license gates, raw-unit uncertainty and visual retargeting discrepancy remain.

## Phase 09 limits

- Nineteen marker sites follow the published anatomical topology, but exact attachment coordinates, local offsets, original IDs and participant skin motion are unknown. Marker transforms follow the generic retargeted display geometry; they are not official benchmark landmarks or measured optical tracks.
- Trajectory preview is derived from source angle rows with a roughly 60-points/s display selection rule. The actual original optical-frame timestamps are not recovered. Invalid rows and >2 ms gaps split paths; the gap threshold is an engineering choice.
- Single-camera visibility uses authored placement, dorsal-facing normals and capsule blockers. It excludes actual skin/palm geometry, camera frusta, reflectance, calibration, triangulation and the original 26-camera system. Its colors never modify source validity.
- The timing diagram is synthetic and idealized. Calibration, labeling, IK, filtering/interpolation and arrival-time alignment are explained, not recomputed. No per-session delay estimate is claimed.
- Browser coverage remains two mini recordings on one Windows/Edge installation. No new anatomical, optical, physiological, inference or benchmark accuracy claim is made. Existing dependency advisories and license restrictions remain.

## Phase 10 limits

- Six windows from two validation mini recordings do not establish benchmark accuracy or generalization. Shared-backend parity establishes integration only.
- Bounded raw intervals do not reproduce the benchmark valid-block sampler. Missing targets retain masks; tracking requires one valid initial reference.
- Full-window alignment and NeuroPose symmetric convolutions preclude streaming/causality claims. CPU forward timing excludes setup, I/O and display.
- Only three allowlisted checkpoints are supported. Hash checks precede trusted pickle loading. Cache hashes are not signed execution attestation.
- Local noncommercial licensing does not clear commercial redistribution; UmeTrack terms remain separate. Arrays and weights remain external.
- Existing dependency advisories, build warnings and approximate visual anatomy remain. Phase 11 overlays/metrics are not implemented.
- No Phase 10 technical blocker remains. Phase 11 must independently validate metrics.

## Phase 11 limits

- Error is against interpolated optical IK estimates, not anatomical truth. Position metrics use verified generic upstream geometry, not participant calibration or the illustrative skin.
- Six windows from two mini recordings in one user/session are descriptive only. Tracking receives a reference seed, and NeuroPose's output interval differs from vemg2pose. No model ranking, population generalization or full benchmark reproduction.
- Official landmark metrics use stride 40 before masking; the 17-landmark set includes static wrist/palm points. Full-rate positional error is not computed.
- Official prediction derivative fields reproduce the unusual fixed 2000 multiplier for all orders; acc/jerk are not physical rad/s^2 or rad/s^3. No new time-normalized derivative analysis.
- Offline inference timing is inherited from cache provenance. Sensor-to-display/streaming latency remains unavailable; no causal inference or universal FPS/latency claim.
- Independent metric checks use float64 reductions of actual float32 arrays. They verify definitions/FK, not training's float32 reduction or dataset-level aggregation.
- Side-by-side comparison is implemented; overlay mode is not. Both halves share one camera. Sensor/marker overlays and picking are disabled during comparison and restored when it is turned off.
- Browser evidence is one Windows/Edge environment. Node/Edge differed by up to 7.11e-15 in floating-point summaries; JSON is numerically reproducible within the declared tolerance, not byte-identical across runtimes.
- JSON contains full reproducibility metadata; CSV is a compact metric table and should be retained with its JSON companion. Original arrays/caches remain external.
- Existing dependency advisories and noncommercial restrictions remain. No Phase 11 blocker remains; Phase 12 is not started.

## Phase 12 limits

- Stationarity is inferred from interpolated optical IK labels; it is not a controlled hold, independent optical sample or physiological state. Max adjacent speed is sensitive to isolated label spikes.
- Candidates are greedy fixed-duration non-overlapping windows, not maximal bouts. Valid tails are discarded; cross-window edges are not included in either window's derivative statistic. Population moments are sample-weighted rather than time-weighted.
- No missing reference is allowed within a candidate. Gap threshold is proposed engineering policy, not validated sensor quality. No smoothing or missingness repair.
- Default 3 deg/s, 1 deg SD gates find zero stationary windows in both tested movement recordings, including the half/double sensitivity variants and 0.5/1/2 s durations. The exploratory 30 deg/s diagnostic yields two per hand and is not adopted as the default.
- Feature spectra cover only the final 256 samples and may be unavailable. EMG remains raw-as-released; log variance uses a 1e-12 floor. No muscle-force, fatigue or physiological scaling claim.
- Neighbors are restricted to one recording/user/session/hand/split and use unfitted raw features. No train/test scaler is fitted or standardized benchmark implemented. Future learned transforms require training-only provenance.
- Non-overlap/time guards do not establish independent observations. Mean pose can conceal motion; nearest does not mean identical. Selected illustrative examples are descriptive, not causal ambiguity evidence or statistical tests.
- Validation covers two recordings in one movement stage and one user/session. Complete exports and original arrays remain external; only summary evidence/screenshots are committed.
- The analysis bounds data buffers and yields for cancellation, but no whole-browser peak memory or universal timing guarantee is measured.
- Existing dependency advisories/noncommercial restrictions remain. Phase 12 has no technical blocker; Phase 13 is not started.

## Phase 13 limits

- Thirty-six condition/model runs reuse two mini recordings from one held-out validation user/session. They do not constitute independent trials, a full benchmark or an unseen test result. No statistically supported model/subset ranking.
- Masking an existing checkpoint differs from training with fewer sensors. Retraining is not run: official training split/data are absent locally. No retrained weights or results are fabricated.
- Circular index shifts and raw-unit Gaussian noise are artificial proxies; no measured electrode displacement, noise calibration or physiological EMG generation.
- NeuroPose and VM intervals differ; tracking additionally uses one valid initial reference. Numerical deltas are within the same model/window only.
- Protocols are synthetic plans. Gate completion annotates released optical IK replay; planned loads/rest are unmeasured, and hardware acquisition/control is not implemented. A permissive functional browser check is not a controlled-hold study.
- Gate defaults/2 ms gap policy are engineering settings, not validated scientific thresholds. Scan limit is two million rows, 12 targets/20 repeats per target, with explicit failure at 10000 events.
- Local imported reports have integrity/provenance checks but no cryptographic execution attestation. Full arrays and rehearsal exports remain external under existing licensing restrictions.
- Existing dependency advisories and build warnings remain; no dependency changes. No Phase 13 implementation blocker remains. Phase 14 has not started.

## Phase 14 current limits and release gates

- Final scope is local noncommercial research. No third-party audit, publication validation, clinical accuracy or public redistribution approval.
- npm audit now reports 5 findings (4 moderate, 1 high), reduced from historical 17; no critical finding remains. Vite/esbuild and sucrase/glob/minimatch paths remain. No forced major dependency upgrade was performed; security review/remediation remains a release gate.
- Clean checkout/app install and new derived outputs were tested; original verified data/weights and the EMG interpreter were reused. Reference requirements were newly installed separately. This is not pristine-OS/full-dataset reproduction.
- Production rendering averaged 58.775 WebGL-submission frames/s on one RTX 3090/Edge machine; not GPU presentation FPS or live sensor latency. Automation-inclusive seek median 76.032 ms, cold maximum 433.750 ms.
- Three disconnect cycles restore workers/RAF/canvases to zero, but post-GC main-page heap rises from 7.65 to 8.52 MB across cycles. No steady-state/zero-leak or GPU/whole-browser memory bound; longer soak testing remains unperformed.
- Optional Google Fonts requests still exist. Local production replay works with HTTPS blocked; the app is not inherently network-free. No participant upload observed.
- Filename artifact inventory is not a forensic content scan. Existing noncommercial component terms, missing root redistribution license, generic skin distortion, one-user mini coverage, unrun retraining and absence of real hardware acquisition remain.
- No remaining Phase 14 implementation/test blocker. Release readiness remains conditional on these findings; no phase beyond 14, push, merge or deployment is authorized by completion.
