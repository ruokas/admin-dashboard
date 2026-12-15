/* eslint-env node */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const root = new URL('../../', import.meta.url);
const origin = 'http://127.0.0.1:4317';
createServer(async (req, res) => {
  const path = new URL(req.url, origin).pathname;
  res.setHeader('Cache-Control', 'no-store');
  if (
    req.headers.host !== new URL(origin).host ||
    req.method !== 'GET' ||
    !/^\/(index\.html|[a-z0-9-]+\.js|styles\/(components\/)?[a-z0-9-]+\.css|prototypes\/routes\/routes\.(js|css))?$/.test(
      path,
    )
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const html = path === '/' || path === '/index.html';
    let body = await readFile(
      new URL(html ? 'index.html' : path.slice(1), root),
      'utf8',
    );
    if (html)
      body = body
        .replace('src="app.js"', 'src="prototypes/routes/routes.js"')
        .replace('Admin skydelis', 'ED Hub · Maršrutų prototipas')
        .replace(
          '</head>',
          '<link rel="stylesheet" href="prototypes/routes/routes.css"></head>',
        );
    res.setHeader(
      'Content-Type',
      (html
        ? 'text/html'
        : path.endsWith('.css')
          ? 'text/css'
          : 'text/javascript') + '; charset=utf-8',
    );
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4317, '127.0.0.1', () => console.log(origin));
