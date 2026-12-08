# Known limitations

Updated after Phase 03, 2026-12-07. The source architecture and component notices are audited; [UPSTREAM_REVIEW.md](UPSTREAM_REVIEW.md) distinguishes verified facts from assumptions.

| Risk / limitation | Impact and next owner/gate |
| --- | --- |
| Mini schema verified, physical EMG scaling unresolved | 30 files inspected with actual official loader. Keep raw-as-released EMG units; no microvolt or physiological conversion claim |
| Local conversion/import implemented; no FK mapping or model execution | Phase 02 proves source-value preservation only. No anatomical or model-accuracy claim |
| Scene construction and draw depend on Rapier bodies, colliders, ball and gizmo angles | Phase 03 has documented exact paths; Phase 04 extraction must remove all those dependencies for recorded mode, including bind capture, not just bypass physics stepping |
| Existing right-hand geometry is illustrative, not calibrated | Preserve appearance but report retargeting distortion separately; no sub-degree anatomical claim |
| Missing wrist/global and cupping targets | Five extra axes and root placement are display-only; cannot recover world posture from the 20 angles |
| Upstream hand mirroring functions disagree on mesh x reflection | Static discrepancy (`hand.py` +1 versus `visualization.py` −1). Phase 04 must test skeleton, skin, normals and side independently |
| Upstream metric geometry units and CoachSim basis transform not numerically checked | Pin geometry and explicitly verify scale, basis, composition and thumb order before mm metrics |
| Reference labels are filtered/interpolated IK estimates, with occlusion failures | 2 kHz label rows are not independent optical observations; unknown true anatomical error; mask near-zero sentinels without masking individual zero joints |
| Original marker trajectories, camera extrinsics, exact equipment/contact dimensions and participant calibrated models not established as released | Acquisition scene must be representative unless later file evidence establishes recorded quantities |
| No archive-specific weight license/checksum inspection | Availability verified; inference and public redistribution not cleared. No weights downloaded |
| Noncommercial/share-alike notices and mixed upstream licenses | Retain component notices and review distribution boundaries before copying assets/code or sharing derivatives |
| Existing repository has no tracked root license | User-authorized development does not establish a general public redistribution grant |
| JS dependency audit reports 17 advisories (5 moderate, 11 high, 1 critical) | Raw audit retained. Includes fflate/import and Vite/build ecosystem; not an exploitability assessment. Resolve in separate dependency work before exposing new untrusted import paths; no auto-upgrades in Phase 00 |
| Default Python environment is incompatible with cached MuJoCo binaries | **Validation blocker resolved in recheck:** isolated Python 3.12.10 passes all four reference tests using MuJoCo 3.6.0 / NumPy 2.5.3. Default Python 3.14 still fails; use the documented compatible interpreter. This does not establish a clean package installation or rerun physics qualification benchmarks |
| Historical physics qualification only 42/48; failed manipulation baseline retained | Software tests do not establish engine equivalence, real grasp performance or biological validation |
| Tracked legacy dist despite ignore rule | Builds alter tracked artifacts. Baseline-generated dist changes were restored; avoid accidental artifact commits/deployments |
| Import UI tested in Edge, no rendering/performance benchmark | Actual folder import and worker parity passed. Algorithmic buffer bounds are not whole-browser memory/FPS/latency measurements |
| Static deployment and separate clocks | Bounded local conversion/chunk access now implemented independently. Single recording playback clock remains Phase 05; legacy session import/trace behavior is unchanged |

**Phase 04 readiness:** Phase 03 audit acceptance is complete. Ready for reference FK/retargeting when requested; Phase 04 has not started. Thumb order, signs, basis, geometry scale, left-hand construction and independent numerical comparison remain required gates; no mapping is yet validated.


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


Additional Phase 03 findings:

- Full 25-axis inventory and explicit world bind transforms now exist, but they describe the engineering rig, not calibrated participant anatomy. UI solver poses are not exact construction rest poses.
- Official 20-angle ordering is verified; correspondence candidates are documented without accepting signs, offsets or basis. Thumb +Y/+Z base order requires a reference-based coupled transform, not guessed FE/AA assignment.
- Left-hand geometry is not implemented. A palmar camera view does not establish left-hand parity; mirrored axes, normals, winding and thumb order remain unvalidated.
- Thumb direction/axis constants are slightly nonunit and collider/skin construction uses distinct direction formulas. Preserve during extraction and quantify later; no silently corrected geometry or new accuracy claim.
- Closed individual digit surfaces do not make a watertight whole hand. Actual screenshots show palm/digit/thenar seams and crowded labels. This audit preserves assets; it does not improve or certify anatomical surfaces.
- Visual checks covered three existing right-hand views in Edge only, with zero page errors. No new physics qualification, full-model visual matrix, numerical retargeting, FPS/latency or tissue mechanics result.
