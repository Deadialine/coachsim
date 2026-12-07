# Known limitations

Updated after Phase 00, 2026-12-07. The source architecture and component notices are audited; [UPSTREAM_REVIEW.md](UPSTREAM_REVIEW.md) distinguishes verified facts from assumptions.

| Risk / limitation | Impact and next owner/gate |
| --- | --- |
| No participant archive or metadata body downloaded; no real HDF5 inspected | Actual dtypes, units, sample intervals, mask counts, side, stages and splits remain Phase 01 gates. Endpoint HEAD success is not data validation |
| No new laboratory code, FK mapping or model execution | Phase 00 acceptance is architectural readiness only. No numerical, anatomical or model-accuracy claim |
| Scene construction and draw depend on Rapier bodies, colliders, ball and gizmo angles | Phase 03/04 extraction must remove all those dependencies for recorded mode, including bind capture, not just bypass physics stepping |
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
| No fresh browser/performance audit | No FPS, memory, seek-latency or visual parity claim; this phase changed no UI. Later visual acceptance must be exercised in browser |
| Static deployment, legacy whole-file parsing and separate clocks | Must introduce bounded offline conversion/chunk access and single recording clock later; existing import/trace code is not scalable evidence |

**Phase 01 readiness:** proceed only with its scoped local mini acquisition/schema inspection and a compatible isolated Python environment. Do not treat unresolved Phase 04/10 gates as completed. Phase 01 has not started in this execution.
