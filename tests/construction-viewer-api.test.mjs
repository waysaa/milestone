import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {constructionViewerApi} from '../scripts/construction-viewer-api.mjs';

test('the local viewer only allows its own browser origin to bind or access task data', async t => {
  let handle;
  constructionViewerApi().configureServer({middlewares:{use(handler){handle=handler;}}});
  const server=http.createServer((req,res)=>handle(req,res,()=>{res.writeHead(404);res.end();}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port+'/api/construction/';
  for(const path of ['state','session','presence','bind','assign']){
    const r=await fetch(base+path,{method:['bind','assign'].includes(path)?'POST':'GET',headers:{Origin:'http://localhost:9999','X-Town-Bind':'local'}});
    assert.equal(r.status,403,path);
  }
  assert.equal((await fetch(base+'bind',{method:'POST'})).status,403);
  assert.equal((await fetch(base+'assign',{method:'POST',headers:{Origin:new URL(base).origin}})).status,404);
  const reboundStatus=await new Promise((resolve,reject)=>{
    http.get(base+'presence',{headers:{Host:'example.test'}},res=>{
      res.resume();resolve(res.statusCode);
    }).on('error',reject);
  });
  assert.equal(reboundStatus,403);
  const presence=await fetch(base+'presence');
  assert.equal(presence.status,200);
  assert.deepEqual(Object.keys(await presence.json()),['available']);
  assert.equal((await fetch(base+'award',{method:'POST'})).status,404);
});

test('presence upgrades an previous construction collector seamlessly when bound', async t => {
  const oldCollector = http.createServer((req, res) => {
    if (req.url === '/api/construction/health') {
      res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify({
        product:'three-era-construction', taskUsageVersion:1, collectorVersion:2, pid:999999,
      }));
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise(resolve => oldCollector.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => oldCollector.close(resolve)));
  const prevPort = process.env.CONSTRUCTION_PORT;
  process.env.CONSTRUCTION_PORT = String(oldCollector.address().port);
  t.after(() => {
    if (prevPort === undefined) delete process.env.CONSTRUCTION_PORT;
    else process.env.CONSTRUCTION_PORT = prevPort;
  });
  let ensured = 0;
  const freshUrl = new URL('../scripts/construction-viewer-api.mjs?upgrade-test=' + Date.now(), import.meta.url);
  const {constructionViewerMiddleware} = await import(freshUrl.href);
  const handler = constructionViewerMiddleware(async () => ({
    hasConstructionBinding: () => true,
    ensureConstructionService: async () => { ensured++; return {ok:true}; },
  }));
  const server = http.createServer((req, res) => handler(req, res, () => { res.writeHead(404).end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/construction/presence');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {available:true});
  assert.equal(ensured, 1);
});
