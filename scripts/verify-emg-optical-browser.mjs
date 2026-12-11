// Real local mini files only; no recording data is served, uploaded or written to evidence.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, folder, geometry, evidenceRoot] = process.argv.slice(2),
  out = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase09";
const { chromium } = await import(
  pathToFileURL(path.join(toolsRoot, "playwright/index.mjs"))
);
await fs.mkdir(out,{recursive:true});
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1500, height: 1100 },
    }),
    errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.method() !== "GET") requests.push(r.method());
  });
  await page.goto("http://127.0.0.1:5178/?view=emg");
  const panel = page.getByRole("region", {
    name: "EMG Hand Pose · Local recordings",
    exact: true,
  });
  const input = panel.getByLabel("Choose converted folder");
  await input.evaluate((el) =>
    el.addEventListener(
      "change",
      () => {
        window.acceptanceFiles = Array.from(el.files);
      },
      { capture: true },
    ),
  );
  await input.setInputFiles(folder);
  await panel.getByRole("button", { name: "Open playback" }).first().waitFor();
  const play = panel.getByRole("region", { name: "Real-data hand playback" });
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
  }
  const records = [];
  for (const side of ["left", "right"]) {
    await panel.getByLabel("Side", { exact: true }).selectOption(side);
    await panel.getByRole("button", { name: "Open playback" }).first().click();
    await play.getByLabel("Local reference geometry").setInputFiles(geometry);
    await play
      .getByText("Geometry verified · generic, not participant-calibrated", {
        exact: true,
      })
      .waitFor();
    await play
      .getByText("Optical markers and source validity", { exact: true })
      .click();
    await go(8192);
    const status = play.getByTestId("optical-marker-status");
    assert.equal(await status.getAttribute("data-count"), "19");
    assert.equal(await status.getAttribute("data-index"), "8192");
    await play.getByLabel("Show 19 reconstructed markers").check();
    const select = play.getByLabel("Inspect marker", { exact: true }),
      ids = await select
        .locator("option")
        .evaluateAll((xs) => xs.map((x) => x.value));
    assert.equal(ids.length, 19);
    for (const id of ids) {
      await select.selectOption(id);
      assert.match(await status.textContent(), new RegExp(id));
    }
    await select.selectOption("index-nail");
    await play.getByLabel("Synthetic one-camera visibility").check();
    await play.getByLabel("Virtual camera azimuth").fill("180");
    const visibility = await play
      .getByTestId("optical-visibility")
      .textContent();
    assert.equal(
      await play.getByTestId("playback-sample").getAttribute("data-valid"),
      "1",
    );
    await play.getByLabel("Virtual camera azimuth").fill("0");
    await play.getByLabel("Show 19 reconstructed markers").uncheck();
    await play
      .getByRole("button", {
        name: "Build preceding 0.5 s marker trajectory",
        exact: true,
      })
      .click();
    await page.waitForFunction(
      () =>
        Number(
          document.querySelector('[data-testid="optical-trajectory"]')?.dataset
            .points,
        ) > 0,
    );
    assert.equal(
      await play.getByLabel("Show 19 reconstructed markers").isChecked(),
      true,
    );
    const points = Number(
      await play.getByTestId("optical-trajectory").getAttribute("data-points"),
    );
    assert.ok(points <= 64);
    await play
      .locator(".emg-playback-view")
      .screenshot({ path: path.join(out, `${side}-markers.png`) });
    await play
      .locator(".emg-optical-panel").filter({hasText: "Optical markers and source validity"})
      .screenshot({ path: path.join(out, `${side}-controls.png`) });
    await go(8193);
    assert.equal(
      await play.getByTestId("optical-trajectory").getAttribute("data-points"),
      "0",
    );
    const expected = await page.evaluate(async (side) => {
      const { openLibrary } = await import("/src/emg/recording.mjs");
      const lib = await openLibrary(window.acceptanceFiles);
      const r = lib.records.find((r) => r.available && r.side === side);
      const a = await lib.open(r.filename);
      let found = null;
      for (const [lo, hi] of [
        [8194, a.manifest.samples],
        [0, 8194],
      ]) {
        for (let i = lo; i < hi && found === null; i += 8192) {
          const rows = await a.readRange(i, Math.min(i + 8192, hi));
          const at = rows.valid.indexOf(0);
          if (at !== -1) found = i + at;
        }
      }
      a.dispose();
      lib.dispose();
      return found;
    }, side);
    await play
      .getByRole("button", { name: "Find next invalid reference", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      expected,
    );
    assert.equal(
      await play.getByTestId("playback-sample").getAttribute("data-valid"),
      "0",
    );
    assert.equal(await status.getAttribute("data-count"), "0");
    assert.equal(
      await play.getByTestId("optical-trajectory").getAttribute("data-points"),
      "0",
    );
    assert.equal(
      await play
        .getByRole("button", {
          name: "Build preceding 0.5 s marker trajectory",
          exact: true,
        })
        .isDisabled(),
      true,
    );
    await play
      .getByText("Reference missing — invalid IK frame. Hand hidden.", {
        exact: true,
      })
      .waitFor();
    await play
      .locator(".emg-optical-panel").filter({hasText: "Optical markers and source validity"})
      .screenshot({ path: path.join(out, `${side}-invalid.png`) });
    records.push({
      side,
      trajectoryPoints: points,
      invalidIndex: expected,
      visibilityAt180: visibility,
    });
    await go(8192);
    await play.getByLabel("Show 19 reconstructed markers").uncheck();
    await play.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(350);
    assert.equal(
      await play
        .getByRole("button", {
          name: "Build preceding 0.5 s marker trajectory",
          exact: true,
        })
        .isDisabled(),
      true,
    );
    await play.getByRole("button", { name: "Pause", exact: true }).click();
  }
  await page
    .getByRole("button", { name: "Acquisition reconstruction", exact: true })
    .click();
  const pipeline = page.getByRole("region", {
    name: "Acquisition pipeline",
    exact: true,
  });
  for (let i = 0; i < 7; i++) {
    await pipeline
      .getByLabel("Pipeline stage", { exact: true })
      .selectOption(String(i));
    assert.match(
      await pipeline.getByRole("status").textContent(),
      new RegExp(`${i + 1} / 7`),
    );
  }
  assert.equal(
    await pipeline
      .getByRole("button", { name: "Next pipeline stage", exact: true })
      .isDisabled(),
    true,
  );
  await pipeline
    .getByRole("button", { name: "Previous pipeline stage", exact: true })
    .click();
  assert.equal(
    await pipeline.getByLabel("Pipeline stage", { exact: true }).inputValue(),
    "5",
  );
  await pipeline
    .getByText("Illustrative sampling and arrival timing", { exact: true })
    .click();
  await pipeline
    .getByLabel("Illustrative EMG arrival offset", { exact: true })
    .fill("9");
  assert.equal(await pipeline.locator("svg line").count(), 190); // 7 optical + 183 shifted EMG ticks within 100ms.
  await pipeline.screenshot({ path: path.join(out, "pipeline.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await pipeline.screenshot({ path: path.join(out, "pipeline-mobile.png") });
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const report = {
    browser: browser.version(),
    records,
    checks: [
      "19 markers both sides",
      "all attachment selectors",
      "synthetic visibility does not alter validity",
      "source-window trajectory",
      "seek clears stale trajectory",
      "real invalid-row search and masking",
      "live play gating",
      "seven pipeline stages",
      "idealized timing offset",
      "390px layout",
    ],
    pageErrors: errors,
    nonGetRequests: requests.length,
  };
  await fs.writeFile(
    path.join(out, "optical-browser.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
