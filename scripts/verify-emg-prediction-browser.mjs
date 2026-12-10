import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, folder, cacheRoot] = process.argv.slice(2),
  out = "docs/emg-hand-pose/evidence/phase10";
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
    }),
    reports = [];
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
      .getByText("Official model prediction cache", { exact: true })
      .click();
    const input = playback.getByLabel("Local prediction cache files", {
      exact: true,
    });
    for (const model of [
      "regression_vemg2pose",
      "tracking_vemg2pose",
      "regression_neuropose",
    ]) {
      const dir = path.join(cacheRoot, `v3-${model}-${side}`),
        mp = path.join(dir, "prediction.json"),
        bp = path.join(dir, "predictions.bin");
      const m = JSON.parse(await fs.readFile(mp, "utf8")),
        b = await fs.readFile(bp);
      await input.setInputFiles([mp, bp]);
      await playback
        .getByRole("button", {
          name: "Disconnect prediction cache",
          exact: true,
        })
        .waitFor();
      const cursor = playback.getByTestId("prediction-cursor");
      let compared = 0;
      for (const at of [0, 5000, 9999]) {
        const index = m.outputStart + at;
        await go(index);
        assert.equal(await cursor.getAttribute("data-index"), String(index));
        assert.equal(
          Number(await cursor.getAttribute("data-time")),
          b.readDoubleLE(at * 8),
        );
        const summary = playback.getByText("Predicted angles (radians)", {
          exact: true,
        });
        await summary.click();
        const cells = summary.locator("..").locator("tbody td:nth-child(2)");
        const values = await cells.allTextContents();
        assert.equal(values.length, 20);
        for (let j = 0; j < 20; j++) {
          assert.equal(
            values[j],
            b.readFloatLE(m.count * 8 + (at * 20 + j) * 4).toPrecision(7),
          );
          compared++;
        }
        await summary.click();
      }
      await go(m.outputStart + m.count);
      assert.match(await cursor.textContent(), /No cached prediction/);
      if (model === "regression_neuropose") {
        await go(0);
        assert.match(await cursor.textContent(), /Reference missing/);
        assert.equal(
          await playback
            .getByTestId("playback-sample")
            .getAttribute("data-valid"),
          "0",
        );
      } else {
        await go(0);
        assert.match(await cursor.textContent(), /No cached prediction/);
      }
      await go(8192);
      await playback
        .getByText("Official model prediction cache", { exact: true })
        .locator("..")
        .screenshot({ path: path.join(out, `${model}-${side}-cache.png`) });
      await page.getByRole("tab", { name: "Signals", exact: true }).click();
      await page
        .getByRole("tab", { name: "EMG Hand Pose Lab", exact: true })
        .click();
      assert.equal(await cursor.getAttribute("data-index"), "8192");
      const corrupt = Buffer.from(b);
      corrupt[0] ^= 255;
      await input.setInputFiles([
        {
          name: "prediction.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(m)),
        },
        {
          name: "predictions.bin",
          mimeType: "application/octet-stream",
          buffer: corrupt,
        },
      ]);
      await playback
        .getByRole("alert")
        .filter({ hasText: "Prediction binary hash mismatch" })
        .waitFor();
      assert.equal(await playback.getByTestId("prediction-cursor").count(), 0);
      await input.setInputFiles([mp, bp]);
      await playback
        .getByRole("button", {
          name: "Disconnect prediction cache",
          exact: true,
        })
        .waitFor();
      await playback
        .getByRole("button", {
          name: "Disconnect prediction cache",
          exact: true,
        })
        .click();
      assert.equal(await playback.getByTestId("prediction-cursor").count(), 0);
      reports.push({
        model,
        side,
        rowsInspected: 3,
        angleValuesCompared: compared,
        timestampExact: true,
      });
    }
    const other = path.join(
      cacheRoot,
      `v3-regression_vemg2pose-${side === "left" ? "right" : "left"}`,
    );
    await input.setInputFiles([
      path.join(other, "prediction.json"),
      path.join(other, "predictions.bin"),
    ]);
    await playback
      .getByRole("alert")
      .filter({ hasText: "source provenance differs" })
      .waitFor();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const report = {
    browser: browser.version(),
    caches: reports,
    checks: [
      "all three official caches both sides",
      "exact cached values/timestamps at cursor",
      "outside-window/context absence",
      "prediction remains estimate with invalid reference",
      "tab preservation",
      "corrupt cache rejection/recovery",
      "wrong-side/source rejection",
      "disconnect",
    ],
    pageErrors: errors,
    nonGetRequests: 0,
  };
  await fs.writeFile(
    path.join(out, "prediction-browser.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
