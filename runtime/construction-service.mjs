import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {randomBytes, randomInt} from 'node:crypto';
import {taskLines, reviseTaskAssignments} from './construction-tasks.mjs';
import {createDiscovery} from './construction-discovery.mjs';
import {constructionWorld} from './construction-progress.mjs';
import {catalogue, catalogueVersion, eraPlanVersions} from './construction-catalog.mjs';

export const constructionDataDir = () => process.env.CONSTRUCTION_DATA_DIR || join(homedir(),'Library','Application Support','Three Era Town');
export const servicePort = () => Number(process.env.CONSTRUCTION_PORT || 41832);
const eras = ['ancient','medieval','sailing','industrial','modern'];
const isLoopback = name => ['localhost','127.0.0.1'].includes(name);

export function createConstructionService({dataDir = constructionDataDir(), port = servicePort(), discovery = createDiscovery(), project = constructionWorld, interval = 5000, now = Date.now} = {}) {
  mkdirSync(dataDir, {recursive:true, mode:0o700});
  const db = new DatabaseSync(join(dataDir,'construction.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS roots(id TEXT PRIMARY KEY,body TEXT NOT NULL);');
  const set = db.prepare('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  const get = key => JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value ?? 'null');
  const put = (key,value) => set.run(key,JSON.stringify(value));
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!get('boundAt')) {
      put('boundAt',now()); put('timeZone',Intl.DateTimeFormat().resolvedOptions().timeZone);
      put('seeds',Object.fromEntries(eras.map(era => [era,randomInt(2**32)]))); put('revision',1);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); db.close(); throw e; }
  const boundAt = get('boundAt'), seeds = get('seeds'), timeZone = get('timeZone');
  let manifests, planVersions, revision, connected = false, issue = '', cache, timer, scanning, closing = false;
  const token = randomBytes(32).toString('hex');
  const readRoots = () => db.prepare('SELECT body FROM roots').all().map(r => JSON.parse(r.body));
  const rootUpsert = db.prepare('INSERT INTO roots VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body WHERE roots.body<>excluded.body');
  function settle() {
    const tasks = taskLines(readRoots(),get('assignments') || {});
    const assignments = Object.fromEntries(tasks.flatMap(line => line.turns.map(turn => [turn.id,line.id])));
    put('assignments',assignments);
    const world = project({seeds,timeZone,tasks,manifests});
    put('world',world);
    return {tasks,world};
  }
  // Commit the blueprints and the matching projected world together. A running
  // first site already has a physical address before it earns any materials.
  db.exec('BEGIN IMMEDIATE');
  try {
    manifests = get('manifests') ?? {};
    const savedVersions = get('planVersions');
    planVersions = savedVersions ?? {};
    const upgrading = (get('manifestVersion') ?? 1) < catalogueVersion;
    revision = get('revision');
    const savedWorld = get('world'), assignments = get('assignments');
    let oldWorld = savedWorld;
    if (!oldWorld && Object.keys(manifests).length) {
      oldWorld = project({seeds,timeZone,tasks:taskLines(readRoots(),assignments || {}),manifests});
    }
    // Old layout overrides were saved separately. Project the same tasks onto
    // their original blueprint coordinates in this startup transaction.
    const restoreBlueprint = db.prepare("DELETE FROM settings WHERE key='layouts'").run().changes > 0;
    let revised = false;
    for (const era of eras) {
      const city = oldWorld?.eras[era];
      const started = city && (city.progress > 0 || city.budget > 0 || city.sites.length > 0);
      const previous = planVersions[era] ?? 1;
      const version = manifests[era] && started ? previous : Math.max(previous,eraPlanVersions[era]);
      if (!manifests[era] || previous !== version) {
        manifests[era] = catalogue(era,seeds[era],version);
        revised = true;
      } else if (upgrading && era === 'industrial') {
        // Street and railway surveys can move an industrial site. Keep its saved
        // order, object IDs, costs, and task assignments of this blueprint.
        const sites = new Map(catalogue(era,seeds[era],version).map(lot=>[lot.id,lot]));
        for (const lot of manifests[era]) {
          const site = sites.get(lot.id);
          if (site) Object.assign(lot,{x:site.x,z:site.z});
        }
        revised = true;
      }
      planVersions[era] = version;
    }
    if (revised || upgrading || !savedVersions || restoreBlueprint) {
      put('manifests',manifests);
      put('planVersions',planVersions);
      put('manifestVersion',catalogueVersion);
      put('revision',++revision);
    }
    if (revised || !savedWorld || !assignments || restoreBlueprint) settle();
    db.exec('COMMIT');
  } catch (e) {db.exec('ROLLBACK'); db.close(); throw e;}
  function invalidate() { revision++; put('revision',revision); cache = undefined; }
  async function scan() {
    if (scanning || closing) return scanning;
    scanning = (async () => {
      const at = now();
      try {
        const updates = await discovery.scan({boundAt, since:get('lastScan') ?? boundAt, known:readRoots()});
        db.exec('BEGIN IMMEDIATE');
        try {
          let changed = false;
          for (const row of updates) {
            const res = row.discard ? db.prepare('DELETE FROM roots WHERE id=?').run(row.id) : rootUpsert.run(row.id,JSON.stringify(row));
            changed ||= Boolean(res.changes);
          }
          if (changed) settle();
          if (!updates.issue) put('lastScan',at);
          if (changed || !connected || issue !== (updates.issue || '')) invalidate();
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        connected = true; issue = updates.issue || '';
      } catch(e) {
        const reason = e.message || '无法读取本机 Codex';
        if (connected || reason !== issue) invalidate();
        connected = false; issue = reason;
      } finally { scanning = undefined; }
    })();
    return scanning;
  }
  async function snapshot() {
    if (!cache) {
      const tasks = taskLines(readRoots(),get('assignments') || {});
      const base = {revision,connected,issue,boundAt,seeds,planVersions,timeZone,tasks};
      cache = {...base,world:get('world')};
    }
    return cache;
  }
  let actualPort = port;
  const server = http.createServer(async(req,res) => {
    function json(code,data) {res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
    try {
      if (![ 'localhost:'+actualPort, '127.0.0.1:'+actualPort ].includes(req.headers.host)) return json(403,{error:'仅允许本机访问'});
      const origin = req.headers.origin;
      if (origin) {
        let url;
        try { url = new URL(origin); } catch { return json(403,{error:'无效来源'}); }
        if (!isLoopback(url.hostname) || url.protocol !== 'http:' || !(['5173','4173',String(actualPort)].includes(url.port) || process.env.CONSTRUCTION_VIEWER_ORIGIN === origin)) return json(403,{error:'未授权的查看器来源'});
        res.setHeader('Access-Control-Allow-Origin',origin); res.setHeader('Vary','Origin');
        res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
        if(req.headers['access-control-request-private-network']==='true')res.setHeader('Access-Control-Allow-Private-Network','true');
      } else if (req.headers['sec-fetch-site'] === 'cross-site') return json(403,{error:'仅允许本机查看器'});
      if (req.method === 'OPTIONS') {res.writeHead(204); return res.end();}
      const url = new URL(req.url,'http://127.0.0.1');
      if (url.pathname === '/api/construction/health' && req.method === 'GET') return json(200,{product:'three-era-construction',connected,pid:process.pid});
      if (url.pathname === '/api/construction/session' && req.method === 'GET') return json(200,{token});
      if (req.headers.authorization !== 'Bearer '+token) return json(401,{error:'请重新连接本机城镇'});
      if (url.pathname === '/api/construction/state' && req.method === 'GET') {
        if (url.searchParams.get('since') === String(revision)) return json(200,{revision});
        return json(200,await snapshot());
      }
      if (url.pathname === '/api/construction/assign' && req.method === 'POST') {
        if (!req.headers['content-type']?.startsWith('application/json')) return json(415,{error:'需要 JSON'});
        let raw = '';
        for await (const part of req) { raw += part; if(raw.length > 4096) return json(413,{error:'内容过长'}); }
        let value;
        try { value = JSON.parse(raw); } catch { return json(400,{error:'内容格式错误'}); }
        const assigned = get('assignments') || {}, tasks = taskLines(readRoots(),assigned);
        let next;
        try { next = reviseTaskAssignments(tasks,assigned,value.turnId,value.taskId); } catch(e) { return json(400,{error:e.message}); }
        db.exec('BEGIN IMMEDIATE');
        try { put('assignments',next); settle(); invalidate(); db.exec('COMMIT'); } catch(e) {db.exec('ROLLBACK'); throw e;}
        return json(200,await snapshot());
      }
      return json(404,{error:'没有这个操作'});
    } catch(e) { return json(500,{error:e.message}); }
  });
  return {server,token,scan,snapshot,
    async start() {
      await new Promise((resolve,reject) => {server.once('error',reject); server.listen(port,'127.0.0.1',resolve);});
      actualPort = server.address().port;
      void scan(); timer = setInterval(scan,interval); timer.unref();
    },
    async close() {
      closing = true; clearInterval(timer); await scanning;
      if (server.listening) await new Promise(resolve => {server.close(resolve); server.closeIdleConnections();});
      discovery.close(); db.close();
    }
  };
}
