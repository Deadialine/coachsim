// Explicit local acceptance harness. No participant files are served or committed.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const [toolsRoot, folder, geometry, probeFile, evidenceRoot] =
  process.argv.slice(2);
const out = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase05";
await fs.mkdir(out, { recursive: true });
const { chromium } = await import(
  pathToFileURL(path.join(toolsRoot, "playwright/index.mjs"))
);
const probes = JSON.parse(await fs.readFile(probeFile, "utf8"));
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 1100 },
  });
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) =>
    requests.push({ url: r.url(), method: r.method() }),
  );
  await page.goto("http://127.0.0.1:5178/?view=overview");
  await page
    .getByLabel("Participant ID", { exact: true })
    .fill("PLAYBACK-REGRESSION");
  await page.getByLabel("Session ID", { exact: true }).fill("P05-LEGACY");
  await page
    .getByRole("button", { name: "Start simulation", exact: true })
    .click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  const legacySummary = await page
    .locator(".session-drawer summary")
    .textContent();
  await page
    .getByRole("tab", { name: "EMG Hand Pose Lab", exact: true })
    .click();
  assert.ok(page.url().endsWith("?view=emg"));
  const panel = page.getByRole("region", {
    name: "EMG Hand Pose · Local recordings",
  });
  await panel.getByLabel("Choose converted folder").evaluate((el) =>
    el.addEventListener(
      "change",
      () => {
        window.acceptanceFiles = Array.from(el.files);
      },
      { capture: true },
    ),
  );
  await panel.getByLabel("Choose converted folder").setInputFiles(folder);
  await panel.getByRole("button", { name: "Open playback" }).first().waitFor();
  const actual = await page.evaluate(async (probes) => {
    const { openLibrary } = await import("/src/emg/recording.mjs");
    const library = await openLibrary(window.acceptanceFiles);
    const result = [];
    for (const id of [...new Set(probes.map((p) => p.id))]) {
      const a = await library.open(id);
      const checks = [];
      for (const p of probes.filter((p) => p.id === id)) {
        const r = await a.readRange(p.index, p.index + 1);
        if (
          r.time[0] !== p.time ||
          r.valid[0] !== p.valid ||
          Array.from(r.angles).some((v, i) => v !== p.angles[i])
        )
          throw Error("Original HDF5 probe mismatch");
        checks.push({ index: p.index, time: p.time, valid: p.valid });
      }
      let invalid = null,
        valid = null;
      for (
        let start = 0;
        start < a.manifest.samples && (invalid === null || valid === null);
        start += 8192
      ) {
        const r = await a.readRange(
          start,
          Math.min(start + 8192, a.manifest.samples),
        );
        for (let i = 0; i < r.count; i++) {
          if (r.valid[i] && valid === null) valid = start + i;
          if (!r.valid[i] && invalid === null) invalid = start + i;
        }
      }
      result.push({
        id,
        side: a.manifest.metadata.side,
        checks,
        invalid,
        valid,
        samples: a.manifest.samples,
        first: a.manifest.chunks[0].firstTime,
        last: a.manifest.chunks.at(-1).lastTime,
      });
      a.dispose();
    }
    library.dispose();
    return result;
  }, probes);
  const playback = panel.getByRole("region", {
    name: "Real-data hand playback",
  });
  const marker = playback.getByTestId("playback-sample");
  let currentFirst;
  async function go(index) {
    await playback.getByLabel("Playback sample index").fill(String(index));
    await playback
      .getByRole("button", { name: "Go to sample", exact: true })
      .click();
    await page.waitForFunction(
      (index) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(index),
      index,
    );
    await page.waitForFunction((first) => {
      const s = document.querySelector(' [data-testid="playback-sample"]');
      const t = document.querySelector(' [data-testid="playback-time"]');
      return (
        s &&
        t &&
        Math.abs(
          Number(t.textContent.split(" / ")[0]) -
            (Number(s.dataset.time) - first),
        ) < 0.000001
      );
    }, currentFirst);
  }
  const screenshots = [];
  for (const record of actual) {
    currentFirst = record.first;
    await panel.getByLabel("Side", { exact: true }).selectOption(record.side);
    await panel.getByRole("button", { name: "Open playback" }).first().click();
    await marker.waitFor();
    await playback.getByLabel("Local reference geometry").setInputFiles({
      name: "wrong.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await playback
      .getByRole("alert")
      .filter({ hasText: "SHA-256 differs" })
      .waitFor();
    await playback
      .getByLabel("Local reference geometry")
      .setInputFiles(geometry);
    await playback
      .getByText("Geometry verified · generic, not participant-calibrated", {
        exact: true,
      })
      .waitFor();
    for (const p of record.checks) {
      await go(p.index);
      assert.equal(Number(await marker.getAttribute("data-time")), p.time);
      assert.equal(Number(await marker.getAttribute("data-valid")), p.valid);
    }
    await go(record.valid);
    assert.ok(
      Math.abs(
        Number(
          (await playback.getByTestId("playback-time").textContent()).split(
            " / ",
          )[0],
        ) -
          (Number(await marker.getAttribute("data-time")) - record.first),
      ) < 0.000001,
      "Cursor does not match selected sample",
    );
    await playback.locator("canvas").waitFor();
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    await playback.evaluate((el) =>
      window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top),
    );
    await page.waitForTimeout(100);
    const before = await playback.locator("canvas").screenshot();
    await go(Math.min(record.valid + 20, record.samples - 1));
    await go(record.valid);
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    await playback.evaluate((el) =>
      window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top),
    );
    await page.waitForTimeout(100);
    const after = await playback.locator("canvas").screenshot();
    record.repeatCaptureHashes = [before, after].map((bytes) =>
      createHash("sha256").update(bytes).digest("hex"),
    );
    const name = record.side + "-playback.png";
    await playback.screenshot({ path: path.join(out, name) });
    screenshots.push(name);
    await playback
      .getByRole("button", { name: "Next sample", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      record.valid + 1,
    );
    await playback
      .getByRole("button", { name: "Previous sample", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      record.valid,
    );
    if (record.invalid !== null) {
      await go(record.invalid);
      await playback
        .getByText("Reference missing — invalid IK frame. Hand hidden.", {
          exact: true,
        })
        .waitFor();
      await playback.screenshot({
        path: path.join(out, record.side + "-invalid.png"),
      });
    }
    await playback
      .getByLabel("Playback sample index")
      .fill(String(record.samples));
    await playback
      .getByRole("button", { name: "Go to sample", exact: true })
      .click();
    await playback
      .getByRole("alert")
      .filter({ hasText: "Invalid range" })
      .waitFor();
    await go(record.valid);
    await playback.getByLabel("Playback speed").selectOption("2");
    await playback.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForFunction(
      (i) =>
        Number(
          document.querySelector('[data-testid="playback-sample"]')?.dataset
            .index,
        ) >
        i + 30,
      record.valid,
    );
    // Phase 08: switching to acquisition pauses and retains the real recording.
    await page
      .getByRole("button", { name: "Acquisition reconstruction", exact: true })
      .click();
    await page.waitForTimeout(250);
    const pausedIndex = await page
      .locator('[data-testid="playback-sample"]')
      .getAttribute("data-index");
    await page.waitForTimeout(250);
    assert.equal(
      await page
        .locator('[data-testid="playback-sample"]')
        .getAttribute("data-index"),
      pausedIndex,
    );
    await page
      .getByRole("button", { name: "Recorded playback", exact: true })
      .click();
    assert.equal(await marker.getAttribute("data-index"), pausedIndex);
    assert.equal(
      await playback.getByRole("button", { name: "Play", exact: true }).count(),
      1,
    );

    await page.getByRole("tab", { name: "Signals", exact: true }).click();
    await page
      .getByRole("tab", { name: "EMG Hand Pose Lab", exact: true })
      .click();
    await marker.waitFor();
    await playback.getByRole("button", { name: "Play", exact: true }).waitFor();
    assert.equal(await playback.getByLabel("Playback speed").inputValue(), "2");
    assert.equal(await playback.locator("canvas").count(), 1);
    // Seek endpoint, loop and recover at the start.
    await playback
      .getByLabel("Recording time", { exact: true })
      .fill(String(record.last - record.first));
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      record.samples - 1,
    );
    await playback.getByLabel("Loop recording").check();
    await playback.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForFunction((n) => {
      const i = Number(
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index,
      );
      return i > 0 && i < n / 2;
    }, record.samples);
    await playback.getByRole("button", { name: "Pause", exact: true }).click();
  }
  // Rapid seek must publish the final request only.
  await playback.getByLabel("Recording time", { exact: true }).fill("1");
  await playback.getByLabel("Recording time", { exact: true }).fill("2");
  await playback.getByLabel("Recording time", { exact: true }).fill("3");
  await page.waitForFunction(() =>
    document
      .querySelector('[data-testid="playback-time"]')
      ?.textContent.startsWith("3.000000"),
  );
  await marker.waitFor();
  const selected = actual.at(-1);
  assert.ok(
    Number(await marker.getAttribute("data-time")) >= selected.first + 3,
  );
  assert.ok(
    Number(await marker.getAttribute("data-time")) < selected.first + 3.01,
  );
  // Existing replaceState URL navigation preserves the mounted laboratory.
  await page.getByRole("tab", { name: "Data Logs", exact: true }).click();
  await page
    .getByRole("tab", { name: "EMG Hand Pose Lab", exact: true })
    .click();
  await playback.getByRole("button", { name: "Play", exact: true }).waitFor();
  await panel.getByRole("button", { name: "Disconnect", exact: true }).click();
  assert.equal(await panel.locator("canvas").count(), 0);
  await page.getByRole("tab", { name: "Overview", exact: true }).click();
  assert.equal(
    await page.getByLabel("Participant ID", { exact: true }).inputValue(),
    "PLAYBACK-REGRESSION",
  );
  assert.equal(
    await page.getByLabel("Session ID", { exact: true }).inputValue(),
    "P05-LEGACY",
  );
  assert.equal(
    await page.locator(".session-drawer summary").textContent(),
    legacySummary,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Export session ZIP", exact: true })
      .isEnabled(),
    true,
  );
  assert.equal(errors.length, 0);
  assert.equal(requests.filter((r) => r.method !== "GET").length, 0);
  const report = {
    browser: browser.version(),
    records: actual,
    screenshots,
    checks: [
      "10 HDF5 probes",
      "repeat sample source identity (pixel hashes recorded separately)",
      "both sides",
      "invalid reference hidden",
      "previous/next stored sample",
      "bad index recovery",
      "geometry hash rejection and recovery",
      "play/pause/2x",
      "endpoint/restart/loop",
      "rapid seek final result",
      "cross-tab geometry and speed preservation",
      "acquisition switch pauses and preserves atomic source row",
      "URL tab navigation",
      "disconnect cleanup",
      "legacy session identity, duration and export readiness preserved",
    ],
    pageErrors: errors,
    nonGetRequests: 0,
    solverRequests: requests
      .filter((r) => /physics\.mjs|rapier/i.test(r.url))
      .map((r) => r.url),
  };
  await fs.writeFile(
    path.join(out, "browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
