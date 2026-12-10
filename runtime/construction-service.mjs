import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {constructionDataDir} from './construction-install.mjs';
import {join} from 'node:path';
import {randomBytes, randomInt} from 'node:crypto';
import {storeTownClock} from './construction-clock.mjs';
import {constructionTasks} from './construction-tasks.mjs';
import {createDiscovery} from './construction-discovery.mjs';
import {constructionWorld,savedContributions} from './construction-progress.mjs';
import {catalogue, catalogueVersion, eraPlanVersions, currentConstructionRules, legacyConstructionRules} from './construction-catalog.mjs';

export {constructionDataDir};
export const servicePort = () => Number(process.env.CONSTRUCTION_PORT || 41832);
export const collectorVersion = 3;
const eras = ['ancient','medieval','sailing','industrial','modern'];
// Last blueprints before the December 5 expansion and its extra addresses.
const preExpansion = {ancient:1, medieval:3, sailing:2, industrial:3, modern:3};
const isLoopback = name => ['localhost','127.0.0.1'].includes(name);
const newSeeds = (previous = {}) => Object.fromEntries(eras.map(era => {
  let seed;
  do { seed = randomInt(2**32); } while (seed === previous[era]);
  return [era,seed];
}));

export function createConstructionService({dataDir = constructionDataDir(), port = servicePort(), discovery = createDiscovery({dataDir}), project = constructionWorld, interval = 5000, now = Date.now} = {}) {
  mkdirSync(dataDir, {recursive:true, mode:0o700});
  const db = new DatabaseSync(join(dataDir,'construction.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS roots(id TEXT PRIMARY KEY,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS discarded_usage(id TEXT PRIMARY KEY,tokens INTEGER);');
  const set = db.prepare('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  const get = key => JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value ?? 'null');
  const put = (key,value) => set.run(key,JSON.stringify(value));
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!get('boundAt')) {
      put('boundAt',get('installedAt') ?? now()); put('timeZone',Intl.DateTimeFormat().resolvedOptions().timeZone);
      put('seeds',newSeeds()); put('revision',1); put('constructionRules',currentConstructionRules);
      put('collectorVersion',collectorVersion);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); db.close(); throw e; }
  let boundAt = get('boundAt'), seeds = get('seeds'), timeZone = get('timeZone');
  let rules = get('constructionRules') ?? legacyConstructionRules, resetAt = get('resetAt');
  let baseline=get('constructionBaseline'), foundingAfter=get('foundingAfter');
  let manifests, planVersions, revision, connected = false, issue = '', sources = null, cache, timer, scanning, closing = false;
  const token = randomBytes(32).toString('hex');
  const readRoots = () => db.prepare('SELECT body FROM roots').all().map(r => JSON.parse(r.body));
  const rootUpsert = db.prepare('INSERT INTO roots VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body WHERE roots.body<>excluded.body');
  const saveDiscardedUsage = db.prepare('INSERT INTO discarded_usage VALUES(?,?) ON CONFLICT(id) DO UPDATE SET tokens=excluded.tokens WHERE excluded.tokens IS NOT NULL AND tokens IS NOT excluded.tokens');
  const removeDiscardedUsage = db.prepare('DELETE FROM discarded_usage WHERE id=?');
  function settle() {
    const tasks = constructionTasks(readRoots());
    const world = project({seeds,timeZone,tasks,manifests,rules,baseline,foundingAfter});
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
    const savedWorld = get('world');
    const migrateTasks = get('taskUnit') !== 'turn';
    let oldWorld = savedWorld;
    if (!oldWorld && Object.keys(manifests).length) {
      oldWorld = project({seeds,timeZone,tasks:constructionTasks(readRoots()),manifests,rules,baseline,
        foundingAfter:foundingAfter ?? 'modern'});
    }
    if (foundingAfter == null) {
      foundingAfter = oldWorld?.activeEra ?? 'ancient';
      put('foundingAfter',foundingAfter);
    }
    // Old layout overrides were saved separately. Project the same tasks onto
    // their original blueprint coordinates in this startup transaction.
    const restoreBlueprint = db.prepare("DELETE FROM settings WHERE key='layouts'").run().changes > 0;
    let revised = false;
    for (const era of eras) {
      const city = oldWorld?.eras[era];
      const started = city && (city.progress > 0 || city.budget > 0 || city.sites.length > 0);
      const previous = planVersions[era] ?? 1;
      const latest=eraPlanVersions[era], original=preExpansion[era];
      let version=manifests[era]&&started?previous:Math.max(previous,latest);
      if(upgrading && rules===currentConstructionRules && manifests[era] && started &&
          oldWorld.activeEra===era && city.progress<city.max && [original,original+1].includes(previous)){
        const last=Math.max(city.progress,...city.sites.map(site=>site.step),
          city.lots.findLastIndex(lot=>lot.earned>0||lot.taskIds?.length));
        const committed=manifests[era].slice(0,last+1);
        // If a new style would replace a delivered model, try the original
        // compact blueprint. A town already using an expansion lot keeps its blueprint.
        const options=previous===original+1?[latest,original]:[latest];
        for(const candidate of options){
          const blueprint=catalogue(era,seeds[era],candidate,rules);
          if(committed.every((lot,step)=>{
            const next=blueprint[step];
            return next?.id===lot.id && next.name===lot.name && next.kind===lot.kind && next.x===lot.x && next.z===lot.z;
          })){version=candidate;break;}
        }
      }
      if (!manifests[era] || previous !== version) {
        const blueprint=catalogue(era,seeds[era],version,rules);
        const paid=started&&manifests[era]?new Map(manifests[era].map(lot=>[lot.id,lot.required])):null;
        manifests[era]=paid?blueprint.map(lot=>paid.has(lot.id)?{...lot,required:paid.get(lot.id)}:lot):blueprint;
        revised = true;
      } else if (upgrading && (era === 'industrial' || era === 'ancient')) {
        // New settlement spacing or railway clearances can move a site. Keep its saved
        // order, object IDs, costs, and task assignments of this blueprint.
        const sites = new Map(catalogue(era,seeds[era],version,rules).map(lot=>[lot.id,lot]));
        for (const lot of manifests[era]) {
          const site = sites.get(lot.id);
          if (site) Object.assign(lot,{x:site.x,z:site.z});
        }
        revised = true;
      }
      planVersions[era] = version;
    }
    if (rules===legacyConstructionRules || eras.some(era=>manifests[era].some(lot=>
      lot.step>(oldWorld?.eras[era]?.progress ?? 0) && lot.required<3))) {
      baseline=savedContributions(oldWorld);
      for(const era of eras) {
        const progress=baseline[era]?.progress ?? 0;
        manifests[era]=manifests[era].map(lot=>lot.step>progress && lot.required<3 ? {...lot,required:3} : lot);
      }
      rules=currentConstructionRules;
      put('constructionBaseline',baseline);
      put('constructionRules',rules);
      revised=true;
    }
    if (revised || upgrading || !savedVersions || restoreBlueprint || migrateTasks) {
      put('manifests',manifests);
      put('planVersions',planVersions);
      put('manifestVersion',catalogueVersion);
      put('revision',++revision);
    }
    if (revised || !savedWorld || migrateTasks || restoreBlueprint) settle();
    if (migrateTasks) {
      db.prepare("DELETE FROM settings WHERE key='assignments'").run();
      put('taskUnit','turn');
    }
    const priorCollector=get('collectorVersion') ?? 1;
    if (priorCollector < 2) {
      const scanTimes = get('scanTimes');
      if (scanTimes && Object.hasOwn(scanTimes, 'codex')) {
        delete scanTimes.codex;
        put('scanTimes', scanTimes);
      }
    }
    if (priorCollector < collectorVersion) put('collectorVersion',collectorVersion);
    db.exec('COMMIT');
  } catch (e) {db.exec('ROLLBACK'); db.close(); throw e;}
  function invalidate() { revision++; put('revision',revision); cache = undefined; }
  function restartTown() {
    const nextBound = Math.max(now(),boundAt+1), nextSeeds = newSeeds(seeds);
    const nextZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const nextPlans = {...eraPlanVersions};
    const nextManifests = Object.fromEntries(eras.map(era => [era,catalogue(era,nextSeeds[era],nextPlans[era])]));
    const world = project({seeds:nextSeeds,timeZone:nextZone,tasks:[],manifests:nextManifests,rules:currentConstructionRules});
    const settings = {boundAt:nextBound, resetAt:nextBound, seeds:nextSeeds, timeZone:nextZone, planVersions:nextPlans,
      manifests:nextManifests, manifestVersion:catalogueVersion, constructionRules:currentConstructionRules,
      foundingAfter:'ancient', collectorVersion, revision:revision+1, taskUnit:'turn', world};
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('DELETE FROM roots; DELETE FROM discarded_usage; DELETE FROM settings;');
      for (const [key,value] of Object.entries(settings)) put(key,value);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    boundAt = resetAt = nextBound; seeds = nextSeeds; timeZone = nextZone;
    baseline=undefined; foundingAfter='ancient';
    manifests = nextManifests; planVersions = nextPlans; rules = currentConstructionRules;
    revision = settings.revision; cache = undefined;
    return {boundAt,resetAt,seeds};
  }
  async function scan() {
    if (scanning || closing) return scanning;
    scanning = (async () => {
      const at = now(), binding = boundAt;
      try {
        const sinceBySource = get('scanTimes') ?? {};
        const updates = await discovery.scan({boundAt:binding, since:binding, sinceBySource, known:readRoots()});
        if (boundAt !== binding || closing) return;
        db.exec('BEGIN IMMEDIATE');
        try {
          let changed = false, usageChanged = false;
          for (const row of updates) {
            if (!row.discard && row.startedAt < binding) continue;
            const res = row.discard ? db.prepare('DELETE FROM roots WHERE id=?').run(row.id) : rootUpsert.run(row.id,JSON.stringify(row));
            changed ||= Boolean(res.changes);
            const spent = row.discard && Object.hasOwn(row,'spentTokens')
              ? saveDiscardedUsage.run(row.id,row.spentTokens) : removeDiscardedUsage.run(row.id);
            usageChanged ||= Boolean(spent.changes);
          }
          if (changed) settle();
          const nextIssue = updates.issue || '';
          const nextSources = updates.sources ?? null;
          const sourcesChanged = JSON.stringify(sources) !== JSON.stringify(nextSources);
          const nextConnected = !nextSources || Object.values(nextSources).some(source => source.connected);
          for (const [key, source] of Object.entries(nextSources ?? {})) {
            if (source.connected && !source.issue) sinceBySource[key] = at;
          }
          put('scanTimes',sinceBySource);
          if (changed || usageChanged || nextConnected !== connected || issue !== nextIssue || sourcesChanged) {
            invalidate();
          }
          db.exec('COMMIT');
          sources = nextSources; connected = nextConnected; issue = nextIssue;
        } catch (e) { db.exec('ROLLBACK'); throw e; }
      } catch(e) {
        if (boundAt !== binding || closing) return;
        const reason = e.message || '无法读取本机 agy / codex';
        if (connected || reason !== issue || sources !== null) {
          sources = null;
          invalidate();
        }
        connected = false; issue = reason;
      } finally { scanning = undefined; }
    })();
    return scanning;
  }
  async function snapshot() {
    if (!cache) {
      const tasks = constructionTasks(readRoots());
      const base = {revision,connected,issue,...(sources ? {sources} : {}),boundAt,resetAt,rules,seeds,planVersions,timeZone,tasks};
      const discarded = db.prepare('SELECT coalesce(sum(tokens),0) AS total, count(*)-count(tokens) AS missing, count(tokens) AS measured FROM discarded_usage').get();
      const tokenUsage = {total:discarded.total, missing:discarded.missing, measured:discarded.measured};
      for (const task of tasks) {
        const used = task.usage?.totalTokens;
        if (Number.isSafeInteger(used) && used >= 0) { tokenUsage.total += used; tokenUsage.measured++; }
        else tokenUsage.missing++;
      }
      cache = {...base,tokenUsage,world:get('world')};
    }
    return {...cache,clocks:get('clocks') ?? {}};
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
      if (url.pathname === '/api/construction/health' && req.method === 'GET') {
        res.setHeader('Connection','close');
        return json(200,{product:'three-era-construction',clockStore:2,desktopCodexLookup:true,multiSource:true,taskUsageVersion:1,collectorVersion,connected,...(sources ? {sources} : {}),pid:process.pid});
      }
      if (url.pathname === '/api/construction/session' && req.method === 'GET') return json(200,{token});
      if (req.headers.authorization !== 'Bearer '+token) return json(401,{error:'请重新连接本机城镇'});
      if (url.pathname === '/api/construction/state' && req.method === 'GET') {
        if (url.searchParams.get('since') === String(revision)) return json(200,{revision});
        return json(200,await snapshot());
      }
      if (url.pathname === '/api/construction/clock' && req.method === 'POST') {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) return json(413,{error:'时钟记录过大'});
        }
        let input;
        try { input=JSON.parse(body); } catch { return json(400,{error:'时钟格式错误'}); }
        const clocks=get('clocks') ?? {};
        const previous=clocks[input?.era], result=storeTownClock(input,previous,boundAt,seeds);
        if (result.status===200 && result.record!==previous) {
          clocks[input.era]=result.record;
          put('clocks',clocks);
        }
        return json(result.status,{record:result.record ?? null});
      }
      if (url.pathname === '/api/construction/restart' && req.method === 'POST') {
        if (origin || req.headers['sec-fetch-site']) return json(403,{error:'请在本机命令行重开城镇'});
        if (req.headers['x-town-restart'] !== String(boundAt)) return json(409,{error:'当前存档已改变，请重新检查'});
        return json(200,restartTown());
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
      closing = true;
      clearInterval(timer);
      const stopped = server.listening ? new Promise(resolve => server.close(resolve)) : Promise.resolve();
      discovery.close();
      await Promise.all([stopped, scanning]);
      db.close();
    }
  };
}
