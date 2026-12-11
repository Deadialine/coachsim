# Validation results

## Phase 00 — 2026-12-07

Baseline commit `77f85bb55022f9d43c124941e01ece7e62c2dc26`, clean working tree before audit. Windows x64, Node v24.11.0, npm 11.6.1, Python 3.14.0. CI specifies Node 22 and Python 3.12; local checks are not a clean CI reproduction. A clean lockfile install (`npm ci` in `coach_sim`) succeeded, adding 220 packages / auditing 221. Dependency versions unchanged.

| Command (repository root unless stated) | Exit | Actual result |
| --- | ---: | --- |
| `npm ci` (in `coach_sim`) | 0 | Install succeeded; reported 17 vulnerabilities |
| `npm test --prefix coach_sim` | 0 | **56 tests passed**, zero failures/skips/cancellations, 17,726 ms reported suite duration; [full output](evidence/phase00/npm-test.txt) |
| `npm run build --prefix coach_sim` | 0 | Vite 5.4.20, 70 modules; built in 5.66 s; [full output](evidence/phase00/npm-build.txt) |
| `.model-venv/Scripts/python.exe scripts/test_reference_backend.py` | 1 | MuJoCo `_specs` import failure before test execution; interpreter 3.14 versus ignored `.model-tools` cp312 extensions; [failure output](evidence/phase00/python-tests.txt) |
| `npm audit --json --prefix coach_sim` | 1 | 17 advisories: 5 moderate, 11 high, 1 critical; [machine-readable output](evidence/phase00/npm-audit.json). No dependency fixes applied |
| Official metadata / mini / weights HTTP HEAD | 200 each | Reachable, advertised sizes captured; **no bodies downloaded**; [source manifest](evidence/phase00/upstream-manifest.json) |

Build warnings: CJS Vite API deprecation, PostCSS package module-type warning, outdated baseline/Browserslist data, chunk above 500 kB. Largest hand chunk: 2,807.72 kB, 984.67 kB gzip. These are packaging observations, not FPS/memory measurements. Dist was already partly tracked; build-generated tracked changes were restored to the clean baseline, leaving production files unchanged.

Security audit includes critical `cross-spawn` and direct-package advisories for `fflate`, `postcss`, `vite`. Advisory counts reflect registry response at audit time, not proof of application exploitability. Do not infer safety from successful build/tests.

Historical MuJoCo/Rapier comparison evidence and manipulation results were read, not regenerated. No new Python code added. No visual runtime QA, HDF5 schema test, FK parity, inference, timing alignment, model benchmark or dataset statistics were executed. No numeric tolerance was invented or loosened.

Initial exploration used an incorrect relative path for `scripts/requirements-reference.txt` from inside `coach_sim`; it was corrected by reading from repository root. An initial repository listing referenced a nonexistent `reference_backend/` directory; actual implementation is under `scripts/`. Neither exploratory lookup was counted as a validation result.

Documentation audit requires the six governing documents plus ARCHITECTURE, upstream review, explicit limitations and evidence. Commit scope is restricted to `docs/emg-hand-pose/`; no source/config/lockfile/data/weights/build artifacts. The implementation progress entry records the acceptance distinction and next phase.

## Phase 00 recheck — 2026-12-07

Recheck begins at `90bad206c494615f49450fe88049cdd77c47d3c9`, clean branch `docs/emg-hand-pose-lab`. Phase 00 has no prerequisite phases. The source/config/lockfile diff against the original `77f85bb` baseline is empty. The previously pinned upstream files were rehashed against their LF-normalized manifest; no scientific source version changed. This verifies the retained source evidence, not fresh endpoint availability or downloaded data.

| Command | Exit | Actual result |
| --- | ---: | --- |
| `npm test --prefix coach_sim` | 0 | 56/56 passed, no failures/skips; 14,385 ms suite duration; [output](evidence/phase00/npm-test-recheck.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | Production build passed in 6.09 s; same existing warnings, plus external output-directory notice; [output](evidence/phase00/npm-build-recheck.txt) |
| Isolated Python command below | 0 | 4/4 reference tests passed in 0.440 s; [output](evidence/phase00/python-tests-recheck.txt) |

The Python failure from the first pass was an interpreter ABI mismatch, resolved without changing source or the system installation. Official CPython **3.12.10 embeddable amd64** was extracted under the temporary directory and uses existing ignored `.model-tools` binaries (MuJoCo **3.6.0**, NumPy **2.5.3**). The runtime URL, downloaded archive SHA-256, source hashes and results are recorded in [recheck-manifest.json](evidence/phase00/recheck-manifest.json). This is a compatible local test run, not a clean dependency installation or rerun of the 48 physics qualification cases.

Reproduce on this audited machine from repository root, after extracting the official embeddable runtime to the same temporary directory:

```powershell
$auditPython = Join-Path $env:TEMP 'coachsim-phase00-python312/python.exe'
& $auditPython -c "import sys,runpy; sys.path.insert(0,'scripts'); runpy.run_path('scripts/test_reference_backend.py',run_name='__main__')"
```

The explicit script-path insertion is needed by the isolated embeddable runtime. For a clean machine, use the repository's documented Python 3.12 environment and pinned requirements instead; do not mix cp312 binaries with Python 3.14. Initial extraction used an outer archive named `python312.zip`, which collided with the archive's inner standard-library ZIP; extraction was corrected using `python-embed-download.zip` before the successful test. No production fix was needed.

Build output was directed outside tracked `dist`, so no source/build-artifact restoration was needed in this recheck. Dependency advisories are unchanged/unremediated, and no new browser, emg2pose data, FK or inference result is claimed. Tests and build validate the existing platform only. No push or deployment.

## Phase 01 — 2026-12-07

Prerequisite Phase 00 complete at `9fdb6c3b0b41ef1d822312560f3397dad60e3ae2`. Phase 01 began on a clean `docs/emg-hand-pose-lab`. No application source or JS dependency changes.

| Check / command | Exit | Actual result |
| --- | ---: | --- |
| `scripts/emg_dataset.py inspect --root <external-data> --upstream <clean-pinned-source> --output <external-data>/inspection.json` with isolated Python 3.12.10 | 0 | All 30 real files inspected; [log](evidence/phase01/inspection.txt), [schema report](evidence/phase01/inspection.json). Acquisition reverified release and extracted checksums |
| Python command below for `scripts/test_emg_dataset.py` | 0 | 15 tests passed in 0.595 s; [output](evidence/phase01/python-tests.txt) |
| Python command below for `scripts/test_reference_backend.py` | 0 | 4 existing reference tests passed in 0.623 s; [output](evidence/phase01/reference-tests.txt) |
| `npm test --prefix coach_sim` | 0 | 56 passed, none failed/skipped, 18,894.681 ms; [output](evidence/phase01/npm-test.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | Built in 7.74 s; [output](evidence/phase01/npm-build.txt). Existing large-chunk/tooling warnings remain |

Audited Python invocation from repository root:

```powershell
$p = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/python312/python.exe'
& $p -c "import sys,runpy; sys.path.insert(0,'scripts'); runpy.run_path('scripts/test_emg_dataset.py',run_name='__main__')"
& $p -c "import sys,runpy; sys.path.insert(0,'scripts'); runpy.run_path('scripts/test_reference_backend.py',run_name='__main__')"
```

Inspection uses requirements-emg-inspection.txt and [installed versions](evidence/phase01/python-environment.txt). Existing reference backend inserts its separate ignored `.model-tools` packages (MuJoCo 3.6.0 / NumPy 2.5.3) in its own process; it does not alter the inspector's NumPy 1.26.4 environment. Setup initially encountered build-isolation failure for antlr runtime on embeddable Python; installing setuptools 75.8.0/wheel 0.45.1 and using `pip install --no-build-isolation` resolved it. A test attempted before installation completed lacked h5py; final runs above succeeded after installation. The old Phase 00 temporary interpreter path was no longer available; the persistent isolated 3.12.10 runtime ran the reference tests successfully. These setup corrections are not scientific results.

Real-data results: 4,218,756 finite samples, 3,559,584 valid reference rows, 659,172 official-mask invalid rows, zero duplicates/decreases or >0.75 ms intervals, 90 exact official-loader probes, complete mask parity for all rows. All file metadata (identity, side, stages, splits, held-out flags, boundaries) match catalog. [DATASET_SCHEMA](DATASET_SCHEMA.md) records units, stage coverage and smoke/benchmark split discrepancy. Synthetic malformed tests cover archive paths/links/limits/checksums, missing/wrong HDF5 schema, nonfinite/decreasing time, duplicate/gap diagnostics, metadata/identity/split mismatches and near-zero mask semantics.

Existing dependency advisories from Phase 00 remain unresolved; npm audit was not rerun or remediated. No browser/FPS/memory benchmark, FK parity, inference accuracy, full-data benchmark or physical sensor validation was performed. No tracked dist changes, raw recording/weight commits, merge, push or deployment.

## Phase 02 — 2026-12-07

Started from clean Phase 01 commit `997a9c0` on `docs/emg-hand-pose-lab`. Prerequisites verified: Phase 00 architecture/recheck complete; Phase 01 pinned mini inspection and official loader parity complete. Rechecked current Experiment/legacy import and session ownership before integration. Original source checksums were reverified by acquisition and converter. No source schema, graphics, physics or dependency versions changed.

| Command / check | Exit | Actual result |
| --- | ---: | --- |
| `scripts/emg_convert.py --root <external-source> --output <new-external-package> --recording <left-id> --recording <right-id>` using isolated Python 3.12.10 | 0 | Two originals converted, 18 chunks each; [conversion log](evidence/phase02/conversion.txt) |
| `scripts/verify_emg_conversion.py` with documented external inputs | 0 | **285,326/285,326 rows exactly equal** for timestamp, all 16 EMG, all 20 angles and validity; source hashes unchanged; [roundtrip report](evidence/phase02/roundtrip.json) |
| `scripts/test_emg_convert.py` via isolated Python command below | 0 | **3/3 passed**, 0.362 s; [output](evidence/phase02/python-converter-tests.txt) |
| `scripts/test_emg_dataset.py` via isolated Python command below | 0 | **15/15 passed**, 0.534 s; [output](evidence/phase02/python-schema-tests.txt) |
| `scripts/test_reference_backend.py` via isolated Python command below | 0 | **4/4 passed**, 0.515 s; [output](evidence/phase02/python-reference-tests.txt) |
| `npm test --prefix coach_sim` | 0 | **62/62 passed** (56 existing + 6 recording adapter), no failures/skips; 16,671.161 ms; [output](evidence/phase02/npm-test.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | Final build **4.67 s**; worker emitted as separate asset; [output](evidence/phase02/npm-build.txt) |
| `node scripts/verify-emg-browser.mjs <external-tools> <external-package> <external-probes> docs/emg-hand-pose/evidence/phase02` | 0 | Actual Edge **158.0.4370.61** directory picker and worker import; **10 exact HDF5 probes** (five per hand) through adapter and worker, timestamp lookup/time ranges, cancellation, filters, invalid-index recovery, tab persistence, disconnect; [report](evidence/phase02/browser.json), [screenshot](evidence/phase02/local-import.png) |
| `git diff --check` | 0 | No remaining whitespace errors |

Python test pattern from repository root (substitute the test filename):

```powershell
$p = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/python312/python.exe'
& $p -c "import sys,runpy;sys.path.insert(0,'scripts');runpy.run_path('scripts/test_emg_convert.py',run_name='__main__')"
```

Reference test process still uses its existing `.model-tools` MuJoCo/NumPy dependencies; it does not change the converter environment. Node is 24.11.0. No package.json/lockfile changes; Playwright and formatting tooling were installed outside the repository for this local verification. Source-recording IDs, exact counts, hashes and chunk-boundary probe indices are in the roundtrip report. Raw HDF5 samples/probe JSON and converted binaries remain external and ignored. Browser test supplies local File objects; Vite serves application code only on loopback port 5178.

New unit tests cover synthetic full conversion roundtrip across a chunk boundary, originals unchanged, existing/missing/duplicate source and unsafe destination errors, wrong dtype/atomic cleanup; browser adapter missing/truncated/corrupt files, schema/units/identity/index mismatches, nonfinite values, invalid masks, timestamp index lies, duplicate timestamp lower bound, bounds/caps, cache limit, immutable manifest/returned-array isolation, cancellation during IO and disconnect. These synthetic fixtures are test-only, not scientific observations.

Two browser-test iterations exposed issues: an exact label lookup could not identify the availability select, fixed with explicit accessible labels; a network-free assertion incorrectly assumed the existing site made no Google Fonts requests. The final network assertion explicitly records/permits only the observed static font GETs and rejects other nonlocal requests or non-GET methods. Final result: two static font requests, zero non-GET requests, zero page errors, no participant upload. No claim that the whole legacy application is network-free. All final checks above passed after corrections; no scientific tolerance was relaxed.

Build retains existing Vite/PostCSS/Browserslist/large-chunk warnings and external output-directory notice. The 17 dependency advisories documented in Phase 00 were not upgraded or freshly audited. New importer avoids fflate/ZIP decompression and never fetches a participant URL. Runtime/browser acceptance is for the local importer, not new hand rendering. No FPS, whole-browser peak memory, inference/FK/anatomical accuracy or benchmark result is claimed. Algorithmic request/cache bounds and observed cache bytes are documented separately in RECORDING_ADAPTER.

Acceptance complete for Phase 02 only. Production changes are the isolated local data modules and Data Logs mount; legacy graphics, renderer, physics, schemas and session exports are unchanged. No merge, push, public dataset bundle, deployment or Phase 03 implementation.

## Phase 03 — 2026-12-07

Baseline `803cb4a`, clean branch `docs/emg-hand-pose-lab`. Phases 00–02 prerequisites were verified from committed architecture, schema, source pins and acceptance evidence; existing import regression tests were rerun. No production code or dependency change. Source-level trace covered scene, skin, palm, frame helpers, joint gizmo, controller and physics definitions. The existing upstream checkout was clean at `5f6f62b1a0a08426adffe55900842e75a8adb38c`; constants and FK wrapper hashes are retained in [provenance.json](evidence/phase03/provenance.json). No new upstream FK execution or data download.

| Command/check from repository root | Exit | Actual result |
| --- | ---: | --- |
| `node scripts/audit-hand-rig.mjs` | 0 | 25 unique joints, five finite bind surfaces (1,178 vertices / 2,352 triangles each), zero solver steps; [log](evidence/phase03/rig-audit.txt), [inventory/source hashes](evidence/phase03/rig-inventory.json) |
| `node scripts/audit-hand-rig-browser.mjs <external-playwright-node_modules>` with Vite loopback port 5178 | 0 | Three existing UI views captured in Edge 158.0.4370.61 and visually inspected; zero page errors/viewport alerts; [report](evidence/phase03/visual.json), screenshots linked in KINEMATIC_MAPPING |
| `npm test --prefix coach_sim` | 0 | **62/62 passed**, no failures/skips; 14,553.578 ms; [output](evidence/phase03/npm-test.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | Build passed in **4.74 s**; [output](evidence/phase03/npm-build.txt) |
| Isolated Python `scripts/test_emg_dataset.py` | 0 | **15/15 passed**, 0.507 s; [output](evidence/phase03/test_emg_dataset.txt) |
| Isolated Python `scripts/test_emg_convert.py` | 0 | **3/3 passed**, 0.383 s; [output](evidence/phase03/test_emg_convert.txt) |
| Isolated Python `scripts/test_reference_backend.py` | 0 | **4/4 passed**, 0.404 s; [output](evidence/phase03/test_reference_backend.txt) |

Python invocation uses the unchanged isolated 3.12.10 runtime: `$p = Join-Path $env:LOCALAPPDATA 'CoachSimResearch/python312/python.exe'`, then `& $p -c "import sys,runpy;sys.path.insert(0,'scripts');runpy.run_path('scripts/test_emg_dataset.py',run_name='__main__')"` (substitute the other test filenames). Node 24.11.0 and the existing local dependency environment were reused; this is not a fresh CI installation.

Initial visual harness used nonexistent `hand-tool-motion`; corrected to the actual `hand-tool-move` ID after reading the UI source. The final harness passed. This was an audit-script selector error, not an application rendering failure. Existing Rapier initialization deprecation, Vite/PostCSS/Browserslist/large-chunk warnings remain; no source/dependency upgrades were necessary to complete this audit. Security advisories from Phase 00 remain unresolved and were not freshly audited.

Screenshot observations: existing connected digit chains and thumb base visible, opaque palm/digit joins visibly segmented, wrist labels crowded, curled side view rendered normally. These qualitative observations do not quantify mesh intersections, force, anatomical accuracy, mirror parity, FPS or latency. Solver screenshots differ from the zero-step bind inventory by design. No reference-to-display numeric transform, metric scale, source-sign assignment or FK error tolerance was fabricated. Full acceptance evidence and unresolved Phase 04 gates are in KINEMATIC_MAPPING.

Phase 03 gate complete. Commit scope is documentation/evidence and two read-only audit scripts. Existing 3D, robotics, sensor, session and local import code remains unchanged; no merge, push, deployment or Phase 04 implementation.

## Phase 04 — 2026-12-08

Baseline `f4e60ac`, clean requested branch; prior phases verified. Source/geometry/license pins are in [provenance.json](evidence/phase04/provenance.json). Actual official source stayed clean; input data stayed external.

| Check | Exit | Actual result |
| --- | ---: | --- |
| `scripts/emg_fk_reference.py` with documented local arguments | 0 | 188 official float64 fixtures; 62 synthetic + 32 real cases in each native/reflected variant; [generation record](evidence/phase04/reference-generation.txt) |
| `node scripts/verify-emg-fk.mjs <external-fixture>` | 0 | Max coordinate error 8.5265e-14 mm; matrix error 1.1369e-13; limits 1e-8 mm / 1e-9; [report](evidence/phase04/fk-parity.json) |
| `node scripts/verify-emg-fk-browser.mjs <external-tools> <external-fixture>` | 0 | Both display sides, neutral/combined and legacy physics captured/inspected; no solver requests in reference mode, no page errors/legacy alerts; [report](evidence/phase04/visual.json) |
| `npm test --prefix coach_sim` | 0 | **68 passed**, zero failures/skips; 14,017.383 ms; [output](evidence/phase04/npm-test.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | **4.04 s**, existing warning classes retained; [output](evidence/phase04/npm-build.txt) |
| Isolated Python `test_emg_dataset.py` | 0 | **15 passed**, 0.401 s; [output](evidence/phase04/test_emg_dataset.txt) |
| Isolated Python `test_emg_convert.py` | 0 | **3 passed**, 0.322 s; [output](evidence/phase04/test_emg_convert.txt) |
| Isolated Python `test_reference_backend.py` | 0 | **4 passed**, 0.394 s; [output](evidence/phase04/test_reference_backend.txt) |

Python commands use the same 3.12.10 isolated runtime and explicit script-path insertion documented in earlier phases. Reference tests retain separate cached MuJoCo dependencies. New tests cover noncommuting rotations, reflection/axial signs, missing/neutral distinction, determinism, unclamped angles, five unobserved axes, all legacy shape/axis/anchor/limit constants, solver-free dependency paths and reflected point/triangle orientation. Existing physics tests remain unmodified.

Actual corrections: upstream `NamedTuple | Any` eager annotation raised TypeError; harness now compiles the unchanged module with deferred annotations, not numerical stubs. First static screenshots were blank after ResizeObserver resized the canvas; post-resize redraw and static component RAF rendering fixed this, and final screenshots were inspected. Early native-side naming was replaced with explicit canonical/reflected numerical conventions: display side is separate. No numeric tolerance was relaxed to obtain a pass.

Reference and display are distinct: maximum display tip displacement is **65.435 mm**, and maximum quaternion-projection matrix difference is 3.449e-10. Neither is a participant anatomical accuracy measurement. Reference parity is float64 and does not reproduce a training/inference benchmark. Both-side visual evidence is a generic mirrored display, not personalized left/right calibration. No FPS/latency measurement or full physics qualification rerun was performed.

Recorded fixtures, geometry, weights and transformed raw samples are not committed or deployed. The scene/adapter extraction preserves legacy public behavior; existing advisory/build warnings remain. Phase 04 acceptance complete with explicit display limitations; Phase 05 not begun. No merge, push or deployment.

## Phase 05 — 2026-12-08

Started from clean 8106560 on docs/emg-hand-pose-lab; prerequisite phases 00–04 verified from their committed evidence. New data was not acquired. Production scope is real-recording playback and its workspace integration; graphics/physics definitions, legacy sessions and numerical FK remain unchanged.

| Check (repository root) | Exit | Actual result |
| --- | ---: | --- |
| npm test --prefix coach_sim | 0 | 72 passed; zero failures/skips; [full output](evidence/phase05/npm-test.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | Production build passed in 6.26 s; [output](evidence/phase05/npm-build.txt) |
| Isolated Python scripts/test_emg_dataset.py | 0 | 15 passed, 0.455 s; [output](evidence/phase05/test_emg_dataset.txt) |
| Isolated Python scripts/test_emg_convert.py | 0 | 3 passed, 0.356 s; [output](evidence/phase05/test_emg_convert.txt) |
| Isolated Python scripts/test_reference_backend.py | 0 | 4 passed, 0.415 s; [output](evidence/phase05/test_reference_backend.txt) |
| scripts/verify-emg-playback-browser.mjs | 0 | Actual Edge 158.0.4370.61 real-data playback acceptance; [report](evidence/phase05/browser.json), [run output](evidence/phase05/browser-run.txt) |
| Existing scripts/verify-emg-browser.mjs | 0 | Original Data Logs import/worker/HDF5 parity and filters/tab persistence/disconnect passed; [report](evidence/phase05/import-regression.json), [screenshot](evidence/phase05/local-import.png) |

The new four unit tests cover elapsed-time clock behavior, pause/seek, speed changes, endpoint/restart/loop, zero-duration cases and invalid geometry inputs. Existing 68 JavaScript and 22 Python checks remain unmodified. Python uses the same isolated 3.12.10 environment and script path insertion documented in Phase 04; reference backend tests use their existing compatible MuJoCo dependencies.

Browser reproduction: start Vite on loopback port 5178, then run:

    node scripts/verify-emg-playback-browser.mjs <external-playwright-node_modules> <phase02-converted-folder> <pinned-generic_hand_model.json> <external-phase02-probes.json>

The browser harness supplies local files directly to file selectors; no participant data is served by Vite. Ten original HDF5 probes match source angles/timestamps/masks, and the actual UI seeks those rows. Both left/right recordings, repeated samples, source-relative cursor agreement, invalid labels, steps, rapid seek, bad-index recovery, geometry hash rejection/recovery, play/pause/2x, restart/loop and disconnect passed. A separate synthetic legacy session retained identity, duration and export readiness after the workflow. No page errors, non-GET requests or Rapier/physics module requests in the playback run. Static font requests remain part of the existing site; no blanket network-free claim.

Actual corrections during implementation: a JSX handler closing brace failed the first formatter parse and was fixed before the build; the initial out-of-range harness incorrectly awaited a successful sample and was corrected to expect the real error. The source read error path now clears the old pose, and stale geometry-read failures cannot clear a newer selection. Duplicate importer heading IDs were separated. The legacy session drawer is collapsed in the laboratory to distinguish its synthetic signals from real reference replay.

Repeated rendered screenshot hashes differed; the failed pixel-equality experiment was not retained as a passing assertion. Hashes are reported separately. No single rendering/capture cause was established, and no pixel-identical or performance claim is made. Deterministic source selection and numerical FK remain independently tested. Both-side screenshots and invalid-frame screenshots were visually inspected; scientific display limitations from Phase 04 remain prominently visible.

Existing Vite/PostCSS/Browserslist/chunk-size warnings and previously reported dependency advisories remain. No package or lockfile changes, generated dist artifacts, recordings, geometry or weights are included. Phase 05 acceptance complete; Phase 06 not begun. No merge, push or deployment.

## Phase 06 — 2026-12-08

Baseline 81a5c5d, clean docs/emg-hand-pose-lab; phases 00–05 verified. All six governing documents reviewed. New implementation is limited to source-synchronized EMG display/analysis. No source recordings, geometry, weights or original values were modified.

| Check | Exit | Actual result |
| --- | ---: | --- |
| npm test --prefix coach_sim | 0 | **77 passed**, no failures/skips; 14,328.567 ms; [output](evidence/phase06/npm-test.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | **5.63 s**, production build passed; [output](evidence/phase06/npm-build.txt) |
| Isolated Python test_emg_dataset.py | 0 | **15 passed**, 0.683 s; [output](evidence/phase06/test_emg_dataset.txt) |
| Isolated Python test_emg_convert.py | 0 | **3 passed**, 0.472 s; [output](evidence/phase06/test_emg_convert.txt) |
| Isolated Python test_reference_backend.py | 0 | **4 passed**, 0.519 s; [output](evidence/phase06/test_reference_backend.txt) |
| scripts/emg_signal_reference.py with external paths | 0 | Two original HDF5 recordings unchanged; ten NumPy fixtures written externally; [generation record](evidence/phase06/reference.txt) |
| scripts/verify-emg-signals-browser.mjs | 0 | 480 channel comparisons; exact raw values; max RMS error 3.38574e-12, PSD 3.73035e-14, frequency 1.13687e-13; all <1e-8; [report](evidence/phase06/signals-browser.json), [run](evidence/phase06/signals-run.txt) |
| Existing playback browser harness, separate evidence output | 0 | Playback, invalid reference, seek/step/loop, geometry rejection, navigation and legacy-session retention pass; [report](evidence/phase06/playback-regression/browser.json) |
| Existing Data Logs import browser harness | 0 | Source/worker parity, filters, tab state and disconnect pass; [report](evidence/phase06/import-regression/browser.json) |

The five new unit tests use explicitly synthetic arrays for all-channel identities, RMS/rectification preservation, timestamp/gap window boundaries, impulse extrema, known sinusoid frequency/integrated spectral power, insufficient/irregular windows and oversized-request rejection before allocation. Existing 72 JavaScript tests and all Python tests are unchanged. Python invocation uses the documented isolated 3.12.10 interpreter and explicit scripts path insertion; NumPy reference is 1.26.4.

Actual signal UI acceptance covers both real sides, all 16 channel selections, raw/rectified/RMS, span, isolation, spectrum and unavailable-start indication, chart clicking, keyboard slider, arbitrary seeks, invalid IK and tab-state preservation. A live ~2 s check found zero hand/signal timestamp/index mismatches across 83 published samples. No page errors or non-GET requests. Screenshots of all-channel traces and selected-channel spectra were visually inspected; plotted data is not synthetic. Existing graphics, numerical FK and Rapier solver files remain unchanged.

Performance evidence: on the reported Windows i9-10900F/Edge machine, 40 complete worker requests averaged 7.6025 ms, p95 12.4 ms, maximum 15.9 ms. The live check observed 120 animation callbacks in 2000.4 ms; callback gap p95 22.9 ms. Maximum observed signal-window array bytes 688,653; cached bytes 2,506,752. Final main-page JS heap snapshot 36,773,776 bytes. These are not whole-browser/GPU peak memory, painted-frame latency or universal FPS guarantees. Buffer rejection and bounded decimation are separately tested.

Initial signal harness asserted isolated channel count before asynchronous recomputation completed (saw zero loading traces); corrected the harness to wait for atomic hand/signal publication. No numerical tolerance was relaxed. Amplitude labels were enlarged and the spectrum received explicit vertical scale labels following visual inspection. Existing build warning classes and previously reported dependency advisories remain unresolved; no dependency changes were needed.

Exact algorithms, timing semantics, numerical tolerance rationale, source methodology link, commands and limits are in SYNCHRONIZED_SIGNALS.md. Absolute numeric tolerances are roundoff checks for these fixtures, not physiology/model accuracy. Phase 06 acceptance complete, Phase 07 not begun. No merge, push or deployment.

## Phase 07 — 2026-12-08

Baseline 2fb9ebc, clean requested branch; prerequisite phases 00–06 verified and all six governing documents reviewed. Device mapping is documented in WRISTBAND_MAPPING with source authority and explicit unknowns. Recorded band graphics reuse the existing scene/materials and exact legacy cylinder primitive; no physics, legacy sensor layout, recording schema or numerical FK change.

| Check | Exit | Actual result |
| --- | ---: | --- |
| npm test --prefix coach_sim | 0 | **82 passed**, zero failures/skips; 19,135.852 ms; [output](evidence/phase07/npm-test.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | Production build passed in **7.28 s**; [output](evidence/phase07/npm-build.txt) |
| Isolated Python test_emg_dataset.py | 0 | **15 passed**, 0.752 s; [output](evidence/phase07/test_emg_dataset.txt) |
| Isolated Python test_emg_convert.py | 0 | **3 passed**, 0.731 s; [output](evidence/phase07/test_emg_convert.txt) |
| Isolated Python test_reference_backend.py | 0 | **4 passed**, 0.760 s; [output](evidence/phase07/test_reference_backend.txt) |
| scripts/verify-emg-band-browser.mjs | 0 | Both sides/all 16 selections, actual 3D contact picking, source-sign preservation, 1,440 RMS comparisons and legacy layout/3D checks; [report](evidence/phase07/browser.json), [run](evidence/phase07/browser-run.txt) |
| Existing scripts/verify-emg-signals-browser.mjs with separate evidence directory | 0 | Real HDF5/NumPy signal parity, chart controls, live cursor synchronization and tab preservation pass; [report](evidence/phase07/signal-regression/signals-browser.json), [run](evidence/phase07/signal-regression.txt) |

Five new tests verify source-index/mirror/ulnar-seam consistency; exact legacy contact vertices, normals, UVs and indices; 32 sensing/16 auxiliary markers and all 16 ray picks on both sides; heat saturation/zero/missing handling; and cursorRms independence from trace mode. Synthetic unit arrays are not scientific observations. Existing 77 JS and 22 Python tests remain unchanged. Python uses the documented isolated 3.12.10 environment.

The real-data harness reuses external Phase 06 HDF5/NumPy fixtures: ten rows from two recordings, three RMS widths, three trace modes, 16 channels. Maximum absolute RMS difference is **1.5329959524024162e-12** raw units, below 1e-8 roundoff tolerance. All raw signs and indices are unchanged. Both-side UI selections, trace-to-band selection, actual contact-10 clicks, visibility and ceiling controls, invalid-IK EMG retention and tab state passed. Legacy table still shows four MyoWare RAW channels and one MPU6050, and legacy 3D renders. Zero page errors. Images of the final band/selector and legacy views were inspected.

Initial browser harness counted all appearances of MPU6050 (including diagram/UI text), yielding three; the assertion was corrected to count the actual legacy sensor table, which contains one. No scientific tolerance was relaxed. Visual inspection prompted adding schematic pod supports connecting the contact pairs to the ribbon; final numerical, browser, unit and build checks passed after that change.

The emg2pose publication was directly re-read for channel topology and released left-hand sign correction. Related Nature/PMC indexed primary descriptions distinguish physical contact count from channel count; direct full-text requests were unavailable. This limits exact physical-geometry verification and is explicitly documented, rather than asserting participant-specific or exact auxiliary wiring. No upstream CAD/figure asset was copied.

Existing dependency advisories and Vite/PostCSS/Browserslist/large-chunk warnings remain. No raw fixtures, recordings, reference geometry, weights, generated dist or lockfile changes committed. No new clinical, anatomical, force, contact-impedance or broad performance claim. Phase 07 complete with stated schematic limits; Phase 08 not begun. No merge, push or deployment.

## Phase 08 — 2026-12-08

Prerequisites: Phase 00–07 completion records and evidence present; clean starting branch `docs/emg-hand-pose-lab` at `696201a`. Read the six governing documents and inspected scene, import/playback, band assets, clock and existing browser harnesses. Re-read the primary publication Appendix B.1–B.2.1. MASTER_SPECIFICATION.md and PHASES.md remain unchanged.

| Check | Exit | Actual result |
| --- | --- | --- |
| `npm test --prefix coach_sim` | 0 | **84/84 passed**, 18,790.9546 ms; [log](evidence/phase08/npm-test.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | Production build passed; [log](evidence/phase08/build.txt) |
| Isolated Python 3.12 `scripts/test_emg_dataset.py` | 0 | **15 passed**, 0.988 s; [log](evidence/phase08/test_emg_dataset.txt) |
| Isolated Python 3.12 `scripts/test_emg_convert.py` | 0 | **3 passed**, 0.612 s; [log](evidence/phase08/test_emg_convert.txt) |
| Isolated Python 3.12 `scripts/test_reference_backend.py` | 0 | **4 passed**, 0.634 s; [log](evidence/phase08/test_reference_backend.txt) |
| `scripts/verify-emg-laboratory-browser.mjs` | 0 | Six equipment controls, six bounded procedure steps, camera buttons, orbit image change, source table, 390px layout, three teardown/remount cycles; [report](evidence/phase08/laboratory-browser.json) |
| `scripts/verify-emg-playback-browser.mjs` | 0 | Two real mini recordings/10 source probes, invalid labels, geometry hash checks, transport, switching to reconstruction during playback, retained row, legacy session/export readiness; [report](evidence/phase08/playback-regression/browser.json) |
| `scripts/verify-emg-signals-browser.mjs` | 0 | 480 channel comparisons, actual HDF5/NumPy signal parity, no live hand/signal cursor mismatch, retained controls; [report](evidence/phase08/signal-regression/signals-browser.json) |

Browser tools and all data/reference probes were external under LOCALAPPDATA/CoachSimResearch; pinned geometry remained in the external upstream checkout. Browser scripts use the existing local Vite URL on port 5178 and Edge 158.0.4370.61. Their arguments are documented in the script headers and previous phase instructions. No upload occurred. Python commands use `sys.path.insert(0,'scripts')` and `runpy.run_path(...,run_name='__main__')` as in preceding phases.

Two new procedural tests check 26 distinct camera sites, six equipment groups, two bands with 64 sensing-contact meshes and complete procedure targets/disclosures. These are implementation checks, not experimental measurements. Existing 82 JS and 22 Python tests still pass. Final numerical regression maximum absolute RMS difference was 3.3857361358968774e-12 raw units and PSD difference 3.730349362740526e-14, below the unchanged 1e-8 tolerance. Live signal run reported zero cursor mismatches. No broad performance improvement is claimed.

Development checks exposed and resolved: an over-specific test assumption about group insertion order; narrow-screen canvas overflow; inherited global header styling; equipment focus framing; and a playback restoration discrepancy when the wall clock was ahead of the last atomic worker row. Restoration now retains the completed row without asynchronously loading a different time. An intermediate browser run timed out during ongoing source edits; final stable-source playback run passed. These intermediate failures are not scientific results. Final screenshots of overview, wristband inspection and mobile layout were inspected.

Phase 08 acceptance: source table present, representative labels visible, equipment and camera controls functional, procedure instructions functional, real playback and signal regression preserved. Existing dependency advisories and Vite/PostCSS/Browserslist/chunk warnings remain; no packages/lockfile, restricted data, generated dist, main merge or deployment changes. Exact camera calibration/room dimensions remain unknown and labeled. Phase 09 is ready for a separately authorized implementation, not started here.

## Phase 09 - 2026-12-09

Prerequisites verified: clean branch `docs/emg-hand-pose-lab` at Phase 08 commit `d566f36`; Phase 00-08 completion records and evidence present. Reviewed the six governing documents, current recorded pose provider, renderer, band/import/worker interfaces, actual schema findings and existing browser harnesses. Re-read emg2pose Appendix A/B.2 for placements, timing and label processing. No edits to MASTER_SPECIFICATION.md or PHASES.md.

| Check | Exit | Actual result |
| --- | --- | --- |
| `npm test --prefix coach_sim` | 0 | **91/91 passed**; [log](evidence/phase09/npm-test.txt) |
| `npm run build --prefix coach_sim -- --outDir ../.verification-build` | 0 | Production build passed; [log](evidence/phase09/build.txt) |
| Isolated Python 3.12 `scripts/test_emg_dataset.py` | 0 | **15 passed**, 0.366 s; [log](evidence/phase09/test_emg_dataset.txt) |
| Isolated Python 3.12 `scripts/test_emg_convert.py` | 0 | **3 passed**, 0.281 s; [log](evidence/phase09/test_emg_convert.txt) |
| Isolated Python 3.12 `scripts/test_reference_backend.py` | 0 | **4 passed**, 0.370 s; [log](evidence/phase09/test_reference_backend.txt) |
| `scripts/verify-emg-optical-browser.mjs` | 0 | Both hands, all 19 selectors, trajectories, real missing-reference examples, synthetic visibility, seven pipeline stages and 390px layout; [report](evidence/phase09/optical-browser.json), [run](evidence/phase09/optical-browser-run.txt) |
| Existing `scripts/verify-emg-playback-browser.mjs` | 0 | Two real recordings, ten original HDF5 probes, geometry rejection, invalid frames, transport, acquisition switches and legacy session/export readiness; [report](evidence/phase09/playback-regression/browser.json) |
| Existing `scripts/verify-emg-signals-browser.mjs` | 0 | Independent HDF5/NumPy signal parity, 480 channel comparisons, zero live cursor mismatches and retained controls; [report](evidence/phase09/signal-regression/signals-browser.json) |
| `git diff --check` | 0 | No whitespace errors |

Seven new unit tests verify: 19 distinct segment attachments/topology; rigid transforms/global rotation and translation, exact left reflection and segment locality; ray/capsule blocking and obstacles beyond the target; invalid/gap splitting before trajectory decimation; renderer canonicalization and missing-frame hiding; real-mask search/wrap/unavailable rejection; explicit sampling intervals and synthetic-offset bounds. Unit fixtures are synthetic software inputs, not scientific observations. Original 84 JS tests and 22 Python tests remain passing.

Actual browser evidence (Edge 158.0.4370.61): left and right records each produced 31 source-timestamped trajectory points at row 8192; all 19 attachment selectors operated. Searching after row 8193 found actual missing-reference indices **28969 left / 24901 right**, independently checked through the local adapter. Markers/trail disappeared, and the real missing-reference message remained visible. Visibility controls did not change source validity. Seeking cleared stale trajectories; building a trajectory enables the marker overlay. Seven pipeline stages and a 9 ms synthetic timing offset were exercised; mobile width had no document overflow. Zero page errors and zero non-GET requests. Final marker, control, invalid-row and pipeline screenshots were inspected.

Signal regression maximum absolute RMS discrepancy was **3.3857361358968774e-12** raw units; maximum PSD discrepancy **3.730349362740526e-14**, both below the unchanged 1e-8 tolerance. The live run reported zero cursor mismatches. These are software/source-parity results, not evidence of marker anatomical accuracy, optical visibility accuracy or inference performance.

Reproduce from repository root with the existing external browser-tools node_modules, phase02-converted folder and pinned external generic_hand_model.json as the three arguments to verify-emg-optical-browser.mjs. Playback additionally takes phase02-probes.json and an evidence output directory; signals takes phase06-probes.json and an evidence output directory. All participant arrays, geometry and probes remain external under LOCALAPPDATA/CoachSimResearch or the pinned upstream temporary checkout. Local Vite ran on port 5178; Python used the established isolated CPython 3.12 environment and runpy test invocation. No recording/geometry/weight/public-dist file was added.

Issues resolved during validation: Windows extension resolution initially selected the protocol `.mjs` instead of the similarly named JSX component; renamed it acquisitionProtocol.mjs and made the JSX import explicit. Browser inspection then exposed an ambiguous select accessible name, resolved with explicit labels. The final build and browser run pass. Corrected two old non-UTF-8 punctuation bytes in the Phase 08 progress paragraph; no historical result changed.

Acceptance gate is complete with explicit uncertainty: marker transform tests pass; source topology, representative offsets and timing are documented; acquisition stages are visible/interactive; actual invalid IK examples are reproducible. No original optical trajectories, participant calibration or camera parameters are claimed. Existing dependency advisories and build warnings remain. Phase 10 requires separate authorization and official model/license/parity work; it has not begun. No push, merge or deployment.

## Phase 10 - 2026-12-09

Prerequisites 00-09 verified at a849128 on docs/emg-hand-pose-lab. MASTER_SPECIFICATION and PHASES unchanged. Final v3 cache reports bind runner SHA-256 8588ad8e182d81c1a2f1580b8008395cbd9d1ac1fed7417e870f55fda0a3f118.

| Command/check | Exit | Actual result |
| --- | --- | --- |
| npm test --prefix coach_sim | 0 | 95 passed; [log](evidence/phase10/npm-test.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | Passed, 4.13 s; [log](evidence/phase10/build.txt) |
| Python scripts/test_emg_dataset.py | 0 | 15 passed; [log](evidence/phase10/test_emg_dataset.txt) |
| Python scripts/test_emg_convert.py | 0 | 3 passed; [log](evidence/phase10/test_emg_convert.txt) |
| Python scripts/test_reference_backend.py | 0 | 4 passed; [log](evidence/phase10/test_reference_backend.txt) |
| Python scripts/test_emg_inference.py | 0 | 5 passed; [log](evidence/phase10/test_emg_inference.txt) |
| Three official models, both hands | 0 | Six 10000-row outputs; official parity and label independence pass |
| Tracking left --start 27179 | 1 expected | Seed row 28969 missing; explicit rejection, no cache created; [log](evidence/phase10/invalid-initial.txt) |
| Prediction browser harness | 0 | Six caches, 360 angle values, 18 exact timestamps; [report](evidence/phase10/prediction-browser.json) |
| Playback browser regression | 0 | Both sides, 10 HDF5 probes, transport/invalid handling, legacy session/export; [report](evidence/phase10/playback-regression/browser.json) |
| Signal browser regression | 0 | 480 comparisons, zero live cursor mismatch; [report](evidence/phase10/signal-regression/signals-browser.json) |

Actual CPU forward times: Windows, Python 3.12.10, torch 2.3.1+cpu, 4 threads, seed 42; excludes setup/I/O/browser.

| Model / side | Seconds | Invalid reference rows | Official max abs difference (rad) |
| --- | --- | --- | --- |
| regression_neuropose / left | 0.053935 | 100 | 0 |
| regression_neuropose / right | 0.055135 | 100 | 0 |
| regression_vemg2pose / left | 0.541309 | 0 | 0 |
| regression_vemg2pose / right | 0.627457 | 0 | 0 |
| tracking_vemg2pose / left | 0.756087 | 0 | 0 |
| tracking_vemg2pose / right | 0.413282 | 0 | 0 |

All six reports use official val split, record unchanged sources and zero subsequent-label perturbation discrepancy. Tracking seed perturbation changes predictions by max 0.3083800673 rad left / 0.2892699838 rad right. Parity shares official backend operations, so this is integration evidence, not independent scientific correctness or accuracy. No benchmark score is reported.

Four added JS tests cover schema/identity/context, binary/config corruption, source timestamps/masks and file bounds. Five added Python tests cover missing seed, malformed input, pre-deserialization hash checks, corrupt archives and the target-free API. Synthetic unit fixtures are software inputs only.

Edge 158.0.4370.61 checks outside-window absence, estimates with missing reference, tab preservation, corruption/wrong-source rejection, recovery and disconnect; zero page errors/non-GET requests. Screenshots are beside reports. Signal max RMS discrepancy 3.3857361358968774e-12, PSD 3.730349362740526e-14, frequency 1.1368683772161603e-13, below 1e-8 tolerance.

Reproduce inference using OFFICIAL_INFERENCE.md. Start Vite on 127.0.0.1:5178 and run scripts/verify-emg-prediction-browser.mjs with external browser-tools/node_modules, phase02-converted and phase10-predictions arguments (v3-{model}-{side} folders). Existing playback/signal harnesses retain external geometry/probe arguments. Python checks use the established isolated CPython environment. No source arrays, weights, prediction binaries or public-dist files were added.

Resolved: official Hydra _convert_=all fixes NeuroPose ListConfig pooling incompatibility without upstream edits. Final six runs pass. Existing advisories and build/PostCSS/Browserslist/chunk warnings remain; NeuroPose same-padding allocation warning is nonfatal. No dependency/lockfile change.

Phase 10 acceptance complete; no remaining technical blocker. Phase 11 not started. No push, merge or deployment.

## Phase 11 - 2026-12-09

Started clean at f8bd047 on docs/emg-hand-pose-lab. Phases 00-10 verified through committed evidence and current importer/geometry/inference contracts. All six governing documents reviewed. Full definitions and window-specific results: [COMPARISON_METRICS.md](COMPARISON_METRICS.md).

| Command/check | Exit | Actual result |
| --- | --- | --- |
| Isolated Python scripts/emg_metrics_reference.py | 0 | Six external fixtures, 60000 output rows; actual official metrics and independent NumPy error reductions |
| node scripts/verify-emg-metrics.mjs | 0 | Max discrepancy 1.0658141036401503e-14, tolerance 1e-8; [report](evidence/phase11/metric-parity.json) |
| npm test --prefix coach_sim | 0 | 100/100 tests passed, 21303.4742 ms; [log](evidence/phase11/npm-test.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | Build passed, 5.97 s; [log](evidence/phase11/build.txt) |
| Python scripts/test_emg_dataset.py | 0 | 15 passed, 1.774 s; [log](evidence/phase11/test_emg_dataset.txt) |
| Python scripts/test_emg_convert.py | 0 | 3 passed, 0.982 s; [log](evidence/phase11/test_emg_convert.txt) |
| Python scripts/test_reference_backend.py | 0 | 4 passed, 0.840 s; [log](evidence/phase11/test_reference_backend.txt) |
| Python scripts/test_emg_inference.py | 0 | 5 passed, 4.678 s; [log](evidence/phase11/test_emg_inference.txt) |
| node scripts/verify-emg-comparison-browser.mjs | 0 | Six real caches, both hands, one canvas, exact provenance, numeric JSON parity within 7.105427357601002e-15, six CSV exports of 71 rows; [report](evidence/phase11/comparison-browser.json) |
| Existing playback browser regression | 0 | Ten HDF5 probes, both sides, transport, invalids, geometry rejection, tab/acquisition preservation, legacy sessions/export readiness; [report](evidence/phase11/playback-regression/browser.json) |
| Existing signal browser regression | 0 | 480 comparisons, zero live source cursor mismatches; [report](evidence/phase11/signal-regression/signals-browser.json) |
| git diff --check | 0 | No whitespace errors |

Five new synthetic unit tests verify analytic rotational landmark distance, invalid-row exclusion and stride anchoring, all-missing/short-window unavailability, official derivative scaling/grouping, malformed alignment/nonfinite/geometry rejection, cancellation and zero-prediction versus missing-reference semantics. They are software fixtures, not scientific data.

Real comparison evidence covers 59800 valid rows out of 60000 cached rows; the two NeuroPose windows each exclude 100 invalid references. Each vemg2pose window uses 250 positional rows; each NeuroPose window uses 247. Independent official class execution uses float64 and the same pinned geometry, with the Phase 04 deferred-annotation compatibility workaround. JS FK/metric implementations are independent; supplemental joint/finger MAE/RMSE are checked against NumPy. Reports contain full cache configuration and source/geometry identities; raw target fixture binaries are external.

Browser acceptance on Edge 158.0.4370.61 verifies displayed official metric values, both downloaded formats, source-row pairing, one reused canvas, missing reference with visible estimate, outside-cache absence, cache-change cleanup, shared orbit, 390px layout without document overflow and disconnect. Zero page errors/non-GET requests. Screenshots for both hands, invalid reference and shared-camera rotations were generated; reference/prediction and missing-reference screenshots visually inspected.

Signal regression maximum RMS discrepancy 3.3857361358968774e-12; PSD 3.730349362740526e-14 and frequency 1.1368683772161603e-13. Zero live mismatch over 2017.6 ms, 48 distinct published samples. These preserve prior signal validation and do not establish prediction display FPS or sensor-to-display latency.

Reproduction commands and external directories are in COMPARISON_METRICS.md. Python uses the isolated CPython 3.12.10 environment; legacy reference tests retain their existing separate dependency-path setup. Production build stays outside tracked dist. No package/lockfile change, recording, geometry, weight or prediction binary added to Git.

Corrections during verification: moved the sticky viewport below the navigation so comparison labels stay visible; corrected the browser harness's disconnect label. An initial byte-exact JSON comparison found cross-runtime floating-point differences of a few e-15; the final harness preserves exact metadata comparison and applies the predeclared 1e-8 numerical tolerance. A browser run interrupted by source formatting/hot reload was rerun with stable files. Final runs above passed. Existing dependency advisories and Vite/PostCSS/Browserslist/chunk warnings remain.

Acceptance complete for Phase 11. No remaining implementation blocker. Phase 12 is ready for a separate request but not started. No push, merge or deployment.

## Phase 12 - 2026-12-10

Verified prerequisite phases 00-11 and clean a78bdc6 on docs/emg-hand-pose-lab. Read the six governing documents and inspected adapter, worker, signal and playback contracts. Definitions, real findings and reproduction: [STATIC_POSTURE_RESEARCH.md](STATIC_POSTURE_RESEARCH.md).

| Command/check | Exit | Actual result |
| --- | --- | --- |
| Isolated Python scripts/emg_posture_reference.py | 0 | Two immutable HDF5 recordings, six duration/side analyses, source hashes unchanged; [log](evidence/phase12/python-reference.txt) |
| node scripts/verify-emg-posture.mjs | 0 | 215 windows, 37776 numeric comparisons; max difference 9.265477274311706e-12 at 1e-8 tolerance; exact intervals/counts and neighbor rankings; [report](evidence/phase12/posture-parity.json) |
| node scripts/verify-emg-posture-browser.mjs | 0 | Both sides: default and diagnostic thresholds, JSON/CSV, class/feature/direction/guard controls, source seek, cancellation, invalid threshold, no mobile overflow; [report](evidence/phase12/posture-browser.json) |
| npm test --prefix coach_sim | 0 | 105/105 passed, 15235.7154 ms; [log](evidence/phase12/npm-test.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | Passed in 4.73 s; [log](evidence/phase12/build.txt) |
| Python scripts/test_emg_dataset.py | 0 | 15 passed, 0.958 s; [log](evidence/phase12/test_emg_dataset.txt) |
| Python scripts/test_emg_convert.py | 0 | 3 passed, 0.635 s; [log](evidence/phase12/test_emg_convert.txt) |
| Python scripts/test_reference_backend.py | 0 | 4 passed, 0.461 s; [log](evidence/phase12/test_reference_backend.txt) |
| Python scripts/test_emg_inference.py | 0 | 5 passed, 5.149 s; [log](evidence/phase12/test_emg_inference.txt) |
| Existing six-cache comparison browser regression | 0 | One canvas, both sides, valid-mask handling, camera, exports, numeric/provenance parity, disconnect; [report](evidence/phase12/comparison-regression/comparison-browser.json) |
| Existing real playback browser regression | 0 | Ten HDF5 probes, transport, masks, geometry rejection, tab/acquisition preservation and legacy session/export readiness; [report](evidence/phase12/playback-regression/browser.json) |
| node scripts/summarize-posture-findings.mjs | 0 | Deterministic selected examples from 57 one-second queries and explicit diagnostic intervals; [report](evidence/phase12/illustrative-findings.json) |
| git diff --check | 0 | No whitespace errors |

Five added unit tests use deliberately synthetic fixtures to check constant-pose/features, real-duration gates, invalid/gap splitting and complete row accounting, analytic ramp derivatives, explicit threshold changes, temporal guards/class filters/ties, invalid settings, cancellation and timestamp rejection. These fixtures are not scientific observations.

Independent Python validation reads the two complete immutable HDF5 recordings (285326 unique rows) and uses NumPy searchsorted run boundaries, timestamp derivatives, population moments and FFT spectra. JS uses the production chunk adapter, Welford moments and the independently validated Phase 06 DFT. The six analyses cover 0.5/1/2 s durations, not six independent recordings. Nearest rankings are separately reconstructed from reference-window features. Full derived feature reports and fixture files stay outside Git.

Actual default one-second result: 28 eligible left windows and 29 right, zero stationary at 3 deg/s / 1 deg SD. Browser diagnostic 30 deg/s / 1 deg SD gives two qualifying windows per hand, with original defaults unchanged. UI JSON matches Node within 1.7053025658242404e-13; CSV exports contain 28/29 interval rows. Neighbor controls report empty stationary pools honestly before relaxation and seek selected original samples correctly. Edge 158.0.4370.61: zero page errors/non-GET requests; 390px layout has no document overflow. Research screenshot inspected.

No scientific threshold was tuned invisibly to force a positive finding. The diagnostic relaxation and selected nearest-neighbor examples are exploratory and explicitly labeled. No controlled-hold, physiological, cross-subject or causal conclusion is claimed.

No dependency/lockfile, renderer, physics, raw source, model weight or tracked dist change. Build warnings and historical dependency advisories remain. Regression harness evidence output was made optional to avoid overwriting Phase 11 evidence. No new compatibility or correctness failure remains.

Phase 12 acceptance complete. Ready for separately requested Phase 13, not begun. No push, merge or deployment.

## Phase 13 - 2026-12-10

Prerequisites 00-12 accepted at clean starting commit `764bf7e`; branch `docs/emg-hand-pose-lab`. Reviewed all six governing documents. No Phase 14 implementation included.

| Command/check | Exit | Actual result |
| --- | --- | --- |
| Isolated Python scripts/emg_ablation.py with default plan | 0 | 36 forwards, 6 predeclared conditions, 3 official models, 2 immutable recordings; official baseline parity zero; [log](evidence/phase13/ablation-run.txt), [results](evidence/phase13/ablation-results.json) |
| Isolated Python scripts/verify_emg_ablation.py | 0 | All 36 MAE/RMSE/per-joint vectors match HDF5 recomputation exactly; 6 baseline cache byte matches; 30 independent shift/mask input hashes; 4 protocol exports independently reproduce boundaries/status; [report](evidence/phase13/independent-verification.json) |
| node scripts/verify-emg-experiments-browser.mjs | 0 | Both hands: 18 report rows, custom subset/noise/shift plan export, protocol import/export, edits disarm, completion/incompletion, cancellation, malformed report rejection/recovery and no 390px document overflow; zero page errors; [report](evidence/phase13/browser.json) |
| npm test --prefix coach_sim | 0 | 110 passed, 0 failed; [log](evidence/phase13/javascript-tests.txt) |
| npm run build --prefix coach_sim -- --outDir ../.verification-build | 0 | Built in 3.53 s; [log](evidence/phase13/build.txt) |
| Isolated Python -m unittest discover -s scripts -p 'test_emg*.py' | 0 | 27 tests (15 dataset, 3 convert, 5 inference, 4 ablation); [log](evidence/phase13/python-tests.txt) |
| Isolated Python reference tests via runpy with scripts on sys.path | 0 | 4 tests; total Python 31 passed; [log](evidence/phase13/reference-tests.txt) |
| Existing comparison browser regression | 0 | All six official prediction caches, existing shared renderer/geometry, masks, camera, exports, disconnect, mobile; [report](evidence/phase13/comparison-regression/comparison-browser.json) |
| Existing playback browser regression | 0 | Ten HDF5 sample probes, both hands, source masks, transport, geometry rejection/recovery, tabs/acquisition, legacy session/export readiness; [report](evidence/phase13/playback-regression/browser.json) |

The reference-test direct invocation initially failed because the isolated interpreter does not implicitly add scripts to sys.path. The established runpy command below corrected the invocation; all four tests then passed. No application defect or skipped test is hidden. An early new-component JSX parse error was repaired before the successful production build.

```powershell
$p = "$env:LOCALAPPDATA/CoachSimResearch/python312/python.exe"
& $p -m unittest discover -s scripts -p 'test_emg*.py'
& $p -c "import sys,runpy; sys.path.insert(0,'scripts'); runpy.run_path('scripts/test_reference_backend.py',run_name='__main__')"
```

New unit fixtures are explicitly synthetic and check baseline immutability, channel index mapping/order, seeded noise and masked zeros, plan rejection, gate arming, continuous validity, index/time gaps, rest/repeats, timestamp rejection, incomplete scans and cancellation. They are not physiological observations.

Real protocol browser checks use an explicitly permissive 20-degree tolerance, source row 1000 as target, 0.1 s hold/rest and two repeats; both hands accept [121,323) and [523,725). An impossible 180-degree all-joint target accepts zero intervals across 142674/142652 rows. Independent HDF5 replay reproduces both outcomes. Initial target selection at row 100 near tracking onset remained incomplete (including a 20-degree check); this negative finding was not treated as a software failure or used to change defaults. These are workflow checks, not controlled-hold research evidence.

Full ablation predictions and protocol exports stay external. The committed summary contains metrics/provenance, not source EMG/angle arrays or weights. Gaussian seed behavior has unit coverage; the independent verifier does not independently reproduce NumPy's random generator. Forward timings exclude data loading and preprocessing and are not online latency estimates.

The actual conditions show mixed changes, including improvements in selected windows. No best-sensor or model ranking is inferred. Evaluation is official held-out-user validation mini data from one user/session, not unseen test data. Retraining is explicitly not run because local official training data are absent; future retraining remains a separate experiment. No generated physiological EMG, hardware acquisition or physical electrode-shift claim.

Existing build warnings/dependency advisories remain. No new dependency, lockfile, renderer, physics, tracked dist or deployment configuration change. Phase 13 acceptance complete with no remaining implementation blocker. Phase 14 is ready for separate authorization and has not begun. No push, merge or deployment.

## Phase 14 - 2026-12-10

Start: clean `4ff7a95`, branch docs/emg-hand-pose-lab; prerequisites 00-13 reviewed. Requirement traceability, measured performance, license/security findings and acceptance scope: [FINAL_AUDIT.md](FINAL_AUDIT.md). Exact setup/commands: [REPRODUCTION_PHASE14.md](REPRODUCTION_PHASE14.md).

| Check | Exit | Actual evidence |
| --- | --- | --- |
| Fresh clone and npm ci, final compatible lockfile | 0 | [Clean install](evidence/phase14/clean-npm-ci.txt); no ignored node_modules reused |
| npm test --prefix coach_sim, final working checkout | 0 | 110 passed, 10176.277 ms; [log](evidence/phase14/javascript-tests-final.txt) |
| Fresh-checkout final npm test | 0 | 110 passed; [log](evidence/phase14/clean-javascript-tests.txt) |
| npm run build --prefix coach_sim -- --outDir ../.phase14-build | 0 | 3.15 s; [log](evidence/phase14/build-final.txt); separate [clean build](evidence/phase14/clean-build.txt) also passes |
| EMG Python unittest discovery | 0 | 28 passed, 2.683 s; [log](evidence/phase14/python-tests-final.txt) |
| Clean reference Python tests, separate newly installed target | 0 | 4 passed; [log](evidence/phase14/clean-reference-tests.txt); total Python 32 |
| Initial combined clean Python discovery | 1 | Missing MuJoCo in inference environment; [original failure](evidence/phase14/python-tests.txt). Resolved by separate explicit reference installation, not skipped |
| Fresh conversion and every-row HDF5 verification | 0 | 285326 exact rows, source unchanged; [report](evidence/phase14/conversion.json) |
| Six fresh official inference windows | 0 | Official parity/label perturbation zero, all prior cache bytes identical; [report](evidence/phase14/inference-reproduction.json) |
| Independent FK fixtures | 0 | 188 fixtures, max 8.5265e-14 mm landmark difference; [report](evidence/phase14/fk-parity.json) |
| Fresh NumPy posture fixtures / JS comparison | 0 | 215 windows, 37776 numeric comparisons, max 9.2655e-12; [report](evidence/phase14/posture/posture-parity.json) |
| Corrected independent ablation/protocol verification | 0 | 36 existing result vectors exact; six fresh baseline cache matches; 30 independently reconstructed input hashes; four replay logs exact; [report](evidence/phase14/ablation-parity.json) |
| Playback / legacy sessions browser | 0 | Both sides, 10 HDF5 probes, controls/masks/tab restoration, legacy session/export readiness; [report](evidence/phase14/playback/browser.json) |
| Signal browser | 0 | 480 comparisons; RMS max 3.3857e-12, PSD 3.7303e-14, frequency 1.1369e-13; zero live mismatches; [report](evidence/phase14/signals/signals-browser.json) |
| Band browser | 0 | 1440 numeric comparisons, all 16 selections, 3D picking, legacy 4+1 sensors; [report](evidence/phase14/band/browser.json) |
| Laboratory browser | 0 | Equipment/steps/camera/mobile/dispose-remount; [report](evidence/phase14/laboratory/laboratory-browser.json) |
| Optical/pipeline browser | 0 | Both hands, 19 markers/selectors, 31 trajectory points, invalid rows 28969/24901, seven stages; [report](evidence/phase14/optical/optical-browser.json) |
| Comparison browser | 0 | Six caches, masks/camera/geometry, JSON/CSV, max difference 7.11e-15; [report](evidence/phase14/comparison/comparison-browser.json) |
| Posture browser | 0 | Both hands, default zero vs explicitly relaxed two stationary windows, export/cancel/seek, max difference 1.71e-13; [report](evidence/phase14/posture/posture-browser.json) |
| Protocol/ablation browser | 0 | Both sides, 18 result rows, plans/logs, complete/incomplete, cancellation and bad-report recovery; [report](evidence/phase14/experiments/browser.json) |
| Production runtime/offline/cleanup | 0 | 58.775 actual GL submission frames/s; 12 seeks median 76.032 ms; workers/RAF/canvas return to zero after 3 cycles; blocked remote font; [report](evidence/phase14/runtime/runtime.json) |
| Artifact/import graph/license audit | 0 | 35 build files, no restricted filenames; 19 recorded-path modules, no Rapier; pinned license hashes; [report](evidence/phase14/artifacts.json) |
| npm audit before/after | 1 / 1 | 17 -> 5 findings, critical 1 -> 0, high 11 -> 1; [before](evidence/phase14/npm-audit.json), [after](evidence/phase14/npm-audit-after.json). Remaining findings are not marked passed |

Independent verifier correction: use official 1e-8 near-zero sentinel rather than exact equality, with a new synthetic boundary test. Current real results are unchanged. Empty log directories now fail. Historical optical selector was corrected to target its visible panel title after newer panels reused the CSS class. Source-import harnesses were rerun on dev after their initial preview-route failures; production runtime checks use a dedicated source-independent harness. Temporary UTF-8 selector corruption was repaired before final passing runs. No application graphics/physics source changed.

Performance scope is deliberately narrow: headless Edge, one i9-10900F/RTX3090 workstation, WebGL draw submissions rather than painted FPS, automation-inclusive seeks rather than sensor latency. Post-GC main-page JS heap increased over three disconnect cycles (7.65 -> 8.13 -> 8.52 MB); no long-term zero-leak or whole-process/GPU memory bound is claimed. Screenshots of production playback were inspected. Existing optional fonts require network but replay works with HTTPS blocked.

Raw arrays/weights/geometry remain external, licenses remain component-specific, mini results are descriptive one-user/session validation cases. Final audit acceptance complete; local research workflows ready with documented limits. Remaining dependency/security, distribution and long-duration/multi-browser gates prevent blanket release approval. No further phase is defined; no push, merge or deployment.
