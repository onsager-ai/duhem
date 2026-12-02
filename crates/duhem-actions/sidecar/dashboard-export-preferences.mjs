import assert from "node:assert/strict";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { chromium } from "playwright";

const exportDir = process.argv[2];
if (!exportDir || !existsSync(join(exportDir, "index.html"))) {
  throw new Error("usage: node dashboard-export-preferences.mjs <export-dir>");
}

const root = resolve(exportDir);
const mount = "/export/";
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };
const server = createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://localhost");
  if (!pathname.startsWith(mount)) {
    res.writeHead(404).end();
    return;
  }
  const file = resolve(root, decodeURIComponent(pathname.slice(mount.length)));
  if (!file.startsWith(`${root}${sep}`) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  if (pathname === `${mount}index.html` && searchParams.has("sandbox")) {
    res.setHeader("content-security-policy", "sandbox allow-scripts");
  }
  res.writeHead(200, {
    "content-type": mime[extname(file)] ?? "application/octet-stream",
    "access-control-allow-origin": "*",
  });
  createReadStream(file).pipe(res);
});

const route = "#/run/dashboard-fixture-run";
const legacyRoute = "#/run/dashboard-legacy-run";
const fixtureDefinitionPath = "/api/runs/dashboard-fixture-run/definition";
const legacyDefinitionPath = "/api/runs/dashboard-legacy-run/definition";
const isDefinitionUrl = (url) => /\/api\/runs\/[^/]+\/definition$/.test(new URL(url).pathname);
const diagnosticsDir = process.env.DIAGNOSTICS_DIR;
const browser = await chromium.launch({ headless: true });
let page;
const browserErrors = [];
const legacyDefinitionRequests = [];
const failedDefinitions = [];
try {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const indexUrl = `http://127.0.0.1:${server.address().port}${mount}index.html`;
  page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      browserErrors.push({ type: "console", text: message.text(), location: message.location() });
    }
  });
  page.on("pageerror", (error) => {
    browserErrors.push({ type: "pageerror", message: error.message, stack: error.stack });
  });
  page.on("request", (request) => {
    if (request.url().endsWith(legacyDefinitionPath)) {
      legacyDefinitionRequests.push(request.url());
    }
  });
  page.on("requestfailed", (request) => {
    if (isDefinitionUrl(request.url())) {
      failedDefinitions.push({ url: request.url(), error: request.failure()?.errorText });
    }
  });
  page.on("response", (response) => {
    if (isDefinitionUrl(response.url()) && response.status() >= 400) {
      failedDefinitions.push({ url: response.url(), status: response.status() });
    }
  });
  const fixtureRun = page.getByRole("heading", { name: "Passed dashboard-fixture #1", exact: true });
  const normalWidth = page.getByRole("button", { name: "Use full width", pressed: false });
  const wideWidth = page.getByRole("button", { name: "Use centered width", pressed: true });
  const dark = page.locator("html.dark");

  const [summaryDefinition, sandboxed] = await Promise.all([
    page.waitForEvent("requestfinished", (request) => request.url().endsWith(fixtureDefinitionPath)),
    page.goto(`${indexUrl}?sandbox${route}`),
  ]);
  assert.equal(sandboxed?.status(), 200);
  assert.equal((await summaryDefinition.response())?.status(), 200);
  assert.equal(await page.evaluate(() => {
    try {
      // Probe the native getter itself, before calling any Storage method.
      void window.localStorage;
    } catch (error) {
      return error.name;
    }
  }), "SecurityError");
  await fixtureRun.waitFor();
  await page.getByTestId("run-summary").waitFor();

  const tracePath = join(root, "api/runs/dashboard-fixture-run/trace.jsonl");
  const [firstEvent] = readFileSync(tracePath, "utf8").split("\n", 1);
  const recorded = JSON.parse(firstEvent);
  assert.equal(recorded.kind, "run_started");
  assert.match(recorded.definition, /^verification: duhem-dashboard fixture run$/m);

  await page.goto(`${indexUrl}?sandbox=definition${route}/definition`);
  const renderedYaml = page.getByTestId("vd-yaml");
  await renderedYaml.waitFor();
  assert.equal(await renderedYaml.textContent(), recorded.definition);
  const raw = page.getByRole("link", { name: "raw", exact: true });
  assert.equal(await raw.getAttribute("href"), fixtureDefinitionPath.slice(1));

  await page.goto(`${indexUrl}?sandbox${legacyRoute}`);
  await page.getByTestId("run-summary").waitFor();
  const definitionTab = page.getByRole("tab", { name: "Definition", exact: true });
  assert.equal(await definitionTab.getAttribute("aria-disabled"), "true");
  assert.equal(await raw.count(), 0);

  await page.goto(`${indexUrl}?sandbox=definition${legacyRoute}/definition`);
  await page.getByText("No recorded Definition snapshot is available for this run.").waitFor();
  assert.equal(await raw.count(), 0);

  await page.goto(`${indexUrl}?sandbox${route}`);
  await fixtureRun.waitFor();
  await normalWidth.waitFor();
  await dark.waitFor();
  await page.emulateMedia({ colorScheme: "light" });
  await dark.waitFor({ state: "detached" });

  const ordinary = await page.goto(`${indexUrl}${route}`);
  assert.equal(ordinary?.status(), 200);
  await fixtureRun.waitFor();
  await normalWidth.click();
  await page.getByRole("button", { name: "Toggle theme", exact: true }).click();
  await page.getByRole("menuitem", { name: "Dark", exact: true }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem("duhem-width")), "wide");
  assert.equal(await page.evaluate(() => localStorage.getItem("duhem-theme")), "dark");
  await page.reload();
  await fixtureRun.waitFor();
  await wideWidth.waitFor();
  await dark.waitFor();
  assert.deepEqual(legacyDefinitionRequests, [], "neither legacy view should request a Definition");
  assert.deepEqual(failedDefinitions, [], "Definition requests should succeed on both routes");
} catch (error) {
  if (diagnosticsDir && page) {
    try {
      mkdirSync(diagnosticsDir, { recursive: true });
      const captures = [
        ["page.png", () => page.screenshot({ path: join(diagnosticsDir, "page.png"), fullPage: true })],
        ["page.html", async () => writeFileSync(join(diagnosticsDir, "page.html"), await page.content())],
        ["browser-errors.json", () => writeFileSync(join(diagnosticsDir, "browser-errors.json"), JSON.stringify(browserErrors, null, 2))],
      ];
      for (const [name, capture] of captures) {
        try {
          await capture();
        } catch (captureError) {
          console.error(`Failed to capture ${name}: ${captureError.message}`);
        }
      }
    } catch (captureError) {
      console.error(`Failed to prepare browser diagnostics: ${captureError.message}`);
    }
  }
  throw error;
} finally {
  try {
    await browser.close();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}
