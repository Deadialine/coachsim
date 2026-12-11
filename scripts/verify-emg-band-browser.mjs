import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, folder, geometry, fixtureFile, evidenceRoot] = process.argv.slice(2);
const out = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase07";
const fixtures = JSON.parse(await fs.readFile(fixtureFile, "utf8"));
const { chromium } = await import(
  pathToFileURL(path.join(toolsRoot, "playwright/index.mjs"))
);
await fs.mkdir(out,{recursive:true});
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1500, height: 1100 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5178/?view=emg");
  const panel = page.getByRole("region", {
    name: "EMG Hand Pose · Local recordings",
  });
  await panel
    .getByLabel("Choose converted folder")
    .evaluate((el) =>
      el.addEventListener(
        "change",
        () => (window.bandFiles = Array.from(el.files)),
        { capture: true },
      ),
    );
  await panel.getByLabel("Choose converted folder").setInputFiles(folder);
  await panel.getByRole("button", { name: "Open playback" }).first().waitFor();
  const numeric = await page.evaluate(async (fixtures) => {
    const { createImportClient } = await import("/src/emg/importClient.mjs");
    const client = createImportClient();
    let maxError = 0,
      comparisons = 0;
    await client.call("import", { files: window.bandFiles });
    try {
      for (const r of fixtures) {
        await client.call("open", { id: r.id });
        for (const p of r.probes)
          for (const mode of ["raw", "rectified", "rms"])
            for (const rms of [0.05, 0.1, 0.25]) {
              const s = await client.call("range", {
                start: p.index,
                end: p.index + 1,
                signals: { mode, rms },
              });
              s.signals.channels.forEach((c, ch) => {
                maxError = Math.max(
                  maxError,
                  Math.abs(c.cursorRms - p.rms[String(rms)][ch]),
                );
                if (c.cursorRaw !== p.raw[ch])
                  throw Error("Source sign or order changed");
                comparisons++;
              });
            }
      }
    } finally {
      client.dispose();
    }
    if (maxError > 1e-8) throw Error("RMS reference mismatch");
    return {
      maxError,
      comparisons,
      tolerance: 1e-8,
      sourceSignsUnchanged: true,
    };
  }, fixtures);
  const play = panel.getByRole("region", { name: "Real-data hand playback" }),
    band = play.getByRole("region", { name: "Meta wristband and electrodes" }),
    signals = play.getByRole("region", { name: "Synchronized EMG signals" });
  const align = () =>
    page.waitForFunction(() => {
      const p = document.querySelector('[data-testid="playback-sample"]'),
        s = document.querySelector('[data-testid="signal-cursor"]'),
        b = document.querySelector('[data-testid="band-cursor"]');
      return (
        p &&
        s &&
        b &&
        p.dataset.index === s.dataset.index &&
        p.dataset.index === b.dataset.index &&
        p.dataset.time === b.dataset.time
      );
    });
  async function go(index) {
    await play.getByLabel("Playback sample index").fill(String(index));
    await play
      .getByRole("button", { name: "Go to sample", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      index,
    );
    await align();
  }
  const records = [];
  for (const f of fixtures) {
    const side = f.id.endsWith("_left") ? "left" : "right";
    await panel.getByLabel("Side", { exact: true }).selectOption(side);
    await panel.getByRole("button", { name: "Open playback" }).first().click();
    await align();
    await play.getByLabel("Local reference geometry").setInputFiles(geometry);
    await play
      .getByText("Geometry verified · generic, not participant-calibrated", {
        exact: true,
      })
      .waitFor();
    await go(8192);
    for (let ch = 0; ch < 16; ch++) {
      const button = band.getByRole("button", {
        name: "Band channel " + ch,
        exact: true,
      });
      await button.click();
      await align();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(
        await signals.getByLabel("Selected channel").inputValue(),
        String(ch),
      );
      assert.ok(
        Math.abs(
          Number(await button.getAttribute("data-rms")) -
            f.probes[2].rms["0.1"][ch],
        ) < 1e-8,
      );
    }
    await signals.getByLabel("Selected channel").selectOption("3");
    await align();
    assert.equal(
      await band
        .getByRole("button", { name: "Band channel 3", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    await signals.getByLabel("RMS window").selectOption("0.25");
    await align();
    assert.ok(
      Math.abs(
        Number(
          await band
            .getByRole("button", { name: "Band channel 3", exact: true })
            .getAttribute("data-rms"),
        ) - f.probes[2].rms["0.25"][3],
      ) < 1e-8,
    );
    await band.getByLabel("RMS color ceiling").selectOption("5");
    await band.screenshot({ path: path.join(out, side + "-selector.png") });
    // Project a real contact in the default existing camera and click it.
    await play.locator("canvas").scrollIntoViewIfNeeded();
    const point = await play.locator("canvas").evaluate(async (el, side) => {
      const THREE = await import("/node_modules/three/build/three.module.js");
      const { bandSites } = await import("/src/emg/band.mjs");
      const rect = el.getBoundingClientRect(),
        camera = new THREE.PerspectiveCamera(
          36,
          rect.width / rect.height,
          0.005,
          8,
        );
      camera.position.set(0.2, 0.15, 0.36);
      camera.lookAt(0, 0.065, 0);
      camera.updateMatrixWorld();
      const s = bandSites(side)[10],
        p = new THREE.Vector3(s.x, s.y - 0.24 + 0.01, s.z).project(camera);
      return {
        x: rect.left + ((p.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - p.y) / 2) * rect.height,
      };
    }, side);
    await page.mouse.click(point.x, point.y);
    await align();
    assert.equal(
      await signals.getByLabel("Selected channel").inputValue(),
      "10",
      "3D contact picking failed",
    );
    await play
      .locator("canvas")
      .screenshot({ path: path.join(out, side + "-band-3d.png") });
    await band.getByLabel("Show Meta band in 3D").uncheck();
    await play
      .locator("canvas")
      .screenshot({ path: path.join(out, side + "-band-hidden.png") });
    await band.getByLabel("Show Meta band in 3D").check();
    await go(0);
    assert.equal(
      await play.getByTestId("playback-sample").getAttribute("data-valid"),
      "0",
    );
    assert.ok(
      Number.isFinite(
        Number(
          await band
            .getByRole("button", { name: "Band channel 0", exact: true })
            .getAttribute("data-rms"),
        ),
      ),
    );
    await page.getByRole("tab", { name: "Signals", exact: true }).click();
    await page
      .getByRole("tab", { name: "EMG Hand Pose Lab", exact: true })
      .click();
    await align();
    assert.equal(await band.getByLabel("RMS color ceiling").inputValue(), "5");
    records.push({
      side,
      all16Selections: true,
      threeDimensionalPick: 10,
      invalidIkRetainsEmg: true,
    });
  }
  await page.getByRole("tab", { name: "Sensor Layout", exact: true }).click();
  assert.equal(await page.getByText("MyoWare RAW", { exact: true }).count(), 4);
  assert.equal(
    await page
      .locator(".layout-panel table")
      .getByText("MPU6050", { exact: true })
      .count(),
    1,
  );
  await page
    .locator(".layout-panel")
    .screenshot({ path: path.join(out, "legacy-layout.png") });
  await page.getByRole("tab", { name: "3D Model", exact: true }).click();
  await page.locator(".hand-viewport canvas").waitFor();
  await page
    .getByText("Building articulated hand…", { exact: true })
    .waitFor({ state: "hidden" });
  await page.locator("#hand-tool-appearance").click();
  await page.getByRole("button", { name: "Anatomy view", exact: true }).click();
  const sensorToggle = page.getByLabel("Sensor sites", { exact: true });
  if (!(await sensorToggle.isChecked())) await sensorToggle.check();
  await page
    .locator(".hand-viewport")
    .screenshot({ path: path.join(out, "legacy-3d.png") });
  assert.equal(errors.length, 0);
  const report = {
    browser: browser.version(),
    numeric,
    records,
    legacy: { myoware: 4, imu: 1, existing3DRendered: true },
    pageErrors: errors,
  };
  await fs.writeFile(
    path.join(out, "browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
