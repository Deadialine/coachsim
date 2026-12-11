# Official inference - Phase 10

Implemented 2026-12-09 on `docs/emg-hand-pose-lab`, starting from `a849128`. Phases 00-09 are complete; their existing adapter, source masks, deterministic playback, geometry and signal contracts remain intact. This phase adds offline inference and a local numeric cache inspector only. Prediction rendering, reference comparisons and accuracy metrics belong to Phase 11 and are not implemented here.

## Source, licensing and installation

Reviewed the [official repository and checkpoint links](https://github.com/facebookresearch/emg2pose), [license](https://github.com/facebookresearch/emg2pose/blob/main/LICENSE), and actual implementation at pinned commit `5f6f62b1a0a08426adffe55900842e75a8adb38c`. The runner checks this commit and rejects tracked upstream modifications. Official experiment configs, checkpoint `network_conf`, initialization flags and strict parameter loading must agree. Hydra instantiation uses the official `_convert_="all"` behavior, including for NeuroPose.

The repository states CC-BY-NC-SA-4.0 for emg2pose; UmeTrack has separate CC-BY-NC-4.0 terms. The checkpoint archive contains five checkpoints plus AppleDouble metadata and no separate checkpoint license. This implementation uses the repository's stated license for local noncommercial research, with attribution and an explicit `--accept-noncommercial` flag. It does not grant commercial/public redistribution clearance. No checkpoint, source recording, geometry or prediction arrays are committed or bundled. The reviewed LICENSE SHA-256 is `2afe33b89384d58a069e99c571c7b274ee2f82592abe6b0420aa6ca0c175c8fa`.

Official archive URL: `https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_model_checkpoints.tar.gz`. Pinned size: 248072445 bytes; SHA-256: `164e0bcbb52c25b116e77b799d8eb81c59994090608c73de3946c87e34c3db66`. Only three fixed regular-file members are extracted; existing mismatched files are rejected, never overwritten.

| Official experiment | Checkpoint SHA-256 | Input/output rows | Initialization |
| --- | --- | --- | --- |
| regression_vemg2pose | `748b1d1ef0ce1985f6fc07225d97eebfb370243429af803b4997d28ecce2424e` | 11790/10000; left context 1790 | EMG only |
| tracking_vemg2pose | `629783b2b1e8bc1316190fc2a57ba95396dd0d6b59cfbb38543fc6ad8bd61ae5` | 11790/10000; left context 1790 | One reference pose at first output row |
| regression_neuropose | `aa744e1878ace0665859f8bd072f3e451fefaa2ed12d537f51828d216118e3f4` | 10000/10000; context 0 | EMG only |

The other two archive experiments are not supported. These official checkpoints contain OmegaConf objects; weights-only loading cannot deserialize them. The runner checks the exact allowlisted SHA before `torch.load(weights_only=False)`. Arbitrary uploaded checkpoints are not supported. This trust decision applies only to these publisher bytes.

Use the external isolated Python environment and versions in `scripts/requirements-emg-inference.txt` (tested Python 3.12.10, torch 2.3.1+cpu). From the repository root, the following PowerShell commands reproduce one window; substitute the other model names/side and a new output directory for each run:

```powershell
$research = "$env:LOCALAPPDATA/CoachSimResearch"
$py = "$research/python312/python.exe"
& $py scripts/emg_inference.py --accept-noncommercial --weights "$research/phase10-models" --acquire
& $py scripts/emg_inference.py --accept-noncommercial --weights "$research/phase10-models" --upstream "$env:TEMP/coachsim-emg2pose-audit" --root "$research/emg2pose" --recording "2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1_left" --model regression_vemg2pose --start 0 --output "$research/phase10-predictions/reproduction-regression-left" --report "$research/reproduction-regression-left.json"
```

The upstream checkout must already be pinned and the mini acquisition prerequisites installed. Source/archive identities are checked. Output must be a new external directory separate from source, weights and upstream. Errors include hash/config mismatch, incomplete/nonfinite/gapped input, unsupported split/model, and missing tracking seed. A failed interrupted acquisition can leave a `.part` file; inspect/remove that external partial file before retrying. No silent replacement or fallback occurs.

## Scientific input and timing contract

Official `ExtractToTensor` receives raw-as-released EMG, transposed to channels/time. There is no training augmentation, extra normalization/filtering or extra left-hand polarity flip. No transforms are fitted. Full catalog metadata governs splits: only `val`/`test` are accepted; both tested mini recordings are `val`. The mini convenience training split is not treated as an official training assignment.

`predict_without_targets` accepts EMG and an optional single initial pose, never a target sequence. Regression uses a created zero seed under the official regression configuration. Tracking clones exactly the reference at `inputStart + leftContext`; an invalid seed is rejected. Later reference rows are used only for parity/mask checks, not passed into this inference boundary. Perturbing all labels except the permitted tracking seed leaves outputs unchanged; changing the permitted seed changes tracking predictions.

One independent official-length validation window is evaluated per cache, with recurrent state reset. Official alignment linearly upsamples predictions to output row count; original source timestamps and reference-valid masks are retained. Right context is zero for these configs. Declared context does not establish causality: NeuroPose uses symmetric convolutions, and the runner operates on a full window. CPU forward wall time excludes setup, file I/O and browser work; it is not streaming or sensor-to-display latency.

The runner uses a bounded raw interval, not the benchmark loader's complete `skip_ik_failures=True` valid-block sampling protocol. Invalid target rows remain marked missing; a prediction may still exist there. No accuracy evaluation, exclusion-adjusted score or full benchmark claim is made.

## Cache and browser boundary

External `prediction.json` plus `predictions.bin` use format `coachsim-predictions-1`. Binary sections are all little-endian float64 timestamps, then row-major float32 prediction angles (20 official joints, radians), then uint8 reference-valid flags: 89 bytes per row. The manifest contains exact joint order/units, source/metadata/checkpoint/archive/config/runner hashes, canonical resolved config JSON, model/mode, source interval/context, seed row, software/thread/seed settings, timing, license and attribution.

The local importer accepts exactly these two files, with manifest <=1 MiB and binary <=16 MiB. It validates shape, values, model/checkpoint, config and binary hashes, source identity/metadata/split, interval, units/joint order and every cached timestamp/mask against the existing recording worker. Hashes detect mismatches; this is not signed attestation of execution or authenticity of arbitrary user-created manifests.

Open a converted recording in the existing EMG laboratory, expand **Official model prediction cache**, and select both files. Import pauses playback. The numeric inspector follows the existing published source row and shows no prediction outside the cached interval/context. Missing reference remains distinct from available model estimates. Import failure clears the cache and allows recovery; tab changes retain it, and recording disconnect clears it. There is no upload, Python browser service, new renderer, physics coupling or prediction overlay.

## Acceptance and limits

Six actual windows (three models, both hands) each produce 10000 output rows. Comparison with the official public `model.forward` produces maximum absolute difference 0 radians for all six; label perturbation also gives 0. Tracking seed perturbation gives nonzero changes. Both paths share official backend operations: this proves adapter/configuration parity, not independent numerical or scientific model correctness. Source hashes remain unchanged. Reports and final browser checks are in [evidence/phase10](evidence/phase10); exact test results are in [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md).

No blocking Phase 10 error remains. Phase 11 is ready for a separate scoped request and must implement independent metrics/masking checks before claiming accuracy. Existing dependency advisories, license restrictions, mini-only coverage and approximate visual anatomy remain applicable.
