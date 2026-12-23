import { createReadStream, stat } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number.parseInt(process.env.PORT ?? '8080', 10);
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((request, response) => {
  const requestPath = request.url ?? '/';
  console.log(`${request.method ?? 'UNKNOWN'} ${requestPath}`);
  response.setHeader('Cache-Control', 'no-store');

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(requestPath, 'http://localhost').pathname);
  } catch {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Bad request path');
    return;
  }

  const relativePath = pathname.replace(/^\/+/, '');
  let filePath = path.resolve(gameRoot, relativePath);
  if (filePath !== gameRoot && !filePath.startsWith(`${gameRoot}${path.sep}`)) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Forbidden');
    return;
  }
  if (pathname.endsWith('/') || relativePath === '') filePath = path.join(filePath, 'index.html');

  stat(filePath, (error, details) => {
    if (error) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    if (details.isDirectory()) filePath = path.join(filePath, 'index.html');
    stat(filePath, (indexError, fileDetails) => {
      if (indexError || !fileDetails.isFile()) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not found');
        return;
      }
      const type = contentTypes[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
      response.writeHead(200, { 'Content-Type': type, 'Content-Length': fileDetails.size });
      if (request.method === 'HEAD') response.end();
      else createReadStream(filePath).pipe(response);
    });
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Serving ${gameRoot} at http://localhost:${port}`);
});
