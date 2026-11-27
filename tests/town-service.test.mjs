import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createTownService} from '../runtime/server.mjs';
import {createLivingWorld,createCompanionWorld} from '../src/livingWorld.ts';
import {LIVING_SEED_BASE} from '../src/terrain.ts';
let fixtureWorld;
const testWorld=()=>fixtureWorld??=createLivingWorld(LIVING_SEED_BASE+8016);
test('persistent service verifies completion, deduplicates hooks and recovers work across restart',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-test-'));
 const webRoot=join(dataDir,'web');mkdirSync(webRoot);
 const viewer='<!doctype html><title>Local packaged town</title>';writeFileSync(join(webRoot,'index.html'),viewer);
 let terminal=false,service=createTownService({dataDir,webRoot,port:0,migrationPort:0,verify:async session=> session==='child'?{ignored:true,status:'unknown'}:terminal?'completed':'inProgress'});
 try{
  await service.start();let base=`http://127.0.0.1:${service.server.address().port}`;
  const migration=await fetch(`http://127.0.0.1:${service.migrationAddress.port}/`);assert.equal(migration.status,200);assert.equal(await migration.text(),viewer,'the old browser origin serves the configured viewer without Vite');
  const call=async(path,input)=>{const r=await fetch(base+path,{method:input?'POST':'GET',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined});assert.ok(r.ok,await r.clone().text());return r.json();};
  const world=testWorld();await call('/api/import',{world});
  const event={version:1,source:'codex',sessionId:'real-a',taskId:'one',status:'started',at:Date.now(),title:'整理项目说明'};
  service.receive({id:'start',kind:'event',event});await service.drain();assert.equal(service.snapshot.grants.length,0);
  terminal=true;service.receive({id:'stop',kind:'stop',event:{...event,status:'unknown'}});await service.drain();assert.equal(service.snapshot.grants.length,1);
  service.receive({id:'stop-again',kind:'stop',event:{...event,status:'unknown'}});await service.drain();assert.equal(service.snapshot.grants.length,1);
  service.receive({id:'child-start',kind:'event',event:{...event,sessionId:'child'}});await service.drain();assert.equal(service.snapshot.sessions.some(s=>s.sessionId==='child'),false,'subagent conversations cannot reserve goals or earn progress');assert.equal(service.snapshot.grants.length,1);
  const saved=JSON.stringify(service.snapshot);await service.close();service=createTownService({dataDir,port:0,verify:async()=> 'completed'});await service.start();base=`http://127.0.0.1:${service.server.address().port}`;assert.equal(JSON.stringify(service.snapshot),saved);
  const unauthorized=await fetch(base+'/api/state');assert.equal(unauthorized.status,401);
  const foreign=await fetch(base+'/api/session',{headers:{Origin:'https://unrelated.example'}});assert.equal(foreign.status,403);
  const response=await call('/api/state');assert.equal(response.snapshot.grants[0].goal.element.id,service.snapshot.grants[0].goal.element.id);
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('upgrade recovers a prematurely closed native watch while real interruptions remain terminal',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-watch-'));let service=createTownService({dataDir,port:0,verify:async()=> 'inProgress'}),terminal=false;
 try{
  await service.start();const world=testWorld();let base=`http://127.0.0.1:${service.server.address().port}`;
  const call=async(path,input)=>{const r=await fetch(base+path,{method:input?'POST':'GET',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined});assert.ok(r.ok,await r.clone().text());return r.json();};
  await call('/api/import',{world});const event={version:1,source:'codex',sessionId:'native-owner',taskId:'live',status:'started',at:Date.now(),title:'真实请求恢复'};
  service.receive({id:'live-start',kind:'event',event});await service.drain();assert.equal(service.snapshot.tasks[0].status,'started');assert.equal(service.snapshot.grants.length,0);
  const legacy=structuredClone(service.snapshot);legacy.tasks[0].status='interrupted';legacy.sessions[0].status='interrupted';await service.close();
  const db=new DatabaseSync(join(dataDir,'town.sqlite'));db.prepare("UPDATE settings SET value=? WHERE key='snapshot'").run(JSON.stringify(legacy));db.prepare("UPDATE inbox_events SET settled=1 WHERE id='live-start-watch'").run();db.close();
  service=createTownService({dataDir,port:0,verify:async(_session,task)=>({status:terminal?'completed':'unknown',rootTurnId:task,startedAt:event.at,completedAt:terminal?Date.now():null})});
  await service.start();base=`http://127.0.0.1:${service.server.address().port}`;await service.drain();assert.equal(service.snapshot.tasks.length,0,'recovered verification does not revive a discarded task row');assert.equal(service.snapshot.grants.length,0,'recovery never manufactures completion credit');
  terminal=true;await service.drain();assert.equal(service.snapshot.grants.length,1);assert.equal(service.snapshot.tasks[0].credited,true);await service.drain();assert.equal(service.snapshot.grants.length,1);
  terminal=false;const second={...event,taskId:'actually-interrupted',at:Date.now()};service.receive({id:'second-start',kind:'event',event:second});await service.drain();
  service.receive({id:'native-interrupt',kind:'event',event:{...second,status:'interrupted',at:Date.now()}});await service.drain();await service.drain();
  assert.equal(service.snapshot.tasks.find(t=>t.taskId===second.taskId),undefined);assert.equal(service.snapshot.sessions[0].goal,undefined);assert.equal(service.snapshot.grants.length,1);assert.equal((await call('/api/state')).connection.pending,0);
  const saved=JSON.stringify(service.snapshot);await service.close();service=createTownService({dataDir,port:0,verify:async()=> 'completed'});await service.start();await service.drain();assert.equal(JSON.stringify(service.snapshot),saved,'native interruption stays removed across restart');
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('an unverified stop removes its row, then confirmed completion recovers native metadata exactly once',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-discard-'));let status='unknown',service=createTownService({dataDir,port:0,verify:async()=>status});
 try{
  await service.start();const base=`http://127.0.0.1:${service.server.address().port}`;
  await fetch(base+'/api/import',{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({world:testWorld()})});
  const event={version:1,source:'codex',sessionId:'owner',taskId:'request',status:'started',at:Date.now(),title:'保留原始请求标题',requestText:'保留原始请求标题\n请求的完整内容'};
  service.receive({id:'start',kind:'event',event});await service.drain();assert.equal(service.snapshot.tasks[0].status,'started');
  service.receive({id:'stop',kind:'stop',event:{...event,title:undefined,requestText:undefined,status:'unknown',at:event.at+1}});await service.drain();
  assert.equal(service.snapshot.tasks.length,0);assert.equal(service.snapshot.sessions.length,0);assert.equal(service.snapshot.grants.length,0);
  status='unknown';service.receive({id:'resume',kind:'event',event:{...event,status:'started',at:event.at+2,title:undefined,requestText:undefined}});await service.drain();
  assert.equal(service.snapshot.tasks[0].startedAt,event.at);assert.equal(service.snapshot.tasks[0].requestText,event.requestText,'resuming after a removed state retains the root request');
  service.receive({id:'stop-resume',kind:'stop',event:{...event,status:'unknown',at:event.at+3}});await service.drain();assert.equal(service.snapshot.tasks.length,0);
  await service.close();service=createTownService({dataDir,port:0,verify:async()=>status});await service.start();await service.drain();assert.equal(service.snapshot.tasks.length,0,'reload cannot restore an unknown row');
  status='completed';await service.drain();const task=service.snapshot.tasks[0];
  assert.equal(task.status,'completed');assert.equal(task.title,event.title);assert.equal(task.requestText,event.requestText);assert.equal(task.startedAt,event.at);assert.equal(task.observedStart,true);assert.equal(service.snapshot.grants.length,1);
  await service.drain();assert.equal(service.snapshot.grants.length,1);
  status='unknown';const stale={...event,taskId:'removed-before-reset',at:Date.now()};service.receive({id:'stale-start',kind:'event',event:stale});service.receive({id:'stale-stop',kind:'stop',event:{...stale,status:'unknown',at:stale.at+1}});await service.drain();
  await fetch(`http://127.0.0.1:${service.server.address().port}/api/reset`,{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({epoch:service.snapshot.epoch,world:createCompanionWorld(service.snapshot.world.seed,Date.now()+1)})});
  status='completed';await service.drain();assert.equal(service.snapshot.grants.length,0,'a discarded pre-reset request cannot fund the new village');
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('legacy discarded states are pruned on startup and native interruptions beat a completion poll',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-prune-'));let service=createTownService({dataDir,port:0,verify:async()=> 'inProgress'});
 try{
  await service.start();const base=`http://127.0.0.1:${service.server.address().port}`;
  await fetch(base+'/api/import',{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({world:testWorld()})});
  const at=Date.now(),make=(id,status)=>({version:1,source:'codex',sessionId:id,taskId:id,status,at,title:'旧任务 '+id});
  for(const id of ['interrupted','failed','waiting','unknown']){service.receive({id:id+'-start',kind:'event',event:make(id,'started')});await service.drain();}
  const legacy=structuredClone(service.snapshot);for(const task of legacy.tasks)task.status=task.taskId;
  await service.close();const db=new DatabaseSync(join(dataDir,'town.sqlite'));db.prepare("UPDATE settings SET value=? WHERE key='snapshot'").run(JSON.stringify(legacy));
  for(const id of ['interrupted','failed','waiting','unknown'])db.prepare('UPDATE inbox_events SET payload=? WHERE id=?').run(JSON.stringify({id:id+'-start',kind:'event',event:make(id,id)}),id+'-start');
  db.prepare('UPDATE inbox_events SET settled=1').run();db.close();
  service=createTownService({dataDir,port:0,verify:async()=> 'completed'});assert.equal(service.snapshot.tasks.length,0);assert.equal(service.snapshot.sessions.length,0);assert.deepEqual(service.snapshot.world,legacy.world);assert.deepEqual(service.snapshot.history,legacy.history);
  await service.start();service.receive({id:'race-start',kind:'event',event:make('race','started')});service.receive({id:'race-interrupt',kind:'event',event:{...make('race','interrupted'),at:at+1}});await service.drain();
  assert.equal(service.snapshot.tasks.length,0);assert.equal(service.snapshot.sessions.length,0);assert.equal(service.snapshot.grants.length,0);
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('verified token usage survives service restart and enriches older task history without new rewards',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-usage-service-')),usage={inputTokens:900,outputTokens:100,totalTokens:1000,cachedInputTokens:700};
 let service=createTownService({dataDir,port:0,verify:async()=> 'completed'});
 try{
  await service.start();const base=`http://127.0.0.1:${service.server.address().port}`;
  await fetch(base+'/api/import',{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({world:testWorld()})});
  const event={version:1,source:'codex',sessionId:'usage-owner',taskId:'usage-turn',status:'started',at:Date.now(),title:'任务用量持久化'};
  service.receive({id:'usage-start',kind:'event',event});await service.drain();assert.equal(service.snapshot.grants.length,1);assert.equal(service.snapshot.tasks[0].usage,undefined);
  const before={world:JSON.stringify(service.snapshot.world),grants:JSON.stringify(service.snapshot.grants),sessions:JSON.stringify(service.snapshot.sessions)};
  await service.close();service=createTownService({dataDir,port:0,verify:async()=>({status:'completed',rootTurnId:event.taskId,usage,title:'修正后的真实任务',requestText:'修正后的真实任务\n这是完整的请求内容。'})});await service.start();await service.drain();
  assert.deepEqual(service.snapshot.tasks[0].usage,usage);assert.equal(JSON.stringify(service.snapshot.world),before.world);assert.equal(JSON.stringify(service.snapshot.grants),before.grants);assert.equal(JSON.stringify(service.snapshot.sessions),before.sessions);
  assert.equal(service.snapshot.tasks[0].title,'修正后的真实任务');assert.equal(service.snapshot.tasks[0].requestText,'修正后的真实任务\n这是完整的请求内容。');
  await service.close();service=createTownService({dataDir,port:0,verify:async()=> 'completed'});await service.start();assert.deepEqual(service.snapshot.tasks[0].usage,usage);
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('confirmed missing requests release only their reservation and cannot return through late hooks or restart',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-missing-'));let gone=false;
 const verify=async(_session,id)=>id==='earned'?'completed':id==='missing'&&gone?{status:'unknown',missing:'request'}:'inProgress';
 let service=createTownService({dataDir,port:0,verify});
 try{
  await service.start();await fetch(`http://127.0.0.1:${service.server.address().port}/api/import`,{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({world:testWorld()})});
  const make=id=>({version:1,source:'codex',sessionId:'owner',taskId:id,status:'started',at:Date.now(),title:id});
  for(const id of['earned','missing','live']){service.receive({id:id+'-start',kind:'event',event:make(id)});await service.drain();}
  const before=structuredClone(service.snapshot),goal=before.sessions[0].goal;gone=true;
  await service.drain();await service.drain();assert.ok(service.snapshot.tasks.some(t=>t.taskId==='missing'),'a fresh start survives persistence delay');
  t.mock.timers.tick(10001);await service.drain();
  assert.equal(service.snapshot.tasks.some(t=>t.taskId==='missing'),false);assert.ok(service.snapshot.tasks.some(t=>t.taskId==='live'));assert.deepEqual(service.snapshot.sessions[0].goal,goal,'another real request still owns the reservation');
  assert.deepEqual(service.snapshot.world,before.world);assert.deepEqual(service.snapshot.grants,before.grants);assert.deepEqual(service.snapshot.history,before.history);assert.equal(service.snapshot.sessions[0].balance,before.sessions[0].balance);assert.equal(service.snapshot.tasks.find(t=>t.taskId==='earned').credited,true);
  const removed=JSON.parse(JSON.stringify(service.snapshot));
  service.receive({id:'late-start',kind:'event',event:make('missing')});service.receive({id:'late-stop',kind:'stop',event:{...make('missing'),status:'unknown'}});await service.drain();assert.equal(JSON.stringify(service.snapshot),JSON.stringify(removed));
  await service.close();service=createTownService({dataDir,port:0,verify:async(_session,id)=>id==='live'?'inProgress':'completed'});await service.start();await service.drain();assert.deepEqual(service.snapshot,removed,'missing requests remain removed after restart even if an obsolete completion arrives');
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('lost legacy watches are restored and an absent conversation is removed without deleting earned history',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-missing-thread-'));let service=createTownService({dataDir,port:0,verify:async(_s,id)=>id==='earned'?'completed':'inProgress'});
 try{
  await service.start();await fetch(`http://127.0.0.1:${service.server.address().port}/api/import`,{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({world:testWorld()})});
  for(const id of['earned','orphan-a','orphan-b']){service.receive({id:id+'-start',kind:'event',event:{version:1,source:'codex',sessionId:'deleted-chat',taskId:id,status:'started',at:Date.now(),title:id}});await service.drain();}
  const before=JSON.parse(JSON.stringify(service.snapshot));await service.close();
  const db=new DatabaseSync(join(dataDir,'town.sqlite'));db.prepare("DELETE FROM inbox_events WHERE json_extract(payload,'$.kind')='stop'").run();db.close();
  t.mock.timers.tick(10001);service=createTownService({dataDir,port:0,verify:async()=>({status:'unknown',missing:'thread'})});await service.start();await service.drain();await service.drain();
  assert.deepEqual(service.snapshot.tasks,before.tasks.filter(t=>t.credited));assert.equal(service.snapshot.sessions[0].goal,undefined);assert.equal(service.snapshot.sessions[0].completed,before.sessions[0].completed);assert.equal(service.snapshot.sessions[0].balance,before.sessions[0].balance);
  assert.deepEqual(service.snapshot.world,before.world);assert.deepEqual(service.snapshot.history,before.history);assert.deepEqual(service.snapshot.grants,before.grants);
  const response=await fetch(`http://127.0.0.1:${service.server.address().port}/api/state`,{headers:{Authorization:`Bearer ${service.token}`}}),state=await response.json();assert.equal(state.connection.pending,0);assert.equal(state.connection.issue,'');
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('transient lookup errors never delete an existing request and interrupt missing confirmations',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-lookup-retry-'));let outcome='inProgress';
 const service=createTownService({dataDir,port:0,verify:async()=>{if(outcome==='timeout')throw Error('Codex 状态查询超时');return outcome==='missing'?{status:'unknown',missing:'request'}:outcome;}});
 try{
  await service.start();await fetch(`http://127.0.0.1:${service.server.address().port}/api/import`,{method:'POST',headers:{Authorization:`Bearer ${service.token}`,'Content-Type':'application/json'},body:JSON.stringify({world:testWorld()})});
  service.receive({id:'start',kind:'event',event:{version:1,source:'codex',sessionId:'live',taskId:'live',status:'started',at:Date.now(),title:'真实任务'}});await service.drain();const before=structuredClone(service.snapshot);t.mock.timers.tick(20000);
  outcome='missing';await service.drain();outcome='timeout';await service.drain();outcome='missing';await service.drain();assert.deepEqual(service.snapshot,before,'a timeout resets rather than satisfies absence confirmation');
  outcome='inProgress';await service.drain();outcome='timeout';await service.drain();await service.drain();assert.deepEqual(service.snapshot,before,'repeated failures cannot imply deletion');
  outcome='completed';await service.drain();assert.equal(service.snapshot.tasks[0].credited,true);assert.equal(service.snapshot.grants.length,1,'a real completion is still credited exactly once');
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});
