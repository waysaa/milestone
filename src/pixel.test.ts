import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planePoint,fromPlane} from './pixelProjection.ts';
import {VillageRuntime} from './villageRuntime.ts';
import {createMainVillage,growMainVillage} from './mainVillageWorld.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {elementBoundary} from './world.ts';
import {pointInside} from './footprints.ts';

test('the pixel projection reverses the retained fixed isometric camera at different heights',()=>{
 for(const x of[-40,0,17.2])for(const z of[-21,0,32.8])for(const y of[-.1,0,3]){const p=planePoint(x,y,z),actual=fromPlane(p.x,p.y,y);assert.ok(Math.abs(actual.x-x)<1e-10);assert.ok(Math.abs(actual.z-z)<1e-10);}
});
test('one runtime preserves live actors, canoe, cargo and production while views remount and growth syncs',()=>{
 const world=createMainVillage(),before=JSON.stringify(world),runtime=new VillageRuntime(world),sim=runtime.simulation as MainVillageSimulation,actor=sim.actors.get('villager-0')!,boat=sim.boats.get(sim.canoeId)!,animals=runtime.animals;
 for(let i=0;i<1900;i++)runtime.tick(.08);
 const time=sim.time,deliveries=sim.deliveries;assert.ok(deliveries>4);assert.ok(sim.meals>0);assert.ok(sim.boatTrips>0);assert.equal(JSON.stringify(world),before);
 // Renderers are consumers of this runtime. Re-syncing or growing may not replace it.
 runtime.sync(world);assert.equal(runtime.simulation,sim);assert.equal(sim.actors.get(actor.id),actor);assert.equal(sim.boats.get(boat.id),boat);assert.equal(sim.deliveries,deliveries);assert.equal(sim.time,time);assert.equal(runtime.animals,animals);
 const grown=growMainVillage(world,'pixel-growth',123);runtime.sync(grown);assert.equal(sim.actors.get(actor.id),actor);assert.equal(sim.boats.get(boat.id),boat);assert.equal(sim.time,time);assert.ok(grown.elements.length>world.elements.length);
 runtime.tick(.08);assert.ok(sim.time>time);assert.ok(sim.deliveries>=deliveries);
 const pen=grown.elements.find(e=>e.id==='main-pen')!;for(const e of grown.elements.filter(e=>e.enclosureId===pen.id))assert.ok(pointInside(runtime.animals.get(e.id)!,elementBoundary(pen)));
 sim.paused=true;const stopped=sim.time,positions=JSON.stringify([...runtime.animals.values()]);runtime.tick(.08);assert.equal(sim.time,stopped);assert.equal(JSON.stringify([...runtime.animals.values()]),positions);
});
