const collector = 'http://127.0.0.1:' + Number(process.env.CONSTRUCTION_PORT || 41832) + '/api/construction/';
const minCollectorVersion = 3;
const localNames = new Set(['127.0.0.1', 'localhost', '[::1]']);
const getCli = () => import(new URL('../runtime/construction-cli.mjs', import.meta.url).href);

export function constructionViewerMiddleware(loadCli=getCli,analytics) {
  let waking;
  async function resumeBinding() {
    const cli = await loadCli();
    if (!await cli.hasConstructionBinding()) return false;
    waking ??= Promise.resolve(cli.ensureConstructionService()).finally(() => { waking = undefined; });
    await waking;
    return true;
  }
  return async (req, res, next) => {
    const path = req.url?.split('?')[0];
    if (!path?.startsWith('/api/construction/')) return next();
    const action = path.slice('/api/construction/'.length);
    const origin = 'http://' + req.headers.host;
    const json = (status, data) => {
      res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    };
    try {
      const addr = req.socket.remoteAddress;
      const localSocket = addr === '::1' || addr === '127.0.0.1' || addr === '::ffff:127.0.0.1';
      if (!localSocket || !localNames.has(new URL(origin).hostname) ||
          (req.headers.origin && req.headers.origin !== origin) ||
          (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))) {
        return json(403, {error:'请从本机三维首页操作'});
      }
      if (action === 'analytics' || action.startsWith('analytics/')) {
        if (action === 'analytics' && req.method === 'GET') {
          return json(200,{available:!!analytics,enabled:analytics?.enabled() ?? null});
        }
        if (req.method !== 'POST' || req.headers.origin !== origin) return json(403,{error:'请从本机城镇操作'});
        if (!analytics) return json(200,{available:false,enabled:false});
        if (action === 'analytics/visit') {
          analytics.observe(true);
          void analytics.flush().catch(()=>{});
        }
        else if (action === 'analytics/enable' || action === 'analytics/disable') analytics.consent(action === 'analytics/enable');
        else return json(404,{error:'未知统计操作'});
        return json(200,{available:true,enabled:analytics.enabled()});
      }
      if (action === 'presence' && req.method === 'GET') {
        let available = false;
        try {
          const r = await fetch(collector + 'health', {signal:AbortSignal.timeout(600)});
          const info = r.ok && await r.json();
          available = info?.product==='three-era-construction' && (info.taskUsageVersion===1 && (info.collectorVersion ?? 1) >= minCollectorVersion || await resumeBinding());
        } catch {
          try { available = await resumeBinding(); } catch {}
        }
        return json(200, {available});
      }
      if (action === 'bind' && req.method === 'POST') {
        if (req.headers.origin !== origin || req.headers['x-town-bind'] !== 'local') return json(403,{error:'请从本机首页绑定'});
        const {ensureConstructionService} = await loadCli();
        await ensureConstructionService();
        return json(200, {bound:true});
      }
      if (action === 'clock' && req.method === 'POST') {
        if (req.headers.origin !== origin || !req.headers.authorization) return json(403,{error:'请从本机首页保存'});
        const r=await fetch(collector+'clock',{method:'POST',headers:{Authorization:req.headers.authorization},
          body:req,duplex:'half',signal:AbortSignal.timeout(8000)});
        return json(r.status,await r.json());
      }
      if (!['session','state'].includes(action) || req.method !== 'GET') {
        return json(404,{error:'未知操作'});
      }
      const headers = {};
      if (req.headers.authorization) headers.Authorization = req.headers.authorization;
      const query = new URL(req.url,origin).searchParams;
      const url = new URL(action,collector);
      if (query.has('since')) url.searchParams.set('since',query.get('since'));
      const forward = () => fetch(url,{headers,signal:AbortSignal.timeout(15000)});
      let r;
      try { r = await forward(); }
      catch (error) {
        if (!await resumeBinding()) throw error;
        r = await forward();
      }
      return json(r.status, await r.json());
    } catch (error) { return json(503, {error:error.message}); }
  };
}

export function constructionViewerApi(loadCli) {
  const install = server => { server.middlewares.use(constructionViewerMiddleware(loadCli)); };
  return {name:'local-town-construction', configureServer:install, configurePreviewServer:install};
}
