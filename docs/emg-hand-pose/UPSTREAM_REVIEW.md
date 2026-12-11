# Phase 00 upstream scientific and license review

Retrieved 2026-12-07. Official source checkout pinned to **`5f6f62b1a0a08426adffe55900842e75a8adb38c`**. Review used code in a temporary checkout, not executed training code or downloaded participant data. The publication PDF was retrieved to compute its hash, not committed. Source file hashes normalize CRLF to LF. See [manifest](evidence/phase00/upstream-manifest.json).

## Acquisition methodology

[Salter et al., NeurIPS 2024](https://proceedings.nips.cc/paper_files/paper/2024/file/64f8884f6ba3d9ace5bb647c4f917896-Paper-Datasets_and_Benchmarks_Track.pdf), sections 3.1–3.4, Appendix A and B.1–B.4:

| Verified publication fact | Design consequence |
| --- | --- |
| 193 participants, 751 sessions, 29 stages; 370 hours count hands separately | Avoid interpreting hours as simultaneous participant time |
| 16 differential dry gold-plated pairs; 2 kHz, 12-bit, 20–850 Hz acquisition filtering, 6.6 mV maximum amplitude | Hardware specification does not establish stored numeric units |
| Gap between channels 0 and 15 near ulnar styloid; opposite left/right sensing polarity | No guessed muscle mapping or automatic polarity inversion |
| 26 Prime13W OptiTrack cameras, 60 Hz; 19 markers/hand; 17 calibration gestures | Camera geometry and exact calibrated coordinates still unavailable here |
| Markers at fingernails/interphalangeal locations, thumb locations and dorsal triangle | Do not substitute 21 FK landmarks for 19 physical markers |
| Software arrival timestamps, reported relative latency below 10 ms | Synchronization is not exact hardware simultaneity |
| Personalized IK; 12.7% failed frames; 15 Hz angle filtering; linear upsampling to 2 kHz | Labels are processed estimates, not independent 2 kHz optical measurements |
| Wrist motion not tracked | Root/wrist display is illustrative |

The linked paper is pinned by SHA-256 `df6215f529a5e792eda0f9346633bf1eda2c51678deccb14db8c45eefb5cb4a1` (4,062,830 bytes). Published protocol facts do not establish which additional assets are present in the mini archive; that is Phase 01 work. Exact contact geometry, reference/ground contact count, camera extrinsics, calibration gesture coordinates, participant meshes and original optical trajectories remain unverified. Do not render guessed details as recorded equipment geometry.

## Official release and availability

[Pinned README](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/README.md) describes 25,253 single-hand/stage HDF5 files, full release 431 GiB, mini for sanity checks, metadata split flags, and downloadable checkpoints for tracking/regression vemg2pose and regression NeuroPose. Availability is not evidence of accuracy or permission for public redistribution.

HEAD-only checks returned HTTP 200:

| Endpoint | Content-Length bytes | Download status |
| --- | ---: | --- |
| [Metadata CSV](https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_metadata.csv) | 5,674,462 | Body not downloaded |
| [Mini archive](https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_dataset_mini.tar) | 647,198,208 | Body not downloaded |
| [Checkpoints](https://fb-ctrl-oss.s3.amazonaws.com/emg2pose/emg2pose_model_checkpoints.tar.gz) | 248,072,445 | Body not downloaded |

HEAD validates reachability and advertised size only. No archive members, recording counts, checksums or checkpoint tensors were inspected. Manifest records server ETags/Last-Modified, but multipart ETags must not be represented as file SHA-256.

[NEMAR nm000281](https://nemar.org/dataset/nm000281), reviewed separately, is a re-host/EMG-BIDS conversion with Zarr access, currently labeled v1.0.5 and CC-BY-NC-SA-4.0. It is not a drop-in proof of the original S3 HDF5 schema or numeric units. Use original official mini first; a future NEMAR adapter needs separate version, conversion and parity evidence.

## Data contract verified in code, not yet in a recording

[data.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/data.py) `Emg2PoseSessionData` opens HDF5 read-only, accesses `/emg2pose/timeseries` as a compound dataset and checks fields `emg`, `joint_angles`, `time`. Metadata comes from `/emg2pose` attributes; constants name session, side, stage, start/end, num_channels, dataset, user, sample_rate. `slice` searches Unix timestamps; `timestamps` allows non-decreasing values (`diff >= 0`), so duplicate-time handling needs an explicit downstream policy.

Expected dimensionality is `(N,16)` EMG, `(N,20)` angles, `(N,)` timestamps, grounded in constants/model inputs. Actual dtype/endian, finite-value coverage, sample gaps, absolute time precision, metadata completeness and mini split composition are **not measured**. The loader's prose refers to left/right streams and `timestamps`, but executable field constants describe `emg`, `joint_angles`, `time`. Do not reproduce that stale docstring as a two-wrist-per-file schema.

[utils.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/utils.py) `get_ik_failures_mask` returns `~all(np.isclose(joint_angles, zeros), axis=-1)`: **True means no IK failure**, despite the helper name. For pinned NumPy 1.26.4 defaults and comparison against zero, absolute tolerance is 1e-8. Exact all-zero equality is not equivalent. A single zero joint is valid when other angles are nonzero. Nonfinite values require an independent gate: this helper alone does not reject NaN. Keep original rows and separate masks/reasons; do not infer physiological neutral from invalid sentinel values.

`WindowedEmgDataset` supports `skip_ik_failures`; `config/datamodule/default.yaml` enables it. Its 10,000-sample comment says 20 seconds even though 2 kHz gives 5 seconds; executable counts and experiment overrides take precedence. Audit actual windows before claiming benchmark equivalence. `config/transforms/basic.yaml` and `transforms.py` use direct tensor extraction; no evidence here authorizes rescaling released EMG to microvolts or applying the legacy ADC range.

## Joint definitions and FK

[constants.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/constants.py) defines official channel order:

| Indices | Ordered angles |
| --- | --- |
| 0–3 | THUMB_CMC_FE, THUMB_CMC_AA, THUMB_MCP_FE, THUMB_IP_FE |
| 4–7 | INDEX_MCP_AA, INDEX_MCP_FE, INDEX_PIP_FE, INDEX_DIP_FE |
| 8–11 | MIDDLE_MCP_AA, MIDDLE_MCP_FE, MIDDLE_PIP_FE, MIDDLE_DIP_FE |
| 12–15 | RING_MCP_AA, RING_MCP_FE, RING_PIP_FE, RING_DIP_FE |
| 16–19 | PINKY_MCP_AA, PINKY_MCP_FE, PINKY_PIP_FE, PINKY_DIP_FE |

FE = flexion/extension; AA = abduction/adduction. Names alone do not establish CoachSim sign/axis correspondence. `pinky` is upstream naming; `little` is CoachSim naming.

[kinematics.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/kinematics.py) `forward_kinematics` accepts `(batch,20,time)`, appends two zero wrist angles, swaps to time-major, and calls `_batched_forward_kinematics` with identity wrist transform and radians. It loads `UmeTrack/dataset/generic_hand_model.json`, not a participant-calibrated model. Returned 21 landmarks are FK outputs, not original tracked marker trajectories.

[hand_skinning.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/UmeTrack/lib/common/hand_skinning.py) builds axis-angle rotations about rest centers (`p − R p`) and composes four transforms per digit in order, returning three finger frames. Axes/centres come from model data. Thumb rotations do not commute; swapping FE/AA or using CoachSim opposition is not validated. Upstream landmark skinning uses linear blend skinning; CoachSim visual digit mesh uses dual quaternions. Preserve the upstream reference path for metrics and the CoachSim surface path for presentation.

Scale/handedness gates: preserve native upstream geometry and record an explicit source-to-metre transform; numerical unit/parity checks are still required in Phase 04. No metric error in mm is claimed here. `hand.py` `mirrored_hand_model` reflects rest x and axis y/z but multiplies mesh x by **+1**; `visualization.py` `mirror_profile` uses **−1** for mesh x. This static code discrepancy is a real risk, not a reproduced bug. Test skeleton and mesh mirroring independently; do not silently patch upstream or assume the side of the generic profile from its appearance.

## Models, preprocessing and metrics

Inspect pinned [experiment configs](https://github.com/facebookresearch/emg2pose/tree/5f6f62b1a0a08426adffe55900842e75a8adb38c/config/experiment), [pose_modules.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/pose_modules.py) and [metrics.py](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/metrics.py):

- `tracking_vemg2pose`: stateful LSTM, velocity increments, `provide_initial_pos: True`. `BasePoseModule.forward` takes reference initialization at `left_context`, not necessarily source sample zero. Subsequent recurrent state comes from predictions.
- `regression_vemg2pose`: `VEMG2PoseWithInitialState`, despite that class name the experiment sets `provide_initial_pos: False`; initial pose is zero. Position prediction precedes velocity integration.
- `regression_neuropose`: direct pose, no initial reference and no left context according to configuration. Additional `tracking_emg2pose` and `regression_emg2pose` configs exist; their presence does not establish downloadable weights for them.
- TDS configs use 1,790 samples of left context and 11,790 evaluation-window samples. The stateful rollout is resampled and predictions upsampled to the remaining target interval. Cache alignment must follow those operations exactly, including reset/window boundaries; no arbitrary independent chunk inference with hidden-state resets.
- `AngleMAE` masks targets, computes L1 in input angle units (radians here); a degree UI must convert explicitly. `LandmarkDistances` samples every 40 time steps by default, uses generic FK, excludes four named stationary proximal landmarks, and separately scores five tips. RMSE and full-rate landmark metrics are additional analyses, not this official implementation.
- Frozen `config/data_split/{full_split,mini_split}.yaml`, metadata user/stage/generalization and train-only preprocessing must remain authoritative. Mini is a smoke-test substrate, not an estimate of full held-out generalization.

No model installed, inference executed, parity compared or performance measured. Official environment pins Python 3.10.13, PyTorch 2.3.1, Lightning 2.2.2, NumPy 1.26.4, SciPy 1.13.1 and h5py 3.11.0. Keep it separate from CoachSim's Python 3.12 MuJoCo environment and current system Python 3.14.

## Component license gates

This is an engineering inventory of published notices, not blanket legal clearance. No restricted source, data, weights or geometry is added to CoachSim in Phase 00.

| Component | Verified source / terms | Decision before later use |
| --- | --- | --- |
| emg2pose code | [Pinned LICENSE](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/LICENSE): CC-BY-NC-SA-4.0 | Noncommercial research only under these terms; retain attribution/license/disclaimers, identify modifications and meet ShareAlike for adaptations. Do not treat public GitHub as permissive software licensing |
| Dataset | Official release context plus NEMAR explicitly identifies CC-BY-NC-SA-4.0 | Phase 01 may inspect the official mini locally for noncommercial research; capture supplied notices and resolve conflicts. No automatic redistribution of recordings or derivatives |
| Checkpoints | README advertises official `.ckpt` archive under project license context; no archive-specific notices inspected | Treat as restricted/noncommercial pending artifact notice review and hashes in Phase 10; **public bundling not cleared** |
| UmeTrack source and generic model | [Bundled LICENSE](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/UmeTrack/LICENSE): CC-BY-NC-4.0; no separate permissive generic-model notice found | Keep provenance/license distinct from outer ShareAlike terms. Local reference use first; no vendored browser model until distribution obligations are addressed |
| Copied SO(3) helper | `UmeTrack/EMG2POSE_DEVELOPER_NOTE.md` and `pytorch3d_transforms_so3.py` identify PyTorch3D v0.7.1; [v0.7.1 LICENSE](https://raw.githubusercontent.com/facebookresearch/pytorch3d/v0.7.1/LICENSE) is BSD-3-Clause | Preserve upstream copyright, conditions and disclaimer if copied; bundled root header does not erase original notice duties |
| Paper figures / photos | Publication citation does not independently clear figure/photo redistribution | Link and describe; no copied paper imagery in application |
| Existing human graphics | Procedural CoachSim source; no repository-wide LICENSE found in tracked files | Reuse within owner-authorized repository; do not claim a public permissive license or grant third-party rights |
| Allegro assets | `coach_sim/public/models/allegro/LICENSE`, SimLab BSD-style three-clause terms | Preserve notices, pinned files and model provenance; no EMG retargeting onto robot assumed |
| Existing JS dependencies | Lockfile: React/ReactDOM 18.3.1, Three 0.181.2, Vite 5.4.20, fflate 0.8.2, Recharts 2.15.4: MIT; Rapier compat 0.19.3: Apache-2.0 | Preserve package notices. This is a direct-dependency inventory, not an exhaustive transitive license audit |

Local-only import protects privacy and avoids accidental hosting; it does not transform noncommercial assets into unrestricted ones. Separate adapters also prevent accidental coupling of Meta research data to legacy participant sessions. Any future shared exports must carry source, modification and license provenance. Independent numerical reimplementation cannot be assumed to remove rights associated with copied geometry or derived data.

## Phase 04 execution update

Executed official float64 FK and skeleton mirroring at the previously pinned commit, with exact source/geometry hashes in [phase04/provenance.json](evidence/phase04/provenance.json). The fixture harness defers Python annotation evaluation to handle the upstream NamedTuple annotation error; it leaves numerical functions and checkout files unchanged. Geometry and real sample fixtures remain external. The independent browser implementation matches 188 fixtures within documented roundoff tolerances. This does not clear geometry/weight redistribution or establish participant anatomical accuracy; see [REFERENCE_KINEMATICS.md](REFERENCE_KINEMATICS.md).

## Phase 07 device clarification

The emg2pose Appendix A release description explicitly reports left-hand sign correction; the renderer must not invert released samples again. Its normalization/filter description does not supply a calibrated inverse to microvolts for these files. Appendix B.1 supplies the 16-pair topology and ulnar 15/0 seam.

The later related sEMG-RD publication distinguishes 48 physical contacts from 16 differential channels. Its shield/ground contact roles corroborate a device-family schematic, not exact emg2pose participant wiring or hardware revision. Direct Nature/PMC page requests were unavailable; indexed primary descriptions were consulted, and exact dimensions/auxiliary assignments remain unverified. See WRISTBAND_MAPPING for sources, the three-versus-four size distinction and explicit rendering limits.
