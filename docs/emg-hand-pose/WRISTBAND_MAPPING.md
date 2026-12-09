# Wristband and electrodes — Phase 07

Implemented 2026-12-08 from clean 2fb9ebc on docs/emg-hand-pose-lab. Prerequisite phases 00–06 were verified. Scope is the recorded Meta band, source channel selection and RMS colors; no Phase 08 acquisition scene, inference, clinical interpretation or legacy hardware redesign.

## Source-backed mapping and limits

| Fact / source | Implemented meaning |
| --- | --- |
| emg2pose Appendix B.1 describes 16 differential pairs; gap between 0 and 15 at the ulnar wrist | Preserve channel IDs 0–15; place the illustrative seam on the model's ulnar side |
| B.1 says corresponding channel indices align anatomically across hands despite reversed sensing polarity | Mirror visual coordinates without reordering IDs; do not assign muscles |
| Appendix A describes release preprocessing including left-hand sign correction, 40 Hz high-pass and noise-floor normalization | Preserve released values exactly; no second polarity flip, filtering or microvolt conversion |
| Related sEMG-RD publication describes 48 contacts: 16 bipolar channels and remaining shield/ground contacts | Show 32 sensing contacts plus 16 gray auxiliary contacts as a device-family schematic, not 48 independent recorded channels |
| Exact participant placement, circumferential direction, gap width, dimensions and auxiliary wiring are not established in the released files | Label these as approximate. Do not label terminal +/− or assign individual auxiliary contacts to ground/shield |

Sources:
- [emg2pose, NeurIPS 2024, Appendices A and B.1](https://proceedings.nips.cc/paper_files/paper/2024/file/64f8884f6ba3d9ace5bb647c4f917896-Paper-Datasets_and_Benchmarks_Track.pdf). Read again 2026-12-08; prior PDF SHA is retained in UPSTREAM_REVIEW (not newly rehashed here).
- [Kaifosh, Reardon and CTRL-labs, Nature 2025, sEMG-RD description and Extended Data Fig. 1](https://www.nature.com/articles/s41586-025-09255-w), with [archived article](https://pmc.ncbi.nlm.nih.gov/articles/PMC12443603/). Primary publisher/PMC indexed descriptions corroborate contact roles and proximal–distal sensing; direct full-page/PDF requests were unavailable in this run. No CAD or figure asset was copied.
- [Pinned official channel rotation transform](https://github.com/facebookresearch/emg2pose/blob/5f6f62b1a0a08426adffe55900842e75a8adb38c/emg2pose/transforms.py): cyclic augmentation acts on the channel dimension. It does not establish per-participant electrode coordinates.

Do not conflate hardware revisions: emg2pose reports three band sizes, whereas the later Nature description reports four. The 48-contact rendering is explicitly a related-device schematic; it does not identify the exact acquisition unit. The uniform angular arrangement and gray center row are engineering display choices, not reconstructed wiring.

For every i in 0–15, the mapping is strictly:

    HDF5 emg[i] → adapter channel i → trailing RMS[i]
                → CH i selector → trace CH i → both sensing markers in visual pair i

There are no independent samples for either contact of a pair or any auxiliary contact. Pair colors depict the differential channel's envelope, never an individual electrode voltage. The left recording's raw sign is preserved. A left/right geometry mirror is not a signal transform.

## Graphics and controls

The existing scene remains the only 3D renderer. A recorded-only Meta band attaches to the forearm transform near the illustrative wrist. It uses the existing support/sensor materials and the same cylinder contact primitive as the legacy sensors, plus schematic connected pods. The extracted electrodeGeometry helper preserves the legacy cylinder's exact default dimensions, vertices, normals, UVs and indices.

Band layout version: meta-rd-schematic-1. Display constants are not measurements: contact radius 3.25 mm, pair axial separation 20 mm, site radius 34 mm, seam angle 36 degrees, center 205 mm along the existing forearm link. Channel angles increase in a chosen display direction around the canonical right forearm; left reflection preserves IDs. Auxiliary radius 2.5 mm and center-row placement are schematic. No participant fitting is claimed.

All 16 channels can be selected through:
- accessible CH buttons in the unwrapped selector;
- the existing selected-channel signal control;
- a click on a visible 3D sensing contact (either member selects its pair).

Selection is shared. A pointer movement over 5 pixels is treated as an orbit drag, not selection. Selected contacts enlarge slightly and use a highlight; all channels retain their source index. The 3D toggle and color ceiling persist across workspace tabs.

RMS is computed from the same full-resolution, timestamp-bounded window used in Phase 06, independently of raw/rectified/RMS trace mode. The worker now includes cursorRms on every channel. All views receive the same published source row; there is no band clock, smoothing, physiological generator or signal inversion.

The heat fraction is clamp(RMS/ceiling, 0, 1), with selectable ceilings of 1, 5, 10, 50 or 100 raw units. The ceiling is shared across all channels and visible in the legend; saturation is explicit. It is not force, activation percentage or automatic per-frame normalization. Missing values are gray, distinct from measured zero. The retained Phase 06 RMS window (50/100/250 ms) and gap/start rules apply.

If IK is invalid, the hand and its attached 3D band remain hidden; the selector still shows real EMG. No neutral pose is substituted. Gray auxiliary contacts never receive invented activity.

## Validation

[Browser report](evidence/phase07/browser.json) and [run output](evidence/phase07/browser-run.txt):
- Two original mini recordings, both sides; all 16 selector→trace mappings and trace→selector response passed.
- 1,440 RMS comparisons across ten HDF5 probes, three RMS widths, three trace modes and 16 channels. Maximum absolute discrepancy from independent NumPy is 1.5329959524024162e-12, below 1e-8 tolerance; raw signs/indices unchanged.
- Actual 3D contact 10 was clicked successfully on both hand displays; unit raycasts check all 16 pairs on both sides.
- Color ceiling, visibility, invalid-reference behavior and tab-state preservation checked.
- Legacy sensor table still contains four MyoWare RAW channels and one MPU6050; existing physics hand rendered without page errors.
- Five new tests cover identity/mirror/seam, contact counts and ray picking, exact legacy primitive preservation, heat saturation/missingness, and RMS independence from trace mode.

Visual evidence: [left band](evidence/phase07/left-band-3d.png), [right band](evidence/phase07/right-band-3d.png), [selector](evidence/phase07/left-selector.png), [legacy sensor layout](evidence/phase07/legacy-layout.png), [legacy 3D](evidence/phase07/legacy-3d.png). These are qualitative schematic checks, not anatomical/contact-impedance validation.

Reproduce with local Vite on loopback 5178:

    node scripts/verify-emg-band-browser.mjs <external-playwright-node_modules> <converted-folder> <pinned-generic-hand-json> <external-phase06-probes.json>

The external fixtures are generated by scripts/emg_signal_reference.py as documented in SYNCHRONIZED_SIGNALS. No originals, raw fixture arrays, reference geometry, CAD assets or weights are committed.

## Readiness

Phase 07 acceptance is complete for the source-index mapping, clearly labeled approximate device variant, real RMS display and preservation of the legacy layout. Unknown physical geometry/terminal wiring remain scientific limits rather than invented facts. The earlier hand calibration, dataset coverage, performance scope, dependency advisories and licensing limitations remain. Ready for Phase 08 when requested; it has not begun. No merge, push or deployment.
