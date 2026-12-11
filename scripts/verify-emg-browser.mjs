// Opt-in real-data acceptance: external Playwright installation + converted local folder.
// Raw probes remain outside Git. No recording bytes are served by Vite or sent over HTTP.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, packageRoot, probeFile, evidenceRoot] = process.argv.slice(2);
if (!evidenceRoot)
  throw new Error(
    "Usage: node scripts/verify-emg-browser.mjs <external-playwright-node_modules> <converted-folder> <external-probes.json> <evidence-folder>",
  );
const { chromium } = await import(
  pathToFileURL(path.join(toolsRoot, "playwright/index.mjs"))
);
const probes = JSON.parse(await fs.readFile(probeFile, "utf8"));
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    }),
    errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) =>
    requests.push({ url: r.url(), method: r.method() }),
  );
  await page.goto("http://127.0.0.1:5178/?view=log");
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
  await panel.getByLabel("Choose converted folder").setInputFiles(packageRoot);
  await panel
    .getByText("2 available · 25251 metadata-only", { exact: true })
    .waitFor();
  await panel
    .getByRole("button", { name: "Inspect recording" })
    .first()
    .click();
  await panel.getByText(/142,674 samples/).waitFor();
  await panel.getByLabel("Sample index").fill("71337");
  await panel.getByRole("button", { name: "Read sample" }).click();
  await panel.getByText(/Source time:/).waitFor();
  await panel.getByLabel("Sample index").fill("142674");
  await panel.getByRole("button", { name: "Read sample" }).click();
  await panel.getByRole("alert").filter({ hasText: "Invalid range" }).waitFor();
  await panel.getByLabel("Sample index").fill("71337");
  await panel.getByRole("button", { name: "Read sample" }).click();
  await panel.getByText(/Source time:/).waitFor();
  await panel
    .getByLabel("Availability", { exact: true })
    .selectOption("metadata-only");
  await panel.getByText(/25251 matches/).waitFor();
  await panel.getByLabel("Side", { exact: true }).selectOption("right");
  await page.getByRole("tab", { name: "Signals", exact: true }).click();
  await page.getByRole("tab", { name: "Data Logs", exact: true }).click();
  assert.equal(await panel.getByLabel("Sample index").inputValue(), "71337");
  const result = await page.evaluate(async (probes) => {
    const { openLibrary } = await import("/src/emg/recording.mjs");
    const { createImportClient } = await import("/src/emg/importClient.mjs");
    const library = await openLibrary(window.acceptanceFiles),
      client = createImportClient();
    const loaded = await client.call("import", {
      files: window.acceptanceFiles,
    });
    const records = [];
    for (const id of [...new Set(probes.map((p) => p.id))]) {
      const adapter = await library.open(id);
      await client.call("open", { id });
      const cancellation = new AbortController();
      const cancelled = client.call("range", { start: 0, end: 32768 }, cancellation.signal);
      cancellation.abort();
      let cancellationObserved = false;
      try { await cancelled; } catch (error) { cancellationObserved = error.name === "AbortError"; }
      if (!cancellationObserved) throw new Error("Worker cancellation failed");
      let checks = 0;
      for (const p of probes.filter((p) => p.id === id)) {
        for (const sample of [
          await adapter.readRange(p.index, p.index + 1),
          await client.call("range", { start: p.index, end: p.index + 1 }),
        ]) {
          if (
            sample.time[0] !== p.time ||
            sample.valid[0] !== p.valid ||
            Array.from(sample.emg).some((v, i) => v !== p.emg[i]) ||
            Array.from(sample.angles).some((v, i) => v !== p.angles[i])
          )
            throw new Error("HDF5/browser parity failed");
        }
        if ((await adapter.lowerBound(p.time)) !== p.index)
          throw new Error("Timestamp lookup mismatch");
        const timed = await client.call("timeRange", {
          start: p.time,
          end: p.time + 0.000001,
        });
        if (
          timed.start !== p.index ||
          timed.count !== 1 ||
          timed.time[0] !== p.time
        )
          throw new Error("Worker time range mismatch");
        checks++;
      }
      // Bounded long request must fail rather than silently truncate.
      let rejected = false;
      try {
        await adapter.readRange(0, 32769);
      } catch {
        rejected = true;
      }
      if (!rejected) throw new Error("Range cap not enforced");
      records.push({
        id,
        exactHdf5Probes: checks,
        cacheBytes: adapter.cachedBytes,
        rangeCapRejected: rejected,
        workerCancellation: cancellationObserved,
      });
      adapter.dispose();
    }
    await client.call("disconnect");
    client.dispose();
    let disconnected = false;
    try { await client.call("filter"); } catch { disconnected = true; }
    if (!disconnected) throw new Error("Disposed client accepted work");
    library.dispose();
    return { loaded, records };
  }, probes);
  await panel
    .getByLabel("Availability", { exact: true })
    .selectOption("available");
  await panel.getByLabel("Side", { exact: true }).selectOption("all");
  await panel
    .getByText("2 matches · showing up to 100.", { exact: false })
    .waitFor();
  await panel.screenshot({ path: path.join(evidenceRoot, "local-import.png") });
  await panel.getByRole("button", { name: "Disconnect", exact: true }).click();
  assert.equal(await panel.getByLabel("Sample index").count(), 0);
  assert.deepEqual(errors, []);
  const nonlocal = requests.filter(
    (r) =>
      !r.url.startsWith("http://127.0.0.1:5178/") &&
      !r.url.startsWith("ws://127.0.0.1:5178/"),
  );
  assert.ok(
    nonlocal.every(
      (r) =>
        r.url ===
          "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" ||
        r.url.startsWith("https://fonts.gstatic.com/s/inter/"),
    ),
  );
  assert.equal(requests.filter((r) => r.method !== "GET").length, 0);
  await fs.writeFile(
    path.join(evidenceRoot, "browser.json"),
    JSON.stringify(
      {
        browser: await browser.version(),
        ...result,
        ui: {
          folderImport: true,
          availabilityFilter: true,
          sideFilter: true,
          tabStatePreserved: true,
          sampleRead: true,
          invalidIndexError: true,
          disconnect: true,
        },
        pageErrors: errors,
        nonlocalRequests: nonlocal,
        nonGetRequests: 0,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Real folder import, browser/worker HDF5 parity, filters, tab preservation and disconnect passed.",
  );
} finally {
  await browser.close();
}
