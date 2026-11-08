import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,growLivingWorld,parseLivingWorld,persistLivingWorld,loadLivingWorld} from './livingWorld.ts';
import {ONE_SCREEN_FRAME,inPlan} from './worldPlan.ts';
import {elementBoundary,summaries,foodCapacity,capacity} from './world.ts';
import {samplePolyline,onBridge} from './navigation.ts';
import {waterDistance} from './terrain.ts';
import {VillageRuntime} from './villageRuntime.ts';
test('three one-screen landforms fill and renew inside their saved bounds with real homes and useful transport',()=>{
 const layouts:string[]=[];
 for(const seed of[1200000042,1200003247,1200006179]){
  let world=createLivingWorld(seed,0,ONE_SCREEN_FRAME);const plan=JSON.stringify(world.plan),initial=new Map(world.elements.map(e=>[e.id,[e.x,e.z,e.homeId]]));
  for(let i=0;i<600;i++){
   world=growLivingWorld(world,'screen-'+seed+'-'+i,i+1);assert.deepEqual(world.plan!.frame,ONE_SCREEN_FRAME);const last=world.events.at(-1)!,before=world.events.at(-2);if(before)assert.notEqual(world.elements.find(e=>e.id===last.elementId)!.kind,world.elements.find(e=>e.id===before.elementId)!.kind);
  }
  assert.equal(JSON.stringify(world.plan),plan);assert.equal(summaries(world).villages,3);assert.ok(summaries(world).types>=45);assert.ok(world.events.some(e=>e.kind==='renewal'));
  for(const e of world.elements){assert.ok(elementBoundary(e).every(p=>inPlan(world.plan!,p)),e.kind+' outside the one-screen map');if(e.kind==='person')assert.ok(world.elements.some(h=>h.id===e.homeId&&capacity(h)>0));const original=initial.get(e.id);if(original)assert.deepEqual([e.x,e.z,e.homeId],original);}
  for(const s of world.settlements){const info=summaries(world,s.id);assert.ok(info.people<=info.beds&&info.people<=foodCapacity(world,s.id));assert.ok(info.people<=(s.role==='main'?48:12));}
  for(const path of world.paths)for(const p of samplePolyline(path.points,.3)){assert.ok(inPlan(world.plan!,p));assert.ok(waterDistance(p.x,p.z,world.seed)>.16||world.bridges.some(b=>onBridge(p,b)));}
  assert.ok(parseLivingWorld(JSON.stringify({version:4,world})));
  const data=new Map<string,string>(),storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};assert.throws(()=>persistLivingWorld(storage,world),'retired one-screen state must not overwrite expanded main village');
  const runtime=new VillageRuntime(world),boats=[...runtime.simulation.boats.values()];for(let i=0;i<4000;i++)runtime.tick(.08);assert.ok((runtime.simulation as any).report.deliveries>0);assert.ok(boats.every(b=>runtime.simulation.boats.get(b.id)===b));
  layouts.push(JSON.stringify(world.settlements.map(s=>s.center)));
 }
 assert.equal(new Set(layouts).size,3);
});
