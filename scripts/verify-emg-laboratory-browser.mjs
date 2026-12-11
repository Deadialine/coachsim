import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const [toolsRoot, evidenceRoot] = process.argv.slice(2),
  out = evidenceRoot ?? "docs/emg-hand-pose/evidence/phase08";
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
  await page
    .getByRole("button", { name: "Acquisition reconstruction", exact: true })
    .click();
  const lab = page.getByRole("region", {
    name: "Acquisition reconstruction",
    exact: true,
  });
  await lab.locator("canvas").waitFor();
  await page.waitForTimeout(500);
  assert.equal(await lab.getByRole("alert").count(), 0);
  await lab.screenshot({ path: path.join(out, "laboratory-overview.png") });
  const first = await lab.locator("canvas").screenshot();
  for (const name of [
    "Front view",
    "Top view",
    "Overview view",
    "Zoom in",
    "Zoom out",
  ]) {
    await lab.getByRole("button", { name, exact: true }).click();
    await page.waitForTimeout(150);
  }
  await lab.getByRole("button", { name: "Front view", exact: true }).click();
  await page.waitForTimeout(200);
  assert.notDeepEqual(await lab.locator("canvas").screenshot(), first);
  const box = await lab.locator("canvas").boundingBox();
  const before = await lab.locator("canvas").screenshot();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.6, {
    steps: 8,
  });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.notDeepEqual(await lab.locator("canvas").screenshot(), before);
  for (const name of [
    "Participant",
    "26 optical cameras",
    "Two wristbands",
    "Capture volume",
    "Instruction display",
    "Acquisition workstation",
  ]) {
    await lab.getByRole("button", { name, exact: true }).click();
    assert.equal(
      await lab
        .getByRole("button", { name, exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
  }
  for (let i = 0; i < 6; i++) {
    await lab.getByLabel("Procedure step").selectOption(String(i));
    assert.match(
      await lab.locator("aside").innerText(),
      new RegExp(`${i + 1} / 6`),
    );
  }
  assert.equal(
    await lab
      .getByRole("button", { name: "Next step", exact: true })
      .isDisabled(),
    true,
  );
  await lab.getByRole("button", { name: "Previous step", exact: true }).click();
  assert.equal(await lab.getByLabel("Procedure step").inputValue(), "4");
  await lab.getByRole("button", { name: "Next step", exact: true }).click();
  await lab
    .getByRole("button", { name: "Two wristbands", exact: true })
    .click();
  await page.waitForTimeout(300);
  await lab.screenshot({ path: path.join(out, "laboratory-bands.png") });
  await lab
    .getByText("Research setup sources and reconstruction limits", {
      exact: true,
    })
    .click();
  assert.equal(await lab.locator("tbody tr").count(), 6);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  );
  await lab.screenshot({ path: path.join(out, "laboratory-mobile.png") });
  for (let i = 0; i < 3; i++) {
    await page
      .getByRole("button", { name: "Recorded playback", exact: true })
      .click();
    assert.equal(await lab.count(), 0);
    await page
      .getByRole("button", { name: "Acquisition reconstruction", exact: true })
      .click();
    await page.waitForTimeout(100);
    assert.equal(await lab.locator("canvas").count(), 1);
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    path.join(out, "laboratory-browser.json"),
    JSON.stringify(
      {
        browser: browser.version(),
        checks: [
          "no-data reconstruction",
          "six equipment controls",
          "six steps and bounds",
          "view/zoom buttons",
          "orbit changes rendered image",
          "source table",
          "390px layout",
          "three dispose/remount cycles",
        ],
        errors,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
