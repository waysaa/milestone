import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {catalogue,eraPlanVersions} from '../runtime/construction-catalog.mjs';
import {constructionWorld} from '../runtime/construction-progress.mjs';
import {discover} from '../runtime/construction-discovery.mjs';
import {createConstructionService} from '../runtime/construction-service.mjs';
import {surveyIndustry,industrialConstruction} from '../studies/ironworks/industrial-plan.js';
import {taskLines,turnKey} from '../runtime/construction-tasks.mjs';

const now = 1795751111234;
const sec = Math.floor(now/1000);
const prompt = (id,text,at=now+30) => ({id,rootTurnId:id,startedAt:sec,completedAt:sec+2,status:'completed',items:[{type:'userMessage',startedAtMs:at,content:[{type:'text',text}]}]});
const thread = (id,opts) => ({id,source:'vscode',updatedAt:sec+3,cwd:'/private/test',...opts});

test('published blueprints keep their addresses and costs apart from surveyed railway conflicts',()=>{
  const expected = {
    medieval:'9c1f2ea8e39759a83fb23bc81dcc775f0fb63d37d61a30be6690b50aeb2ea8cf',
    sailing:'232871cac4f30cf61fad6a0cea7da35e98d4c5f89a3b0297fc4ef38cee309a3a',
    industrial:'8cff156d68ee0f8c156d89f89cb6714f992410acb4001d2f2e8331a048716204',
    modern:'a1cc91af25d7bab7a41c688534705f379f6b3698a00b40a4b9ad13b6c1c1969b',
  };
  for(const [era,hash] of Object.entries(expected)){
    const addresses=catalogue(era,137,1).map(lot=>[lot.id,lot.name,lot.kind,lot.x??null,lot.z??null,lot.required]);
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
  const manifests=Object.fromEntries(Object.keys(seeds).map(era=>[era,catalogue(era,137,1)]));
  const roots=Array.from({length:28},(_,i)=>({
    id:'r'+i,sessionId:'chat'+i,project:'test',requestText:'独立任务 '+i,
    startedAt:Date.UTC(2026,0,1+i,7),completedAt:Date.UTC(2026,0,1+i,9),
  }));
  const assignments=Object.fromEntries(roots.map(row=>[row.id,row.id]));
  const world=constructionWorld({seeds,timeZone:'UTC',tasks:taskLines(roots,assignments),manifests});
  assert.equal(world.activeEra,'sailing');
  assert.ok(world.eras.sailing.lots.some(lot=>lot.taskIds.length));
  const db=new DatabaseSync(join(dir,'construction.sqlite'));
  db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE roots(id TEXT PRIMARY KEY,body TEXT NOT NULL)');
  const save=db.prepare('INSERT INTO settings VALUES(?,?)');
  for(const [k,v] of Object.entries({seeds,manifests,world,assignments,timeZone:'UTC',boundAt:now,revision:8,manifestVersion:1})) save.run(k,JSON.stringify(v));
  const insert=db.prepare('INSERT INTO roots VALUES(?,?)');
  for(const row of roots)insert.run(row.id,JSON.stringify(row));
  db.close();
  const options={dataDir:dir,discovery:{close(){},async scan(){return [];}}};
  let svc=createConstructionService(options);
  let snapshot;
  try {
    snapshot=await svc.snapshot();
    assert.deepEqual(snapshot.planVersions,{...eraPlanVersions,medieval:1,sailing:1});
    for(const era of ['ancient','medieval','sailing'])assert.deepEqual(snapshot.world.eras[era],JSON.parse(JSON.stringify(world.eras[era])));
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

test('discover real roots across projects and archive, by native millisecond and latest continuation status',async () => {
  const roots = [prompt('old','绑定之前',now-1),prompt('auth','做登录页'),prompt('bill','做订单导出'),prompt('admin','<codex_internal_context>injected</codex_internal_context>'),prompt('no-end','未获核验')];
  roots.at(-1).completedAt = null;
  const continuation = {...prompt('auto','继续'),rootTurnId:'bill',status:'inProgress',completedAt:null};
  const requests = [];
  const reader = {connect:async()=>{},request:async(method,args) => {
    if (method==='thread/list') return {data:args.archived ? [thread('archive')] : [thread('work'),thread('sub',{source:{subAgent:{}}})]};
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

test('durable settlement without a browser, restart, deduplication, authorised corrections and local API access',async ()=>{
  const dir = mkdtempSync(join(tmpdir(),'era-service-'));
  const events=['实现登录页面','另做订单导出'].map((text,i)=>({id:'root'+i,sessionId:'sid',project:'time',requestText:text,startedAt:now+i,completedAt:now+100+i}));
  let batch=events;
  const discovery = {close(){},async scan(){return batch;}};
  let svc = createConstructionService({dataDir:dir,port:0,discovery,now:()=>now,interval:60000});
  try {
    await svc.start(); await svc.scan();
    const db = new DatabaseSync(join(dir,'construction.sqlite'),{readOnly:true});
    const read = key=>JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(key).value);
    assert.equal(read('world').eras.ancient.progress>0,true,'settled on disk before first viewer request');
    const layouts=read('manifests'),seeds=read('seeds'),revision=read('revision');
    assert.deepEqual(read('assignments'),{root0:'root0',root1:'root1'});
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
    const corrected=await (await fetch(base+'assign',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({turnId:'root1',taskId:'root0'})})).json();
    assert.equal(corrected.tasks.length,1);assert.deepEqual(read('world'),corrected.world);
    assert.equal(corrected.world.eras.ancient.progress,0,'one verified source alone cannot finish the first home');
    assert.equal((await fetch(base+'debug/grow',{method:'POST',headers})).status,404);
    db.close();
  }finally{await svc.close();rmSync(dir,{recursive:true,force:true});}
});
