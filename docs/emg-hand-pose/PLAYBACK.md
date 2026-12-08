# Real-data hand playback — Phase 05

Implemented 2026-12-08 from clean Phase 04 commit 8106560 on docs/emg-hand-pose-lab. Prerequisites 00–04 are complete in IMPLEMENTATION_PROGRESS; their source pins, local import parity and independent FK evidence remain authoritative. No dataset download, inference, signals panel or Phase 06 work is included.

## Using the laboratory

1. Open CoachSim with ?view=emg, or select **EMG Hand Pose Lab** in the existing workspace.
2. Choose the external offline-converted folder containing catalog.json and matching .pose.json/.pose.bin files (see RECORDING_ADAPTER.md).
3. Filter by local availability, side and the text search for participant, session, stage, filename or official split. Metadata-only entries cannot be opened.
4. Select **Open playback**, then choose the pinned local **generic_hand_model.json** from emg2pose/UmeTrack/dataset in the upstream checkout.
5. Use Play/Pause, Previous/Next sample, recording-time slider, exact sample index, speed (0.25–4x), and loop. These are native labeled keyboard-accessible controls; no global keyboard shortcuts interfere with other workspaces.

Geometry bytes must match SHA-256 96649ddf7d036be3357dadd7c13db325a18638c6713583fbbbdd71446ce07564. Oversized/empty/changed inputs are rejected. There is no automatic geometry download or fallback. Files stay local and are lost on reload/disconnect; choosing another recording currently requires choosing the geometry again. Respect the upstream noncommercial notices described in UPSTREAM_REVIEW.md.

## Architecture and time semantics

- Experiment.jsx adds the emg workspace URL/tab; its mounted local importer survives navigation. Existing replaceState navigation is retained, rather than introducing a separate router. The legacy coaching session drawer starts collapsed in this tab.
- LocalRecordingImport.jsx reuses the Phase 02 worker, browser, filters and error handling with an optional playback mode. The original Data Logs inspector remains independent, with its own retained local selection. It does not become a 16-channel coaching session.
- RecordingClock in playback.mjs owns one recording-relative cursor. Elapsed monotonic time and speed advance it, not rendered frame count or worker completion count. It clamps seek bounds, stops at the end, restarts from the beginning on Play at the end, and wraps elapsed overshoot when loop is enabled.
- The worker sampleAt action uses the adapter's first timestamp greater than or equal to the absolute cursor (firstTime + relativeTime), bounded to the last row. Exact sample steps use stored row indices, including duplicate timestamps and invalid rows. No angle interpolation, smoothing, motor targets, limits or physics is applied.
- RecordingPlayback.jsx permits one active sample read, aborts replaced reads and uses generation guards so an older seek cannot publish after a newer request. Read failure pauses and clears the pose. During playback the last completed source sample stays labeled with its own exact timestamp while a later request is in flight; the cursor is not a claim that every 2 kHz row was displayed.
- Hidden workspace tabs and document visibility pause the clock. Tab navigation retains selection, speed, loop, local geometry and camera; returning resolves the retained cursor. Reload persistence is not implemented. Recording changes/disconnect release workers and scene resources.
- RecordedHandViewport.jsx updates the existing scene through recordedSceneSource. A persistent scene retains orbit/camera state across sample changes. Its redraw loop exists for camera interaction/resize, not a second recording clock. Invalid rows clear the hand and explicitly say reference missing.
- Geometry import checks exact bytes before constructing the Phase 04 provider. The renderer reuses existing anatomy, materials, lighting and skin. Canonical reference geometry remains distinct from approximate display proportions. Five absent wrist/cupping axes are zero and the root is illustrative.

The worker retains its two-chunk cache and bounded requests; the view retains one completed sample and one pending read. There is no whole-recording JSON, upload, public asset or model weight. Whole-browser RAM, frame rate and seek latency have not been benchmarked.

## Actual acceptance

See [browser.json](evidence/phase05/browser.json), [import-regression.json](evidence/phase05/import-regression.json) and VALIDATION_RESULTS.md.

Two real official mini recordings were exercised:
- 2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1_left: 142,674 rows.
- 2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1_right: 142,652 rows.

Ten retained HDF5 probes at beginning, chunk boundary, middle and end match browser angle values, timestamps and mask exactly. The actual UI visits those indices and verifies displayed source time/mask. Both recordings show row 0 as missing reference; valid row 100 renders the preserved hand. Exact stepping, repeated seeks, invalid-index recovery, rapid seeks, endpoint/restart/loop, 2x playback, tab navigation and cleanup were checked. A legacy synthetic coaching session retained its identity, duration and export readiness after the laboratory workflow. Zero browser page errors, zero non-GET requests and no Rapier/physics module requests occurred in the playback run. Existing static font requests are not participant uploads.

Visual evidence:
- [Left playback](evidence/phase05/left-playback.png)
- [Right playback](evidence/phase05/right-playback.png)
- [Missing left reference](evidence/phase05/left-invalid.png)
- [Missing right reference](evidence/phase05/right-invalid.png)

Repeated canvas screenshots were not byte-identical; their hashes are recorded, and pixel identity is **not** an acceptance claim. Existing orbit damping, transparency and browser capture are presentation behavior; no single cause for the hash differences was established. Source sample identity and deterministic numerical FK are separately tested. No anatomical or photorealistic accuracy is inferred from screenshots.

## Scientific boundaries and next phase

The display is generic, not participant-calibrated. Phase 04 measured up to 65.435 mm tip displacement from reference geometry; this warning remains visible. Do not calculate benchmark position metrics from the skin. Reference labels are interpolated IK estimates, and invalid rows remain absent rather than neutral. World/wrist motion is not recovered. No inference accuracy, clinical accuracy, full benchmark, or 2 kHz optical observation claim follows.

Ready for Phase 06 synchronized signals using the existing recording cursor, with these limits retained. No Phase 06 implementation, merge, push or deployment.

## Phase 06 follow-up

The same source-result publication now includes synchronized 16-channel signals, controls and optional spectral analysis. See SYNCHRONIZED_SIGNALS.md. Signal control changes pause/recompute the selected row; there is no separate signal clock. The Phase 05 historical acceptance above remains unchanged.
