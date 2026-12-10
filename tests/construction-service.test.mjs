import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {catalogue,eraPlanVersions,legacyConstructionRules} from '../runtime/construction-catalog.mjs';
import {constructionWorld} from '../runtime/construction-progress.mjs';
import {createCodexDiscovery,discover,findCodexBinaries,findCodexBinary} from '../runtime/construction-discovery.mjs';
import {collectorVersion,createConstructionService} from '../runtime/construction-service.mjs';
import {surveyIndustry,industrialConstruction} from '../studies/ironworks/industrial-plan.js';
import {constructionTasks,turnKey} from '../runtime/construction-tasks.mjs';

const now = 1795751111234;
const sec = Math.floor(now/1000);
const prompt = (id,text,at=now+30) => ({id,rootTurnId:id,startedAt:sec,completedAt:sec+2,status:'completed',items:[{type:'userMessage',startedAtMs:at,content:[{type:'text',text}]}]});
const thread = (id,opts) => ({id,source:'vscode',updatedAt:sec+3,cwd:'/private/test',...opts});

test('Codex discovery prefers configured commands and PATH, then executable desktop bundles', t => {
  const dir = mkdtempSync(join(tmpdir(), 'town-codex-lookup-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const env = {PATH:dir};
  assert.throws(() => findCodexBinary(env, [dir]), /找不到 Codex/);
  for (const app of ['Codex.app/Contents/Resources/codex', 'ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex']) {
    const binary = join(dir, app);
    mkdirSync(dirname(binary), {recursive:true});
    writeFileSync(binary, '', {mode:0o755});
    assert.equal(findCodexBinary(env, [dir]), binary);
  }
  const cli = join(dir, 'codex');
  writeFileSync(cli, '', {mode:0o755});
  assert.equal(findCodexBinary(env, [dir]), cli);
  assert.equal(findCodexBinary({...env, TOWN_CODEX_BIN:'legacy'}, [dir]), 'legacy');
  assert.equal(findCodexBinary({...env, TOWN_CODEX_BIN:'legacy', CONSTRUCTION_CODEX_BIN:'custom'}, [dir]), 'custom');
});

test('published blueprints keep their addresses and costs apart from surveyed railway conflicts',()=>{
  const expected = {
    medieval:'9c1f2ea8e39759a83fb23bc81dcc775f0fb63d37d61a30be6690b50aeb2ea8cf',
    sailing:'232871cac4f30cf61fad6a0cea7da35e98d4c5f89a3b0297fc4ef38cee309a3a',
    industrial:'8cff156d68ee0f8c156d89f89cb6714f992410acb4001d2f2e8331a048716204',
    modern:'a1cc91af25d7bab7a41c688534705f379f6b3698a00b40a4b9ad13b6c1c1969b',
  };
  for(const [era,hash] of Object.entries(expected)){
    const addresses=catalogue(era,137,1,legacyConstructionRules).map(lot=>[lot.id,lot.name,lot.kind,lot.x??null,lot.z??null,lot.required]);
    if(era==='industrial'){
      const plan=surveyIndustry(137,1),lots=new Map(industrialConstruction(plan).lots.map(l=>[l.id,l]));
      for(const entry of addresses){
        if(!plan.railAdjusted.has(entry[0]))continue;
        const lot=lots.get(entry[0]),[x,y]=plan.map(lot.x,lot.y);
        assert.deepEqual(entry.slice(3,5),[x,-y]);
        const [oldX,oldY]=plan.archivedAddress(...plan.originalPlots.get(lot.id));
        entry[3]=oldX;entry[4]=-oldY;
      }
    }
    assert.equal(createHash('sha256').update(JSON.stringify(addresses)).digest('hex'),hash,era);
  }
});

test('upgrade keeps the active port and its contributions, and replans only untouched eras',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'town-blueprints-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const seeds=Object.fromEntries(Object.keys(eraPlanVersions).map(era=>[era,137]));
  const manifests=Object.fromEntries(Object.keys(seeds).map(era=>[era,catalogue(era,137,1,legacyConstructionRules)]));
  const original=manifests.ancient;
  manifests.ancient=original.map(lot=>({...lot,x:lot.x*Math.sqrt(1.3),z:lot.z*Math.sqrt(1.3)}));
  const roots=Array.from({length:28},(_,i)=>({
    id:'r'+i,sessionId:'chat'+i,project:'test',requestText:'独立任务 '+i,
    startedAt:Date.UTC(2026,0,1+i,7),completedAt:Date.UTC(2026,0,1+i,9),
  }));
  const assignments=Object.fromEntries(roots.map(row=>[row.id,row.id]));
  const world=constructionWorld({seeds,timeZone:'UTC',tasks:constructionTasks(roots),manifests,rules:legacyConstructionRules});
  assert.equal(world.activeEra,'sailing');
  assert.ok(world.eras.sailing.lots.some(lot=>lot.taskIds.length));
  const db=new DatabaseSync(join(dir,'construction.sqlite'));
  db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE roots(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
  const save=db.prepare('INSERT INTO settings VALUES(?,?)');
  for(const [k,v] of Object.entries({seeds,manifests,world,assignments,timeZone:'UTC',boundAt:now,revision:8,manifestVersion:6})) save.run(k,JSON.stringify(v));
  const insert=db.prepare('INSERT INTO roots VALUES(?,?)');
  for(const row of roots)insert.run(row.id,JSON.stringify(row));
  db.close();
  const options={dataDir:dir,discovery:{close(){},async scan(){return [];}}};
  let svc=createConstructionService(options);
  let snapshot;
  try {
    snapshot=await svc.snapshot();
    assert.deepEqual(snapshot.planVersions,{...eraPlanVersions,ancient:1,medieval:1,sailing:1});
    for(const era of ['ancient','medieval','sailing']){
      const prior=world.eras[era],next=snapshot.world.eras[era];
      assert.equal(next.progress,prior.progress);
      if(era==='ancient')assert.deepEqual(next.lots.map(l=>[l.id,l.x,l.z]),original.map(l=>[l.id,l.x,l.z]));
      for(const [i,lot] of next.lots.entries()){
        assert.deepEqual(lot.taskIds,prior.lots[i].taskIds);
        assert.equal(lot.builtAt,prior.lots[i].builtAt);
        assert.equal(lot.required,i<=prior.progress?prior.lots[i].required:Math.max(3,prior.lots[i].required));
      }
    }
    for(const era of ['industrial','modern']){
      assert.deepEqual(snapshot.world.eras[era].lots.map(l=>l.id),catalogue(era,137,eraPlanVersions[era]).map(l=>l.id));
    }
  } finally {await svc.close();}
  svc=createConstructionService(options);
  try { assert.deepEqual(await svc.snapshot(),snapshot); }
  finally {await svc.close();}
});

test('a bound town still in the ancient era adopts the new medieval yards before their first task',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'town-unopened-port-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const options={dataDir:dir,discovery:{close(){},async scan(){return [];}}};
  const initial=createConstructionService(options);
  const first=await initial.snapshot();
  await initial.close();
  const db=new DatabaseSync(join(dir,'construction.sqlite'));
  const read=k=>JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(k).value);
  const write=(k,v)=>db.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(v),k);
  // This archived survey exhausts all ten original frontage attempts.
  const seeds={...first.seeds,medieval:2630660224};
  write('seeds',seeds);
  const manifests=read('manifests');
  manifests.medieval=catalogue('medieval',seeds.medieval,1);
  write('manifests',manifests);
  write('planVersions',{...first.planVersions,medieval:1});
  write('world',constructionWorld({seeds,timeZone:first.timeZone,tasks:[],manifests}));
  db.close();
  const upgraded=createConstructionService(options);
  try{
    const next=await upgraded.snapshot();
    assert.deepEqual(next.planVersions,eraPlanVersions);
    assert.deepEqual(next.world.eras.ancient,first.world.eras.ancient);
    assert.equal(next.world.eras.medieval.progress,0);
    assert.deepEqual(next.world.eras.medieval.lots.map(l=>l.id),catalogue('medieval',seeds.medieval,eraPlanVersions.medieval).map(l=>l.id));
  } finally {await upgraded.close();}
});

test('restoring capacity preserves all contributions and active addresses across restarts',async t=>{
  const seeds=Object.fromEntries(Object.keys(eraPlanVersions).map(era=>[era,137]));
  const expanded={ancient:2,medieval:4,sailing:3,industrial:4,modern:4};
  const manifests=Object.fromEntries(Object.keys(seeds).map(era=>[era,catalogue(era,137,expanded[era])]));
  const lots=manifests.ancient,compact=catalogue('ancient',137);
  const styled=compact.findIndex((lot,i)=>lot.name!==lots[i].name);
  const courtyard=lots.findIndex(l=>l.id.includes('~court-'));
  for(const [site,version] of [[2,3],[styled,1],[courtyard+1,2]]){
    await t.test('paid work at step '+site,async t=>{
      const dataDir=mkdtempSync(join(tmpdir(),'town-capacity-restore-'));
      t.after(()=>rmSync(dataDir,{recursive:true,force:true}));
      const count=lots.slice(0,site).reduce((n,lot)=>n+lot.required,1);
      const tasks=Array.from({length:count},(_,i)=>({id:'work'+i,sessionId:'chat',requestText:'建设 '+i,startedAt:now+i,completedAt:now+20+i}));
      const world=constructionWorld({seeds,manifests,timeZone:'UTC',tasks});
      const db=new DatabaseSync(join(dataDir,'construction.sqlite'));
      db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE roots(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
      const write=db.prepare('INSERT INTO settings VALUES (?,?)');
      for(const [k,v] of Object.entries({boundAt:now,timeZone:'UTC',taskUnit:'turn',revision:5,world,seeds,manifests,
        planVersions:expanded,manifestVersion:8,constructionRules:2}))write.run(k,JSON.stringify(v));
      const root=db.prepare('INSERT INTO roots VALUES (?,?)');
      for(const task of tasks)root.run(task.id,JSON.stringify(task));
      db.close();
      for(let i=0;i<2;i++){
        const svc=createConstructionService({dataDir,discovery:{close(){},async scan(){return [];}}});
        try{
          const state=await svc.snapshot(),town=state.world.eras.ancient;
          assert.equal(state.planVersions.ancient,version);
          assert.equal(town.lots.length,version===2?300:200);
          assert.equal(town.progress,site-1);
          assert.deepEqual(town.lots.slice(0,site+1),world.eras.ancient.lots.slice(0,site+1));
          assert.deepEqual(town.sites,world.eras.ancient.sites);
        }finally{await svc.close();}
      }
    });
  }
});

test('discover real roots across projects and archive, by native millisecond and latest continuation status',async () => {
  const roots = [prompt('old','绑定之前',now-1),prompt('auth','做登录页'),prompt('bill','做订单导出'),prompt('admin','<codex_internal_context>injected</codex_internal_context>'),prompt('no-end','未获核验')];
  roots.at(-1).completedAt = null;
  const continuation = {...prompt('auto','继续'),rootTurnId:'bill',status:'inProgress',completedAt:null};
  const requests = [];
  const reader = {connect:async()=>{},request:async(method,args) => {
    if (method==='thread/list') {
      assert.deepEqual(args.sourceKinds, ['vscode','cli','exec','appServer']);
      assert.deepEqual(args.modelProviders, []);
      return {data:args.archived ? [thread('archive')] : [thread('work',{source:'exec'}),thread('sub',{source:{subAgent:{}}})]};
    }
    requests.push(args.threadId);
    return {data:args.threadId==='work'?[continuation,...roots]:[prompt('archived','画公园') ]};
  }};
  const rows = await discover(reader,{boundAt:now,since:now});
  assert.deepEqual(requests,['work','archive']);
  assert.deepEqual(rows.map(t=>[t.rootId,t.completedAt]),[['auth',(sec+2)*1000],['bill',null],['archived',(sec+2)*1000]]);
  assert.equal(rows[0].startedAt,now+30);
});

test('confirmed missing or interrupted open requests retire independently, and past completed work survives',async () => {
  const dir = mkdtempSync(join(tmpdir(),'era-missing-'));
  const path = join(dir,'rollout.jsonl');
  const abort = {...prompt('aborted','修复'),status:'interrupted',completedAt:null};
  const known = ['deleted-open','deleted-done'].map((id,i)=>({id,sessionId:'deleted',completedAt:i?now:null}));
  known.push({id:turnKey('work','aborted'),sessionId:'work',completedAt:null,startedAt:now});
  writeFileSync(path,JSON.stringify({type:'event_msg',payload:{type:'turn_aborted',turn_id:'aborted'}})+'\n');
  const reader = {connect:async()=>{},request:async(method,args) => {
    if (method==='thread/list') return {data:args.archived?[]:[thread('work',{path})]};
    if (method==='thread/read') throw Error('thread not found: deleted');
    return {data:[abort,prompt('done','制作木屋')]};
  }};
  try {
    const cache = {threads:new Map(),rollouts:new Map(),missing:new Map([['deleted',Date.now()-30000]])};
    const result = await discover(reader,{boundAt:now,since:now,known},cache);
    assert.ok(result.some(r=>r.id==='deleted-open' && r.discard));
    assert.ok(!result.some(r=>r.id==='deleted-done'));
    assert.ok(result.some(r=>r.id===turnKey('work','aborted') && r.discard));
    assert.ok(result.some(r=>r.rootId==='done' && r.completedAt));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('durable settlement without a browser, restart, deduplication, read-only task associations and local API access',async ()=>{
  const dir = mkdtempSync(join(tmpdir(),'era-service-'));
  const events=['实现登录页面','另做订单导出'].map((text,i)=>({id:'root'+i,sessionId:'sid',project:'time',requestText:text,startedAt:now+i,completedAt:now+100+i}));
  let batch=events;
  const discovery = {close(){},async scan(){return batch;}};
  let svc = createConstructionService({dataDir:dir,port:0,discovery,now:()=>now,interval:60000});
  try {
    await svc.start(); await svc.scan();
    const db = new DatabaseSync(join(dir,'construction.sqlite'),{readOnly:true});
    const read = key=>JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(key).value);
    assert.equal(read('world').eras.ancient.sites[0].earned,2,'settled on disk before first viewer request');
    const layouts=read('manifests'),seeds=read('seeds'),revision=read('revision');
    assert.equal(read('taskUnit'),'turn');
    assert.equal(layouts.ancient.length,200); assert.equal(layouts.medieval.length,300);
    await svc.scan();assert.equal(read('revision'),revision);
    const originalWorld=read('world');
    await svc.close(); batch=[];
    const legacy=new DatabaseSync(join(dir,'construction.sqlite'));
    const altered=structuredClone(originalWorld);
    const moved=altered.eras.ancient.lots[1];moved.x+=17;moved.z-=9;
    const write=legacy.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)');
    write.run('layouts',JSON.stringify({ancient:{placements:{[moved.id]:{x:moved.x,z:moved.z}}}}));
    const stale=structuredClone(layouts);
    const flat=stale.industrial.find(lot=>lot.id==='company_flats/5');
    flat.x+=12;flat.z-=5;
    write.run('manifestVersion','4');
    write.run('manifests',JSON.stringify(stale));
    write.run('world',JSON.stringify(altered));legacy.close();
    svc=createConstructionService({dataDir:dir,port:0,discovery,interval:60000});
    await svc.start(); await svc.scan();
    const base='http://127.0.0.1:'+svc.server.address().port+'/api/construction/';
    for (const origin of ['https://example.com','http://127.0.0.1:8888','null']) {
      assert.equal((await fetch(base+'session',{headers:{origin}})).status,403);
    }
    assert.equal((await fetch(base+'state')).status,401);
    const {token}=await (await fetch(base+'session',{headers:{origin:'http://localhost:5173'}})).json();
    const headers={Authorization:'Bearer '+token};
    const snapshot=await (await fetch(base+'state',{headers})).json();
    assert.deepEqual(snapshot.world,originalWorld);
    assert.equal(db.prepare("SELECT value FROM settings WHERE key='layouts'").get(),undefined);
    assert.equal((await fetch(base+'layout',{method:'POST',headers})).status,404);
    assert.deepEqual(snapshot.seeds,seeds);assert.equal(snapshot.boundAt,now);
    assert.equal(snapshot.tasks.length,2);assert.deepEqual(read('manifests'),layouts);
    assert.deepEqual(await (await fetch(base+'state?since='+snapshot.revision,{headers})).json(),{revision:snapshot.revision});
    assert.equal((await fetch(base+'assign',{method:'POST',headers})).status,404);
    assert.deepEqual(read('world'),originalWorld);
    assert.equal((await fetch(base+'debug/grow',{method:'POST',headers})).status,404);
    db.close();
  }finally{await svc.close();rmSync(dir,{recursive:true,force:true});}
});

test('opening a grouped save credits every completed turn once, even without a new scan',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'town-turns-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const rows=Array.from({length:6},(_,i)=>({id:'r'+i,sessionId:'chat',project:'time',
    requestText:'继续修改',startedAt:now+i,completedAt:i<5 ? now+10+i : null}));
  const options={dataDir:dir,now:()=>now,discovery:{close(){},async scan(){return rows;}}};
  let service=createConstructionService(options);
  await service.scan();
  const expected=await service.snapshot();
  await service.close();
  const db=new DatabaseSync(join(dir,'construction.sqlite'));
  const write=db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)');
  const manifests=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='manifests'").get().value);
  const grouped=constructionWorld({...expected,manifests,tasks:[expected.tasks[0]]});
  db.exec("DELETE FROM settings WHERE key='taskUnit'");
  write.run('assignments',JSON.stringify(Object.fromEntries(rows.map(r=>[r.id,'r0']))));
  write.run('world',JSON.stringify(grouped));
  db.close();
  for(let attempt=0;attempt<2;attempt++) {
    service=createConstructionService(options);
    try {
      const migrated=await service.snapshot();
      assert.equal(migrated.revision,expected.revision+1);
      assert.deepEqual(migrated.tasks,expected.tasks);
      assert.deepEqual(migrated.world,expected.world);
      assert.deepEqual(migrated.world.eras.ancient.lots[1].taskIds,['r0','r1','r2','r3','r4']);
    } finally {await service.close();}
  }
});

test('explicit restart resets the five eras and rejects results from the old collection pass',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'town-restart-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let at=now, rows=[{id:'one',sessionId:'sid',project:'town',requestText:'本地启动',startedAt:now,completedAt:now+100}];
  let pending, release;
  const discovery={close(){},scan(){return pending??Promise.resolve(rows);}};
  const options={dataDir:dir,port:0,discovery,now:()=>at,interval:60000};
  let service=createConstructionService(options);
  try {
    await service.start();await service.scan();
    const before=await service.snapshot();
    assert.deepEqual(before.world.eras.ancient.sites[0].taskIds,['one']);
    const url='http://127.0.0.1:'+service.server.address().port+'/api/construction/restart';
    const send=(expected,extra={})=>fetch(url,{method:'POST',
      headers:{Authorization:'Bearer '+service.token,'X-Town-Restart':String(expected),...extra}});
    assert.equal((await send(now,{Origin:'http://localhost:5173'})).status,403);
    assert.equal((await send(now-1)).status,409);
    at+=2000;
    pending=new Promise(resolve=>{release=resolve;});
    const oldScan=service.scan();
    try {
      const response=await send(now);
      assert.equal(response.status,200);
      assert.equal((await response.json()).boundAt,at);
    } finally { release(rows); }
    await oldScan;pending=null;
    assert.equal((await send(now)).status,409);
    const reset=await service.snapshot();
    assert.equal(reset.rules,2);
    assert.equal(reset.resetAt,at);
    assert.equal(reset.world.activeEra,'ancient');
    assert.deepEqual(reset.tasks,[]);
    for(const [era,town] of Object.entries(reset.world.eras)){
      assert.equal(town.progress,0);assert.deepEqual(town.sites,[]);assert.notEqual(town.seed,before.seeds[era]);
    }
    await service.close();
    service=createConstructionService(options);
    await service.scan();
    assert.deepEqual((await service.snapshot()).world,reset.world);
    assert.deepEqual((await service.snapshot()).tasks,[]);
    rows=[...rows,{...rows[0],id:'two',startedAt:at+1,completedAt:at+2}];
    await service.scan();
    const after=await service.snapshot();
    assert.deepEqual(after.tasks.map(task=>task.id),['two']);
    assert.deepEqual(after.world.eras.ancient.sites[0].taskIds,['two']);
  } finally {await service.close();}
});

test('a calendar survives service restart and rejects stale tabs, superseded seeds and unordered saves',async t=>{
  const dataDir=mkdtempSync(join(tmpdir(),'calendar-store-'));
  t.after(()=>rmSync(dataDir,{recursive:true,force:true}));
  const options={dataDir,port:0,discovery:{close(){},async scan(){return [];}}};
  let svc=createConstructionService(options);
  try{
    await svc.start();await svc.scan();
    const {boundAt,seeds,revision}=await svc.snapshot();
    const clock={time:799,env:800,offset:0,dayOffset:120,paused:true,season:'auto',weather:'auto',speed:'2',climateSpeed:'2'};
    const first={era:'ancient',seed:seeds.ancient,boundAt,base:null,writer:'12345678-1234-4321-abcd-123456789abc',sequence:1,clock};
    const save=async packet=>{
      const url='http://127.0.0.1:'+svc.server.address().port+'/api/construction/clock';
      return fetch(url,{method:'POST',headers:{Authorization:'Bearer '+svc.token},body:JSON.stringify(packet)});
    };
    const one=await (await save(first)).json();
    const latest={...first,sequence:3,clock:{...clock,env:1400}};
    const three=await (await save(latest)).json();
    assert.equal(three.record.clock.env,1400);
    assert.deepEqual(await (await save({...first,sequence:2})).json(),three);
    const other={...first,base:one.record.version,writer:'12345678-1234-4321-abcd-987654321abc'};
    assert.equal((await save(other)).status,409);
    assert.equal((await save({...other,base:three.record.version,seed:first.seed+1})).status,409);
    assert.equal((await save({...latest,clock:{...clock,env:-1}})).status,400);
    assert.equal((await svc.snapshot()).revision,revision);
    await svc.close();svc=createConstructionService(options);
    assert.deepEqual((await svc.snapshot()).clocks,{ancient:three.record});
  }finally{await svc.close();}
});

test('unfinished legacy lots retain their original contribution and require three distinct tasks',async t=>{
  const dataDir=mkdtempSync(join(tmpdir(),'legacy-three-'));
  t.after(()=>rmSync(dataDir,{recursive:true,force:true}));
  const seeds=Object.fromEntries(Object.keys(eraPlanVersions).map(era=>[era,4]));
  const manifests=Object.fromEntries(Object.entries(seeds).map(([era,seed])=>[era,catalogue(era,seed,1,legacyConstructionRules)]));
  const rows=Array.from({length:3},(_,i)=>({id:'r'+i,sessionId:'one-chat',requestText:'施工 '+i,startedAt:now+i,completedAt:now+10+i}));
  const world=constructionWorld({seeds,manifests,timeZone:'UTC',rules:legacyConstructionRules,tasks:rows.slice(0,1)});
  const db=new DatabaseSync(join(dataDir,'construction.sqlite'));
  db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE roots(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
  for(const [k,v] of Object.entries({boundAt:now,timeZone:'UTC',revision:1,taskUnit:'turn',world,seeds,manifests,constructionRules:legacyConstructionRules})){
    db.prepare('INSERT INTO settings VALUES (?,?)').run(k,JSON.stringify(v));
  }
  db.prepare('INSERT INTO roots VALUES (?,?)').run(rows[0].id,JSON.stringify(rows[0]));db.close();
  let batch=[rows[1]];
  const options={dataDir,discovery:{close(){},async scan(){return batch;}}};
  let svc=createConstructionService(options);
  try{
    let city=(await svc.snapshot()).world.eras.ancient;
    assert.equal(city.lots[1].required,3);
    assert.deepEqual(city.lots[1].taskIds,['r0']);
    await svc.scan();city=(await svc.snapshot()).world.eras.ancient;
    assert.equal(city.progress,0);assert.deepEqual(city.lots[1].taskIds,['r0','r1']);
    await svc.close();svc=createConstructionService(options);
    batch=rows;await svc.scan();city=(await svc.snapshot()).world.eras.ancient;
    assert.equal(city.progress,1);assert.deepEqual(city.lots[1].taskIds,['r0','r1','r2']);
    assert.deepEqual(city.lots.slice(2).map(lot=>lot.taskIds),world.eras.ancient.lots.slice(2).map(lot=>lot.taskIds));
  }finally{await svc.close();}
});

test('Codex usage covers running and canceled requests and recovers missing historical counts from the rollout', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'era-token-history-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'rollout.jsonl');
  const event=(type,attributes)=>JSON.stringify({type:'event_msg',payload:{type,...attributes}});
  const totals=(input_tokens,output_tokens)=>event('token_count',{info:{total_token_usage:{
    input_tokens,output_tokens,total_tokens:input_tokens+output_tokens}}});
  writeFileSync(path,[event('task_started',{turn_id:'prior'}),totals(100,20),
    event('task_started',{turn_id:'running'}),totals(250,25),
    event('task_started',{turn_id:'failed'}),totals(256,27)].join('\n'));
  const older={id:turnKey('work','prior'),rootId:'prior',sessionId:'work',startedAt:now,completedAt:now+1};
  const rows=await discover({connect:async()=>{},request:async(method,params)=>{
    if(method==='thread/list')return {data:params.archived?[]:[thread('work',{path})]};
    return {data:[{...prompt('running','进行中'),completedAt:null,status:'inProgress'},
      {...prompt('failed','已中断'),status:'failed'}]};
  }},{boundAt:now,since:now,known:[older]});
  assert.equal(rows.find(r=>r.id===older.id).usage.totalTokens,120);
  assert.equal(rows.find(r=>r.rootId==='running').usage.totalTokens,155);
  assert.equal(rows.find(r=>r.discard).spentTokens,8);
});

test('shutdown closes a pending source query before waiting for its scan to finish', {timeout:10000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'era-stop-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const reading=Promise.withResolvers();
  const discovery={scan:()=>reading.promise, close:()=>reading.resolve([])};
  const svc=createConstructionService({dataDir:dir,port:0,discovery});
  await svc.start();
  await svc.close();
  assert.equal(svc.server.listening,false);
});

test('Codex discovery declares experimentalApi, queries all modelProviders, and fails over past ENOENT candidates', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'town-codex-failover-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const brokenPathDir = join(dir, 'path');
  const appDir = join(dir, 'apps');
  const extraDir = join(dir, 'extra');
  const extDir = join(dir, 'exts');
  mkdirSync(brokenPathDir, {recursive:true});
  mkdirSync(extraDir, {recursive:true});
  const brokenShim = join(brokenPathDir, 'codex');
  writeFileSync(brokenShim, '#!/nonexistent/milestone-missing-interpreter\n', {mode:0o755});
  const rollout = join(dir, 'rollout.jsonl');
  writeFileSync(rollout, [
    JSON.stringify({type:'event_msg',timestamp:new Date(now+100).toISOString(),payload:{type:'task_started',turn_id:'t-live'}}),
    JSON.stringify({type:'response_item',timestamp:new Date(now+105).toISOString(),payload:{role:'user',content:[{type:'input_text',text:'# AGENTS.md instructions for /tmp'}]}}),
    JSON.stringify({type:'response_item',timestamp:new Date(now+110).toISOString(),payload:{role:'user',content:[{type:'input_text',text:'修复进行中任务采集'}]}}),
  ].join('\n') + '\n');
  const goodBin = join(appDir, 'Codex.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex');
  mkdirSync(dirname(goodBin), {recursive:true});
  writeFileSync(goodBin, `#!/usr/bin/env node
import {createInterface} from 'node:readline';
let experimental = false;
createInterface({input:process.stdin}).on('line', line => {
  const {id, method, params} = JSON.parse(line);
  if (id == null) return;
  if (method === 'initialize') {
    experimental = Boolean(params?.capabilities?.experimentalApi);
    console.log(JSON.stringify({id, result:{userAgent:'codex-test'}}));
    return;
  }
  if (method === 'thread/list') {
    const allProviders = Array.isArray(params?.modelProviders) && params.modelProviders.length === 0;
    const data = !params?.archived && allProviders
      ? [{id:'live-thread', source:'cli', cwd:'/work', path:${JSON.stringify(rollout)}, updatedAt:${Math.floor((now+200)/1000)}}]
      : [];
    console.log(JSON.stringify({id, result:{data}}));
    return;
  }
  if (method === 'thread/turns/list') {
    if (!experimental) {
      console.log(JSON.stringify({id, error:{code:-32600, message:'thread/turns/list requires experimentalApi capability'}}));
      return;
    }
    console.log(JSON.stringify({id, result:{data:[{id:'t-live', status:'inProgress', startedAt:${Math.floor((now+100)/1000)}, completedAt:null, items:[]}]}}));
    return;
  }
  console.log(JSON.stringify({id, result:{}}));
});
`, {mode:0o755});
  const extBin = join(extDir, 'openai.chatgpt-0.5.0', process.arch === 'arm64' ? 'bin/macos-aarch64/codex' : 'bin/macos-x86_64/codex');
  mkdirSync(dirname(extBin), {recursive:true});
  writeFileSync(extBin, '', {mode:0o755});
  const env = {PATH:brokenPathDir, TOWN_CODEX_BIN:join(dir, 'missing-override')};
  assert.deepEqual(findCodexBinaries(env, [appDir], [extraDir], [extDir]), [join(dir, 'missing-override'), brokenShim, goodBin, extBin]);
  const discovery = createCodexDiscovery(undefined, {env, applicationDirs:[appDir], extraBinDirs:[extraDir], extensionDirs:[extDir]});
  t.after(() => discovery.close());
  const rows = await discovery.scan({boundAt:now, since:now});
  assert.equal(rows.length, 1);
  assert.equal(rows[0].rootId, 't-live');
  assert.equal(rows[0].requestText, '修复进行中任务采集');
  assert.equal(rows[0].completedAt, null);
  const onlyBroken = createCodexDiscovery(undefined, {env:{PATH:brokenPathDir}, applicationDirs:[], extraBinDirs:[], extensionDirs:[]});
  await assert.rejects(() => onlyBroken.scan({boundAt:now, since:now}), error => error.code === 'ENOENT' && /无法启动 Codex/.test(error.message));
});

test('discover recovers empty turn items via thread/items/list and thread/read without bypassing internal prompt filters', async () => {
  const reader = {
    connect: async () => {},
    request: async (method, args) => {
      if (method === 'thread/list') {
        assert.deepEqual(args.modelProviders, []);
        return {data: args.archived ? [] : [thread('t1'), thread('t2')]};
      }
      if (method === 'thread/turns/list') {
        if (args.threadId === 't1') {
          return {data: [
            {id:'from-items-list', status:'inProgress', startedAt:sec, completedAt:null,
              items:[{type:'userMessage', startedAtMs:now+50, content:[]}]},
            prompt('internal-only', '<codex_internal_context>skip</codex_internal_context>'),
          ]};
        }
        return {data: [{id:'from-thread-read', status:'completed', startedAt:sec, completedAt:sec+5, items:[]}]};
      }
      if (method === 'thread/items/list') {
        if (args.threadId === 't1' && args.turnId === 'from-items-list') {
          return {data: [{type:'userMessage', startedAtMs:now+50, content:[{type:'text', text:'通过 items/list 恢复的任务'}]}]};
        }
        throw Object.assign(Error('method not found'), {code:-32601});
      }
      if (method === 'thread/read' && args.includeTurns) {
        return {thread: {id:'t2', turns: [prompt('from-thread-read', '通过 thread/read 恢复的任务', now+80)]}};
      }
      return {};
    },
  };
  const rows = await discover(reader, {boundAt:now, since:now});
  assert.deepEqual(rows.map(r => [r.rootId, r.requestText, r.completedAt]), [
    ['from-items-list', '通过 items/list 恢复的任务', null],
    ['from-thread-read', '通过 thread/read 恢复的任务', (sec+5)*1000],
  ]);
});

test('upgrading from a pre-v2 collector resets only the Codex scan cursor and preserves existing town progress', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'town-collector-upgrade-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const seen = [];
  const existing = {id:turnKey('old', 'r1'), source:'codex', sessionId:'old', rootId:'r1', project:'p', requestText:'旧任务', startedAt:now+1, completedAt:now+2};
  const missed = {id:turnKey('missed', 'r2'), source:'codex', sessionId:'missed', rootId:'r2', project:'p', requestText:'0.5.4 漏掉的进行中任务', startedAt:now+5, completedAt:null};
  const initial = createConstructionService({dataDir:dir, port:0, now:()=>now, discovery:{close(){}, async scan(){ return [existing]; }}});
  await initial.scan();
  const before = await initial.snapshot();
  await initial.close();
  // Simulate a 0.5.4 database: no collectorVersion and scanTimes.codex already advanced far past missed tasks.
  const db = new DatabaseSync(join(dir, 'construction.sqlite'));
  db.prepare("DELETE FROM settings WHERE key='collectorVersion'").run();
  db.prepare("INSERT OR REPLACE INTO settings VALUES ('scanTimes', ?)").run(JSON.stringify({codex:now+600000, agy:now+500000}));
  db.close();
  const upgraded = createConstructionService({
    dataDir:dir, port:0, now:()=>now+700000, interval:60000,
    discovery:{
      close(){},
      async scan(input) {
        seen.push({...input.sinceBySource});
        const out = [existing, missed];
        out.sources = {codex:{connected:true, issue:''}, agy:{connected:false, hooksInstalled:false, issue:''}};
        return out;
      },
    },
  });
  try {
    await upgraded.start();
    const health = await fetch('http://127.0.0.1:'+upgraded.server.address().port+'/api/construction/health').then(r => r.json());
    assert.equal(health.taskUsageVersion, 1);
    assert.equal(health.collectorVersion, collectorVersion);
    await upgraded.scan();
    assert.equal(seen[0].codex, undefined);
    assert.equal(seen[0].agy, now+500000);
    const after = await upgraded.snapshot();
    assert.equal(after.world.eras.ancient.sites[0].earned, before.world.eras.ancient.sites[0].earned);
    assert.deepEqual(after.tasks.map(task => task.id).sort(), [existing.id, missed.id].sort());
  } finally {
    await upgraded.close();
  }
});

test('upgrade preserves the current medieval site and starts the next port at 100 exactly once',async t=>{
  const dataDir=mkdtempSync(join(tmpdir(),'town-founding-'));
  t.after(()=>rmSync(dataDir,{recursive:true,force:true}));
  let batch=[];
  const options={dataDir,now:()=>now,discovery:{close(){},async scan(){return batch;}}};
  let service=createConstructionService(options);
  const {seeds}=await service.snapshot();
  await service.close();
  const db=new DatabaseSync(join(dataDir,'construction.sqlite'));
  const manifests=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='manifests'").get().value);
  const cost=lots=>lots.reduce((n,lot)=>n+lot.required,0);
  const boundary=cost(manifests.ancient)+cost(manifests.medieval);
  const rows=Array.from({length:boundary+1},(_,i)=>({id:'r'+i,sessionId:'local',project:'town',
    requestText:'建设任务 '+i,startedAt:now+i*2,completedAt:now+i*2+1}));
  const partial=rows.slice(0,cost(manifests.ancient)+1);
  const old=constructionWorld({seeds,manifests,tasks:constructionTasks(partial),foundingAfter:'modern'});
  assert.equal(old.activeEra,'medieval');
  db.exec("BEGIN; DELETE FROM settings WHERE key='foundingAfter'");
  db.prepare("UPDATE settings SET value=? WHERE key='world'").run(JSON.stringify(old));
  const write=db.prepare('INSERT INTO roots VALUES(?,?)');
  partial.forEach(row=>write.run(row.id,JSON.stringify(row)));
  db.exec('COMMIT');db.close();
  service=createConstructionService(options);
  try {
    assert.deepEqual((await service.snapshot()).world,old);
    batch=rows.slice(partial.length);await service.scan();
    const world=(await service.snapshot()).world;
    assert.equal(world.activeEra,'sailing');
    assert.deepEqual(world.eras.ancient,old.eras.ancient);
    assert.deepEqual(world.eras.medieval.lots[1].taskIds[0],partial.at(-1).id);
    assert.ok(!world.eras.medieval.lots.some(lot=>lot.initial));
    assert.equal(world.eras.sailing.progress,99);
    assert.deepEqual(world.eras.sailing.sites[0].taskIds,[rows.at(-1).id]);
    await service.close();service=createConstructionService(options);
    await service.scan();assert.deepEqual((await service.snapshot()).world,world);
  } finally {await service.close();}
});
