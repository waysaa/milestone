import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {createLivingWorld,growLivingWorld,validPlan,parseLivingWorld,loadLivingWorld,persistLivingWorld,createLegacyLivingWorld,LEGACY_LIVING_STORAGE,LIVING_STORAGE,LIVING_BACKUP,PREVIOUS_LIVING_STORAGE} from './livingWorld.ts';
import {ELEMENT_KINDS,definition,isField} from './catalog.ts';
import {summaries,foodCapacity,capacity,elementBoundary,POPULATION_LIMITS,type World} from './world.ts';
import {inPlan,overviewFrame,EXPANDED_MAP_FRAME} from './worldPlan.ts';
import {pointInside,polygonsOverlap} from './footprints.ts';
import {activeSettlements} from './settlement.ts';
import {samplePolyline,onBridge} from './navigation.ts';
import {waterDistance} from './terrain.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';
import {VillageRuntime} from './villageRuntime.ts';
import {LANDMARKS} from './landmarks.ts';
import {growPlannedWorld} from './plannedWorld.ts';
import {diversifyHomes} from './homeAppearance.ts';

test('planned worlds keep every parcel and every road in a fixed saved frame through filling and renewal',()=>{
 const result:World[]=[],seen=new Set<string>();
 for(const seed of[1200008016,1200003247,1200006179,1200000042,1200000031,1200000026]){
  let w=createLivingWorld(seed,0);const frame=JSON.stringify(w.plan!.frame),districts=JSON.stringify(w.plan!.districts),plans=JSON.stringify(w.plan!.lots),positions=new Map(w.elements.map(e=>[e.id,[e.x,e.z,e.homeId]]));const trace:string[]=[];
  assert.ok(validPlan(w));assert.equal(summaries(w).people,5);for(const d of w.plan!.districts)assert.ok(d.outline.every(p=>inPlan(w.plan!,p)),d.id+' blueprint outside map');
  assert.equal(new Set(w.scenery.filter(t=>t.botany==='flower').map(t=>t.species)).size,8,seed+' flower families');
  assert.equal(new Set(w.scenery.filter(t=>!t.botany&&t.species>=10).map(t=>t.species)).size,4,seed+' flowering trees');
  for(const role of Object.keys(LANDMARKS))assert.equal(w.plan!.lots.filter(l=>l.element.landmark===role).length,1,seed+' reserved '+role);
  for(let i=0;i<600;i++){
   // This stress test validates the full surveyed blueprint; product growth has its own 200-material cap tests.
   const before=w;w=diversifyHomes(growPlannedWorld(w,'compact-'+seed+'-'+i,i+1));assert.ok(w.elements.filter(e=>e.landmark).length<=3,'a village can never grow more than three landmarks');const event=w.events.at(-1)!,primary=w.elements.find(e=>e.id===event.elementId)!;trace.push(primary.kind);if(i)assert.notEqual(trace[i],trace[i-1]);if(i>=11)assert.ok(new Set(trace.slice(-12)).size>=8);
   assert.equal(JSON.stringify(w.plan!.frame),frame);assert.equal(JSON.stringify(w.plan!.districts),districts);assert.equal(JSON.stringify(w.plan!.lots),plans);assert.equal(growLivingWorld(w,event.id,999),w);
   for(const s of activeSettlements(w)){const stats=summaries(w,s.id);assert.ok(stats.people<=POPULATION_LIMITS[s.role]&&stats.people<=stats.beds&&stats.people<=foodCapacity(w,s.id),seed+'/'+i+'/'+s.id+' housing or food');}
   for(const e of w.elements){assert.ok(elementBoundary(e).every(p=>inPlan(w.plan!,p)),seed+'/'+i+'/'+e.kind+' outside frame');if(e.kind==='person')assert.ok(w.elements.some(h=>h.id===e.homeId&&capacity(h)>0));}
   for(const e of before.elements){const now=w.elements.find(n=>n.id===e.id)!;assert.deepEqual([now.x,now.z,now.homeId],[e.x,e.z,e.homeId]);}
   if([12,48,96,300,600].includes(i+1)){
    for(const [role,landmark] of Object.entries(LANDMARKS))assert.equal(w.elements.filter(e=>e.landmark===role).length,i+1>=landmark.at?1:0,seed+'/'+(i+1)+' '+role+' milestone');
    assert.deepEqual(parseLivingWorld(JSON.stringify({version:6,world:w}))?.scenery,w.scenery,seed+' saved garden positions');
    if(process.env.COMPACT_AUDIT_FILE)writeFileSync(process.env.COMPACT_AUDIT_FILE+`.${seed}-${i+1}.json`,JSON.stringify(w));
   }
  }
  assert.ok(w.events.some(e=>e.kind==='expansion')&&w.events.some(e=>e.kind==='renewal'));assert.ok(summaries(w).villages>=3&&summaries(w).villages<=5);assert.ok(validPlan(w));
  for(const path of w.paths)for(const p of samplePolyline(path.points,.3))assert.ok(waterDistance(p.x,p.z,w.seed)>.16||w.bridges.some(b=>onBridge(p,b)),seed+'/'+path.id+' wet road');
  for(const e of w.elements.filter(e=>isField(e.kind)||e.kind==='orchard')){const d=w.plan!.districts.find(d=>d.id===e.districtId)!;assert.ok(elementBoundary(e).every(p=>pointInside(p,d.outline)),e.kind+' outside its district');}
  for(const [id,pos]of positions){const e=w.elements.find(e=>e.id===id)!;assert.deepEqual([e.x,e.z,e.homeId],pos);}
  w.elements.forEach(e=>seen.add(e.kind));result.push(w);
  if(process.env.COMPACT_AUDIT_FILE)writeFileSync(process.env.COMPACT_AUDIT_FILE+'.progress',JSON.stringify({completed:result.map(w=>w.seed),types:[...seen]}));
 }
 if(process.env.COMPACT_AUDIT_FILE)writeFileSync(process.env.COMPACT_AUDIT_FILE,JSON.stringify({worlds:result,types:[...seen],missing:ELEMENT_KINDS.filter(k=>!seen.has(k))},null,2));
 assert.ok(seen.has('grainMill'),'the new milling workshop must be real generated content');
});

test('expanded rebuild writes and verifies before retiring the current main village, preserving other saves and historical backups',()=>{
 const old=JSON.parse(readFileSync(new URL('../tests/fixtures/compact-village-2026-11-08/plain-600-world.json',import.meta.url),'utf8')),raw=JSON.stringify({version:3,world:old}),data=new Map<string,string>([[PREVIOUS_LIVING_STORAGE,raw],[LEGACY_LIVING_STORAGE,'retained-v2'],[LIVING_BACKUP,'historical-backup'],['little-worlds.poc.v5','untouched-v5'],['little-worlds.main-village-sample.v1','untouched-sample']]);
 const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
 const load=(s:typeof storage)=>{const original=Math.random;Math.random=()=>14.1/1e7;try{return loadLivingWorld(s);}finally{Math.random=original;}};
 const next=load(storage);assert.deepEqual(next.plan!.frame,EXPANDED_MAP_FRAME);assert.equal(summaries(next).people,1);assert.notEqual(next.seed,old.seed);assert.equal(data.get(LIVING_BACKUP),'historical-backup');assert.ok(!data.has(PREVIOUS_LIVING_STORAGE)&&!data.has(LEGACY_LIVING_STORAGE));assert.equal(data.get('little-worlds.poc.v5'),'untouched-v5');assert.equal(data.get('little-worlds.main-village-sample.v1'),'untouched-sample');assert.deepEqual(parseLivingWorld(data.get(LIVING_STORAGE)!),next);
 const w=growLivingWorld(next,'saved-once',1);persistLivingWorld(storage,w);assert.deepEqual(loadLivingWorld(storage),w);assert.equal(data.get(LIVING_BACKUP),'historical-backup');
 const retained=new Map([[PREVIOUS_LIVING_STORAGE,raw],['little-worlds.poc.v5','retained']]),failed={getItem:(k:string)=>retained.get(k)??null,setItem:()=>{throw Error('quota')},removeItem:()=>{throw Error('must not remove')}};
 assert.notEqual(load(failed).seed,old.seed);assert.equal(retained.get(PREVIOUS_LIVING_STORAGE),raw);assert.equal(retained.get('little-worlds.poc.v5'),'retained');
 const before=[...data];assert.throws(()=>persistLivingWorld(storage,old));assert.deepEqual([...data],before);
 const malformed=structuredClone(w);malformed.plan!.lots[0].element.access.x=Infinity;assert.equal(parseLivingWorld(JSON.stringify({version:5,world:malformed})),null);
});

test('internal growth preserves ongoing cargo and joins actual resident work after the current handoff',()=>{
 let world=createLivingWorld(1200003247,0),runtime=new VillageRuntime(world),simulation=runtime.simulation as LivingVillageSimulation;
 for(let i=0;i<3000;i++)runtime.tick(.08);const carrying=[...simulation.actors.values()].find(a=>a.cargo),cargo=carrying?.cargo,boat=[...simulation.boats.values()][0];
 for(let i=0;i<250;i++){world=growLivingWorld(world,'queued-'+i,i+1);runtime.sync(world);}
 if(carrying&&cargo)assert.equal(simulation.actors.get(carrying.id)?.cargo,cargo,'growth cannot replace an in-flight parcel');
 if(boat)assert.equal(simulation.boats.get(boat.id),boat);
 for(let i=0;i<10000;i++)runtime.tick(.08);assert.ok(simulation.report.deliveries>0);assert.ok([...simulation.actors.values()].some(a=>a.taskLabel));assert.ok(world.events.some(e=>['expansion','renewal'].includes(e.kind)));
});
