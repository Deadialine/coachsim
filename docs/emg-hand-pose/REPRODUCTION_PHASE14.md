# Phase 14 reproduction commands

Run PowerShell from the CoachSim checkout root on `docs/emg-hand-pose-lab`. Tested: Windows 11, Node 24.11.0, npm lockfile install, isolated Python 3.12.10, Edge 158.0.4370.61 and Playwright 1.65.2. Use a new external output directory on each rerun; scripts intentionally reject overwriting originals/derived output. Do not use a synchronized folder for participant data.

## Setup and dependencies

The audit used a fresh local clone and `npm ci`; Python EMG dependencies and original archives were reused from the verified Phase 01/10 external installation. New robotics dependencies were installed separately. See DATASET_SCHEMA.md, RECORDING_ADAPTER.md and OFFICIAL_INFERENCE.md for acquisition hashes and licensing. The following explicit paths match the audit; Python must already be installed as documented in Phase 01.

```powershell
$r = "$env:LOCALAPPDATA/CoachSimResearch"
$p = "$r/python312/python.exe"
$u = "$env:TEMP/coachsim-emg2pose-audit"
$g = "$u/emg2pose/UmeTrack/dataset/generic_hand_model.json"
# On a new compatible Python environment (not the separate reference target):
& $p -m pip install torch==2.3.1 --index-url https://download.pytorch.org/whl/cpu
& $p -m pip install -r scripts/requirements-emg-inference.txt
npm ci --prefix coach_sim
npm install --prefix "$r/browser-tools" playwright@1.65.2
# Edge is installed separately; harnesses select its msedge channel.
# If upstream checkout is absent:
git clone https://github.com/facebookresearch/emg2pose.git $u
git -C $u checkout 5f6f62b1a0a08426adffe55900842e75a8adb38c
# Mini only, not full dataset; the existing pinned archive is verified/reused.
& $p scripts/emg_dataset.py acquire --root "$r/emg2pose"
& $p scripts/emg_inference.py --accept-noncommercial --weights "$r/phase10-models" --acquire
```

For the embedded Python distribution used here, scripts importing sibling modules require an explicit scripts path. Use this wrapper for every Python script in the commands below (also works with ordinary Python):

```powershell
function Run-ResearchScript {
  param([string]$Script, [Parameter(ValueFromRemainingArguments=$true)][string[]]$ScriptArgs)
  & $p -c "import sys,runpy;sys.path.insert(0,'scripts');script=sys.argv.pop(1);runpy.run_path(script,run_name='__main__')" $Script @ScriptArgs
  if ($LASTEXITCODE -ne 0) { throw "Research script failed: $Script" }
}
```

Use the wrapper for acquisition too if direct invocation cannot find sibling imports. The actual audit used runpy wrappers rather than changing system Python paths.

## Clean checkout and unit/build checks

```powershell
# From the source checkout; choose a new path if phase14-clean exists.
git clone --local --no-hardlinks --branch docs/emg-hand-pose-lab . "$r/phase14-clean"
# Run these from the audit clone to reproduce the clean app checks:
npm ci --prefix coach_sim
npm test --prefix coach_sim
npm run build --prefix coach_sim -- --outDir ../.phase14-build
& $p -m unittest discover -s scripts -p 'test_emg*.py'
# Keep the legacy reference NumPy separate from EMG/SciPy:
& $p -m pip install --target "$r/phase14-reference-tools" -r scripts/requirements-reference.txt
& $p -c "import sys,runpy;sys.path.insert(0,'scripts');sys.path.insert(0,r'$r/phase14-reference-tools');runpy.run_path('scripts/test_reference_backend.py',run_name='__main__')"
npm audit --prefix coach_sim --json
```

Expected current result: 110 JS tests, 28 EMG Python tests, 4 separate reference tests, successful build. Audit exits 1 with 5 remaining advisories; this is not a green security check. Do not combine reference NumPy 2.5.3 with inference SciPy/NumPy 1.26.4. For clean recreation of the audit's original `4ff7a95` baseline, apply this phase's package/lockfile changes before the final install/checks.

## Fresh real-data reproduction

```powershell
$record = '2022-12-06-1670313600-e3096-cv-emg-pose-train@2-recording-1'
Run-ResearchScript scripts/emg_convert.py --root "$r/emg2pose" --output "$r/phase14-converted" --recording "${record}_left" --recording "${record}_right"
Run-ResearchScript scripts/verify_emg_conversion.py --root "$r/emg2pose" --package "$r/phase14-converted" --report docs/emg-hand-pose/evidence/phase14/conversion.json --probes "$r/phase14-probes.json"
foreach ($model in @('regression_vemg2pose','tracking_vemg2pose','regression_neuropose')) {
  foreach ($side in @('left','right')) {
    Run-ResearchScript scripts/emg_inference.py --accept-noncommercial --weights "$r/phase10-models" --upstream $u --root "$r/emg2pose" --recording "${record}_$side" --model $model --start 0 --output "$r/phase14-predictions/v3-$model-$side" --report "$r/phase14-predictions/$model-$side.json"
  }
}
Run-ResearchScript scripts/emg_posture_reference.py --data "$r/emg2pose" --output "$r/phase14-posture-fixtures"
node scripts/verify-emg-posture.mjs "$r/phase14-converted" "$r/phase14-posture-fixtures" "$r/phase14-posture-exports" docs/emg-hand-pose/evidence/phase14/posture
node scripts/verify-emg-fk.mjs "$r/phase04-reference.json" docs/emg-hand-pose/evidence/phase14/fk-parity.json
```

The FK command uses the independently generated Phase 04 fixture, not newly fabricated expected coordinates. Its regeneration is documented in REFERENCE_KINEMATICS.md. Phase 06 independent signal probes are similarly retained external HDF5/NumPy fixtures. Compare all six fresh prediction binary hashes with Phase 10 reports; timing/config evidence differs from a byte-equal prediction file.

## Interactive and production checks

Start development serving on loopback port 5178 in a separate terminal. Historical numerical browser harnesses intentionally import source modules and cannot run against preview:

```powershell
npm run dev --prefix coach_sim -- --host 127.0.0.1 --port 5178
```

From another terminal with variables above:

```powershell
$t = "$r/browser-tools/node_modules"
$e = 'docs/emg-hand-pose/evidence/phase14'
node scripts/verify-emg-playback-browser.mjs $t "$r/phase14-converted" $g "$r/phase14-probes.json" "$e/playback"
node scripts/verify-emg-signals-browser.mjs $t "$r/phase14-converted" $g "$r/phase06-probes.json" "$e/signals"
# Historical caches retain the timing/provenance expected by this regression oracle;
# fresh cache prediction bytes were independently compared above.
node scripts/verify-emg-comparison-browser.mjs $t "$r/phase14-converted" "$r/phase10-predictions" $g "$e/comparison"
node scripts/verify-emg-posture-browser.mjs $t "$r/phase14-converted" $g "$r/phase14-posture-exports" "$e/posture"
node scripts/verify-emg-band-browser.mjs $t "$r/phase14-converted" $g "$r/phase06-probes.json" "$e/band"
node scripts/verify-emg-laboratory-browser.mjs $t "$e/laboratory"
node scripts/verify-emg-optical-browser.mjs $t "$r/phase14-converted" $g "$e/optical"
node scripts/verify-emg-experiments-browser.mjs $t "$r/phase14-converted" "$r/phase13-ablation/ablation-results.json" "$r/phase14-protocol-exports" "$e/experiments"
Run-ResearchScript scripts/verify_emg_ablation.py --data "$r/emg2pose" --output "$r/phase13-ablation" --caches "$r/phase14-predictions" --logs "$r/phase14-protocol-exports"
```

Phase 13's actual 36-forward report/predictions are reused for this independent verification; regenerate them with SENSOR_ABLATION_VIRTUAL_EXPERIMENTS.md if absent. No new 36-forward run is claimed in Phase 14.

Start the built app separately; the production audit uses no source imports:

```powershell
npm run preview --prefix coach_sim -- --outDir ../.phase14-build --host 127.0.0.1 --port 5179
# Other terminal, no concurrent benchmarks:
node scripts/audit-emg-runtime.mjs $t "$r/phase14-converted" $g "$e/runtime"
node scripts/audit-emg-artifacts.mjs .phase14-build $u "$e/artifacts.json"
git diff --check
```

Stop both local servers after verification. None of these commands pushes, merges or deploys. Full recordings, converted arrays, fixture angles and model binaries stay external. Preserve old evidence rather than overwriting prior phases; output destinations are now optional harness arguments.
