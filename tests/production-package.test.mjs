import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {createConnection, createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

test('the installed production tarball serves all five scenes and the local construction API without debug controls', {
  skip:process.platform !== 'darwin', timeout:60000,
}, async t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const {name, version} = JSON.parse(readFileSync(join(root, 'packages/milestone/package.json')));
  const packed = name.slice(1).replace('/', '-') + '-' + version + '.tgz';
  const prefix = mkdtempSync(join(tmpdir(), 'milestone-install-'));
  const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const env = {...process.env,MILESTONE_VIEWER_PORT:'0',CONSTRUCTION_PORT:String(port),CONSTRUCTION_DATA_DIR:join(prefix,'town'),
    CONSTRUCTION_AGY_HOOKS_PATH:join(prefix,'hooks.json'),CONSTRUCTION_DISABLE_AGY_HOOKS:'0',
    CONSTRUCTION_CODEX_BIN:join(root,'tests/fixtures/construction-codex.mjs'),TOWN_FIXTURE_TURNS:join(prefix,'turns.json')};
  writeFileSync(env.CONSTRUCTION_AGY_HOOKS_PATH,JSON.stringify({other:{enabled:true}}));
  const archive=join(root,'dist/production',packed);
  execFileSync('npm',['install','--global','--prefix',prefix,'--offline','--no-audit','--no-fund',archive],{env});
  const db=new DatabaseSync(join(env.CONSTRUCTION_DATA_DIR,'construction.sqlite'),{readOnly:true});
  const installedAt=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='installedAt'").get().value);
  db.close();
  const times=[installedAt-1000,Date.now()];
  const writeTurns=()=>writeFileSync(env.TOWN_FIXTURE_TURNS,JSON.stringify(times));
  writeTurns();
  let child,stopped,base;
  const health='http://127.0.0.1:'+port+'/api/construction/health';
  async function stopCollector(){
    const info=await fetch(health).then(r=>r.json()).catch(()=>null);
    if(!info)return;
    process.kill(info.pid,'SIGTERM');
    for(let i=0;i<100;i++){
      const listening=await new Promise(resolve=>{
        const socket=createConnection({host:'127.0.0.1',port});
        socket.once('connect',()=>{socket.destroy();resolve(true);});
        socket.once('error',()=>resolve(false));
      });
      if(!listening)return;
      await delay(50);
    }
    assert.fail('collector did not stop');
  }
  async function stopViewer(){if(child){child.kill();await stopped;child=null;}}
  t.after(async()=>{await stopViewer();await stopCollector();rmSync(prefix,{recursive:true,force:true});});
  async function openViewer(){
    child=spawn(join(prefix,'bin/ms'),['start'],{env,cwd:prefix,stdio:['ignore','pipe','inherit']});
    stopped=once(child,'exit');
    const stdout=createInterface({input:child.stdout});
    const [line]=await Promise.race([once(stdout,'line'),stopped.then(()=>{throw Error('查看器提前退出');})]);
    base=new URL(line.match(/http:\/\/127\.0\.0\.1:\d+\//)[0]);
  }
  const get=path=>fetch(new URL(path,base));
  async function readWorld(n){
    assert.deepEqual(await (await get('/api/construction/presence')).json(),{available:true});
    const {token}=await (await get('/api/construction/session')).json();
    for(let i=0;i<100;i++){
      const state=await fetch(new URL('/api/construction/state',base),{headers:{Authorization:'Bearer '+token}}).then(r=>r.json());
      if(state.tasks.length===n){
        assert.equal(state.boundAt,installedAt);
        const house=state.world.eras.ancient.lots[1];
        assert.deepEqual(house.taskIds,state.tasks.map(task=>task.id));
        assert.equal(house.earned,n);
        assert.equal(state.world.eras.ancient.progress,n===5?1:0);
        return state;
      }
      await delay(100);
    }
    assert.fail('offline tasks were not recovered');
  }
  await openViewer();
  const home = await (await get('/')).text();
  const entry = home.match(/href="([^"]+)"/)[1];
  assert.match(await (await get(entry)).text(), /era-shell\.js/);
  for (const dir of ['era-growth','sail-harbor/port','ironworks','modern-harbor']) {
    assert.match(await (await get('studies/'+dir+'/index.html')).text(), /<canvas/);
  }
  const shell = await (await get('studies/creek-hamlet/source/era-shell.js')).text();
  assert.match(shell, /任务与建设/);
  assert.doesNotMatch(shell, /id="debug"|调试|演示季节更替|满建预览|开发预览|预演进化|随机换种/);
  assert.equal((await get('studies/creek-hamlet/source/era-debug.css')).status,404);
  const license=await get('/licenses/draco.txt');
  assert.equal(license.status,200);
  assert.match(await license.text(),/Apache License/);
  const staticAssets = join(root, 'dist/production/client/assets');
  const fileName = readdirSync(staticAssets).find(name => name.startsWith('plant-engines.glb-'));
  const url = new URL('assets/' + fileName, base);
  const expected = gunzipSync(readFileSync(join(staticAssets, fileName)));
  const head = await fetch(url, {method:'HEAD', headers:{Accept:'model/gltf-binary','Accept-Encoding':'identity'}});
  assert.equal(Number(head.headers.get('content-length')), expected.length);
  const [model, archiveResponse] = await Promise.all([fetch(url, {headers:{Accept:'model/gltf-binary'}}), fetch(url)]);
  assert.equal(model.headers.get('content-type'), 'model/gltf-binary');
  assert.ok(expected.equals(Buffer.from(await model.arrayBuffer())));
  assert.equal(archiveResponse.headers.get('content-type'), 'application/gzip');
  assert.ok(expected.equals(gunzipSync(Buffer.from(await archiveResponse.arrayBuffer()))));
  const regional = readdirSync(staticAssets).find(name => name.startsWith('industrial-regions.glb-'));
  const encoded = await fetch(new URL('assets/' + regional, base), {headers:{Accept:'model/gltf-binary','Accept-Encoding':'br'}});
  assert.ok(gunzipSync(readFileSync(join(staticAssets, regional))).equals(Buffer.from(await encoded.arrayBuffer())));
  const first=await readWorld(1);
  assert.deepEqual(first.tokenUsage,{total:0,missing:1,measured:0});
  assert.equal(first.sources.agy.connected,false);
  assert.equal(first.sources.agy.hooksInstalled,true);
  await stopViewer();
  times.push(Date.now(),Date.now()+1);writeTurns();
  await openViewer();await readWorld(3);
  await stopViewer();await stopCollector();
  times.push(Date.now(),Date.now()+1);writeTurns();
  await openViewer();
  const finished=await readWorld(5);
  for(let i=0;i<2;i++){
    await stopViewer();await stopCollector();await openViewer();
    assert.deepEqual((await readWorld(5)).world,finished.world);
  }
  await stopViewer();
  execFileSync(join(prefix,'bin/ms'),['uninstall'],{env});
  assert.equal(await fetch(health).then(()=>true).catch(()=>false),false);
  assert.deepEqual(JSON.parse(readFileSync(env.CONSTRUCTION_AGY_HOOKS_PATH)),{other:{enabled:true}});
  assert.ok(existsSync(join(env.CONSTRUCTION_DATA_DIR,'construction.sqlite')));
  await openViewer();
  assert.deepEqual((await readWorld(5)).world,finished.world);
});
