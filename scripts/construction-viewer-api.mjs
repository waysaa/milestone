import {Buffer} from 'node:buffer';

const collector = 'http://127.0.0.1:' + Number(process.env.CONSTRUCTION_PORT || 41832) + '/api/construction/';
const localNames = new Set(['127.0.0.1', 'localhost', '[::1]']);
const getCli = () => import(new URL('../runtime/construction-cli.mjs', import.meta.url).href);

export function constructionViewerApi(loadCli=getCli) {
  let waking;
  async function resumeBinding() {
    const cli = await loadCli();
    if (!await cli.hasConstructionBinding()) return false;
    waking ??= Promise.resolve(cli.ensureConstructionService()).finally(() => { waking = undefined; });
    await waking;
    return true;
  }
  function install(server) {
    server.middlewares.use(async (req, res, next) => {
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
        if (action === 'presence' && req.method === 'GET') {
          let available = false;
          try {
            const r = await fetch(collector + 'session', {signal:AbortSignal.timeout(600)});
            available = r.ok && typeof (await r.json()).token === 'string';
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
        if (!(['session','state'].includes(action) && req.method === 'GET') && !(action === 'assign' && req.method === 'POST')) {
          return json(404,{error:'未知操作'});
        }
        const headers = {};
        if (req.headers.authorization) headers.Authorization = req.headers.authorization;
        const query = new URL(req.url,origin).searchParams;
        const url = new URL(action,collector);
        if (query.has('since')) url.searchParams.set('since',query.get('since'));
        let body;
        if (action === 'assign') {
          if (req.headers.origin !== origin) return json(403,{error:'请从本机首页操作'});
          const chunks = []; let bytes = 0;
          for await (const chunk of req) {
            bytes += chunk.length;
            if (bytes > 16384) return json(413,{error:'请求过长'});
            chunks.push(chunk);
          }
          body = Buffer.concat(chunks);
          headers['Content-Type'] = 'application/json';
        }
        const forward = () => fetch(url,{method:req.method,headers,body,signal:AbortSignal.timeout(15000)});
        let r;
        try { r = await forward(); }
        catch (error) {
          if (req.method !== 'GET' || !await resumeBinding()) throw error;
          r = await forward();
        }
        return json(r.status, await r.json());
      } catch (error) { return json(503, {error:error.message}); }
    });
  }
  return {name:'local-town-construction', configureServer:install, configurePreviewServer:install};
}
