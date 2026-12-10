import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, folder, cacheRoot, geometry, evidenceRoot] =
    process.argv.slice(2),
  baseline = "docs/emg-hand-pose/evidence/phase11",
  out = evidenceRoot ?? baseline;
await fs.mkdir(out, { recursive: true });
const { chromium } = await import(
  pathToFileURL(path.join(toolsRoot, "playwright/index.mjs"))
);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1500, height: 1100 },
    }),
    errors = [],
    requests = [],
    results = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.method() !== "GET") requests.push(r.method());
  });
  await page.goto("http://127.0.0.1:5178/?view=emg");
  const panel = page.getByRole("region", {
    name: "EMG Hand Pose · Local recordings",
    exact: true,
  });
  await panel.getByLabel("Choose converted folder").setInputFiles(folder);
  await panel.getByRole("button", { name: "Open playback" }).first().waitFor();
  const playback = panel.getByRole("region", {
    name: "Real-data hand playback",
  });
  async function go(index) {
    await playback.getByLabel("Playback sample index").fill(String(index));
    await playback
      .getByRole("button", { name: "Go to sample", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      index,
    );
  }
  for (const side of ["left", "right"]) {
    await panel.getByLabel("Side", { exact: true }).selectOption(side);
    await panel.getByRole("button", { name: "Open playback" }).first().click();
    await playback
      .getByLabel("Local reference geometry", { exact: true })
      .setInputFiles(geometry);
    await playback
      .getByText("Geometry verified · generic, not participant-calibrated", {
        exact: true,
      })
      .waitFor();
    await playback
      .getByText("Official model prediction cache", { exact: true })
      .click();
    for (const model of [
      "regression_vemg2pose",
      "tracking_vemg2pose",
      "regression_neuropose",
    ]) {
      const dir = path.join(cacheRoot, `v3-${model}-${side}`),
        m = JSON.parse(
          await fs.readFile(path.join(dir, "prediction.json"), "utf8"),
        );
      await playback
        .getByLabel("Local prediction cache files", { exact: true })
        .setInputFiles([
          path.join(dir, "prediction.json"),
          path.join(dir, "predictions.bin"),
        ]);
      await playback
        .getByRole("button", {
          name: "Disconnect prediction cache",
          exact: true,
        })
        .waitFor();
      assert.equal(
        await playback.getByTestId("comparison-metrics").count(),
        0,
        "old metrics cleared on import",
      );
      await playback.getByLabel("Compare hands side by side").check();
      await go(m.outputStart + 5000);
      const view = playback.getByTestId("comparison-view");
      assert.equal(
        await view.getAttribute("data-reference"),
        String(m.outputStart + 5000),
      );
      assert.equal(
        await view.getAttribute("data-prediction"),
        String(m.outputStart + 5000),
      );
      assert.equal(
        await playback.locator("canvas").count(),
        1,
        "one reused renderer",
      );
      await playback
        .getByRole("button", { name: "Compute window metrics", exact: true })
        .click();
      await playback.getByTestId("comparison-metrics").waitFor();
      const expected = JSON.parse(
        await fs.readFile(
          path.join(baseline, model + "-" + side + ".json"),
          "utf8",
        ),
      );
      for (const [key, value] of Object.entries(expected.official))
        assert.equal(
          await playback.locator(`[data-metric="${key}"]`).textContent(),
          value.toPrecision(7),
        );
      const downloadPromise = page.waitForEvent("download");
      await playback
        .getByRole("button", { name: "Export metrics JSON", exact: true })
        .click();
      const download = await downloadPromise,
        actual = JSON.parse(await fs.readFile(await download.path(), "utf8"));
      let maxDifference = 0;
      function compare(a, b) {
        if (typeof b === "number") {
          const delta = Math.abs(a - b);
          maxDifference = Math.max(maxDifference, delta);
          assert.ok(delta <= 1e-8);
        } else if (b && typeof b === "object") {
          assert.deepEqual(Object.keys(a), Object.keys(b));
          for (const k of Object.keys(b)) compare(a[k], b[k]);
        } else assert.equal(a, b);
      }
      compare(actual, expected);
      const csvPromise = page.waitForEvent("download");
      await playback
        .getByRole("button", { name: "Export metrics CSV", exact: true })
        .click();
      const csvDownload = await csvPromise;
      const csv = await fs.readFile(await csvDownload.path(), "utf8");
      assert.ok(csv.includes(m.binarySha256));
      assert.equal(csv.split("\r\n").filter(Boolean).length, 72);
      await playback.locator(".emg-playback-view").screenshot({
        path: path.join(out, model + "-" + side + "-comparison.png"),
      });
      await go(m.outputStart + m.count);
      assert.equal(await view.getAttribute("data-prediction"), "");
      if (model === "regression_neuropose") {
        await go(0);
        assert.equal(await view.getAttribute("data-reference"), "");
        assert.equal(await view.getAttribute("data-prediction"), "0");
        await playback.locator(".emg-playback-view").screenshot({
          path: path.join(out, side + "-missing-reference.png"),
        });
      }
      results.push({
        model,
        side,
        validRows: actual.coverage.validRows,
        positionRows: actual.coverage.positionalRows,
        jsonMaxAbsoluteDifference: maxDifference,
        csvRows: 71,
        oneCanvas: true,
      });
    }
    await go(5000);
    const canvas = playback.locator("canvas"),
      box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, {
      steps: 8,
    });
    await page.mouse.up();
    await playback
      .locator(".emg-playback-view")
      .screenshot({ path: path.join(out, side + "-shared-camera.png") });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "no mobile document overflow",
    );
    await page.setViewportSize({ width: 1500, height: 1100 });
    await playback.getByLabel("Compare hands side by side").uncheck();
    assert.equal(await playback.getByTestId("comparison-view").count(), 0);
    await playback
      .getByRole("button", { name: "Disconnect prediction cache", exact: true })
      .click();
    assert.equal(await playback.getByTestId("comparison-metrics").count(), 0);
    await panel
      .getByRole("button", { name: "Disconnect", exact: true })
      .click();
    if (side === "left") {
      await panel.getByLabel("Choose converted folder").setInputFiles(folder);
      await panel
        .getByRole("button", { name: "Open playback" })
        .first()
        .waitFor();
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const report = {
    browser: await browser.version(),
    results,
    checks: [
      "shared camera/geometry/source row",
      "single canvas",
      "valid-mask exclusion",
      "missing reference preserves estimate",
      "outside-cache prediction hidden",
      "JSON provenance exact and numbers within 1e-8",
      "CSV provenance",
      "old metrics cleared",
      "orbit",
      "mobile no overflow",
      "disconnect",
    ],
    pageErrors: errors,
    nonGetRequests: requests.length,
  };
  await fs.writeFile(
    path.join(out, "comparison-browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
