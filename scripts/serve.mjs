import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDemoGate } from './demo-gate.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT ?? 4173);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp4': 'video/mp4' };
let localBypass = false;
if (!process.env.DEMO_PASSWORD) {
  try {
    const settings = JSON.parse(await readFile(resolve(root, '.local-prototype.json'), 'utf8'));
    if (typeof settings.skipPassword !== 'boolean') throw new Error('skipPassword must be a boolean.');
    localBypass = settings.skipPassword;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
const demoGate = process.env.DEMO_PASSWORD
  ? JSON.stringify(createDemoGate(process.env.DEMO_PASSWORD))
  : localBypass ? JSON.stringify({ localBypass: true }) : null;

const server = createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  if (pathname === '/demo-gate.json') {
    response.writeHead(demoGate ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(demoGate ?? JSON.stringify({ error: 'Demo password is not configured.' }));
    return;
  }
  const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!file.startsWith(`${root}${sep}`) || !types[extname(file)]) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(file);
    const headers = { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-store', 'Content-Length': body.length };
    if (extname(file) === '.mp4') {
      headers['Accept-Ranges'] = 'bytes';
      const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
      if (range) {
        const start = range[1] ? Number(range[1]) : Math.max(body.length - Number(range[2]), 0);
        const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
        if (start >= body.length || start > end) {
          response.writeHead(416, { 'Content-Range': `bytes */${body.length}` }).end();
          return;
        }
        const chunk = body.subarray(start, end + 1);
        response.writeHead(206, {
          ...headers,
          'Content-Length': chunk.length,
          'Content-Range': `bytes ${start}-${end}/${body.length}`,
        }).end(request.method === 'HEAD' ? undefined : chunk);
        return;
      }
    }
    response.writeHead(200, headers).end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      response.writeHead(404).end('Not found');
    } else {
      console.error(error);
      response.writeHead(500).end('Server error');
    }
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Prototype available at http://127.0.0.1:${server.address().port}`));
