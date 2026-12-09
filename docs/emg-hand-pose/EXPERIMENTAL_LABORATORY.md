# Experimental laboratory — Phase 08

Implemented 2026-12-08 on `docs/emg-hand-pose-lab`, following completed Phases 00–07 (Phase 07 commit `696201a`). No Phase 09 implementation.

## Use
Open **EMG Hand Pose Lab → Acquisition reconstruction**. No local dataset is needed. Drag to orbit, scroll to zoom, or use the overview/front/top and zoom buttons. Select equipment by clicking its geometry or its inspection button. The volume uses its button so its transparent surface cannot intercept all equipment clicks. Six procedure steps change the inspection/focus target; previous/next buttons stop at the ends. The source table is expandable below the viewport.

**Recorded playback** restores the existing local recording, geometry, signal settings and last atomic source row. Leaving playback pauses it and cancels pending worker reads. This reconstruction has no recording timeline or generated EMG. Its static mannequin is never described as a measured participant posture.

## Research setup source table

Primary source: [Salter et al., emg2pose, NeurIPS 2024](https://proceedings.nips.cc/paper_files/paper/2024/file/64f8884f6ba3d9ace5bb647c4f917896-Paper-Datasets_and_Benchmarks_Track.pdf), Appendix B.1–B.2.1, directly re-read 2026-12-08. See UPSTREAM_REVIEW.md for pinned repository and publication provenance. Source facts and unknowns also appear in the interface.

| Element | Documented basis | Representation / uncertainty |
| --- | --- | --- |
| Participant | Standing or tall-stool seated protocol | Generic standing mannequin; no measured body dimensions or trajectories |
| Camera array | 26 Prime13W OptiTrack cameras, 60 Hz | Two staggered rings are authored placement; no original extrinsics, lens calibration or visibility model |
| Wristbands | One per wrist; 16 differential channels per band | Reused Phase 07 procedural bands; representative fit and device-family contact geometry, no signal heatmap in reconstruction |
| Capture region | Varying hand positions during stages | Box is illustrative; neither calibrated coverage nor actual room boundaries |
| Instruction display | Video-guided movement stages | Representative monitor; no original video or invented calibration-gesture sequence |
| Workstation | Bluetooth EMG and Ethernet/Motive2 optical streams to common pipeline | Authored computer geometry and position; no connection to real acquisition hardware |

The procedure summarizes preparation, band fitting, hand calibration, stage cues, stream collection and local review. It does not execute calibration or acquisition. The reported 17 calibration gestures per hand are not replaced with invented gestures. Software arrival timestamps and the reported <10 ms relative-path latency do not establish exact hardware synchronization. Optical markers, acquisition-pipeline animations and trajectory/occlusion models remain Phase 09 scope.

## Architecture and assets

`scene.mjs` retains the single WebGLRenderer construction path. A `laboratory` scene-source mode branches after renderer, label-layer and OrbitControls creation, before any physics/recorded hand pose lookup. `laboratoryScene.mjs` builds original procedural geometry and reuses `createMetaBand` and its electrode primitives. There is no Rapier import, dataset reader, independent playback clock, external asset fetch or second renderer implementation.

`ExperimentalLaboratory.jsx` owns active-only drawing and disposes scene geometry/materials, controls, listeners, ResizeObserver and DOM layers on exit. `LocalRecordingImport.jsx` retains the recording component under a hidden container and sets its `active` false while reconstruction is shown. Its hidden hand renderer is retained to preserve camera state; only the acquisition viewport draws. Thus two contexts may exist after opening a recording, as with the platform's existing retained workspaces; this is reuse of the same renderer implementation, not a new rendering engine. Switching back destroys the acquisition context.

`laboratory.mjs` contains equipment provenance, authored positions and procedure text. Positions use display metres: camera ring radius 2.4, heights 1.05/2.35; capture box 1.45 × 1.15 × 1.3. These are design values, not measurements, accuracy claims or manufacturer specifications. All assets are original primitives except reused CoachSim components; no restricted source figure/CAD/data/weights are redistributed.

## Validation and limits

See VALIDATION_RESULTS.md and evidence/phase08. Unit tests check distinct camera sites, all inspectable groups, two bands/64 sensing contact meshes and valid procedure targets. Browser checks cover equipment controls, rendered camera movement, bounded steps, source disclosure, mobile layout and teardown/remount. Real HDF5 playback and independent signal-reference regression remain separate from procedural asset tests.

No physiological, anatomical, optical-coverage or model accuracy was measured by this phase. Existing FK/display discrepancy, dependency advisories and licensing limits remain. Exact room layout, personalized geometry, camera calibration and original instructions are not established. The reconstruction is a documented educational schematic, not a digital twin of the capture facility.
