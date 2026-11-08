import test from 'node:test';
import assert from 'node:assert/strict';
import {createLegacyLivingWorld} from './livingWorld.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';
import {interactionSpace} from './interactionSpaces.ts';
import {obstaclesFor,roadRoute} from './settlement.ts';
import {terrainRoute} from './navigation.ts';

test('neighbours gather using actual cooked food without taking cargo or changing homes, then pause and return',()=>{
 const world=createLegacyLivingWorld(),sim=new LivingVillageSimulation(world),fire=world.elements.find(e=>e.kind==='fire')!;world.environment={elapsed:500,running:false,weatherOverride:'clear'};sim.stocks.set(fire.id,{meal:12});const raw=JSON.stringify(world),identities=new Map(sim.actors),canoe=sim.boats.values().next().value,seen=new Set<string>();let together=0;
 for(let i=0;i<5000;i++){
  const members=[...sim.gatherings.values()].flatMap(g=>g.participants),before=new Map(members.map(id=>{const a=sim.actors.get(id)!;return[id,{x:a.x,z:a.z}]as const;}));sim.tick(.08);
  for(const[id,p]of before){const a=sim.actors.get(id)!;assert.ok(Math.hypot(a.x-p.x,a.z-p.z)<.12,'ordinary group movement may not teleport');}
  for(const g of sim.gatherings.values()){
   for(const id of g.participants){const a=sim.actors.get(id)!;assert.ok(!a.cargo&&!a.tripId&&!a.seated);assert.equal(a,identities.get(id));}
   if(g.phase==='together'){seen.add(g.id);together++;assert.equal(g.food,g.participants.length);g.participants.forEach((id,index)=>{const a=sim.actors.get(id)!;assert.ok(Math.hypot(a.x-g.places[index].x,a.z-g.places[index].z)<.16);});}
  }
 }
 assert.ok(together>10&&seen.size>0);assert.ok(sim.deliveries>5&&sim.boatTrips>1);assert.equal(sim.boats.values().next().value,canoe);assert.equal(JSON.stringify(world),raw);
 sim.togglePause();const frozen=JSON.stringify({actors:[...sim.actors],groups:[...sim.gatherings],time:sim.time});sim.tick(.08);assert.equal(JSON.stringify({actors:[...sim.actors],groups:[...sim.gatherings],time:sim.time}),frozen);sim.togglePause();
});

test('routes snapshot moving endpoints and obstacle caches invalidate on explicit layout edits',()=>{
 const world=createLegacyLivingWorld(),a={...world.elements.find(e=>e.kind==='shelter')!.access},b={...world.elements.find(e=>e.kind==='fire')!.access},route=roadRoute(world,a,b),first={...route[0]};a.x+=1;assert.deepEqual(route[0],first);
 const clear=terrainRoute(world.seed,b,b)!;assert.notEqual(clear[0],b);const old=obstaclesFor(world);assert.equal(obstaclesFor(world),old);world.scenery.push({id:'new-obstacle',x:b.x,z:b.z,species:0,model:0,scale:1,rotation:0});assert.notEqual(obstaclesFor(world),old);
 const home=world.elements.find(e=>e.kind==='shelter')!,space=interactionSpace(world,home);assert.ok(space.registered);assert.notDeepEqual(space.point,home.access,'home arrival uses the authored doorway');
});
