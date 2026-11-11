import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createTownService} from '../runtime/server.mjs';
import {createCompanionWorld} from '../src/livingWorld.ts';
import {newTownSnapshot,applyTaskEvent} from '../src/townCore.ts';
import {DatabaseSync} from 'node:sqlite';
let fixture;
const testWorld=()=>fixture??=createCompanionWorld(1200008016);

test('viewer APIs cannot grow, simulate completion, inject hooks, or replace an existing world',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-release-'));let outcome='inProgress';
 const service=createTownService({dataDir,port:0,verify:async()=>outcome});
 try{
  await service.start();const base=`http://127.0.0.1:${service.server.address().port}`;
  const post=(path,input)=>fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+service.token,'Content-Type':'application/json'},body:JSON.stringify(input)});
  const world=testWorld();assert.equal((await post('/api/import',{world})).status,200);
  const before=JSON.stringify(service.snapshot);
  for(const path of ['/api/debug/grow','/api/debug/task','/api/hook'])assert.equal((await post(path,{count:100,status:'completed'})).status,404,path);
  assert.equal((await post('/api/import',{world:{...world,createdAt:Date.now()+1}})).status,409);
  assert.equal((await post('/api/reset',{epoch:service.snapshot.epoch,world:{...world,elements:[...world.elements,{...world.elements[1],id:'injected'}]}})).status,400);
  assert.equal(JSON.stringify(service.snapshot),before,'blocked APIs cannot change world, credits or provenance');
  const event={version:1,source:'codex',sessionId:'owner',taskId:'real-request',status:'completed',at:Date.now(),title:'不能自报完成'};
  for(const invalid of [{...event,source:'debug'},{...event,source:'chatgpt'},{...event,debug:true}])assert.throws(()=>service.receive({id:'invalid',kind:'event',event:invalid}));
  service.receive({id:'self-reported-completion',kind:'event',event});await service.drain();assert.equal(service.snapshot.grants.length,0);
  assert.deepEqual(service.snapshot.world,JSON.parse(before).world,'a hook claiming completion waits for actual terminal verification');
  outcome='completed';await service.drain();assert.equal(service.snapshot.tasks[0].credited,true);assert.equal(service.snapshot.sessions[0].completed,1);
  const earned=JSON.stringify(service.snapshot);await service.drain();assert.equal(JSON.stringify(service.snapshot),earned,'a real completion is applied exactly once');
  outcome={status:'completed',startedAt:Date.now()-3600000,completedAt:Date.now()-3500000};
  service.receive({id:'forged-fresh-start',kind:'event',event:{...event,taskId:'old-real-request',status:'started',at:Date.now()}});await service.drain();
  assert.equal(service.snapshot.tasks.some(t=>t.taskId==='old-real-request'),false,'a new hook cannot turn a pre-enablement request into new work');assert.equal(service.snapshot.sessions[0].completed,1);
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('official upgrade releases unfinished debug reservations and preserves earned history and the entire town',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-debug-upgrade-')),at=Date.now();let legacy=newTownSnapshot(testWorld(),at-100);
 for(const [id,status]of [['earned','started'],['earned','completed'],['unfinished','started']])legacy=applyTaskEvent(legacy,{version:1,source:'debug',sessionId:'old-debug',taskId:id,status,at:at+1,title:'旧调试记录',debug:true});
 const db=new DatabaseSync(join(dataDir,'town.sqlite'));db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY,value TEXT NOT NULL)');db.prepare('INSERT INTO settings VALUES(?,?)').run('snapshot',JSON.stringify(legacy));db.close();
 const service=createTownService({dataDir,port:0,verify:async()=> 'completed'});
 try{
  await service.start();await service.drain();assert.ok(!service.snapshot.tasks.some(t=>t.taskId==='unfinished'));assert.ok(service.snapshot.sessions.every(s=>!s.goal));
  assert.deepEqual(service.snapshot.world,legacy.world);assert.deepEqual(service.snapshot.history,legacy.history);assert.deepEqual(service.snapshot.grants,legacy.grants);assert.deepEqual(service.snapshot.tasks,legacy.tasks.filter(t=>t.credited));
  assert.equal(service.snapshot.sessions[0].completed,legacy.sessions[0].completed);assert.equal(service.snapshot.sessions[0].balance,legacy.sessions[0].balance);
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});
