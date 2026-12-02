import assert from "node:assert/strict";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const root = process.argv[2];
if (!root || !existsSync(join(root, "index.html"))) {
  throw new Error("usage: node dashboard-export-preferences.mjs <export-dir>");
}

const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };
const server = createServer((req, res) => {
  if (req.url === "/sandbox") {
    res.writeHead(200, { "content-type": "text/html" });
    res.end('<iframe title="export" sandbox="allow-scripts" src="/export/#/run/dashboard-fixture-run"></iframe>');
    return;
  }
  const rel = normalize(decodeURIComponent((req.url ?? "/").replace(/^\/export\/?/, ""))).replace(/^\.\.(\/|\\)/, "");
  const file = join(root, rel || "index.html");
  if (!file.startsWith(`${root}/`) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    "content-type": mime[extname(file)] ?? "application/octet-stream",
    "access-control-allow-origin": "*",
  });
  createReadStream(file).pipe(res);
});

const address = await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address())));
const base = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ colorScheme: "light" });
  await page.goto(`${base}/sandbox`);
  const frame = page.frameLocator("iframe[title=export]");
  await frame.getByRole("heading", { name: "Duhem" }).waitFor();
  await frame.getByText("dashboard-fixture-run").waitFor();
  await assert.doesNotReject(() => frame.getByRole("button", { name: "Use full width" }).waitFor());
  await assert.doesNotReject(() => frame.getByRole("button", { name: "Toggle theme (current: light)" }).waitFor());

  await page.goto(`${base}/export/#/run/dashboard-fixture-run`);
  await page.getByText("dashboard-fixture-run").waitFor();
  await page.getByRole("button", { name: "Use full width" }).click();
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.getByRole("menuitem", { name: "Dark" }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem("duhem-width")), "wide");
  assert.equal(await page.evaluate(() => localStorage.getItem("duhem-theme")), "dark");
  await page.reload();
  await page.getByText("dashboard-fixture-run").waitFor();
  await page.getByRole("button", { name: "Use centered width" }).waitFor();
  await page.getByRole("button", { name: "Toggle theme (current: dark)" }).waitFor();
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
