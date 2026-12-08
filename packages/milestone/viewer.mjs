#!/usr/bin/env node
import {createServer} from 'node:http';
import {open,stat,rm} from 'node:fs/promises';
import {disabledMarker,recordInstallation} from './construction-install.mjs';
import {createGzip} from 'node:zlib';
import {Readable} from 'node:stream';
import {openPackedAssets} from './packed-assets.mjs';
import {extname, relative, resolve, sep} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {constructionViewerMiddleware} from './construction-viewer-api.mjs';

const root = fileURLToPath(new URL('../client/', import.meta.url));
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.glb':'model/gltf-binary', '.webp':'image/webp',
  '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.wasm':'application/wasm',
};
async function sendAsset(req, res, packed) {
  if (!['HEAD','GET'].includes(req.method)) {
    res.writeHead(405, {Allow:'GET, HEAD'}).end();
    return;
  }
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400).end(); return; }
  const path = resolve(root, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
  if (!path.startsWith(resolve(root) + sep) || path.includes('\0')) {
    res.writeHead(404).end();
    return;
  }
  let file;
  try {
    const entry = packed.files.get(relative(root, path));
    if (entry) {
      const bundle = path.endsWith('.gz');
      const rawModel = bundle && req.headers.accept?.split(',').some(type => type.trim() === 'model/gltf-binary');
      const gzip = bundle && !rawModel;
      const headers = {'Content-Type':gzip ? 'application/gzip' : rawModel ? types['.glb'] : types[extname(path)] ?? 'application/octet-stream',
        'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff'};
      const directBrotli = !gzip && entry.group.files.length === 1 && entry.group.name.endsWith('.br');
      const vary = [bundle && 'Accept', directBrotli && 'Accept-Encoding'].filter(Boolean);
      if (vary.length) headers.Vary = vary.join(', ');
      if (directBrotli && req.headers['accept-encoding']?.split(',').some(value => value.trim() === 'br')) {
        file = await open(entry.group.path);
        headers['Content-Encoding'] = 'br';
        headers['Content-Length'] = (await file.stat()).size;
        res.writeHead(200, headers);
        if (req.method === 'HEAD') res.end();
        else await pipeline(file.createReadStream(), res);
        return;
      }
      if (!gzip) headers['Content-Length'] = entry.size;
      if (req.method === 'HEAD') { res.writeHead(200, headers).end(); return; }
      const bytes = await packed.read(entry);
      res.writeHead(200, headers);
      if (gzip) await pipeline(Readable.from([bytes]), createGzip(), res);
      else res.end(bytes);
      return;
    }
    file = await open(path);
    const stat = await file.stat();
    if (!stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, {'Content-Type':types[extname(path)] ?? 'application/octet-stream',
      'Content-Length':stat.size, 'X-Content-Type-Options':'nosniff', 'Cache-Control':/^\/assets\/shared-[0-9a-f]{64}\.(bin|jpg|png)$/.test(pathname)
        ? 'public, max-age=31536000, immutable' : 'no-cache'});
    if (req.method === 'HEAD') res.end();
    else await pipeline(file.createReadStream(), res);
  } catch (error) {
    if (!res.headersSent) res.writeHead(['ENOENT','ENOTDIR'].includes(error.code) ? 404 : 500).end();
    else res.destroy();
  } finally { await file?.close(); }
}

if (process.argv.length === 3 && process.argv[2] === 'uninstall') {
  const {uninstallConstruction} = await import('./construction-cli.mjs');
  await uninstallConstruction();
  console.log('本机采集已停止，城镇存档已保留。');
} else if (process.argv.length > 3 || (process.argv[2] && process.argv[2] !== 'start')) {
  console.error('使用 ms start 启动五代城镇，ms uninstall 解除本机接入');
  process.exitCode = 1;
} else {
  await rm(disabledMarker(),{force:true});
  const api = constructionViewerMiddleware();
  // npm can suppress lifecycle scripts. macOS retains the installed file's creation time.
  const created=(await stat(fileURLToPath(import.meta.url))).birthtimeMs;
  recordInstallation(created>0 ? Math.min(Date.now(),Math.floor(created)) : Date.now());
  const packed = openPackedAssets(fileURLToPath(new URL('./assets/', import.meta.url)));
  const server = createServer((req,res) => api(req,res,() => sendAsset(req,res,packed)));
  server.once('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(Number(process.env.MILESTONE_VIEWER_PORT ?? 41833), '127.0.0.1', () => {
    console.log('五代城镇 http://127.0.0.1:' + server.address().port + '/');
  });
}
