import React from "react";
export default function SignalPanel({
  data,
  options,
  onChange,
  first,
  onSeek,
}) {
  const set = (key, value) => onChange({ ...options, [key]: value });
  const selected = data?.channels[options.channel],
    rows = data ? (options.isolate ? [selected] : data.channels) : [];
  const x = (t) => 60 + ((t - data.from) / (data.to - data.from)) * 720;
  const height = rows.length * 40 + 30;
  return (
    <section className="emg-signals" aria-label="Synchronized EMG signals">
      <h3>16-channel recorded EMG</h3>
      <div className="emg-transport">
        <label>
          Signal view{" "}
          <select
            value={options.mode}
            onChange={(e) => set("mode", e.target.value)}
          >
            <option value="raw">Raw</option>
            <option value="rectified">Rectified</option>
            <option value="rms">RMS</option>
          </select>
        </label>
        <label>
          Time span{" "}
          <select
            value={options.span}
            onChange={(e) => set("span", Number(e.target.value))}
          >
            {[0.25, 1, 2].map((v) => (
              <option key={v} value={v}>
                {v} s
              </option>
            ))}
          </select>
        </label>
        <label>
          RMS window{" "}
          <select
            value={options.rms}
            onChange={(e) => set("rms", Number(e.target.value))}
          >
            {[0.05, 0.1, 0.25].map((v) => (
              <option key={v} value={v}>
                {v * 1000} ms
              </option>
            ))}
          </select>
        </label>
        <label>
          Selected channel{" "}
          <select
            value={options.channel}
            onChange={(e) => set("channel", Number(e.target.value))}
          >
            {Array.from({ length: 16 }, (_, i) => (
              <option key={i} value={i}>
                CH {i} (source index)
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.isolate}
            onChange={(e) => set("isolate", e.target.checked)}
          />{" "}
          Isolate channel
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.spectrum}
            onChange={(e) => set("spectrum", e.target.checked)}
          />{" "}
          Frequency analysis
        </label>
      </div>
      <p>
        Raw-as-released amplitude units; no microvolt calibration or muscle
        assignment. Each channel is autoscaled independently. Bars preserve each
        time bin’s min/max; they are not interpolated samples.
      </p>
      {!data ? (
        <p role="status">No synchronized signal frame loaded.</p>
      ) : (
        <>
          <p
            data-testid="signal-cursor"
            data-index={data.cursorIndex}
            data-time={data.cursorTime}
          >
            Shared source cursor: sample {data.cursorIndex} · {data.cursorTime}{" "}
            s. Hand and signals use this same row; missing IK does not
            invalidate EMG.
          </p>
          <svg
            role="img"
            aria-label="Sixteen-channel EMG time window"
            viewBox={"0 0 820 " + height}
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const u = (((e.clientX - box.left) / box.width) * 820 - 60) / 720;
              if (u >= 0 && u <= 1)
                onSeek(data.from + u * (data.to - data.from) - first);
            }}
          >
            {rows.map((r, i) => {
              const top = i * 40 + 3,
                range = r.max - r.min || 1,
                y = (v) => top + 30 - ((v - r.min) / range) * 26;
              return (
                <g key={r.channel} data-channel={r.channel}>
                  <rect
                    x="60"
                    y={top}
                    width="720"
                    height="34"
                    fill={r.channel === options.channel ? "#e4f3f2" : "#f3f6fa"}
                  />
                  <text x="0" y={top + 16} fontSize="16">
                    CH {r.channel}
                  </text>
                  <path
                    d={r.envelope
                      .map(
                        (b) =>
                          "M" +
                          x((b[0] + b[3]) / 2).toFixed(2) +
                          "," +
                          y(b[1]).toFixed(2) +
                          "V" +
                          (y(b[2]) === y(b[1])
                            ? y(b[2]) - 0.6
                            : y(b[2])
                          ).toFixed(2),
                      )
                      .join(" ")}
                    fill="none"
                    stroke="#167a79"
                    strokeWidth="1.4"
                  />
                  <text x="784" y={top + 12} fontSize="12">
                    {r.max.toPrecision(2)}
                  </text>
                  <text x="784" y={top + 31} fontSize="12">
                    {r.min.toPrecision(2)}
                  </text>
                </g>
              );
            })}
            {data.gaps.map((g, i) => (
              <rect
                key={i}
                x={x(g[0])}
                y="0"
                width={Math.max(1, x(g[1]) - x(g[0]))}
                height={height - 30}
                fill="#b94b47"
                opacity=".2"
              />
            ))}
            <path
              d={"M" + x(data.cursorTime) + ",0V" + (height - 30)}
              stroke="#9c3d5d"
              strokeWidth="2"
            />
            <text x="60" y={height - 8} fontSize="16">
              {(data.from - first).toFixed(3)} s
            </text>
            <text x="700" y={height - 8} fontSize="16">
              {(data.to - first).toFixed(3)} s
            </text>
          </svg>
          <p
            data-testid="signal-value"
            data-channel={selected.channel}
            data-raw={selected.cursorRaw}
            data-value={selected.cursorValue}
          >
            CH {selected.channel}: raw {selected.cursorRaw.toPrecision(7)} ·{" "}
            {options.mode} {selected.cursorValue.toPrecision(7)} at cursor.
          </p>
          <p className="muted">
            Click a chart time to seek, or use the keyboard-accessible recording
            slider. RMS is sample-weighted over the trailing selected time
            interval; shortened at recording start and restarted after gaps
            &gt;2 ms (red). Empty margins contain no data.
          </p>
          {options.spectrum &&
            (data.spectrum?.available ? (
              <div>
                <p>
                  CH {options.channel} · 256-sample periodic Hann periodogram,
                  mean removed, one-sided raw-unit²/Hz. Effective rate{" "}
                  {data.spectrum.fs.toFixed(2)} Hz; spacing deviation{" "}
                  {(data.spectrum.jitter * 100).toFixed(3)}%. Ends at shared
                  cursor; no resampling.
                </p>
                <svg
                  viewBox="0 0 820 150"
                  role="img"
                  aria-label="Selected channel power spectral density"
                >
                  <text x="60" y="10" fontSize="12">
                    {Math.max(...data.spectrum.power).toPrecision(3)}{" "}
                    raw-unit²/Hz (top)
                  </text>
                  <text x="35" y="120" fontSize="12">
                    0
                  </text>
                  <polyline
                    fill="none"
                    stroke="#9c3d5d"
                    points={data.spectrum.power
                      .map(
                        (v, i) =>
                          60 +
                          (i / 128) * 720 +
                          "," +
                          (120 -
                            (v / (Math.max(...data.spectrum.power) || 1)) *
                              110),
                      )
                      .join(" ")}
                  />
                  <text x="60" y="145">
                    0 Hz
                  </text>
                  <text x="650" y="145">
                    {(data.spectrum.fs / 2).toFixed(1)} Hz
                  </text>
                </svg>
              </div>
            ) : (
              <p role="status">Spectrum unavailable: {data.spectrum?.reason}</p>
            ))}
        </>
      )}
    </section>
  );
}
