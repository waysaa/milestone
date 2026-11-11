import {VillageRuntime} from './villageRuntime.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXPANSION_KINDS} from './expansionCatalog.ts';
import {STALL_KINDS,stallKindForElement} from './marketCatalog.ts';
import {LIVING_RECIPES,recipeInputs} from './livingRecipes.ts';
import {beginGrowthBatch,stepGrowthBatch} from './growthBatch.ts';
import {createLivingWorld,persistLivingWorld,parseLivingWorld,LIVING_STORAGE} from './livingWorld.ts';
import {V5_MAP_FRAME} from './worldPlan.ts';
import {zoomCamera} from './cameraControls.ts';
import {solarLighting} from './solarLighting.ts';
import {waterFlow} from './waterFlow.ts';
import {environmentAt,initialEnvironment} from './environment.ts';
import {riverPoint} from './terrain.ts';
import {validateV3ActorMetadata,actorAnimation,resolveV3Action} from './pixelActors.ts';
import {summaries,type World} from './world.ts';
const fixture=(theme:string,stage='initial'):World=>JSON.parse(readFileSync(new URL(`../tests/fixtures/village-expansion-2026-11-08/${theme}-${stage}.json`,import.meta.url),'utf8'));
test('three expanded blueprints provide five founders, twenty functional new workshops and twenty independently growing stalls',()=>{
 for(const theme of ['plain','valley','wetland']){const initial=fixture(theme),mature=fixture(theme,'600');assert.equal(summaries(initial).people,5);assert.deepEqual(initial.plan!.frame,V5_MAP_FRAME);assert.equal(initial.elements.filter(e=>stallKindForElement(e.kind)).length,0);assert.ok(mature.settlements.length>=3&&mature.settlements.length<=5);
  for(const kind of EXPANSION_KINDS){const e=mature.elements.find(e=>e.kind===kind);assert.ok(e,theme+'/'+kind);for(const input of recipeInputs(LIVING_RECIPES[kind]!))assert.ok(mature.elements.some(source=>source.settlementId===e.settlementId&&LIVING_RECIPES[source.kind]?.output===input.kind),theme+'/'+kind+' missing local '+input.kind);}
  const stalls=mature.elements.filter(e=>stallKindForElement(e.kind));assert.equal(new Set(stalls.map(e=>stallKindForElement(e.kind))).size,20);assert.equal(stalls.length,20);for(const stall of stalls){assert.ok(stall.marketId);const event=mature.events.find(event=>event.elementIds.includes(stall.id));assert.ok(event);assert.deepEqual(event.elementIds,[stall.id]);}
  assert.ok(!initial.elements.some(e=>(e.kind as string)==='waterwheel'));
 }
});
test('a partially saved ten-event batch resumes exactly once and leaves unrelated keys untouched',()=>{
 let world=beginGrowthBatch(createLivingWorld(1200008016,0),10,'test-ten',1);for(let i=0;i<3;i++)world=stepGrowthBatch(world,100+i);const values=new Map([['little-worlds.poc.v5','retained'],['old-backup','retained']]),storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};persistLivingWorld(storage,world);world=parseLivingWorld(values.get(LIVING_STORAGE)!)!;assert.equal(world.growthBatch?.completed,3);while(world.growthBatch)world=stepGrowthBatch(world,200);assert.equal(world.events.length,10);assert.equal(new Set(world.events.map(e=>e.id)).size,10);assert.equal(values.get('little-worlds.poc.v5'),'retained');assert.equal(values.get('old-backup'),'retained');assert.equal(stepGrowthBatch(world),world);
});
test('pointer zoom preserves an interior world point and enforces zoom and panning bounds',()=>{
 const world=fixture('plain'),c={...world.plan!.center,scale:60,width:1440,height:900},pointer={x:880,y:420},point=(view:typeof c)=>({x:view.x+(pointer.x-view.width/2)/view.scale,y:view.y-(pointer.y-view.height/2)/view.scale}),a=point(c),z=zoomCamera(world,c,1.3,26,pointer),b=point(z);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);assert.equal(zoomCamera(world,c,100,26).scale,104);assert.equal(zoomCamera(world,c,.0001,26).scale,26);
});
test('the shared sun reverses east/west shadow direction smoothly and river vectors follow the real channel',()=>{
 const env=(hour:number)=>environmentAt({...initialEnvironment(),elapsed:hour/24*1200,weatherOverride:'clear'},1200000042),am=solarLighting(env(7)),pm=solarLighting(env(17)),noon=solarLighting(env(12));assert.ok(am.world.x>0&&pm.world.x<0);assert.ok(am.length>noon.length&&pm.length>noon.length);assert.ok(solarLighting(env(19.5)).night>solarLighting(env(18)).night);const a=solarLighting(env(11.999)),b=solarLighting(env(12.001));assert.ok(Math.abs(a.dx-b.dx)<.001);
 const seed=1200000042,p=riverPoint(0,seed),q=riverPoint(.1,seed),flow=waterFlow(p,seed);assert.ok((q.x-p.x)*flow.dx+(q.z-p.z)*flow.dz>0);assert.ok(Math.abs(Math.hypot(flow.dx,flow.dz)-1)<1e-10);
});
test('all ten identities have complete authored work views including a distinct seated fishing sequence',()=>{
 for(let i=0;i<10;i++){const meta=JSON.parse(readFileSync(new URL(`../public/pixel/v9/actors-${i}.json`,import.meta.url),'utf8'));validateV3ActorMetadata(meta);for(const kind of EXPANSION_KINDS){const action=LIVING_RECIPES[kind]!.activity;assert.ok(meta.actions.some((a:{name:string})=>a.name===resolveV3Action(meta,action)),i+'/'+kind);}assert.ok(meta.actions.some((a:{name:string;frames:number})=>a.name==='boatFish'&&a.frames===4));}
 assert.equal(actorAnimation({archetypeId:0,variant:0,facing:0,time:0,speed:1,mode:'sail',activity:'fish',seated:true,paddling:false}),'boatFish');assert.equal(STALL_KINDS.length,20);
});

test('all new work processes complete using real inputs, including multi-input workspaces protected from competing pickups',()=>{const world=fixture('plain','600');world.environment.elapsed=600;world.environment.running=false;const runtime=new VillageRuntime(world),sim=runtime.simulation as LivingVillageSimulation,actions=new Set<string>(),produced=new Set<string>();for(let i=0;i<18000;i++){runtime.tick(.08);if(i%20===0){for(const actor of sim.actors.values())if(['work','greet'].includes(actor.mode)){const e=world.elements.find(e=>e.id===actor.targetId);if(e&&EXPANSION_KINDS.includes(e.kind as any))actions.add(e.kind);}for(const record of sim.records){const e=world.elements.find(e=>e.id===record.from);if(e&&record.from===record.to)produced.add(e.kind);}}}assert.deepEqual(EXPANSION_KINDS.filter(kind=>!actions.has(kind)),[]);assert.deepEqual(EXPANSION_KINDS.filter(kind=>LIVING_RECIPES[kind]?.output&&!produced.has(kind)),[]);assert.ok(sim.report.deliveries>100&&sim.report.boatTrips>2);});

test('a night opening keeps people at home and a new fishing canoe waits for daylight',()=>{const world=fixture('plain');world.environment.elapsed=1100;world.environment.running=false;const sim=new LivingVillageSimulation(world);for(let i=0;i<600;i++)sim.tick(.08);assert.ok([...sim.actors.values()].every(actor=>actor.inside&&!actor.seated));assert.equal(sim.boatTrips,0);world.environment.elapsed=450;for(let i=0;i<2400;i++)sim.tick(.08);assert.ok([...sim.actors.values()].some(actor=>!actor.inside));assert.ok(sim.boatTrips>0);});
