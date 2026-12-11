# Phase 01 — observed dataset schema

Inspected 2026-12-07. Phase 00 prerequisite is complete at `9fdb6c3b0b41ef1d822312560f3397dad60e3ae2`. This is local acquisition and inspection only: no conversion, browser import, inference, pose rendering or benchmark.

## Authority and provenance

Use the [official emg2pose repository](https://github.com/facebookresearch/emg2pose/tree/5f6f62b1a0a08426adffe55900842e75a8adb38c), pinned at `5f6f62b1a0a08426adffe55900842e75a8adb38c`. The real `Emg2PoseSessionData` from `emg2pose/data.py` was imported and executed; no mocked dependencies or substitute loader were used. See [upstream scientific review](UPSTREAM_REVIEW.md) for paper, definitions and component license distinctions. The dataset and official code carry CC-BY-NC-SA-4.0; retain attribution and noncommercial/share-alike restrictions. UmeTrack has separate terms. No code, geometry, weights or raw recordings are redistributed by this phase. The mini archive itself contains recordings and metadata, not an additional license file; the upstream license remains the authority.

Only these official S3 dataset artifacts were downloaded:

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| [Metadata](https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_metadata.csv) | 5,674,462 | `0e7ad04a79a0f162385d22ec8d6f43af9b8360978ca11ef9d601bbf9594b09e6` |
| [Mini tar](https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_dataset_mini.tar) | 647,198,208 | `d7400e98508ccbb2139c2d78e552867b23501f637456546fd6680f3fe7fec50d` |

These are locally measured integrity pins, not publisher signatures. All extracted file hashes and actual counts are retained in [inspection.json](evidence/phase01/inspection.json). This report contains derived summaries and metadata, not raw time-series rows. Bundled metadata matches the standalone CSV exactly. No full dataset or model checkpoints were downloaded.

## Reproduce

From repository root, with Python 3.12 and Git installed, choose nonsynced local storage outside any project/repository. The example uses PowerShell and an ignored environment. Allow several GB for the isolated Python/Torch packages and about 1.3 GB for archive plus extracted recordings.

```powershell
py -3.12 -m venv .emg-inspection-venv
$p = '.emg-inspection-venv/Scripts/python.exe'
& $p -m pip install -r scripts/requirements-emg-inspection.txt
$dataRoot = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/emg2pose'
$upstreamRoot = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/emg2pose-source'
git clone https://github.com/facebookresearch/emg2pose.git $upstreamRoot
git -C $upstreamRoot checkout --detach 5f6f62b1a0a08426adffe55900842e75a8adb38c
& $p scripts/emg_dataset.py acquire --root $dataRoot
& $p scripts/emg_dataset.py inspect --root $dataRoot --upstream $upstreamRoot --output "$dataRoot/inspection.json"
& $p scripts/test_emg_dataset.py
```

Reuse an existing clean pinned source checkout instead of cloning again. Inspector refuses a dirty or differently pinned checkout. Actual audited runtime is isolated CPython 3.12.10 under `%LOCALAPPDATA%/CoachSimResearch/python312`, with source checkout under `%TEMP%/coachsim-emg2pose-audit`; [package versions](evidence/phase01/python-environment.txt). Torch is an official loader import dependency, not evidence of inference. On the embeddable runtime, test invocation requires explicit script path insertion; see VALIDATION_RESULTS.

The installer pins byte counts and SHA-256 before extraction. It rejects traversal, links, sparse/special files, duplicate or ambiguous Windows paths, unexpected names and excessive size/member count. It validates all members before writing into fresh staging, then renames. Existing files are verified, never overwritten. An interrupted `.part` file must be moved aside before retry. Source HDF5 is opened read-only, and subsequent acquisition verifies every original against the local manifest. This is integrity checking, not OS-enforced immutability or protection against an attacker changing both data and manifest.

Data roots inside CoachSim or known OneDrive/Dropbox paths are rejected. The external root receives a `*` gitignore. Other synchronization software cannot be detected reliably: choose a genuinely local directory. No data is copied into public assets, tracked dist or deployment bundles.

## Actual HDF5 layout

All 30 files have root `emg2pose`, containing one one-dimensional compound dataset `timeseries`. Each row is 152 bytes, with these ordered fields:

| Field | Observed dtype | Shape per row | Interpretation |
| --- | --- | --- | --- |
| `time` | little-endian float64 | scalar | Absolute timestamp in seconds; preserve source precision |
| `joint_angles` | little-endian float32 | 20 | Finger angles, radians per official FK contract |
| `emg` | little-endian float32 | 16 | Differential channels in source order; raw-as-released values |

No physical EMG scaling was established by the loader or per-field attributes. Do not label values microvolts or infer muscle force. No separate validity dataset exists; validity is derived from angles. No marker trajectories, camera extrinsics, wrist orientation or participant-calibrated geometry were found in these mini files. This observation does not establish what other releases contain.

Group attributes include filename, user, session, stage, side, moving_hand, start, end, held_out_user, held_out_stage, split, generalization, sample_rate and num_channels. Every identity/split attribute was checked against its CSV row, including boolean flags and stage boundaries. All files declare 2,000 Hz and 16 channels. Sample times fall inside metadata start/end; stage bounds are not exact sample times.

## Actual coverage and timing

- 25,253 catalog rows; 30 locally available recordings; 25,223 metadata-only entries.
- One anonymized user `d387095792`, one session `2022-12-06-1670313600-e3096-cv-emg-pose-train@2`, 15 left and 15 right files.
- 15 stages, two files each; exact stage names and file-level counts are in the report.
- 4,218,756 total rows; 3,559,584 valid IK rows; 659,172 invalid IK rows.
- All EMG, angle and timestamp values finite; no decreasing or duplicate timestamps; no intervals above the explicit 0.75 ms diagnostic threshold.
- Observed interval extrema: 0.00044989585876464844 to 0.0005500316619873047 seconds. Mean interval is approximately 0.5 ms, but timestamps are not exactly uniform. Never regenerate them from row index.
- Left/right recordings can differ in length; align by timestamps, not shared row number. Some recordings last about 237 seconds; do not impose an assumed 120-second maximum.

Concrete example: `2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1_left` has 142,674 rows, 80,441 valid and 62,233 invalid. First/last timestamps are 1670312562.000163 and 1670312633.3354874; elapsed span 71.33532428741455 s. First, middle (71337) and last (142673) rows compare exactly with the official loader. All 30 files passed the same three-probe comparison (90 probes total), and every validity-mask row matched the official loader.

## Validity and split semantics

Official invalid IK means all 20 angles are approximately zero together: `all(isclose(angles, 0, rtol=1e-5, atol=1e-8))` under NumPy 1.26.4. Individual zero joints remain legitimate. Invalid rows are missing reference, never measured neutral posture. Finite checks and timestamp diagnostics are separate from this mask. These labels are filtered/interpolated IK estimates, not 2 kHz independent optical observations or verified anatomical truth.

**All 30 local files belong to catalog split `val`, generalization `user`, held_out_user true.** The official `config/data_split/mini_split.yaml` separately assigns recording 1 left/right to train, recording 2 to val, recording 3 to test; the other 24 are unassigned by that smoke configuration. The report preserves `source_metadata.split` and `mini_smoke_split` separately. The six-file example split is a software smoke split, not evidence for cross-user benchmark performance. Never overwrite catalog identity with that split.

The scan uses 65,536-row blocks for numeric checks. Official loader parity additionally materializes its full per-file angle mask; this is bounded by mini-file size, not a proven streaming importer. HDF5 external/soft links and virtual/external datasets are rejected. Malformed synthetic test fixtures are explicitly test-only and never scientific evidence.

## Acceptance and next boundary

Phase 01 gates pass: official mini acquisition, safe extraction and hashes, real schema and sample inspection, official-loader mask/parity, malformed-input tests, reproducible commands and persistent evidence. No production code or graphics changed. Phase 02 may implement immutable conversion/local import using this schema, preserving source timestamps, masks, sides and both split namespaces. Phase 02 has not begun. EMG physical scaling remains unresolved and must stay labeled raw-as-released; it does not block faithful import.

Phase 02 follow-up (2026-12-07): [RECORDING_ADAPTER.md](RECORDING_ADAPTER.md) now specifies the implemented lossless conversion/local import format and its real-data acceptance. The Phase 01 observations above remain the source schema authority; importer preserves them and makes no new physical-unit or anatomical claims.
