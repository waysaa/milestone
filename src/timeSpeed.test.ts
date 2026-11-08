import test from 'node:test';
import assert from 'node:assert/strict';
import {TIME_SPEEDS,advanceEnvironment,environmentSpeed,initialEnvironment,validEnvironment} from './environment.ts';
import {createMainVillage,parseMainVillage} from './mainVillageWorld.ts';
import {VillageRuntime} from './villageRuntime.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {createLivingWorld} from './livingWorld.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';

test('each selected time speed advances daylight and live simulation by the same amount',()=>{
 for(const speed of TIME_SPEEDS){
  const world=createMainVillage();world.environment.speed=speed;world.environment.running=true;
  const start=world.environment.elapsed,runtime=new VillageRuntime(world);
  for(let i=0;i<50;i++){runtime.tick(.08);advanceEnvironment(world.environment,.08,true);}
  assert.ok(Math.abs(runtime.simulation.time-4*speed)<1e-9,'fast time must not be lost to the simulation step clamp');
  assert.ok(Math.abs(world.environment.elapsed-start-runtime.simulation.time)<1e-9,'day and village time stay at the same rate');
  assert.equal(environmentSpeed(parseMainVillage(JSON.stringify({version:1,world}))!.environment),speed,'reload preserves the chosen speed');
 }
});

test('speed keeps old saves valid and respects life pause, environment preview and background pause',()=>{
 const legacy=initialEnvironment();assert.equal(environmentSpeed(legacy),1);assert.ok(validEnvironment(legacy));
 assert.ok(!validEnvironment({...legacy,speed:0}));assert.ok(!validEnvironment({...legacy,speed:NaN}));
 const world=createMainVillage();world.environment.speed=4;world.environment.running=false;
 const runtime=new VillageRuntime(world),sim=runtime.simulation as MainVillageSimulation,start=world.environment.elapsed;
 runtime.tick(.08);advanceEnvironment(world.environment,.08,true);assert.ok(sim.time>.3);assert.equal(world.environment.elapsed,start,'manual environment preview remains paused');
 sim.togglePause();const stopped=sim.time;runtime.tick(.08);advanceEnvironment(world.environment,.08,true);assert.equal(sim.time,stopped);assert.equal(world.environment.elapsed,start);
 sim.togglePause();assert.equal(world.environment.running,false,'resuming life preserves manual preview');
 world.environment.running=true;advanceEnvironment(world.environment,3600,false);assert.equal(world.environment.elapsed,start,'hidden time is never replayed at the chosen multiplier');
});

test('living world owns a single runtime clock at every speed and preserves manual previews',()=>{
 for(const speed of TIME_SPEEDS){
  const world=createLivingWorld();world.environment.speed=speed;const runtime=new VillageRuntime(world),sim=runtime.simulation as LivingVillageSimulation,start=world.environment.elapsed;
  for(let i=0;i<50;i++)runtime.tick(.08);
  assert.ok(Math.abs(sim.time-4*speed)<1e-8);assert.ok(Math.abs(world.environment.elapsed-start-sim.time)<1e-8);
  sim.togglePause();const time=sim.time,elapsed=world.environment.elapsed,animals=JSON.stringify([...runtime.animals.values()]);runtime.tick(.08);
  assert.equal(sim.time,time);assert.equal(world.environment.elapsed,elapsed);assert.equal(JSON.stringify([...runtime.animals.values()]),animals);
  sim.togglePause();world.environment.running=false;runtime.tick(.08);assert.ok(sim.time>time);assert.equal(world.environment.elapsed,elapsed);
 }
});
