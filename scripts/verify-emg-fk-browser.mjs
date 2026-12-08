import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(
  pathToFileURL(path.join(process.argv[2], "playwright/index.mjs"))
);
const data = JSON.parse(await fs.readFile(process.argv[3], "utf8")),
  output = "docs/emg-hand-pose/evidence/phase04";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1200, height: 850 },
    }),
    errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("http://127.0.0.1:5178/?view=log");
  const results = [];
  for (const side of ["left", "right"])
    for (const label of ["neutral", "combined"]) {
      const fixture = {
        ...data.fixtures.find((f) => !f.mirrored && f.label === label),
        side,
      };
      const report = await page.evaluate(
        async ({ model, fixture, geometryId }) => {
          window.fkScene?.dispose();
          document.getElementById("fk-audit")?.remove();
          document.getElementById("root").style.display = "none";
          const host = document.createElement("div");
          host.id = "fk-audit";
          Object.assign(host.style, {
            width: "1200px",
            height: "800px",
            position: "relative",
          });
          document.body.append(host);
          const { createRecordedPoseProvider, recordedSceneSource } =
            await import("/src/emg/recordedPose.mjs");
          const { createScene } = await import("/src/hand/scene.mjs");
          const frame = createRecordedPoseProvider(model, {
            geometryId,
          }).calibration(fixture.angles, fixture.side);
          window.fkSource = recordedSceneSource(frame);
          window.fkScene = createScene(host, window.fkSource);
          window.fkScene.view("detail");
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          window.fkScene.draw(
            { shell: true, opacity: 0.5, labels: false },
            false,
          );
          return {
            side: fixture.side,
            label: fixture.label,
            distortionMm: frame.displayTipDistortionMm,
            canvas: host.querySelectorAll("canvas").length,
          };
        },
        { model: data.model, fixture, geometryId: data.geometrySha256 },
      );
      await page
        .locator("#fk-audit")
        .screenshot({ path: path.join(output, `${side}-${label}.png`) });
      results.push(report);
    }
  const solverRequests = requests.filter((p) =>
    /\/physics\.mjs|rapier/i.test(p),
  );
  assert.deepEqual(solverRequests, []);
  await page.evaluate(() => {
    window.fkSource.setFrame({ valid: false, side: "right", poses: null });
    window.fkScene.draw();
  });
  await page.goto("http://127.0.0.1:5178/?view=hand");
  await page.locator(".hand-viewport canvas").waitFor();
  await page
    .getByText("Building articulated hand…", { exact: true })
    .waitFor({ state: "hidden" });
  await page.locator("#hand-tool-appearance").click();
  await page.getByRole("button", { name: "Anatomy view", exact: true }).click();
  await page
    .locator(".hand-viewport")
    .screenshot({ path: path.join(output, "legacy-physics.png") });
  assert.equal(await page.locator(".hand-viewport [role=alert]").count(), 0);
  assert.deepEqual(errors, []);
  await fs.writeFile(
    path.join(output, "visual.json"),
    JSON.stringify(
      {
        browser: await browser.version(),
        results,
        solverRequestsDuringReference: solverRequests,
        legacyViewportAlerts: 0,
        pageErrors: errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Both sides/neutral/combined rendered without solver imports; legacy physics view passed.",
  );
} finally {
  await browser.close();
}
