import {stallKindForElement} from './marketCatalog.ts';
import test from 'node:test';
import {EXPANDED_MAP_FRAME} from './worldPlan.ts';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {ELEMENT_KINDS,definition,isAnimal,isCrossing} from './catalog.ts';
import {DESIGN_CATALOG} from './elementDesigns.ts';
import {createLegacyLivingWorld as createLivingWorld,growLegacyLivingWorld as growLivingWorld,loadLivingWorld,persistLivingWorld,parseLivingWorld,LIVING_STORAGE,createLivingWorld as createPlanned,growLivingWorld as growNew} from './livingWorld.ts';
import {LIVING_SEED_BASE,waterDistance} from './terrain.ts';
import {POPULATION_LIMITS,summaries,capacity,foodCapacity,elementBoundary,type World} from './world.ts';
import {activeSettlements,obstaclesFor} from './settlement.ts';
import {onBridge,samplePolyline,segmentClear} from './navigation.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';
import {VillageRuntime} from './villageRuntime.ts';
import {readRuntimeImageFile} from './qa/runtimeImageFile.ts';

test('141 semantic elements have distinct explicit design briefs, real atlas cutouts and population limits',()=>{
 assert.equal(ELEMENT_KINDS.length,141);assert.equal(DESIGN_CATALOG.length,141);assert.equal(new Set(DESIGN_CATALOG.map(d=>d.visual)).size,141);assert.deepEqual(POPULATION_LIMITS,{world:144,main:72,satellite:18});
 for(const d of DESIGN_CATALOG)assert.ok(d.visual.length>=10&&d.footprint>0,d.name);
 for(const[name,count]of[['shelters',18],['facilities',24],['objects',25],['crops',10]] as const){const base=new URL('../public/pixel/v6/'+name,import.meta.url),asset=readRuntimeImageFile(base.pathname+'.png'),meta=JSON.parse(readFileSync(base.pathname+'.json','utf8'));assert.equal(meta.frames.length,count);assert.equal(asset.width,meta.width);assert.equal(asset.height,meta.height);for(const f of meta.frames){assert.ok(f.rect.width>5&&f.rect.height>5);assert.ok(f.anchor.x>=f.rect.x&&f.anchor.x<=f.rect.x+f.rect.width);assert.ok(f.anchor.y<=f.rect.y+f.rect.height);}}
});

test('legacy v2 six terrain identities grow 300 times with broad non-repeating content, complete networks and real crossings',()=>{
 const seen=new Set<string>(),results:World[]=[];
 for(const offset of[8016,3247,6179,42,31,26]){
  if(process.env.LIVING_AUDIT_FILE)writeFileSync(process.env.LIVING_AUDIT_FILE+'.progress',JSON.stringify({offset,completed:results.map(w=>w.seed)}));
  let world=createLivingWorld(LIVING_SEED_BASE+offset,0),trace:string[]=[];const original=new Map(world.elements.map(e=>[e.id,JSON.stringify(e)]));
  assert.equal(summaries(world).people,8);assert.equal(summaries(world).homes,3);
  for(let i=0;i<300;i++){
   const before=world;world=growLivingWorld(world,'living-regression-'+offset+'-'+i,i+1);const event=world.events.at(-1)!,primary=world.elements.find(e=>e.id===event.elementId)!;trace.push(primary.kind);
   assert.equal(world.events.length,i+1);if(i)assert.notEqual(trace[i],trace[i-1],`${offset}/${i} consecutive ${primary.kind}`);
   if(i>=11)assert.ok(new Set(trace.slice(-12)).size>=8,`${offset}/${i} twelve-click variety`);
   assert.ok(summaries(world).people<=96);
   for(const s of activeSettlements(world)){const n=summaries(world,s.id);assert.ok(n.people<=POPULATION_LIMITS[s.role]&&n.people<=n.beds&&n.people<=foodCapacity(world,s.id));}
   for(const p of world.elements.filter(e=>e.kind==='person'))assert.ok(world.elements.some(h=>h.id===p.homeId&&h.settlementId===p.settlementId));
   for(const h of world.elements.filter(e=>e.kind==='shelter'))assert.ok(world.elements.filter(e=>e.homeId===h.id).length<=capacity(h));
   assert.equal(growLivingWorld(world,event.id,999),world);assert.deepEqual(before.elements.map(e=>e.id),world.elements.slice(0,before.elements.length).map(e=>e.id));
   if(i===119)assert.ok(summaries(world).types>=60,offset+' first120 discovery');
  }
  for(const[id,raw]of original)assert.equal(JSON.stringify(world.elements.find(e=>e.id===id)),raw,'initial residents and houses cannot reroll');
  assert.ok(activeSettlements(world).length>=3&&activeSettlements(world).length<=5);
  for(const bridge of world.bridges.filter(b=>b.id)){
   const element=world.elements.find(e=>e.id===bridge.id)!;assert.ok(isCrossing(element.kind)&&element.infrastructure);
   const{endA,endB}=element.infrastructure!;assert.ok(waterDistance(endA.x,endA.z,world.seed)>.3&&waterDistance(endB.x,endB.z,world.seed)>.3);
   for(const p of samplePolyline([endA,endB],.2))assert.ok(onBridge(p,bridge));
   const clear=segmentClear(endA,endB,world.seed,'walk',obstaclesFor(world),world.bridges);
   if(!clear&&process.env.LIVING_AUDIT_FILE)writeFileSync(process.env.LIVING_AUDIT_FILE+'.failed',JSON.stringify(world));
   assert.ok(clear,offset+'/'+bridge.id+': a bridge must actually remain traversable after future growth');
  }
  for(const canoe of world.elements.filter(e=>e.kind==='cargoCanoe')){assert.ok(world.elements.some(e=>e.id===canoe.parentId&&e.kind==='canoeLanding'));assert.ok(elementBoundary(canoe).every(p=>waterDistance(p.x,p.z,world.seed)<-.31));}
  world.elements.forEach(e=>seen.add(e.kind));results.push(world);
 }
 assert.deepEqual(ELEMENT_KINDS.filter(k=>!stallKindForElement(k)&&!seen.has(k)),[]);
 if(process.env.LIVING_AUDIT_FILE)writeFileSync(process.env.LIVING_AUDIT_FILE,JSON.stringify({worlds:results,types:[...seen]},null,2));
});

test('dynamic residents work, deliver real goods and retain the same fishing canoe across repeated trips',()=>{
 let world=createLivingWorld(),simulation=new LivingVillageSimulation(world);const firstBoat=world.elements.find(e=>e.kind==='cargoCanoe')!;assert.ok(firstBoat);
 const boat=simulation.boats.get(firstBoat.id)!;assert.ok(boat);let seated=0,carrying=0;
 for(let i=0;i<6500;i++){simulation.tick(.08);for(const a of simulation.actors.values()){if(a.seated){seated++;assert.ok(['board','sail','land'].includes(a.mode));}if(a.cargo)carrying++;}}
 assert.ok(simulation.report.deliveries>10&&simulation.report.boatTrips>=3&&seated>20&&carrying>20);
 assert.equal(simulation.boats.get(firstBoat.id),boat);assert.ok(simulation.records.some(r=>r.goods==='fish'&&r.to));
 const oldIds=new Set(world.elements.filter(e=>e.kind==='person').map(e=>e.id));for(let i=0;i<10;i++)world=growLivingWorld(world,'new-neighbor-'+i,i+1);simulation.sync(world);
 const newcomers=world.elements.filter(e=>e.kind==='person'&&!oldIds.has(e.id));assert.ok(newcomers.length>0);
 for(let i=0;i<4000;i++)simulation.tick(.08);for(const person of newcomers)assert.ok(simulation.actors.get(person.id)?.taskLabel,'every generated resident joins the actual scheduler');
 simulation.togglePause();const time=simulation.time;simulation.tick(.08);assert.equal(simulation.time,time);simulation.togglePause();simulation.tick(.08);assert.ok(simulation.time>time);
});

test('new main-world storage is isolated and failed writes preserve all previous keys',()=>{
 const data=new Map<string,string>([['little-worlds.poc.v5','retained-v5'],['little-worlds.main-village-sample.v1','retained-sample']]);let fail=false;
 const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{if(fail)throw Error('full');data.set(key,value);},removeItem:(key:string)=>{data.delete(key);}};
 const world=growNew(createPlanned(1200000042,0,EXPANDED_MAP_FRAME),'saved-growth',10);persistLivingWorld(storage,world);assert.deepEqual(loadLivingWorld(storage),world);assert.deepEqual(parseLivingWorld(data.get(LIVING_STORAGE)!),world);
 assert.equal(data.get('little-worlds.poc.v5'),'retained-v5');assert.equal(data.get('little-worlds.main-village-sample.v1'),'retained-sample');
 const before=[...data];fail=true;assert.throws(()=>persistLivingWorld(storage,growNew(world,'next-growth',11)));assert.deepEqual([...data],before);
 const runtime=new VillageRuntime(world),person=runtime.simulation.actors.values().next().value!;runtime.tick(.08);const time=runtime.simulation.time;runtime.sync(JSON.parse(JSON.stringify(world)));assert.equal(runtime.simulation.time,time);assert.equal(runtime.simulation.actors.get(person.id),person);
});
