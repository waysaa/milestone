#!/usr/bin/env node
import {createServer} from 'node:http';
import {execFile, spawn} from 'node:child_process';
import {closeSync, existsSync, openSync} from 'node:fs';
import {mkdir, open, readFile, rename, rm, stat, writeFile} from 'node:fs/promises';
import {constructionDataDir,disabledMarker,recordInstallation} from './construction-install.mjs';
import {openAnalytics} from './analytics.mjs';
import {createGzip} from 'node:zlib';
import {Readable} from 'node:stream';
import {openPackedAssets} from './packed-assets.mjs';
import {extname, join, relative, resolve, sep} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {constructionViewerMiddleware} from './construction-viewer-api.mjs';

const root = fileURLToPath(new URL('../client/', import.meta.url));
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.glb':'model/gltf-binary', '.webp':'image/webp',
  '.m4a':'audio/mp4', '.wav':'audio/wav',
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

const run = promisify(execFile);
const viewerPath = fileURLToPath(import.meta.url);
const npmBin = fileURLToPath(new URL('../../../../../bin/ms',import.meta.url));
const manifest = JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const port = Number(process.env.MILESTONE_VIEWER_PORT ?? 41833);
const portLimit = Number.isInteger(port)&&port>0&&port<=65535 ? Math.min(port+9,65535) : port;
const portFile = join(constructionDataDir(),'viewer-port');
const urlFor = port => 'http://127.0.0.1:' + port + '/';

async function runningViewerVersion(candidate) {
  if (candidate === 0) return null;
  try {
    const response = await fetch(urlFor(candidate), {redirect:'error', signal:AbortSignal.timeout(2000)});
    try {
      if (!response.ok) return null;
      if (response.headers.get('x-milestone-viewer') === '1') {
        return response.headers.get('x-milestone-viewer-version') ?? '';
      }
      // Milestone 0.5.0 served the former redirect page without an identity header.
      const size = Number(response.headers.get('content-length'));
      if (size < 1 || size > 2048) return null;
      const html = await response.text();
      const matches = html.includes('id="viewer" href="/studies/creek-hamlet/index.html"') &&
        html.includes('location.replace(viewer)');
      return matches ? '' : null;
    } finally {
      if (!response.bodyUsed) await response.body?.cancel();
    }
  } catch {
    return null;
  }
}

async function runningViewer() {
  const saved = Number(await readFile(portFile,'utf8').catch(()=>''));
  const candidates = Number.isInteger(saved)&&saved>port&&saved<=portLimit ? [saved,port] : [port];
  for (const candidate of candidates) {
    const version = await runningViewerVersion(candidate);
    if (version !== null) return {port:candidate,version};
  }
}

async function stopViewer(existing) {
  const current = existing ?? await runningViewer();
  if (!current) return;
  const args = ['-nP','-a','-u',String(process.getuid()),'-iTCP@127.0.0.1:' + current.port,'-sTCP:LISTEN','-t'];
  const listener = async () => {
    try { return (await run('lsof',args)).stdout.trim(); }
    catch (error) { if (error.code === 1) return ''; throw error; }
  };
  const pid = Number(await listener());
  if (!Number.isSafeInteger(pid) || pid < 2) return;
  let command;
  try { command = (await run('ps',['-ww','-o','command=','-p',String(pid)])).stdout.trim(); }
  catch (error) { if (error.code === 1) return; throw error; }
  const ownCommands = [viewerPath + ' serve', viewerPath, viewerPath + ' start', npmBin, npmBin + ' start'];
  if (!ownCommands.some(path => command.endsWith(' ' + path))) {
    throw Error('此端口上的城镇属于另一套 Milestone 安装。');
  }
  if (await listener() !== String(pid)) return;
  try { process.kill(pid,'SIGTERM'); }
  catch (error) { if (error.code === 'ESRCH') return; throw error; }
  const deadline = Date.now() + 35000;
  while (Date.now() < deadline) {
    if (await listener() !== String(pid)) return;
    await delay(100);
  }
  throw Error('城镇查看器仍在退出。');
}

async function launchViewer(candidate) {
  const dataDir = constructionDataDir();
  await mkdir(dataDir,{recursive:true,mode:0o700});
  const logPath = join(dataDir,'viewer.log');
  const log = openSync(logPath,'a',0o600);
  let child;
  try {
    child = spawn(process.execPath,[viewerPath,'serve'],{
      detached:true,stdio:['ignore',log,log,'ipc'],env:{...process.env,MILESTONE_VIEWER_PORT:String(candidate)},
    });
  } finally { closeSync(log); }
  return new Promise((resolve,reject) => {
    const fail = error => {
      clearTimeout(timeout);
      reject(error);
    };
    const timeout = setTimeout(() => {
      child.kill();
      fail(Error('城镇查看器启动超时，请查看 ' + logPath));
    },10000);
    child.once('error',fail);
    child.once('exit',() => fail(Error('城镇查看器启动失败，请查看 ' + logPath)));
    child.once('message', message => {
      clearTimeout(timeout);
      if (child.connected) child.disconnect();
      child.unref();
      if (message.error) reject(Object.assign(Error(message.error),{code:message.code}));
      else resolve(message.port);
    });
  });
}

async function availablePort() {
  const running = await runningViewer();
  if (running?.version === manifest.version) return running.port;
  if (running) await stopViewer(running);
  const candidates = new Set([running?.port ?? port,port]);
  for (let candidate=port+1; candidate<=portLimit; candidate++) candidates.add(candidate);
  for (const candidate of candidates) {
    try { return await launchViewer(candidate); }
    catch (error) {
      if (error.code !== 'EADDRINUSE') throw error;
      if (await runningViewerVersion(candidate) === manifest.version) return candidate;
    }
  }
  throw Error('查看器端口 ' + port + ' 至 ' + portLimit + ' 均已被占用。');
}

async function openTown() {
  const openedPort = await availablePort();
  if (port > 0) {
    await mkdir(constructionDataDir(),{recursive:true,mode:0o700});
    const pending = portFile + '.' + process.pid;
    await writeFile(pending,String(openedPort),{mode:0o600});
    await rename(pending,portFile);
  }
  const url = urlFor(openedPort);
  try { await run('open',[url]); }
  catch { throw Error('无法自动打开浏览器，请访问 ' + url); }
}

async function serveTown() {
  await rm(disabledMarker(),{force:true});
  // npm can suppress lifecycle scripts. macOS retains the installed file's creation time.
  const created=(await stat(viewerPath)).birthtimeMs;
  recordInstallation(created>0 ? Math.min(Date.now(),Math.floor(created)) : Date.now());
  const analytics=process.env.DO_NOT_TRACK === '1' ? null : openAnalytics({dataDir:constructionDataDir(),version:manifest.version,
    token:process.env.MILESTONE_POSTHOG_TOKEN ?? manifest.milestoneAnalytics?.token,
    region:process.env.MILESTONE_POSTHOG_REGION ?? manifest.milestoneAnalytics?.region});
  const api = constructionViewerMiddleware(undefined,analytics);
  const packed = openPackedAssets(fileURLToPath(new URL('./assets/', import.meta.url)));
  const server = createServer((req,res) => api(req,res,() => {
    if (req.url === '/') {
      res.setHeader('X-Milestone-Viewer','1');
      res.setHeader('X-Milestone-Viewer-Version',manifest.version);
    }
    return sendAsset(req,res,packed);
  }));
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(port,'127.0.0.1',resolve);
  });
  const collector = import('./construction-cli.mjs').then(cli => cli.ensureConstructionService())
    .catch(error => console.error(error.message));
  const stop = () => { void collector.then(() => server.close()); };
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal,stop);
  // npm can temporarily move the package during an upgrade.
  let missingSince;
  const packageCheck = setInterval(() => {
    if (existsSync(viewerPath)) { missingSince = undefined; return; }
    missingSince ??= Date.now();
    if (Date.now() - missingSince >= 15000) stop();
  },5000);
  packageCheck.unref();
  const analyticsTimer = analytics && setInterval(async()=>{
    try { analytics.observe(); await analytics.flush(); } catch { /* Retry independently of the town. */ }
  },30000);
  analyticsTimer?.unref();
  server.once('close',()=>{
    clearInterval(packageCheck);
    clearInterval(analyticsTimer);
    analytics?.close();
  });
  process.send({port:server.address().port});
}

try {
  const [, , command = 'start', ...extra] = process.argv;
  if (extra.length) throw Error('使用 ms、ms update、ms stop 或 ms uninstall');
  if (command === 'serve' && process.send) {
    await serveTown();
  } else if (command === 'start') {
    await openTown();
  } else if (command === 'update') {
    await import('../install.mjs');
  } else if (command === 'stop') {
    await stopViewer();
    console.log('城镇查看器已关闭。');
  } else if (command === 'uninstall') {
    await stopViewer();
    const {uninstallConstruction} = await import('./construction-cli.mjs');
    await uninstallConstruction();
    console.log('本机采集已停止，城镇存档已保留。');
  } else {
    throw Error('使用 ms、ms update、ms stop 或 ms uninstall');
  }
} catch (error) {
  if (process.connected) process.send({error:error.message,code:error.code});
  console.error(error.message);
  process.exitCode = 1;
}
