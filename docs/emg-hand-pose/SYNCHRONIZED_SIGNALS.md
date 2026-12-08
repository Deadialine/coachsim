# Synchronized EMG signals — Phase 06

Implemented 2026-12-08 from clean Phase 05 commit 81a5c5d, on docs/emg-hand-pose-lab. Prerequisites 00–05 were verified from committed specifications and evidence. Only Phase 06 is implemented: no wristband/electrode redesign, inference, acquisition reconstruction or Phase 07 work.

## Interface and synchronization

Open EMG Hand Pose Lab (?view=emg), import the local converted folder and select a recording. The existing playback controls drive both the hand and the new 16-channel panel. The hand still requires the pinned local geometry; static signal inspection does not.

The worker returns one atomic result containing the selected source row and its analyzed signal window. The React sample state publishes hand angles, reference validity, waveform cursor and exact source timestamp together. The advancing recording clock is not a second signal clock. The last completed result remains labeled with its own source timestamp during playback IO; a manual seek or failed read clears the prior result. Abort/generation guards reject stale requests. Tab navigation pauses playback and preserves signal controls. Changing a signal control pauses and recomputes the selected row.

Available controls:
- Raw, full-wave rectified and trailing RMS views for all **16 source-indexed channels CH 0–15**.
- Centered time windows of 0.25, 1 or 2 seconds, using original timestamps.
- RMS windows of 50, 100 or 250 ms.
- Selected channel, isolated-channel view and optional frequency analysis.
- Chart-click seeking through the same playback seek function; the existing labeled range input supplies keyboard seeking.

Each channel has its own labeled amplitude scale. The selected channel's exact raw and transformed cursor values are displayed separately. Raw units are **raw-as-released**, not microvolts; channels are not assigned to muscles or the legacy four-channel sensors. Invalid IK hides the hand but does not discard recorded EMG.

## Numerical definitions

Raw values are preserved float32 source values, converted to JavaScript numbers for analysis. Rectification is abs(x). RMS at timestamp t is sqrt(sum(x²)/N) over stored rows with timestamps in [t-window, t], including the current row. It is sample-weighted, not time-weighted. At recording start the available partial window is used. A timestamp gap >2 ms restarts the window; red bands identify gaps. The 2 ms threshold is an explicit engineering display choice, not a physiological quality standard.

Each channel is reduced to at most 160 time bins. A vertical bar preserves the minimum and maximum of all full-resolution transformed samples in that bin, located at the midpoint of its first/last timestamps. It is an envelope, not a connected/interpolated waveform or an exact peak-time measurement. Empty margins contain no invented data. All cursor values and spectral calculations use full-resolution samples, never the display bins.

Optional spectral analysis uses the selected channel's last 256 stored samples ending at the shared cursor, mean subtraction, a periodic Hann window, and a one-sided periodogram. The density is abs(DFT(x*w))²/(fs*sum(w²)), doubled except DC and Nyquist. Sampling rate is 255/(lastTime-firstTime). Units are raw-unit²/Hz. Frequency resolution is fs/256 (about 7.81 Hz here); this is a short-window exploratory spectrum, not a fatigue/classification result.

The calculation requires 256 samples and spacing deviations no greater than 1% relative to the mean interval. Otherwise it reports unavailable, with no implicit resampling. This gate is an engineering approximation for nearly uniform samples, not proof of perfect uniform acquisition. Definitions were checked against the [SciPy periodogram documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.periodogram.html), accessed 2026-12-08. Numerical validation independently uses NumPy rfft with the same explicitly specified window, not a claim that SciPy was executed.

## Implementation and memory bounds

- signals.mjs: validated options, bounded timestamp window read, trailing statistics, min/max bins and conditional periodogram.
- import.worker.mjs: optional analysis attached before publishing the source row; timing and cache-size evidence.
- SignalPanel.jsx: source-indexed SVG traces, scales, cursor, controls and selected-channel spectrum.
- RecordingPlayback.jsx: same state/clock and cancellation path; no changes to reference FK, graphics assets, solver, legacy schema or coaching logic.

The signal read has a hard 32,768-row cap and fails explicitly before allocating a larger range. The adapter's two 8,192-row cache limit is unchanged. The read arrays total at most 32,768*153 = 5,013,504 bytes, excluding object/runtime overhead. Display envelopes are bounded to 16*160 bins, spectral output to 129 bins; gaps are bounded by input row count. Source padding supplies preceding RMS/spectral context but is excluded from plotted time bins. No whole-recording signal arrays or restricted assets enter the public application bundle.

## Actual evidence

The same two official mini recordings from Phase 05 (142,674 left and 142,652 right rows) were exercised; neither original changed. Ten HDF5 probes cover start, chunk boundary, middle and end. Three RMS widths across all 16 channels give **480 channel comparisons**. Raw cursor values match exactly. Maximum absolute differences from independent NumPy:
- RMS: 3.3857361358968774e-12 raw units.
- PSD: 3.730349362740526e-14 raw-unit²/Hz.
- Frequency: 1.1368683772161603e-13 Hz.

The absolute tolerance of 1e-8 is a numerical roundoff allowance for this fixture set, not physiological accuracy. Synthetic unit tests separately check impulses retained by min/max, RMS gap resets, known sine frequency/integrated power and memory rejection. Synthetic fixtures are test-only.

[Browser numerical/performance report](evidence/phase06/signals-browser.json), [run output](evidence/phase06/signals-run.txt), [left all-channel view](evidence/phase06/left-all-channels.png), [right all-channel view](evidence/phase06/right-all-channels.png), [selected left spectrum](evidence/phase06/left-signals.png), [selected right spectrum](evidence/phase06/right-signals.png).

Measured in headless Edge 158.0.4370.61, Windows x64, Intel i9-10900F (20 logical CPUs):
- 40 worker requests (2-second window, 250 ms RMS and spectrum): mean **7.6025 ms**, p95 **12.4 ms**, max **15.9 ms**. This is observed request completion, not end-to-end painted-frame latency or a cold-start benchmark.
- A 2000.4 ms live check observed 120 animation callbacks, 83 distinct published source samples, zero hand/signal cursor mismatches and a 22.9 ms p95 callback gap. Callback cadence is not a GPU FPS or dropped-acquisition-frame guarantee.
- Maximum observed window arrays **688,653 bytes** and worker cached bytes **2,506,752**; both within enforced bounds.
- Main-page JS heap at the end **36,773,776 bytes**. This is a CDP snapshot, not worker/GPU/whole-browser memory or a peak-memory measurement.

Functional checks cover all 16 channel selections, raw/rectified/RMS controls, time span, isolation, frequency availability, arbitrary seek, chart click, keyboard slider, invalid IK, live playback and tab retention. Existing playback/legacy-session regression and Data Logs importer regression also pass. No page errors or non-GET requests occurred in the signal test. Existing static font requests remain; no participant data upload.

## Reproduction and limits

Use the existing isolated Python 3.12.10 environment and external original/converted data:

    python scripts/emg_signal_reference.py --root <external-emg2pose-root> --converted <external-converted-folder> --output <external-phase06-probes.json>
    node scripts/verify-emg-signals-browser.mjs <external-playwright-node_modules> <converted-folder> <pinned-geometry.json> <external-phase06-probes.json>

Run local Vite on loopback port 5178 for browser acceptance. The fixture generator rejects repository/synced output locations through the existing external_root guard. Raw probes remain outside Git. Existing playback audit now accepts an optional fifth evidence directory to preserve historical evidence on regression reruns.

Only two recordings on one machine/browser were measured. Physical EMG scaling, signal quality/fatigue interpretation, generalization, exact global hand posture and calibrated visual geometry remain unresolved. The previously measured 65.44 mm maximum display-tip discrepancy remains visible. No model/clinical accuracy, full benchmark, universal performance guarantee or new redistribution permission is established.

Phase 06 acceptance complete. Ready for Phase 07 when requested, with these limits retained. No merge, push, deployment or Phase 07 implementation.
