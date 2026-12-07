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
