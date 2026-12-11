# Phase 04 — Reference forward kinematics and display retargeting

Completed 2026-12-08 from clean Phase 03 commit `f4e60ac` on `docs/emg-hand-pose-lab`. Phases 00–03 were verified from their committed specifications, source/schema pins, import roundtrips and rig audit. This phase supplies numerical FK, deterministic pose values and a reusable static reference view; it does not add a recording playback route, clock, signal traces or inference.

## Reference calculation and scientific boundary

`coach_sim/src/emg/referenceFK.mjs` independently implements rotation about a supplied center, serial transform composition and weighted landmark transforms. It takes explicitly supplied geometry and 20 finite radians, using the official thumb-first channel order. Source centers/axes are used directly; no guessed conversion to named engineering motor angles. For each four-angle digit, cumulative transforms after joints 2, 3 and 4 form its three segment frames, following two identity root/wrist frames (17 total). Official landmark bone indices/weights determine 21 reference points. Five absent CoachSim axes are not added to this reference skeleton.

Authority: pinned [official FK](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/UmeTrack/lib/common/hand_skinning.py), [joint definitions](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/constants.py) and [wrapper](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/kinematics.py). Exact source hashes are in [provenance.json](evidence/phase04/provenance.json). Reference units are native millimetres; pinned UmeTrack data_transform.py explicitly converts mm to metres with 0.001. Display units remain metres.

The default generic geometry SHA-256 is `96649ddf7d036be3357dadd7c13db325a18638c6713583fbbbdd71446ce07564`. Geometry and real sample fixtures remain external and are not bundled or committed. `validateGeometry` validates shape/finite values and landmark weights; it does not authenticate a caller's geometry. Provider provenance defaults to `unverified-caller-geometry` unless the caller supplies its verified geometry identifier. The acceptance harness supplies the measured official file hash. Future local geometry import must verify bytes before assigning that identifier.

Reference output is **upstream generic canonical coordinates**, independent of recording-side display. Official emg2pose's FK wrapper itself does not accept recording-side metadata. The optional numerical reflection convention is therefore named `mirror` (boolean), not guessed native-left/native-right anatomy. Its position reflection is S=diag(-1,1,1), with axial vectors transformed as det(S)S; tested against the actual official `mirrored_hand_model`. This establishes mathematical reflection parity, not measured wrist/global pose. The known upstream mesh mirror inconsistency is avoided: no upstream mesh is used.

The upstream SO(3) helper clamps the squared angle norm to 1e-4 when computing coefficients. The independent implementation preserves that convention, including its tiny departure from exact orthogonality below 0.01 radians. It does not silently substitute a different near-zero rule. Display-only rotations are projected to normalized quaternions; reference landmark calculations retain the original matrices. Maximum observed display projection matrix-element difference is recorded separately.

## Retargeting and retained graphics

`recordedPose.mjs` produces explicit poses for 25 link IDs plus base, original radians, source index/time, geometry/mapping identifiers, validity and unobserved-axis metadata. Missing or all-near-zero reference returns no transforms. `calibration()` is a separate explicit synthetic-test entry point that permits neutral zero angles; it is not a recorded-data fallback.

For the visual rig, canonical source axes are aligned by B:(x,y,z)→(z,x,y); segment orientations are conjugated by B. Thumb base uses the **ordered cumulative source rotations**, not independent guessed FE/AA assignments to `opposition` and `thumb_CMC`. Link centers are reconstructed with the existing engineering offsets/lengths and those orientations. No source angle is sent through motors, degree controls, range clamps, command filtering, synergies or collision correction. `rotation`, `flex`, `deviation`, `ring_CMC`, `little_CMC` remain zero/display-only. Root placement is fixed presentation, not tracked motion.

The right display uses existing visual geometry; the left display reflects it about display X. Pose reflection is tested independently at point/quaternion level. The scene converts the reflected world poses back into canonical geometry space under one reflected scene root, avoiding double reflection. Three 0.181.2 explicitly switches front-face winding for a negative mesh world determinant (`WebGLRenderer.js:1108`); normal transforms and the changed triangle orientation are covered by tests and both-side visual inspection. This is a tested mirrored generic display, not participant-specific left anatomy.

`displayRig.json` contains only CoachSim's own visual definitions extracted from Phase 03, not upstream geometry. Tests compare every legacy joint shape, anchor, axis and range to the unchanged `createHand()` definitions. `physics.mjs` and robot models are unchanged.

The existing `scene.mjs` remains the single renderer. It now reads link IDs, `pose(id)`, `bind(id)` and optional physics capabilities. `physicsSceneSource.mjs` alone adapts legacy solver objects; HandViewport supplies that adapter. Recorded mode has no solver import, fake bodies or colliders. Ball/collider construction and contact reads are bypassed, source skins receive explicit binds, gizmos receive supplied angles, and the fixed forearm/physical overlays are hidden. `digitSurface.mjs` retains its legacy body-based bind fallback for existing callers/tests, while recorded rendering passes explicit transforms and never uses that fallback. `poseMath.mjs` supplies pure pose-to-point transforms.

`ReferenceHandViewport.jsx` is a reusable static frame component, not a new route. Its animation callbacks redraw the same resolved pose for resizing/orbit controls; they do not advance recording time or integrate physics. Invalid frames show missing-reference status. Phase 05 still owns selection, local geometry hookup, recording clock, seek/play/loop and synchronized UI integration.

## Actual verification and limitations

The official generator executes the actual pinned numerical functions in float64. Upstream's eager `NamedTuple | Any` annotation fails under Python 3.12; the harness compiles the **unchanged source** with deferred annotations enabled. No numerical function is replaced or source checkout modified. This compatibility adjustment is explicit in the provenance record.

188 fixtures comprise native and reflected variants of 62 synthetic cases (neutral, 20 independent joints at -0.4 / 0.001 / +0.4 radians, one combined case) plus 32 valid real samples selected with seed 4004 (16 each from recording-1 left/right). Real source file hashes are retained in the generation report; raw angles and reference geometry remain in the external fixture file.

[Measured parity](evidence/phase04/fk-parity.json):

| Quantity | Actual maximum |
| --- | ---: |
| Reference landmark absolute coordinate error | 8.526512829121202e-14 mm |
| Reference transform matrix-element error | 1.1368683772161603e-13 |
| Display quaternion projection matrix-element change | 3.4488434330626205e-10 |
| Display fingertip displacement from basis-aligned generic reference | **65.43517007093435 mm** |

Acceptance tolerances were 1e-8 mm and 1e-9 matrix-element error, selected to allow accumulated float64 rounding while rejecting materially wrong order/sign/center/scale. They are numerical equivalence thresholds, not physiological accuracy claims, and were not loosened after measurement. The official calculation was run in float64 for parity; this is not a reproduction of float32 training/inference behavior.

**The 65.4 mm display distortion is substantial.** Existing segment dimensions, rest geometry and collapsed thumb base centers differ from the reference model. It is a visual retargeting measurement, not FK error or subject ground-truth error. Existing skin must not be used for benchmark landmarks or accurate anatomical distance measurements. Reference outputs remain separate and numerically verified. No claim of thesis-wide anatomical validation or improved geometry fit is made.

Actual screenshots: [right neutral](evidence/phase04/right-neutral.png), [right combined](evidence/phase04/right-combined.png), [left neutral](evidence/phase04/left-neutral.png), [left combined](evidence/phase04/left-combined.png), [legacy physics](evidence/phase04/legacy-physics.png). Both thumbs and finger chains were visually inspected. The combined poses visibly curl; both sides retain the existing surface/bone graphics. Seams and generic-shape limitations remain. Browser evidence shows no Rapier/physics module requests during reference rendering, and zero page errors/legacy viewport alerts. Initial screenshots caught a resize-cleared first frame; redraw after resize fixed it before final captures.

## Reproduction

Use the Phase 01 isolated Python environment, clean pinned upstream checkout and local official mini. From repository root:

```powershell
$p = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/python312/python.exe'
$fixture = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/phase04-reference.json'
& $p scripts/emg_fk_reference.py --upstream "$env:TEMP/coachsim-emg2pose-audit" `
  --data "$env:LOCALAPPDATA/CoachSimResearch/emg2pose" --output $fixture
node scripts/verify-emg-fk.mjs $fixture
npm test --prefix coach_sim
npm run build --prefix coach_sim -- --outDir ../.verification-build
```

For browser evidence, run local Vite on 127.0.0.1:5178 and `node scripts/verify-emg-fk-browser.mjs <external-playwright-node_modules> <external-fixture.json>`. Edge is required by this audit harness. Fixture geometry is supplied directly to the local page, not hosted as an application asset. Local-only reference use retains upstream CC-BY-NC-SA-4.0 / UmeTrack CC-BY-NC-4.0 terms; this is no blanket redistribution clearance. No upstream implementation or geometry was vendored into the application; the independent mathematical implementation does not remove rights associated with input geometry/data.

Phase 04 acceptance is complete for numerical reference FK and explicitly approximate display retargeting. Ready for Phase 05 integration with those limits prominently retained. Phase 05 has not started; no recording playback controls, inference, merge, push or deployment were added.
