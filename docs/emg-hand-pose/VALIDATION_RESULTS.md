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
