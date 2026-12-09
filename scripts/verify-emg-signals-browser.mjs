import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const [toolsRoot, folder, geometry, fixturePath, evidenceRoot] = process.argv.slice(2);
const out = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase06";
await fs.mkdir(out,{recursive:true});
const fixtures = JSON.parse(await fs.readFile(fixturePath, "utf8"));
const { chromium } = await import(
  pathToFileURL(path.join(toolsRoot, "playwright/index.mjs"))
);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1500, height: 1100 },
    }),
    errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) =>
    requests.push({ url: r.url(), method: r.method() }),
  );
  await page.goto("http://127.0.0.1:5178/?view=emg");
  const panel = page.getByRole("region", {
    name: "EMG Hand Pose · Local recordings",
  });
  await panel
    .getByLabel("Choose converted folder")
    .evaluate((el) =>
      el.addEventListener(
        "change",
        () => (window.signalFiles = Array.from(el.files)),
        { capture: true },
      ),
    );
  await panel.getByLabel("Choose converted folder").setInputFiles(folder);
  await panel.getByRole("button", { name: "Open playback" }).first().waitFor();
  const numeric = await page.evaluate(async (fixtures) => {
    const { createImportClient } = await import("/src/emg/importClient.mjs");
    const c = createImportClient();
    await c.call("import", { files: window.signalFiles });
    let maxRms = 0,
      maxPsd = 0,
      maxFrequency = 0,
      maxBuffer = 0,
      maxCache = 0,
      checks = 0;
    const timing = [];
    try {
      for (const r of fixtures) {
        const m = await c.call("open", { id: r.id });
        for (const p of r.probes) {
          for (const width of [0.05, 0.1, 0.25]) {
            const s = await c.call("range", {
              start: p.index,
              end: p.index + 1,
              signals: {
                mode: "rms",
                span: 2,
                rms: width,
                channel: 3,
                spectrum: true,
              },
            });
            if (
              s.signals.cursorTime !== p.time ||
              s.signals.cursorIndex !== p.index
            )
              throw Error("Cursor mismatch");
            for (let ch = 0; ch < 16; ch++) {
              const a = s.signals.channels[ch];
              if (a.cursorRaw !== p.raw[ch]) throw Error("Raw HDF5 mismatch");
              maxRms = Math.max(
                maxRms,
                Math.abs(a.cursorValue - p.rms[String(width)][ch]),
              );
              if (a.envelope.length > 160) throw Error("Unbounded decimation");
            }
            if (p.spectrum) {
              if (!s.signals.spectrum.available)
                throw Error("Expected actual near-uniform spectrum");
              s.signals.spectrum.power.forEach(
                (v, i) =>
                  (maxPsd = Math.max(
                    maxPsd,
                    Math.abs(v - p.spectrum.power[i]),
                  )),
              );
              s.signals.spectrum.frequency.forEach(
                (v, i) =>
                  (maxFrequency = Math.max(
                    maxFrequency,
                    Math.abs(v - p.spectrum.frequency[i]),
                  )),
              );
            }
            maxBuffer = Math.max(maxBuffer, s.signals.sourceBytes);
            maxCache = Math.max(maxCache, s.signals.cachedBytes);
            checks++;
          }
        }
        for (let i = 0; i < 20; i++) {
          const t = performance.now();
          const s = await c.call("sampleAt", {
            time: m.chunks[0].firstTime + 1 + i * 0.173,
            signals: {
              mode: "rms",
              span: 2,
              rms: 0.25,
              channel: 3,
              spectrum: true,
            },
          });
          timing.push(performance.now() - t);
          maxBuffer = Math.max(maxBuffer, s.signals.sourceBytes);
          maxCache = Math.max(maxCache, s.signals.cachedBytes);
        }
      }
    } finally {
      c.dispose();
    }
    if (maxRms > 1e-8 || maxPsd > 1e-8 || maxFrequency > 1e-8)
      throw Error(
        "Numerical tolerance failed " +
          JSON.stringify({ maxRms, maxPsd, maxFrequency }),
      );
    if (maxBuffer > 32768 * 153 || maxCache > 2 * 8192 * 153)
      throw Error("Buffer bounds failed");
    const sorted = timing.toSorted((a, b) => a - b);
    return {
      checks,
      channelsCompared: checks * 16,
      maxRms,
      maxPsd,
      maxFrequency,
      maxBuffer,
      maxCache,
      requestCount: timing.length,
      latencyMs: {
        mean: timing.reduce((a, b) => a + b, 0) / timing.length,
        p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
        max: sorted.at(-1),
      },
      tolerance: 1e-8,
    };
  }, fixtures);
  const play = panel.getByRole("region", { name: "Real-data hand playback" }),
    signals = play.getByRole("region", { name: "Synchronized EMG signals" });
  async function aligned() {
    await page.waitForFunction(() => {
      const a = document.querySelector('[data-testid="playback-sample"]'),
        b = document.querySelector('[data-testid="signal-cursor"]');
      return (
        a &&
        b &&
        a.dataset.index === b.dataset.index &&
        a.dataset.time === b.dataset.time
      );
    });
  }
  async function go(i) {
    await play.getByLabel("Playback sample index").fill(String(i));
    await play
      .getByRole("button", { name: "Go to sample", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      i,
    );
    await aligned();
  }
  for (const f of fixtures) {
    await panel
      .getByLabel("Side", { exact: true })
      .selectOption(f.id.endsWith("_left") ? "left" : "right");
    await panel.getByRole("button", { name: "Open playback" }).first().click();
    await aligned();
    await play.getByLabel("Local reference geometry").setInputFiles(geometry);
    await play
      .getByText("Geometry verified · generic, not participant-calibrated", {
        exact: true,
      })
      .waitFor();
    for (const p of f.probes) {
      await go(p.index);
      assert.equal(
        Number(
          await signals.getByTestId("signal-value").getAttribute("data-raw"),
        ),
        p.raw[0],
      );
    }
    await go(8192);
    for (let ch = 0; ch < 16; ch++) {
      await signals.getByLabel("Selected channel").selectOption(String(ch));
      await aligned();
      assert.equal(
        Number(
          await signals.getByTestId("signal-value").getAttribute("data-raw"),
        ),
        f.probes[2].raw[ch],
      );
    }
    await signals.getByLabel("Selected channel").selectOption("3");
    await aligned();
    await signals.getByLabel("Signal view").selectOption("rectified");
    await aligned();
    assert.equal(
      Number(
        await signals.getByTestId("signal-value").getAttribute("data-value"),
      ),
      Math.abs(f.probes[2].raw[3]),
    );
    await signals.getByLabel("Signal view").selectOption("rms");
    await signals.getByLabel("RMS window").selectOption("0.25");
    await aligned();
    assert.ok(
      Math.abs(
        Number(
          await signals.getByTestId("signal-value").getAttribute("data-value"),
        ) - f.probes[2].rms["0.25"][3],
      ) < 1e-8,
    );
    await signals.getByLabel("Time span").selectOption("2");
    await aligned();
    assert.equal(await signals.locator("g[data-channel]").count(), 16);
    await signals.getByLabel("Isolate channel").check();
    await aligned();
    assert.equal(await signals.locator("g[data-channel]").count(), 1);
    await signals.getByLabel("Frequency analysis").check();
    await aligned();
    await signals
      .getByRole("img", { name: "Selected channel power spectral density" })
      .waitFor();
    await signals.screenshot({
      path: path.join(
        out,
        f.id.endsWith("_left") ? "left-signals.png" : "right-signals.png",
      ),
    });
    await signals.getByLabel("Isolate channel").uncheck();
    await aligned();
    await signals.getByLabel("Signal view").selectOption("raw");
    await signals.getByLabel("Time span").selectOption("0.25");
    await aligned();
    await signals.screenshot({
      path: path.join(
        out,
        f.id.endsWith("_left")
          ? "left-all-channels.png"
          : "right-all-channels.png",
      ),
    });
    const chart = signals.getByRole("img", {
      name: "Sixteen-channel EMG time window",
    });
    const box = await chart.boundingBox();
    await chart.click({
      position: { x: (box.width * (60 + 0.75 * 720)) / 820, y: 20 },
    });
    await aligned();
    const sought = Number(
      await play.getByTestId("playback-sample").getAttribute("data-time"),
    );
    assert.ok(Math.abs(sought - (f.probes[2].time + 0.0625)) < 0.002);
    await play.getByLabel("Recording time", { exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    await aligned();
    await go(0);
    await signals.getByText(/Spectrum unavailable/).waitFor();
    assert.equal(
      await play.getByTestId("playback-sample").getAttribute("data-valid"),
      "0",
    );
    assert.equal(await signals.locator("g[data-channel]").count(), 16);
  }
  await go(8192);
  await play.getByRole("button", { name: "Play", exact: true }).click();
  const live = await page.evaluate(async () => {
    const begin = performance.now(),
      times = [],
      indices = new Set();
    let mismatch = 0;
    while (performance.now() - begin < 2000) {
      await new Promise(requestAnimationFrame);
      times.push(performance.now());
      const a = document.querySelector('[data-testid="playback-sample"]'),
        b = document.querySelector('[data-testid="signal-cursor"]');
      if (a && b) {
        if (
          a.dataset.index !== b.dataset.index ||
          a.dataset.time !== b.dataset.time
        )
          mismatch++;
        indices.add(a.dataset.index);
      }
    }
    const gaps = times
      .slice(1)
      .map((v, i) => v - times[i])
      .sort((a, b) => a - b);
    return {
      observedMs: performance.now() - begin,
      rafCallbacks: times.length,
      distinctPublishedSamples: indices.size,
      mismatch,
      rafGapP95Ms: gaps[Math.ceil(gaps.length * 0.95) - 1],
    };
  });
  await play.getByRole("button", { name: "Pause", exact: true }).click();
  assert.equal(live.mismatch, 0);
  assert.ok(live.distinctPublishedSamples > 1);
  await page.getByRole("tab", { name: "Signals", exact: true }).click();
  await page
    .getByRole("tab", { name: "EMG Hand Pose Lab", exact: true })
    .click();
  await aligned();
  assert.equal(await signals.getByLabel("Time span").inputValue(), "0.25");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const metrics = await cdp.send("Performance.getMetrics");
  const heap = metrics.metrics.find((m) => m.name === "JSHeapUsedSize")?.value;
  assert.equal(errors.length, 0);
  assert.equal(requests.filter((r) => r.method !== "GET").length, 0);
  const report = {
    browser: browser.version(),
    machine: {
      platform: os.platform(),
      arch: os.arch(),
      cpu: os.cpus()[0].model,
      logicalCpus: os.cpus().length,
    },
    numeric,
    live,
    mainPageJsHeapUsedBytes: heap,
    heapScope:
      "CDP main page JS heap at end, not worker/GPU/whole-browser peak memory",
    pageErrors: errors,
    nonGetRequests: 0,
    checks: [
      "all 16 raw channel identities",
      "HDF5/NumPy trailing RMS and PSD",
      "arbitrary seek and invalid IK synchronization",
      "raw/rectified/RMS controls",
      "three RMS widths in worker",
      "span controls",
      "channel selection and isolation",
      "frequency analysis and missing-window indication",
      "chart click seek and keyboard slider",
      "live atomic hand/signal publication",
      "tab settings preservation",
    ],
  };
  await fs.writeFile(
    path.join(out, "signals-browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
