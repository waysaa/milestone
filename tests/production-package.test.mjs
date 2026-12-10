import assert from 'node:assert/strict';
import {execFile, execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {createServer as createHttpServer} from 'node:http';
import {promisify} from 'node:util';
import {createConnection, createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {gunzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

test('ms returns after opening the viewer and both task sources keep working with the viewer stopped', {
  skip:process.platform !== 'darwin', timeout:60000,
}, async t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const {name, version} = JSON.parse(readFileSync(join(root, 'packages/milestone/package.json')));
  const packed = name.slice(1).replace('/', '-') + '-' + version + '.tgz';
  const prefix = mkdtempSync(join(tmpdir(), 'milestone-install-'));
  const probes = [createServer(),createServer()];
  await Promise.all(probes.map(async probe => { probe.listen(0,'127.0.0.1'); await once(probe,'listening'); }));
  const [port,viewerPort] = probes.map(probe => probe.address().port);
  await Promise.all(probes.map(probe => new Promise(resolve => probe.close(resolve))));
  const env = {...process.env,MILESTONE_VIEWER_PORT:String(viewerPort),CONSTRUCTION_PORT:String(port),
    CONSTRUCTION_DATA_DIR:join(prefix,'town'),DO_NOT_TRACK:'1',
    CONSTRUCTION_AGY_HOOKS_PATH:join(prefix,'hooks.json'),CONSTRUCTION_DISABLE_AGY_HOOKS:'0',
    CONSTRUCTION_CODEX_BIN:join(root,'tests/fixtures/construction-codex.mjs'),TOWN_FIXTURE_TURNS:join(prefix,'turns.json')};
  const opened = join(prefix,'opened');
  env.PATH = prefix + ':' + env.PATH;
  env.OPEN_LOG = opened;
  writeFileSync(join(prefix,'open'), '#!/bin/sh\nprintf "%s\\n" "$1" >> "$OPEN_LOG"\n', {mode:0o755});
  writeFileSync(env.CONSTRUCTION_AGY_HOOKS_PATH,JSON.stringify({other:{enabled:true}}));
  const archive=join(root,'dist/production',packed);
  execFileSync('npm',['install','--global','--prefix',prefix,'--offline','--no-audit','--no-fund',archive],{env});
  const db=new DatabaseSync(join(env.CONSTRUCTION_DATA_DIR,'construction.sqlite'),{readOnly:true});
  const installedAt=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='installedAt'").get().value);
  db.close();
  const times=[installedAt-1000,Date.now()];
  const writeTurns=()=>writeFileSync(env.TOWN_FIXTURE_TURNS,JSON.stringify(times));
  writeTurns();
  const ms = join(prefix,'bin/ms');
  const runMs = (args, options={}) => promisify(execFile)(ms,args,{env,timeout:12000,...options});
  const base = new URL('http://127.0.0.1:'+viewerPort);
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
  async function stopViewer(){ await runMs(['stop']); }
  t.after(async()=>{await stopViewer();await stopCollector();rmSync(prefix,{recursive:true,force:true});});
  async function openViewer(){
    rmSync(opened,{force:true});
    assert.equal((await runMs([])).stdout,'');
    assert.equal(readFileSync(opened,'utf8').trim(),base.href);
  }
  const get=path=>fetch(new URL(path,base));
  async function readWorld(n, target=base){
    const {token}=await (await fetch(new URL('/api/construction/session',target))).json();
    for(let i=0;i<150;i++){
      const state=await fetch(new URL('/api/construction/state',target),{headers:{Authorization:'Bearer '+token}}).then(r=>r.json());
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
  await Promise.all([runMs([]),runMs(['start'])]);
  assert.deepEqual(readFileSync(opened,'utf8').trim().split('\n'),Array(3).fill(base.href));
  const home = await (await get('/')).text();
  assert.doesNotMatch(home,/location\.replace/);
  const sounds='studies/creek-hamlet/source/';
  const music = ['spring','summer','autumn','winter'].map(season => ['music/'+season+'.m4a','audio/mp4']);
  for (const [path,mime] of [...music,['sounds/rain.wav','audio/wav'],['sounds/car.wav','audio/wav']]) {
    const response=await get(sounds+path);
    assert.equal(response.status,200,path);
    assert.equal(response.headers.get('content-type'),mime);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync(join(root,sounds,path)),path);
  }
  const entry = home.match(/<script src="([^"]+)"/)[1];
  assert.match(entry,/era-shell\.js$/);
  assert.match(await (await get(entry)).text(), /townEraShell/);
  for (const dir of ['era-growth','sail-harbor/port','ironworks','modern-harbor']) {
    assert.match(await (await get('studies/'+dir+'/index.html')).text(), /<canvas/);
  }
  const shell = await (await get('studies/creek-hamlet/source/era-shell.js')).text();
  assert.match(shell, /任务与建设/);
  assert.doesNotMatch(shell, /usage-choice|允许统计|关闭统计|使用统计/);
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
  const collector = new URL(health);
  let initialHealth;
  for (let i=0;i<150;i++) {
    initialHealth = await fetch(health).then(response=>response.json()).catch(()=>null);
    if (initialHealth?.product === 'three-era-construction') break;
    await delay(100);
  }
  assert.equal(initialHealth?.product,'three-era-construction');
  assert.deepEqual(await (await get('/api/construction/presence')).json(),{available:true});
  const first=await readWorld(1);
  const occupied = createHttpServer((req,res) => res.end('other application'));
  occupied.listen(0,'127.0.0.1');
  await once(occupied,'listening');
  const occupiedPort = occupied.address().port;
  const conflictEnv = {...env,MILESTONE_VIEWER_PORT:String(occupiedPort)};
  const lastOpened = () => readFileSync(opened,'utf8').trim().split('\n').at(-1);
  try {
    await Promise.all([runMs([],{env:conflictEnv}),runMs(['start'],{env:conflictEnv})]);
    const fallback = lastOpened();
    assert.deepEqual(readFileSync(opened,'utf8').trim().split('\n').slice(-2),[fallback,fallback]);
    assert.notEqual(new URL(fallback).port,String(occupiedPort));
    const response = await fetch(fallback);
    assert.equal(response.headers.get('x-milestone-viewer-version'),version);
    await response.body.cancel();
    assert.equal(await fetch('http://127.0.0.1:'+occupiedPort).then(response=>response.text()),'other application');
    await new Promise(resolve=>occupied.close(resolve));
    await runMs([],{env:conflictEnv});
    assert.equal(lastOpened(),fallback);
    await runMs(['stop'],{env:conflictEnv});
    assert.equal(await fetch(fallback).then(()=>true,()=>false),false);
  } finally {
    if(occupied.listening) await new Promise(resolve=>occupied.close(resolve));
    await runMs(['stop'],{env:conflictEnv});
  }
  assert.deepEqual(first.tokenUsage,{total:0,missing:1,measured:0});
  assert.equal(first.sources.agy.connected,false);
  assert.equal(first.sources.agy.hooksInstalled,true);
  await stopViewer();
  assert.equal(await get('/').then(()=>true,()=>false),false);
  times.push(Date.now());writeTurns();
  const transcript = join(prefix,'transcript.jsonl');
  const created = new Date().toISOString();
  const rows = [
    {step_index:0,source:'USER_EXPLICIT',type:'USER_INPUT',created_at:created,content:'<USER_REQUEST>\nAntigravity 建设请求\n</USER_REQUEST>'},
    {step_index:1,source:'MODEL',type:'PLANNER_RESPONSE',created_at:created,input_tokens:10,output_tokens:5},
  ];
  writeFileSync(transcript,rows.map(row=>JSON.stringify(row)).join('\n')+'\n');
  const agyDb = new DatabaseSync(join(prefix,'conversation_summaries.db'));
  agyDb.exec(`CREATE TABLE conversation_summaries (conversation_id TEXT, status TEXT, parent_conversation_id TEXT,
    nesting_depth INTEGER, killed INTEGER, workspace_uris TEXT);
    INSERT INTO conversation_summaries VALUES ('install-agy','CASCADE_RUN_STATUS_IDLE','',0,0,'');`);
  agyDb.close();
  const hook = JSON.parse(readFileSync(env.CONSTRUCTION_AGY_HOOKS_PATH))['three-era-town'].Stop[0].command;
  assert.deepEqual(JSON.parse(execFileSync('/bin/sh',['-c',hook],{env,input:JSON.stringify({
    hookEventName:'Stop',conversationId:'install-agy',transcriptPath:transcript,terminationReason:'NO_TOOL_CALL',
  })})),{decision:'allow'});
  const offline = await readWorld(3,collector);
  assert.ok(offline.tasks.some(task => task.source === 'agy' && task.completedAt));
  assert.equal((await fetch(health).then(response=>response.json())).pid,initialHealth.pid);
  await openViewer();await readWorld(3);
  await stopViewer();await stopCollector();
  times.push(Date.now(),Date.now()+1);writeTurns();
  await openViewer();
  const finished=await readWorld(5);
  for(let i=0;i<2;i++){
    await stopViewer();await stopCollector();await openViewer();
    assert.deepEqual((await readWorld(5)).world,finished.world);
  }
  await runMs(['uninstall']);
  assert.equal(await get('/').then(()=>true,()=>false),false);
  assert.equal(await fetch(health).then(()=>true).catch(()=>false),false);
  assert.deepEqual(JSON.parse(readFileSync(env.CONSTRUCTION_AGY_HOOKS_PATH)),{other:{enabled:true}});
  assert.ok(existsSync(join(env.CONSTRUCTION_DATA_DIR,'construction.sqlite')));
  await openViewer();
  assert.deepEqual((await readWorld(5)).world,finished.world);
});


test('the shipped installer reports the download and ms update refuses corrupt archives', {
  skip:process.platform !== 'darwin', timeout:60000,
}, async t => {
  const {name,version} = JSON.parse(readFileSync(new URL('../packages/milestone/package.json',import.meta.url)));
  const archive = fileURLToPath(new URL('../dist/production/visawang-milestone-' + version + '.tgz',import.meta.url));
  const prefix = mkdtempSync(join(tmpdir(),'milestone-update-'));
  t.after(() => rmSync(prefix,{recursive:true,force:true}));
  const bytes = readFileSync(archive);
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  let valid = true;
  const ranges = [];
  const server = createHttpServer((req,res) => {
    if (req.url === '/bundle.tgz') {
      ranges.push(req.headers.range);
      res.writeHead(206,{'Content-Length':bytes.length,'Content-Range':'bytes 0-' + (bytes.length-1) + '/' + bytes.length}).end(bytes);
    } else {
      const dist = {tarball:registry + '/bundle.tgz',integrity:valid ? integrity : 'sha512-invalid'};
      res.setHeader('Content-Type','application/json');
      res.setHeader('Cache-Control','no-store');
      res.end(JSON.stringify({name,'dist-tags':{latest:version},versions:{[version]:{name,version,dist}}}));
    }
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const registry = 'http://127.0.0.1:' + server.address().port;
  const env = {...process.env, npm_config_prefix:prefix, npm_config_registry:registry,
    npm_config_userconfig:'/dev/null', npm_config_cache:join(prefix,'cache'), npm_config_audit:'false',
    TMPDIR:prefix, CONSTRUCTION_DATA_DIR:join(prefix,'town'), DO_NOT_TRACK:'1'};
  const script = join(prefix,'install.mjs');
  writeFileSync(script,execFileSync('tar',['-xOzf',archive,'package/install.mjs']));
  const run = promisify(execFile);
  const install = await run(process.execPath,[script],{env,cwd:prefix});
  assert.match(install.stderr,/100\.0%/);
  assert.match(install.stdout,/校验通过/);
  const installed = join(prefix,'lib/node_modules',name,'package.json');
  const before = readFileSync(installed,'utf8');
  assert.equal(JSON.parse(before).version,version);
  valid = false;
  await assert.rejects(run(join(prefix,'bin/ms'),['update'],{env,cwd:prefix}),error => {
    assert.equal(error.code,1);
    assert.match(error.stderr,/校验失败/);
    assert.doesNotMatch(error.stdout,/校验通过/);
    return true;
  });
  assert.deepEqual(ranges,['bytes=0-','bytes=0-']);
  assert.equal(readFileSync(installed,'utf8'),before);
  assert.equal(readdirSync(prefix).some(name => name.startsWith('milestone-download-')),false);
});
