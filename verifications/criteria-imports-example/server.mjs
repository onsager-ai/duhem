import { createServer } from "node:http";

const pages = {
  "/alpha": '<h1 data-testid="alpha-title">Alpha dashboard</h1><p data-testid="alpha-support">Alpha support</p>',
  "/beta": '<h1 data-testid="beta-heading">Beta workspace</h1>',
};
const port = Number(process.argv[2] ?? 47856);
const server = createServer((request, response) => {
  const page = Object.hasOwn(pages, request.url) ? pages[request.url] : undefined;
  response.writeHead(page ? 200 : 404, { "Content-Type": "text/html; charset=utf-8" });
  response.end(page ? `<!doctype html><html lang="en"><main>${page}</main></html>` : "Not found");
});
server.listen(port, "127.0.0.1", () => {
  console.log(`http://127.0.0.1:${server.address().port}`);
});
