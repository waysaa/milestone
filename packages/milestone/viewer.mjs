#!/usr/bin/env node
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {open,readFile,stat,rm} from 'node:fs/promises';
import {constructionDataDir,disabledMarker,recordInstallation} from './construction-install.mjs';
import {openAnalytics} from './analytics.mjs';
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

async function isRunningViewer(url) {
  try {
    const response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(2000)});
    try {
      if (!response.ok) return false;
      if (response.headers.get('x-milestone-viewer') === '1') return true;
      // The 0.5.0 viewer serves the same entry page without the identity header.
      const home = await readFile(resolve(root, 'index.html'));
      return Number(response.headers.get('content-length')) === home.length &&
        home.equals(Buffer.from(await response.arrayBuffer()));
    } finally {
      if (!response.bodyUsed) await response.body?.cancel();
    }
  } catch {
    return false;
  }
}

function openTown(url) {
  execFile('open', [url], error => {
    if (error) console.error('无法自动打开浏览器，请访问 ' + url);
  });
}

if (process.argv.length === 3 && process.argv[2] === 'update') {
  await import('../install.mjs');
} else if (process.argv.length === 3 && process.argv[2] === 'uninstall') {
  const {uninstallConstruction} = await import('./construction-cli.mjs');
  await uninstallConstruction();
  console.log('本机采集已停止，城镇存档已保留。');
} else if (process.argv.length > 3 || (process.argv[2] && process.argv[2] !== 'start')) {
  console.error('使用 ms start 启动五代城镇，ms update 下载并升级，ms uninstall 解除本机接入');
  process.exitCode = 1;
} else {
  await rm(disabledMarker(),{force:true});
  // npm can suppress lifecycle scripts. macOS retains the installed file's creation time.
  const created=(await stat(fileURLToPath(import.meta.url))).birthtimeMs;
  recordInstallation(created>0 ? Math.min(Date.now(),Math.floor(created)) : Date.now());
  const manifest=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  const analytics=process.env.DO_NOT_TRACK === '1' ? null : openAnalytics({dataDir:constructionDataDir(),version:manifest.version,
    token:process.env.MILESTONE_POSTHOG_TOKEN ?? manifest.milestoneAnalytics?.token,
    region:process.env.MILESTONE_POSTHOG_REGION ?? manifest.milestoneAnalytics?.region});
  const api = constructionViewerMiddleware(undefined,analytics);
  const packed = openPackedAssets(fileURLToPath(new URL('./assets/', import.meta.url)));
  const port = Number(process.env.MILESTONE_VIEWER_PORT ?? 41833);
  const urlFor = port => 'http://127.0.0.1:' + port + '/';
  const server = createServer((req,res) => api(req,res,() => {
    if (req.url === '/') res.setHeader('X-Milestone-Viewer','1');
    return sendAsset(req,res,packed);
  }));
  server.once('error', async error => {
    if (error.code === 'EADDRINUSE' && await isRunningViewer(urlFor(port))) {
      openTown(urlFor(port));
      return;
    }
    console.error(error.code === 'EADDRINUSE' ? '端口 ' + port + ' 已被其他程序占用。' : error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    if (analytics) {
      const timer=setInterval(async()=>{
        try { analytics.observe(); await analytics.flush(); } catch { /* Retry independently of the town. */ }
      },30000);
      timer.unref();
      server.once('close',()=>{clearInterval(timer);analytics.close();});
    }
    openTown(urlFor(server.address().port));
  });
}
