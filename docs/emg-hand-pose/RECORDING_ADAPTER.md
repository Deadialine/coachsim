# Phase 02 — Recording adapter and local import

Completed 2026-12-07 on `docs/emg-hand-pose-lab`, based on Phase 01 commit `997a9c0`. Phase 00 architecture and Phase 01 actual dataset/schema evidence were verified first. This phase converts and imports recordings only. No pose mapping, rendering, playback clock, inference or later-phase acceptance is included.

## Delivered behavior

Data Logs now contains **EMG Hand Pose · Local recordings**. Select the complete converted folder through the browser's local directory picker. The importer shows locally available versus metadata-only catalog entries, side filtering and participant/session/stage/split text search. Results are limited to 100 visible rows with an explicit total; narrow the search to find other entries. Select a recording and inspect a sample index, original timestamp, validity, all 16 EMG values, all 20 angles and source provenance. Invalid IK rows remain unchanged and are labeled missing reference.

The importer remains mounted when switching existing workspace tabs. Disconnect terminates its worker and releases file references; reload requires selecting files again. Nothing is saved to browser storage or uploaded. The legacy coaching session, logs, channels, imports, exports and replay clock are separate. No seventh route/tab or hand playback was added ahead of Phase 05.

## Reproduce local conversion

Use the isolated Python environment and official local mini acquisition documented in [DATASET_SCHEMA.md](DATASET_SCHEMA.md). From repository root in PowerShell:

```powershell
$p = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/python312/python.exe'
$dataRoot = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/emg2pose'
$outputRoot = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/phase02-converted'
& $p scripts/emg_convert.py --root $dataRoot --output $outputRoot `
  --recording '2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1_left' `
  --recording '2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1_right'
```

On another machine use its Python 3.12 environment with `scripts/requirements-emg-inspection.txt`. Converter itself requires h5py/NumPy, not Torch. Repeat `--recording` for explicitly selected available IDs. No full dataset or weights are fetched. Phase 01 acquisition rechecks cached official mini/metadata and extracted hashes; it downloads those two artifacts only if absent. The output directory must be new, nonsynced, outside CoachSim and disjoint from the source tree. Existing output is never overwritten. Completed output is atomically renamed from fresh staging; failures remove only that staging directory.

The source is opened read-only and its SHA-256 is verified before/after conversion against the acquisition manifest. This does not change OS permissions or defend against an adversary altering both data and trusted manifests. Full source schema, metadata, finite-value and timing validation precede conversion; conversion accepts only the verified source float64-time / float32-angle / float32-EMG dtype to prevent silent lossy narrowing.

Output contains `.gitignore` (`*`), `catalog.json`, and `<recording-id>.pose.json` plus `<recording-id>.pose.bin` for each selected recording. Keep all of these files local. The catalog includes all 25,253 metadata entries, including entries without converted bytes. **Available** in the browser means both converted manifest and binary were selected, not that a raw HDF5 happens to exist elsewhere on disk. Missing pairs are metadata-only; corrupt pairs produce explicit errors when opened/read.

## Version 1 binary contract

`format = coachsim-emg-chunks-1`; `converter = emg_convert.py/1`. The manifest includes converter file hash, upstream commit, original HDF5 hash, metadata CSV hash, all source identity/split attributes, units, mask rule, license/attribution, sample and invalid counts, binary size and chunk index. Official catalog splits are preserved verbatim. The example mini smoke split is not used as a data split by this importer; its distinct meaning remains documented in DATASET_SCHEMA. No training split is inferred or rewritten.

Each chunk contains at most **8,192 rows**, ordered by source index. Its index records start row, count, byte offset/length, first/last absolute time and SHA-256. For chunk row count `n`, data is little-endian and stored in contiguous arrays:

| Offset (bytes) | Data | Count |
| ---: | --- | ---: |
| 0 | float64 source Unix seconds | n |
| 8n | float32 EMG, row-major, original channel order | 16n |
| 72n | float32 angles in radians, row-major, original joint order | 20n |
| 152n | uint8 validity (1 valid, 0 official IK failure) | n |
| 153n | zero padding to next 8-byte boundary | 0–7 bytes |

Total chunk bytes = `ceil(153*n/8)*8`. No quantization, filtering, time-grid regeneration, interpolation or angle clamping occurs. Validity mirrors Phase 01's official all-near-zero rule; physical EMG units remain raw-as-released. Time is absolute source time, never implicitly a relative playback clock.

## Browser architecture and bounds

- `src/emg/recording.mjs`: independent `openLibrary`, immutable metadata, `RecordingAdapter`, `filterRecords`. No physics, networking, legacy session, ZIP or storage dependency.
- `readRange(start,end,signal)`: half-open integer row interval, maximum **32,768 rows**, returns newly allocated Float64 timestamps, Float32 EMG/angles and Uint8 validity. Caller mutation cannot modify the cache or source.
- `lowerBound(time,signal)`: binary-search chunk timestamps and then source times; first sample at or after time. Duplicate times resolve to the first matching sample, including across chunk boundaries. Before/after source range returns 0/sample count.
- `readTimeRange(startSeconds,endSeconds,signal)`: half-open absolute timestamp interval; rejects oversized results rather than truncating. No filling or interpolation across gaps.
- `Blob.slice` reads only required chunks. SHA-256, sizes, finite values, nondecreasing time, time-index consistency, padding and validity are checked before returning values. Source identity and catalog metadata must agree. Manifest is deeply frozen and cannot be replaced.
- Two-chunk LRU cache, at most **2,506,752 bytes** of cached binary. Maximum returned sample arrays total **5,013,504 bytes**. Reads are serialized per adapter to bound temporary buffers. These are algorithmic buffer limits, not measurements of whole-browser RAM. Hash/decoding/browser internals and catalog parsing add overhead; callers must release returned ranges.
- Manifest JSON cap 1 MiB, catalog cap 16 MiB / 30,000 records, selection cap 60,001 files; source cap 10,000,000 samples. Catalog JSON is loaded as a bounded metadata structure, never as time-series rows. Current catalog is about 12.6 MB.
- `import.worker.mjs` handles catalog parsing, chunk validation and sample reads outside the main UI thread; results transfer array buffers. Client AbortSignals cancel pending results. Generation guards reject stale imports/selections/reads. Disconnect terminates the worker, releasing its cache, pending requests and File handles.
- `LocalRecordingImport.jsx` is mounted only as a panel within the existing Data Logs container. It owns independent state and shows errors without replacing the legacy session. `Experiment.jsx` changes only import/mount integration.

The existing fflate whole-file ZIP importer has known audit advisories and is unsuitable for bounded recording access. This phase reuses typed arrays and existing panel/navigation conventions, but deliberately introduces no new untrusted ZIP path and leaves the legacy ZIP schema and dependencies unchanged.

## Executed evidence

[roundtrip.json](evidence/phase02/roundtrip.json) records **285,326 rows** across two real left/right files; every converted timestamp, EMG value, angle and validity bit compared exactly to HDF5. Source hashes remained unchanged. Each file has 18 chunks. The left file has 142,674 rows; the right file has 142,652. No equality of left/right row counts is assumed.

[Browser evidence](evidence/phase02/browser.json) records real local directory selection in Edge, 25,253 catalog entries / two available converted recordings, and **10 original-HDF5 probes** across beginning/middle/end and both sides of the 8,192-row chunk boundary. Both the browser adapter and worker returned exact source values. Timestamp lookups and worker time-range reads matched. UI filtering, invalid-index error/recovery, state across Signals/Data Logs switching, and disconnect passed with zero page errors. [Screenshot](evidence/phase02/local-import.png) shows the local inspector; no raw signal arrays are included in committed evidence.

Network observation: the existing site fetched Google Fonts CSS/font files. There were no non-GET requests and no recording uploads. This is not a claim that the whole pre-existing application makes no external requests. Recording code has no fetch/upload path; the static shell still needs to be loaded before offline local import can operate.

Reproduce lossless proof (raw probe output must stay external):

```powershell
& $p -c "import sys,runpy;sys.path.insert(0,'scripts');runpy.run_path('scripts/verify_emg_conversion.py',run_name='__main__')" `
  --root $dataRoot --package $outputRoot `
  --report docs/emg-hand-pose/evidence/phase02/roundtrip.json `
  --probes "$env:LOCALAPPDATA/CoachSimResearch/phase02-probes.json"
```

Optional actual-browser acceptance uses an external Playwright installation and installed Edge. Start Vite on loopback port 5178, then:

```powershell
node scripts/verify-emg-browser.mjs `
  "$env:LOCALAPPDATA/CoachSimResearch/browser-tools/node_modules" `
  $outputRoot "$env:LOCALAPPDATA/CoachSimResearch/phase02-probes.json" `
  docs/emg-hand-pose/evidence/phase02
```

No test starts a public server or serves participant recordings. The verifier supplies local File objects through the directory picker. Browser tooling is installed outside the repository; package/lockfile dependencies are unchanged. Unit tests use explicitly synthetic fixtures, never substituted as scientific data. See [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md) for all commands and results.

## Boundary and remaining limits

Phase 02 acceptance is complete. Phase 03 may audit the existing rig and propose the rendering transform mapping; it has not started. No official FK, side mirroring, calibrated anatomy, hand playback, inference, metrics or full benchmark is validated by this phase. Only the two selected recordings were converted and browser-validated; Phase 01 inspected all 30 originals. Directory-picker acceptance was tested in Edge only. Reload persistence, mobile-browser support, whole-process memory/FPS/latency measurements and source authenticity signatures are not provided. Chunk corruption is discovered on access, not by reading every byte during activation; the converter/roundtrip verification scans all selected recordings offline.
