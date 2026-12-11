import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, folder, geometry, exportsRoot, evidenceRoot] = process.argv.slice(2),
  out = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase12";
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
    }),
    play = panel.getByRole("region", { name: "Real-data hand playback" });
  await panel.getByLabel("Choose converted folder").setInputFiles(folder);
  await panel.getByRole("button", { name: "Open playback" }).first().waitFor();
  for (const side of ["left", "right"]) {
    await panel.getByLabel("Side", { exact: true }).selectOption(side);
    await panel.getByRole("button", { name: "Open playback" }).first().click();
    await play
      .getByLabel("Local reference geometry", { exact: true })
      .setInputFiles(geometry);
    await play
      .getByText("Geometry verified · generic, not participant-calibrated", {
        exact: true,
      })
      .waitFor();
    await play
      .getByText("Static posture and ambiguity research", { exact: true })
      .click();
    const expected = JSON.parse(
      await fs.readFile(path.join(exportsRoot, side + "-1.json"), "utf8"),
    );
    await play
      .getByRole("button", { name: "Analyze recording postures", exact: true })
      .click();
    await play.getByTestId("posture-results").waitFor({ timeout: 120000 });
    assert.equal(
      await play.getByTestId("posture-results").getAttribute("data-windows"),
      String(expected.counts.windows),
    );
    assert.equal(
      await play.getByTestId("posture-results").getAttribute("data-stationary"),
      "0",
    );
    const promise = page.waitForEvent("download");
    await play
      .getByRole("button", { name: "Export posture JSON", exact: true })
      .click();
    const file = await promise;
    const actual = JSON.parse(await fs.readFile(await file.path(), "utf8"));
    let maxError = 0;
    function check(a, b) {
      if (typeof b === "number") {
        const e = Math.abs(a - b);
        maxError = Math.max(maxError, e);
        assert.ok(e <= 1e-8);
      } else if (b && typeof b === "object") {
        for (const k of Object.keys(b)) if (k !== "searches") check(a[k], b[k]);
      } else assert.equal(a, b);
    }
    check(actual, expected);
    check(actual.neighbors, expected.searches[0]);
    const csvPromise = page.waitForEvent("download");
    await play
      .getByRole("button", { name: "Export posture CSV", exact: true })
      .click();
    const csvFile = await csvPromise;
    const csv = await fs.readFile(await csvFile.path(), "utf8");
    assert.equal(
      csv.split("\r\n").filter(Boolean).length,
      expected.windows.length + 1,
    );
    assert.ok(csv.includes(expected.source.sha256));
    await play
      .getByRole("button", { name: "Show query posture", exact: true })
      .click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-testid="playback-sample"]')?.dataset
          .index === String(i),
      expected.windows[0].start,
    );
    await play.getByLabel("Neighbor direction").selectOption("emg");
    await play.getByLabel("Neighbor EMG feature").selectOption("mav");
    await play
      .getByLabel("Neighbor candidate class")
      .selectOption("stationary");
    assert.match(
      await play.getByTestId("neighbor-count").textContent(),
      /candidates: 0/,
    );
    await play.getByLabel("Neighbor candidate class").selectOption("all");
    await play.getByLabel("Temporal guard (s)").fill("60");
    await play.getByLabel("Temporal guard (s)").fill("1");
    // Explicit diagnostic sensitivity, never replace the proposed default in code.
    await play.getByLabel("Maximum joint speed (deg/s)").fill("30");
    assert.equal(await play.getByTestId("posture-results").count(), 0);
    await play
      .getByRole("button", { name: "Analyze recording postures", exact: true })
      .click();
    await play.getByTestId("posture-results").waitFor({ timeout: 120000 });
    const relaxedCount = expected.windows.filter(
      (w) => w.maxSpeedDeg <= 30 && Math.max(...w.sdDeg) <= 1,
    ).length;
    assert.equal(
      await play.getByTestId("posture-results").getAttribute("data-stationary"),
      String(relaxedCount),
    );
    const relaxedPromise = page.waitForEvent("download");
    await play
      .getByRole("button", { name: "Export posture JSON", exact: true })
      .click();
    const relaxed = await relaxedPromise;
    const relaxedReport = JSON.parse(
      await fs.readFile(await relaxed.path(), "utf8"),
    );
    assert.equal(relaxedReport.thresholds.speedDeg, 30);
    assert.equal(relaxedReport.counts.stationaryWindows, relaxedCount);
    await fs.writeFile(
      path.join(exportsRoot, side + "-relaxed-browser.json"),
      JSON.stringify(relaxedReport, null, 2),
    );
    await play
      .getByLabel("Neighbor candidate class")
      .selectOption("stationary");
    const buttons = play.getByRole("button", { name: /Show candidate / });
    if (await buttons.count()) {
      const name = await buttons.first().textContent();
      await buttons.first().click();
      const index = Number(name.split(" ").at(-1));
      await page.waitForFunction(
        (i) =>
          document.querySelector('[data-testid="playback-sample"]')?.dataset
            .index === String(i),
        index,
      );
    }
    await play
      .getByRole("region", { name: "Posture research results" })
      .screenshot({ path: path.join(out, side + "-research.png") });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "mobile overflow",
    );
    await page.setViewportSize({ width: 1500, height: 1100 });
    await play
      .getByRole("button", { name: "Analyze recording postures", exact: true })
      .click();
    await play
      .getByRole("button", { name: "Cancel posture analysis", exact: true })
      .click();
    assert.equal(await play.getByTestId("posture-results").count(), 0);
    await play.getByLabel("Minimum window duration (s)").fill("0");
    await play
      .getByRole("button", { name: "Analyze recording postures", exact: true })
      .click();
    await play
      .getByRole("alert")
      .filter({ hasText: "Invalid threshold" })
      .waitFor();
    results.push({
      side,
      windows: expected.windows.length,
      defaultStationary: 0,
      explicit30DegStationary: relaxedCount,
      maxAbsoluteDifference: maxError,
      csvRows: expected.windows.length,
      controls: true,
      seek: true,
      cancel: true,
      invalidThreshold: true,
    });
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const report = {
    browser: browser.version(),
    results,
    pageErrors: errors,
    nonGetRequests: requests.length,
  };
  await fs.writeFile(
    path.join(out, "posture-browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
