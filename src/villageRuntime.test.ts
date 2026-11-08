import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMainVillage} from './mainVillageWorld.ts';
import {retainedRuntimeFor} from './villageRuntime.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';

test('revisiting a village retains cargo, the same canoe and camera without advancing its inactive runtime',()=>{
 const world=createMainVillage(),otherWorld={...createMainVillage(),id:'another-village'};
 const retained=retainedRuntimeFor(world),other=retainedRuntimeFor(otherWorld);
 assert.notEqual(retained,other);
 const simulation=retained.simulation as MainVillageSimulation;
 const person=simulation.actors.get('villager-0'),boat=simulation.boats.get(simulation.canoeId);
 retained.view={context:'close',x:12,y:4};
 for(let i=0;i<1500;i++)retained.tick(.08);
 assert.ok(simulation.deliveries>4);assert.ok(simulation.boatTrips>0);
 const stopped=simulation.time,deliveries=simulation.deliveries,position=JSON.stringify(person);
 for(let i=0;i<200;i++)other.tick(.08);
 assert.equal(simulation.time,stopped);assert.equal(JSON.stringify(person),position);assert.equal(simulation.deliveries,deliveries);
 const reopened=retainedRuntimeFor(JSON.parse(JSON.stringify(world)));reopened.sync(world);
 assert.equal(reopened,retained);assert.equal(simulation.actors.get('villager-0'),person);assert.equal(simulation.boats.get(simulation.canoeId),boat);
 assert.deepEqual(reopened.view,{context:'close',x:12,y:4});
 simulation.togglePause();reopened.tick(.08);assert.equal(simulation.time,stopped);
 assert.equal(retainedRuntimeFor(world).simulation,simulation);
 simulation.togglePause();reopened.tick(.08);assert.ok(simulation.time>stopped);
});

test('life pause retains the previous manual environment state across retained runtime reattachment',()=>{
 const world={...createMainVillage(),createdAt:1001},runtime=retainedRuntimeFor(world),simulation=runtime.simulation as MainVillageSimulation;
 for(const running of[false,true]){
  simulation.world.environment.running=running;simulation.togglePause();
  assert.equal(simulation.world.environment.running,false);
  const snapshot=JSON.parse(JSON.stringify(simulation.world)),reopened=retainedRuntimeFor(snapshot);reopened.sync(snapshot);
  assert.equal(reopened,runtime);assert.equal((reopened.simulation as MainVillageSimulation).paused,true);
  (reopened.simulation as MainVillageSimulation).togglePause();
  assert.equal(reopened.simulation.world.environment.running,running);
 }
});

test('same-seed reset creates a fresh runtime while ordinary reattachment preserves it',()=>{
 const world={...createMainVillage(),createdAt:2001},old=retainedRuntimeFor(world);
 old.tick(.08);old.view={context:'old',x:9,y:7};
 assert.equal(retainedRuntimeFor(JSON.parse(JSON.stringify(world))),old);
 const reset={...world,createdAt:2002},fresh=retainedRuntimeFor(reset);
 assert.notEqual(fresh,old);assert.equal(fresh.simulation.time,0);assert.equal(fresh.view,undefined);
 assert.notEqual(fresh.simulation.actors.get('villager-0'),old.simulation.actors.get('villager-0'));
 assert.equal(retainedRuntimeFor(reset),fresh);
});
