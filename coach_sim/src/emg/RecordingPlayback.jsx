import SensorExperiments from "./SensorExperiments.jsx";
import PostureResearch from "./PostureResearch.jsx";
import PredictionCache from "./PredictionCache.jsx";
import OpticalMarkerPanel from "./OpticalMarkerPanel";
import {
  markerPositions,
  visibilityFor,
  markerTrajectory,
} from "./opticalMarkers.mjs";
import WristbandPanel from "./WristbandPanel";
import SignalPanel from "./SignalPanel";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { RecordingClock } from "./playback.mjs";
import { createRecordedPoseProvider } from "./recordedPose.mjs";
import { readReferenceGeometry } from "./geometryImport.mjs";
import RecordedHandViewport from "./RecordedHandViewport";
import "./playback.css";

export default function RecordingPlayback({ client, manifest, active }) {
  const [predictionCache, setPredictionCache] = useState(null),
    [compare, setCompare] = useState(false);
  const first = manifest.chunks[0].firstTime,
    last = manifest.chunks.at(-1).lastTime;
  const clock = useMemo(() => new RecordingClock(last - first), [manifest]);
  const [geometry, setGeometry] = useState(null),
    [sample, setSample] = useState(null);
  const [state, setState] = useState({ time: 0, playing: false }),
    [speed, setSpeed] = useState(1),
    [loop, setLoop] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [index, setIndex] = useState("0");
  const [signalOptions, setSignalOptions] = useState({
    mode: "raw",
    span: 1,
    rms: 0.1,
    channel: 0,
    isolate: false,
    spectrum: false,
  });
  const [bandVisible, setBandVisible] = useState(true),
    [bandCeiling, setBandCeiling] = useState(10);
  const signalSettings = useRef(signalOptions);
  const generation = useRef(0),
    pending = useRef(null),
    geometryGeneration = useRef(0);
  const provider = useMemo(
    () =>
      geometry
        ? createRecordedPoseProvider(geometry.model, {
            geometryId: geometry.hash,
          })
        : null,
    [geometry],
  );
  const frame = useMemo(
    () =>
      sample && provider
        ? provider.sample(sample.angles, {
            side: manifest.metadata.side,
            valid: !!sample.valid[0],
            sampleIndex: sample.start,
            sourceTimeSec: sample.time[0],
          })
        : null,
    [sample, provider, manifest],
  );
  const comparison = useMemo(() => {
    if (!compare || !predictionCache || !provider) return null;
    const row = sample && predictionCache.at(sample.start);
    return row
      ? provider.prediction(row.angles, {
          side: manifest.metadata.side,
          sampleIndex: row.index,
          sourceTimeSec: row.time,
        })
      : { valid: false, side: manifest.metadata.side };
  }, [compare, predictionCache, provider, sample, manifest]);
  const [markerOptions, setMarkerOptions] = useState({
    visible: false,
    selected: "index-nail",
    simulate: false,
    azimuth: 0,
  });
  const [trajectory, setTrajectory] = useState(null),
    [markerError, setMarkerError] = useState(""),
    [buildingTrajectory, setBuildingTrajectory] = useState(false);
  const trajectoryRequest = useRef(null);
  const positions = useMemo(() => markerPositions(frame), [frame]);
  const visibility = useMemo(
    () =>
      frame?.valid && markerOptions.simulate
        ? visibilityFor(frame, positions, markerOptions.azimuth)
        : null,
    [frame, positions, markerOptions.simulate, markerOptions.azimuth],
  );
  useEffect(() => {
    trajectoryRequest.current?.abort();
    setTrajectory(null);
    setBuildingTrajectory(false);
    setMarkerError("");
    return () => trajectoryRequest.current?.abort();
  }, [sample?.start, markerOptions.selected, provider, active]);
  async function buildTrajectory() {
    setMarkerOptions((current) => ({ ...current, visible: true }));
    trajectoryRequest.current?.abort();
    const control = new AbortController();
    trajectoryRequest.current = control;
    setBuildingTrajectory(true);
    setMarkerError("");
    setTrajectory(null);
    try {
      const rows = await client.call(
        "timeRange",
        {
          start: Math.max(first, sample.time[0] - 0.5),
          end: sample.time[0] + 0.000001,
        },
        control.signal,
      );
      const result = markerTrajectory(
        rows,
        provider,
        manifest.metadata.side,
        markerOptions.selected,
      );
      if (!control.signal.aborted)
        setTrajectory({
          index: sample.start,
          id: markerOptions.selected,
          segments: result,
        });
    } catch (e) {
      if (!control.signal.aborted) setMarkerError(e.message);
    } finally {
      if (!control.signal.aborted) setBuildingTrajectory(false);
    }
  }
  const shownTrajectory =
    frame?.valid &&
    trajectory?.index === sample?.start &&
    trajectory?.id === markerOptions.selected
      ? trajectory.segments
      : null;
  const completedSample = useRef(null);
  completedSample.current = sample;
  const publish = () => setState({ time: clock.time, playing: clock.playing });
  function cancel() {
    generation.current++;
    pending.current?.abort();
    pending.current = null;
  }
  async function read(type, args, align = false) {
    cancel();
    const token = generation.current,
      control = new AbortController();
    pending.current = control;
    setBusy(true);
    setError("");
    if (!clock.playing) setSample(null);
    try {
      const result = await client.call(
        type,
        { ...args, signals: signalSettings.current },
        control.signal,
      );
      if (token !== generation.current) return;
      setSample(result);
      setIndex(String(result.start));
      if (align) clock.seek(result.time[0] - first, performance.now());
      publish();
    } catch (e) {
      if (token === generation.current && e.name !== "AbortError") {
        clock.pause(performance.now());
        setError(e.message);
        setSample(null);
        publish();
      }
    } finally {
      if (token === generation.current) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    read("range", { start: 0, end: 1 });
    return () => {
      cancel();
      geometryGeneration.current++;
    };
  }, [client, manifest]);
  useEffect(() => {
    let raf,
      stopped = false;
    async function tick(now) {
      if (stopped) return;
      if (clock.playing && !pending.current) {
        const time = clock.tick(now);
        publish();
        await read("sampleAt", { time: first + time });
      }
      if (!stopped) raf = requestAnimationFrame(tick);
    }
    if (active) {
      // A retained atomic row needs no asynchronous reload on view return.
      if (completedSample.current) {
        clock.seek(completedSample.current.time[0] - first, performance.now());
        publish();
      } else read("sampleAt", { time: first + clock.time });
      raf = requestAnimationFrame(tick);
    } else {
      clock.pause(performance.now());
      // Preserve the last atomic displayed row when leaving playback.
      // The wall clock may be ahead while a worker request is pending.
      if (completedSample.current)
        clock.seek(completedSample.current.time[0] - first, performance.now());
      cancel();
      setBusy(false);
      publish();
    }
    const visibility = () => {
      if (document.hidden) {
        clock.pause(performance.now());
        publish();
      }
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, clock, client, first]);
  function changeSignals(next) {
    signalSettings.current = next;
    setSignalOptions(next);
    clock.pause(performance.now());
    publish();
    const start = sample?.start;
    if (start !== undefined) read("range", { start, end: start + 1 });
    else read("sampleAt", { time: first + clock.time });
  }
  function seek(time) {
    clock.pause(performance.now());
    clock.seek(time, performance.now());
    publish();
    read("sampleAt", { time: first + clock.time });
  }
  function step(delta) {
    clock.pause(performance.now());
    publish();
    const start = Math.max(
      0,
      Math.min(manifest.samples - 1, (sample?.start ?? Number(index)) + delta),
    );
    read("range", { start, end: start + 1 }, true);
  }
  async function importGeometry(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const token = ++geometryGeneration.current;
    setGeometry(null);
    setError("");
    clock.pause(performance.now());
    publish();
    try {
      const next = await readReferenceGeometry(file);
      if (token === geometryGeneration.current) setGeometry(next);
    } catch (e) {
      if (token === geometryGeneration.current) setError(e.message);
    }
  }
  return (
    <section className="emg-playback" aria-label="Real-data hand playback">
      <div className="emg-playback-view">
        <RecordedHandViewport
          frame={frame}
          comparison={comparison}
          active={active}
          opticalMarkers={{
            visible: markerOptions.visible,
            selected: markerOptions.selected,
            positions,
            visibility,
            trajectory: shownTrajectory,
          }}
          band={{
            values: sample?.signals?.channels.map((c) => c.cursorRms),
            selected: signalOptions.channel,
            visible: bandVisible,
            ceiling: bandCeiling,
            onSelect: (channel) => changeSignals({ ...signalOptions, channel }),
          }}
        />
        <p>
          <strong>Approximate visual hand.</strong> Fixed illustrative global
          placement; wrist and cupping are unobserved, set to zero. No physics,
          smoothing or angle clamp. Display proportions differ from the
          reference model (up to 65.44 mm tip displacement in Phase 04 checks).
        </p>
      </div>
      <div className="emg-playback-controls">
        <h3>Recorded reference playback</h3>
        <label>
          Local reference geometry{" "}
          <input type="file" accept=".json" onChange={importGeometry} />
        </label>
        <p className="muted">
          Select the pinned UmeTrack generic_hand_model.json from your local
          upstream checkout. SHA-256 verified; no download or upload.
          Noncommercial terms apply.
        </p>
        <p>
          {geometry
            ? "Geometry verified · generic, not participant-calibrated"
            : "Geometry required to show the hand."}
        </p>
        <div className="emg-transport">
          <button
            disabled={!geometry || (busy && !state.playing)}
            onClick={() => {
              if (clock.playing) {
                clock.pause(performance.now());
                publish();
              } else {
                clock.play(performance.now());
                publish();
              }
            }}
          >
            {state.playing ? "Pause" : "Play"}
          </button>
          <button disabled={busy || state.playing} onClick={() => step(-1)}>
            Previous sample
          </button>
          <button disabled={busy || state.playing} onClick={() => step(1)}>
            Next sample
          </button>
        </div>
        <label>
          Recording time (seconds)
          <input
            aria-label="Recording time"
            type="range"
            min="0"
            max={clock.duration}
            step="0.0001"
            value={state.time}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </label>
        <p data-testid="playback-time">
          {state.time.toFixed(6)} / {clock.duration.toFixed(6)} s ·{" "}
          {state.playing ? "Playing" : "Paused"}
        </p>
        <div className="emg-transport">
          <label>
            Speed{" "}
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(e) => {
                const v = Number(e.target.value);
                clock.setSpeed(v, performance.now());
                setSpeed(v);
                publish();
              }}
            >
              {[0.25, 0.5, 1, 2, 4].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={loop}
              onChange={(e) => {
                clock.loop = e.target.checked;
                setLoop(e.target.checked);
              }}
            />{" "}
            Loop recording
          </label>
        </div>
        <label>
          Playback sample index{" "}
          <input
            type="number"
            min="0"
            max={manifest.samples - 1}
            step="1"
            value={index}
            onChange={(e) => setIndex(e.target.value)}
          />
        </label>
        <button
          disabled={busy || state.playing}
          onClick={() => {
            const start = Number(index);
            read("range", { start, end: start + 1 }, true);
          }}
        >
          Go to sample
        </button>
        {busy && !state.playing && (
          <p role="status">Reading verified local sample…</p>
        )}
        {error && <p role="alert">{error}</p>}
        {sample && (
          <p
            data-testid="playback-sample"
            data-index={sample.start}
            data-time={sample.time[0]}
            data-valid={sample.valid[0]}
          >
            Sample {sample.start} · source timestamp {sample.time[0]} s ·{" "}
            {sample.valid[0]
              ? "valid reference"
              : "missing reference (IK failure)"}
          </p>
        )}
        <p>
          Time seeks select the first recorded timestamp at or after the cursor.
          No interpolation. Sample steps follow stored row order, including
          invalid rows. Playback pauses when this tab is hidden.
        </p>
        <PredictionCache
          client={client}
          manifest={manifest}
          sample={sample}
          geometry={geometry}
          onCache={setPredictionCache}
          compare={compare}
          onCompare={setCompare}
          onPause={() => {
            clock.pause(performance.now());
            publish();
          }}
        />
        <SensorExperiments
          client={client}
          manifest={manifest}
          sample={sample}
          onPause={() => {
            clock.pause(performance.now());
            publish();
          }}
        />
        <PostureResearch
          client={client}
          onPause={() => {
            clock.pause(performance.now());
            publish();
          }}
          onSeek={(start) => {
            clock.pause(performance.now());
            publish();
            read("range", { start, end: start + 1 }, true);
          }}
        />
        <OpticalMarkerPanel
          frame={frame}
          options={markerOptions}
          onChange={setMarkerOptions}
          positions={positions}
          visibility={visibility}
          trajectory={shownTrajectory}
          building={buildingTrajectory}
          error={markerError}
          onBuild={buildTrajectory}
          invalidCount={manifest.invalidRows}
          playing={state.playing}
          onInvalid={() =>
            read(
              "findInvalid",
              { start: Math.min(manifest.samples, (sample?.start ?? -1) + 1) },
              true,
            )
          }
        />
        <WristbandPanel
          data={sample?.signals}
          side={manifest.metadata.side}
          selected={signalOptions.channel}
          onSelect={(channel) => changeSignals({ ...signalOptions, channel })}
          visible={bandVisible}
          onVisible={setBandVisible}
          ceiling={bandCeiling}
          onCeiling={setBandCeiling}
        />
        <SignalPanel
          data={sample?.signals}
          options={signalOptions}
          first={first}
          onSeek={seek}
          onChange={changeSignals}
        />
        <details>
          <summary>Recording provenance</summary>
          <p>{manifest.metadata.filename}</p>
          <p>
            Participant {manifest.metadata.user} · session{" "}
            {manifest.metadata.session} · stage {manifest.metadata.stage} ·{" "}
            {manifest.metadata.side} · official split {manifest.metadata.split}
          </p>
          <p>Original SHA-256: {manifest.sourceSha256}</p>
          <p>
            {manifest.attribution} · {manifest.license}
          </p>
          {geometry && <p>Geometry SHA-256: {geometry.hash}</p>}
        </details>
      </div>
    </section>
  );
}
