import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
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
const browser = await chromium.launch({ headless: true });
try {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const indexUrl = `http://127.0.0.1:${server.address().port}${mount}index.html`;
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    colorScheme: "dark",
  });
  const fixtureRun = page.getByRole("heading", { name: /pass.*duhem-dashboard fixture run/i });
  const normalWidth = page.getByRole("button", { name: "Use full width", pressed: false });
  const wideWidth = page.getByRole("button", { name: "Use centered width", pressed: true });
  const dark = page.locator("html.dark");

  const sandboxed = await page.goto(`${indexUrl}?sandbox${route}`);
  assert.equal(sandboxed?.status(), 200);
  assert.equal(await page.evaluate(() => {
    try {
      // Probe the native getter itself, before calling any Storage method.
      void window.localStorage;
    } catch (error) {
      return error.name;
    }
  }), "SecurityError");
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
} finally {
  try {
    await browser.close();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}
