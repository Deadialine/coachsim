import ExperimentalLaboratory from "./ExperimentalLaboratory";
import RecordingPlayback from "./RecordingPlayback";
import React, { useEffect, useRef, useState } from "react";
import { createImportClient } from "./importClient.mjs";

export default function LocalRecordingImport({
  playback = false,
  active = true,
}) {
  const [laboratory, setLaboratory] = useState(false);
  const client = useRef(null),
    generation = useRef(0),
    request = useRef(null);
  const [library, setLibrary] = useState(null),
    [rows, setRows] = useState([]),
    [matches, setMatches] = useState(0);
  const [availability, setAvailability] = useState("available"),
    [side, setSide] = useState("all"),
    [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null),
    [sample, setSample] = useState(null),
    [index, setIndex] = useState("0");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      generation.current++;
      request.current?.abort();
      client.current?.dispose();
    },
    [],
  );
  useEffect(() => {
    if (!library || !client.current) return;
    const controller = new AbortController();
    client.current
      .call("filter", { availability, side, query }, controller.signal)
      .then((r) => {
        setRows(r.rows);
        setMatches(r.count);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => controller.abort();
  }, [library, availability, side, query]);
  function disconnect() {
    generation.current++;
    request.current?.abort();
    client.current?.dispose();
    client.current = null;
    setLibrary(null);
    setRows([]);
    setSelected(null);
    setSample(null);
    setError("");
    setBusy(false);
  }
  async function perform(fn) {
    const token = ++generation.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      await fn(controller.signal, () => token === generation.current);
    } catch (e) {
      if (token === generation.current && e.name !== "AbortError")
        setError(e.message);
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  function importFiles(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (!files.length) return;
    disconnect();
    client.current = createImportClient();
    perform(async (signal, current) => {
      const r = await client.current.call("import", { files }, signal);
      if (current()) setLibrary(r);
    });
  }
  function open(id) {
    setSelected(null);
    setSample(null);
    perform(async (signal, current) => {
      const manifest = await client.current.call("open", { id }, signal);
      if (current()) {
        setSelected(manifest);
        setIndex("0");
      }
    });
  }
  function inspect() {
    setSample(null);
    perform(async (signal, current) => {
      const start = Number(index);
      const r = await client.current.call(
        "range",
        { start, end: start + 1 },
        signal,
      );
      if (current()) setSample(r);
    });
  }
  return (
    <section
      className="panel"
      aria-labelledby={playback ? "emg-lab-import-title" : "emg-import-title"}
    >
      {playback && (
        <div role="group" aria-label="Laboratory view">
          <button
            aria-pressed={!laboratory}
            onClick={() => setLaboratory(false)}
          >
            Recorded playback
          </button>{" "}
          <button aria-pressed={laboratory} onClick={() => setLaboratory(true)}>
            Acquisition reconstruction
          </button>
        </div>
      )}
      {playback && laboratory && <ExperimentalLaboratory active={active} />}
      <div hidden={playback && laboratory}>
        <div className="section-title">
          <h2 id={playback ? "emg-lab-import-title" : "emg-import-title"}>
            EMG Hand Pose · Local recordings
          </h2>
          <button onClick={disconnect} disabled={!client.current}>
            Disconnect
          </button>
        </div>
        <p>
          Import an offline-converted emg2pose folder. Files stay on this
          computer; nothing is uploaded. This inspector is separate from the
          four-channel coaching session.
        </p>
        <label>
          Choose converted folder{" "}
          <input
            type="file"
            webkitdirectory=""
            multiple
            onChange={importFiles}
            disabled={busy}
          />
        </label>
        <p className="muted">
          Create the folder with scripts/emg_convert.py. Include catalog.json
          and the recording’s .pose.json and .pose.bin files. Use the EMG Hand
          Pose Lab tab for playback.
        </p>
        {busy && <p role="status">Reading local recording…</p>}
        {error && <p role="alert">{error}</p>}
        {library && (
          <>
            <p>
              {library.available} available ·{" "}
              {library.count - library.available} metadata-only
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <label>
                Availability{" "}
                <select
                  aria-label="Availability"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  <option value="available">Available locally</option>
                  <option value="metadata-only">Metadata only</option>
                  <option value="all">All catalog entries</option>
                </select>
              </label>
              <label>
                Side{" "}
                <select
                  aria-label="Side"
                  value={side}
                  onChange={(e) => setSide(e.target.value)}
                >
                  <option value="all">Both hands</option>
                  <option>left</option>
                  <option>right</option>
                </select>
              </label>
              <label>
                Find recording{" "}
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Participant, stage, session or split"
                />
              </label>
            </div>
            <p className="muted">
              {matches} matches · showing up to 100. Split is the official
              catalog split, not the example training split.
            </p>
            <div style={{ maxHeight: 260, overflow: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Stage / participant</th>
                    <th>Side / split</th>
                    <th>Local status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.filename}>
                      <td title={r.filename}>
                        {r.stage}
                        <br />
                        <small>{r.user}</small>
                      </td>
                      <td>
                        {r.side} / {r.split}
                      </td>
                      <td>
                        {r.available ? (
                          <button
                            disabled={busy}
                            onClick={() => open(r.filename)}
                          >
                            {playback ? "Open playback" : "Inspect recording"}
                          </button>
                        ) : (
                          "Metadata only — convert this recording first"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {selected && playback && (
          <RecordingPlayback
            key={selected.metadata.filename}
            manifest={selected}
            client={client.current}
            active={active && !laboratory}
          />
        )}
        {selected && !playback && (
          <div>
            <h3>
              {selected.metadata.stage} · {selected.metadata.side}
            </h3>
            <p style={{ overflowWrap: "anywhere" }}>
              {selected.metadata.filename}
            </p>
            <p>
              {selected.samples.toLocaleString()} samples ·{" "}
              {selected.invalidRows.toLocaleString()} invalid reference rows ·
              16 EMG channels · 20 angles
            </p>
            <label>
              Sample index{" "}
              <input
                type="number"
                min="0"
                max={selected.samples - 1}
                step="1"
                value={index}
                onChange={(e) => setIndex(e.target.value)}
              />
            </label>{" "}
            <button disabled={busy} onClick={inspect}>
              Read sample
            </button>
            {sample && (
              <>
                <p>
                  Source time: {sample.time[0]} s · Reference:{" "}
                  {sample.valid[0] ? "valid" : "missing (IK failure)"} · No
                  interpolation or physics applied.
                </p>
                <details>
                  <summary>Source values and provenance</summary>
                  <p>
                    EMG (raw-as-released): {Array.from(sample.emg).join(", ")}
                  </p>
                  <p>
                    Angles (radians; invalid rows retained):{" "}
                    {Array.from(sample.angles).join(", ")}
                  </p>
                  <p style={{ overflowWrap: "anywhere" }}>
                    Original SHA-256: {selected.sourceSha256}
                  </p>
                  <p>
                    {selected.attribution} · {selected.license}
                  </p>
                </details>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
