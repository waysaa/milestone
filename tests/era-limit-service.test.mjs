import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createTownService} from '../runtime/server.mjs';
import {createCompanionWorld} from '../src/livingWorld.ts';
import {growPlannedWorld} from '../src/plannedWorld.ts';
import {eraElementCount} from '../src/eraProgress.ts';

test('the persistent task service stops real construction at 200 across batches, later tasks and restart',async()=>{
 let world=createCompanionWorld(1200008016,1000);
 for(let i=0;i<1600&&eraElementCount(world)<198;i++)world=growPlannedWorld(world,'service-boundary-'+i,2000+i,198);
 assert.equal(eraElementCount(world),198);
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-era-limit-'));let service=createTownService({dataDir,port:0,verify:async()=> 'completed'});
 try{
  await service.start();let base=`http://127.0.0.1:${service.server.address().port}`;
  const call=async(path,input)=>{const response=await fetch(base+path,{method:input?'POST':'GET',headers:{Authorization:'Bearer '+service.token,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined});assert.ok(response.ok,await response.clone().text());return response.json();};
  await call('/api/import',{world});
  const complete=async id=>{service.receive({id,kind:'event',event:{version:1,source:'codex',sessionId:'real-era-tasks',taskId:id,status:'started',at:Date.now(),title:'真实建设任务 '+id}});await service.drain();};
  for(let i=0;i<30&&eraElementCount(service.snapshot.world)<200;i++)await complete('to-cap-'+i);assert.equal(eraElementCount(service.snapshot.world),200);
  const before=JSON.stringify(service.snapshot.world),grants=service.snapshot.grants.length,history=service.snapshot.history.length;
  const tasks=service.snapshot.tasks.length;for(let i=0;i<12;i++)await complete('after-cap-'+i);
  assert.equal(JSON.stringify(service.snapshot.world),before);assert.equal(service.snapshot.grants.length,grants);assert.equal(service.snapshot.history.length,history);assert.equal(service.snapshot.tasks.length,tasks+12);assert.ok(service.snapshot.sessions.every(s=>!s.goal));
  await service.close();service=createTownService({dataDir,port:0,verify:async()=> 'completed'});await service.start();base=`http://127.0.0.1:${service.server.address().port}`;
  const response=await call('/api/state');assert.equal(JSON.stringify(response.snapshot.world),before);assert.equal(response.snapshot.tasks.length,tasks+12);assert.ok(response.snapshot.sessions.every(s=>!s.goal));
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});
