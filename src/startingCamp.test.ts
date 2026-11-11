import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompanionWorld,createLivingWorld,growLivingWorld,parseLivingWorld,persistLivingWorld,loadLivingWorld,LIVING_STORAGE} from './livingWorld.ts';
import {applyTaskEvent,newTownSnapshot,applyWorldPatch,restoreTownLandscape,presentTownWorld} from './townCore.ts';
import {VillageRuntime} from './villageRuntime.ts';
import {groundPlane} from './pixelProjection.ts';
import {foodCapacity,isCampResident,summaries,type World} from './world.ts';

const roundTrip=(world:World)=>parseLivingWorld(JSON.stringify({version:6,world}));
test('a new camp has one resident and one dog while preserving the fixed natural forest',()=>{
 for(const seed of [1200008016,1200003247,1200006179]){
  const world=createCompanionWorld(seed,1000),center=groundPlane(world.settlements[0].center,seed);
  assert.deepEqual(world.elements.map(e=>e.kind),['person','dog']);
  assert.deepEqual([world.paths.length,world.bridges.length,world.events.length],[0,0,0]);
  assert.ok(world.scenery.length>150,'natural woodland is a permanent backdrop, not a constructed reward');
  assert.deepEqual(world.scenery,createLivingWorld(seed,1000).scenery,'the opening retains the authored seeded forest exactly');
  for(const e of world.elements){const p=groundPlane(e,seed);assert.ok(Math.hypot(p.x-center.x,p.y-center.y)<.8);assert.equal(e.homeId,undefined);assert.equal(e.enclosureId,undefined);}
  assert.ok(world.plan!.lots.length>100,'future useful construction remains surveyed');
  assert.deepEqual(roundTrip(world),world);
  const runtime=new VillageRuntime(world),person=runtime.simulation.actors.get(world.startingCamp!.residentId)!;
  for(const weather of ['clear','downpour'] as const)for(const hour of [12,0]){
   world.environment.weatherOverride=weather;world.environment.elapsed=hour/24*1200;
   for(let i=0;i<200;i++)runtime.tick(.08);
   assert.equal(person.inside,false);assert.equal(person.activity,'rest');assert.ok(Number.isFinite(person.x));
  }
  assert.equal(runtime.simulation.actors.size,1);assert.equal(runtime.animals.size,1);
 }
});

test('the original camper acquires the first real home and construction still replays and reloads without extra credit',()=>{
 const initial=createCompanionWorld(1200008016,1000),runtime=new VillageRuntime(initial),person=runtime.simulation.actors.get(initial.startingCamp!.residentId)!;
 const position=[person.x,person.z];let state=newTownSnapshot(initial,1000),homed=false;
 for(let i=0;i<60;i++){
  state=applyTaskEvent(state,{version:1,source:'codex',sessionId:'camp',taskId:String(i),status:'completed',at:2000+i});
  if([0,9,29,59].includes(i))assert.ok(roundTrip(state.world),'partial construction states must reload');
  const camper=state.world.elements.find(e=>isCampResident(state.world,e))!;
  if(!homed&&camper.homeId){
   homed=true;runtime.sync(state.world);assert.equal(runtime.simulation.actors.get(person.id),person);assert.deepEqual([person.x,person.z],position,'receiving a home cannot teleport the camper');
   for(let j=0;j<1000;j++)runtime.tick(.08);
   assert.ok(Number.isFinite(person.x)&&Number.isFinite(person.z));
  }
  if(summaries(state.world).people>1)assert.ok(summaries(state.world).people<=foodCapacity(state.world),'later arrivals need actual food');
 }
 assert.ok(homed);assert.ok(state.world.elements.some(e=>e.kind==='shelter'));
 let replay=state.originWorld;for(const change of state.history)replay=applyWorldPatch(replay,change.patch);
 assert.deepEqual(replay.elements,state.world.elements,'home assignment is included in the same construction patch');
 assert.equal(state.tasks.length,60);assert.equal(state.tasks.filter(t=>t.credited).length,60);
});

test('debug growth supports a camp and missing homes remain invalid for anyone except the saved original camper',()=>{
 let world=createCompanionWorld(1200003247,1000);
 for(let i=0;i<30;i++){world=growLivingWorld(world,'camp-debug-'+i,2000+i);if([0,9,29].includes(i))assert.ok(roundTrip(world));}
 const broken=structuredClone(world),person=broken.elements.find(e=>e.kind==='person'&&!isCampResident(broken,e))!;delete person.homeId;
 assert.equal(roundTrip(broken),null);
 const noProvenance=createCompanionWorld(1200003247,1000);delete noProvenance.startingCamp;assert.equal(roundTrip(noProvenance),null);
});

test('existing inhabited worlds load unchanged while fresh storage receives the companion opening',()=>{
 const established=createLivingWorld(1200008016,1000),values=new Map<string,string>(),storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};
 persistLivingWorld(storage,established);assert.deepEqual(loadLivingWorld(storage),established);
 values.clear();const originalRandom=Math.random;let fresh:World;Math.random=()=>2672.1/1e7;try{fresh=loadLivingWorld(storage);}finally{Math.random=originalRandom;}assert.deepEqual(fresh.elements.map(e=>e.kind),['person','dog']);assert.ok(values.has(LIVING_STORAGE));assert.deepEqual(loadLivingWorld(storage),fresh);
});

test('an erased backdrop is restored for live state and replay without granting or resetting anything',()=>{
 const initial=createCompanionWorld(1200008016,1000),broken={...initial,scenery:[]},snapshot=newTownSnapshot(broken,1000);
 const repaired=restoreTownLandscape(snapshot);
 assert.ok(repaired.world.scenery.length>150);assert.deepEqual(repaired.world.scenery,repaired.originWorld.scenery);
 assert.deepEqual(repaired.world.elements,snapshot.world.elements);assert.equal(repaired.epoch,snapshot.epoch);
 assert.equal(repaired.tasks,snapshot.tasks);assert.equal(repaired.grants,snapshot.grants);assert.equal(repaired.history,snapshot.history);assert.equal(repaired.sessions,snapshot.sessions);
 assert.equal(restoreTownLandscape(repaired),repaired);
 assert.deepEqual(presentTownWorld(snapshot,new Set()).scenery,repaired.world.scenery);
});
