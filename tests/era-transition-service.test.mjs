import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createTownService} from '../runtime/server.mjs';
import {createCompanionWorld} from '../src/livingWorld.ts';
import {newTownSnapshot} from '../src/townCore.ts';
import {eraElementCount} from '../src/eraProgress.ts';

test('era API atomically preserves the old town, rejects injection, and survives restart and retries',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'little-town-transition-')),world=createCompanionWorld(1200008016,1000),dog=world.elements.find(e=>e.kind==='dog');
 world.elements.push(...Array.from({length:200-eraElementCount(world)},(_,i)=>({...dog,id:'fixture-'+i})));
 const initial=newTownSnapshot(world,1000),db=new DatabaseSync(join(dataDir,'town.sqlite'));db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');db.prepare('INSERT INTO settings VALUES(?,?)').run('snapshot',JSON.stringify(initial));db.close();
 let service=createTownService({dataDir,port:0,verify:async()=> 'unknown'});
 try{
  await service.start();let base=`http://127.0.0.1:${service.server.address().port}`;
  const post=(path,input)=>fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+service.token,'Content-Type':'application/json'},body:JSON.stringify(input)});
  assert.equal((await post('/api/era/advance',{epoch:initial.epoch,world})).status,400);assert.equal(service.snapshot.epoch,initial.epoch);
  const control=new DatabaseSync(join(dataDir,'town.sqlite'));
  control.exec("CREATE TRIGGER fail_era_save BEFORE INSERT ON settings WHEN NEW.key='snapshot' AND json_extract(NEW.value,'$.era')='medieval' BEGIN SELECT RAISE(ABORT,'test storage unavailable'); END");
  const failed=await post('/api/era/advance',{epoch:initial.epoch});assert.equal(failed.status,400);assert.equal(service.snapshot.epoch,initial.epoch,'failed persistence leaves the live old town intact');
  assert.equal(JSON.parse(control.prepare("SELECT value FROM settings WHERE key='snapshot'").get().value).epoch,initial.epoch);
  control.exec('DROP TRIGGER fail_era_save');control.close();
  let finished=false;const advancing=post('/api/era/advance',{epoch:initial.epoch}).then(response=>{finished=true;return response;});
  await new Promise(resolve=>setTimeout(resolve,30));
  const during=await fetch(base+'/api/state',{headers:{Authorization:'Bearer '+service.token},signal:AbortSignal.timeout(2000)});
  assert.equal(during.status,200);assert.equal(finished,false,'state reads stay responsive during worker map planning');
  const response=await advancing;assert.equal(response.status,200,await response.clone().text());
  const next=(await response.json()).snapshot;assert.equal(next.era,'medieval');assert.deepEqual(next.archives[0].world,initial.world);
  assert.equal((await post('/api/checkpoint',{epoch:initial.epoch,environment:world.environment})).status,409);
  const repeat=await post('/api/era/advance',{epoch:initial.epoch});assert.equal(repeat.status,200);assert.deepEqual((await repeat.json()).snapshot,next);
  await service.close();service=createTownService({dataDir,port:0,verify:async()=> 'unknown'});await service.start();base=`http://127.0.0.1:${service.server.address().port}`;
  assert.deepEqual(service.snapshot,next);assert.equal((await post('/api/era/advance',{epoch:initial.epoch})).status,200);
  assert.equal((await post('/api/reset',{epoch:next.epoch,world:createCompanionWorld(1200008020,Date.now())})).status,400,'restart cannot silently turn medieval into ancient');
 }finally{await service.close();rmSync(dataDir,{recursive:true,force:true});}
});
