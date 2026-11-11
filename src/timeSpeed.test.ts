import test from 'node:test';
import assert from 'node:assert/strict';
import {TIME_SPEEDS,advanceEnvironment,environmentSpeed,lifeSpeed,separateTimeSpeeds,initialEnvironment,validEnvironment} from './environment.ts';
import {createMainVillage,parseMainVillage} from './mainVillageWorld.ts';
import {VillageRuntime} from './villageRuntime.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {createLivingWorld} from './livingWorld.ts';
import {LivingVillageSimulation} from './livingSimulation.ts';

test('environment speed changes daylight independently from residents and animals',()=>{
 for(const speed of TIME_SPEEDS){
  const world=createMainVillage();world.environment.speed=speed;world.environment.running=true;
  const start=world.environment.elapsed,runtime=new VillageRuntime(world);
  for(let i=0;i<50;i++){runtime.tick(.08);advanceEnvironment(world.environment,.08,true);}
  assert.ok(Math.abs(runtime.simulation.time-8)<1e-9,'life remains at 2x when environment speed changes');
  assert.ok(Math.abs(world.environment.elapsed-start-4*speed)<1e-9,'the environment keeps its own selected rate');
  assert.equal(environmentSpeed(parseMainVillage(JSON.stringify({version:1,world}))!.environment),speed,'reload preserves the chosen speed');
 }
});

test('speed keeps old saves valid and respects life pause, environment preview and background pause',()=>{
 const legacy=initialEnvironment();assert.equal(environmentSpeed(legacy),5);assert.ok(validEnvironment(legacy));
 assert.ok(!validEnvironment({...legacy,speed:0}));assert.ok(!validEnvironment({...legacy,speed:NaN}));
 const world=createMainVillage();world.environment.speed=4;world.environment.running=false;
 const runtime=new VillageRuntime(world),sim=runtime.simulation as MainVillageSimulation,start=world.environment.elapsed;
 runtime.tick(.08);advanceEnvironment(world.environment,.08,true);assert.ok(Math.abs(sim.time-.16)<1e-9);assert.equal(world.environment.elapsed,start,'manual environment preview remains paused');
 sim.togglePause();const stopped=sim.time;runtime.tick(.08);advanceEnvironment(world.environment,.08,true);assert.equal(sim.time,stopped);assert.equal(world.environment.elapsed,start);
 sim.togglePause();assert.equal(world.environment.running,false,'resuming life preserves manual preview');
 world.environment.running=true;advanceEnvironment(world.environment,3600,false);assert.equal(world.environment.elapsed,start,'hidden time is never replayed at the chosen multiplier');
});

test('one runtime coordinates independent life and environment rates, including pause and manual previews',()=>{
 for(const speed of TIME_SPEEDS){
  const world=createLivingWorld();world.environment.speed=speed;world.environment.lifeSpeed=4;const runtime=new VillageRuntime(world),sim=runtime.simulation as LivingVillageSimulation,start=world.environment.elapsed;
  for(let i=0;i<50;i++)runtime.tick(.08);
  assert.ok(Math.abs(sim.time-16)<1e-8);assert.ok(Math.abs(world.environment.elapsed-start-4*speed)<1e-8);
  sim.togglePause();const time=sim.time,elapsed=world.environment.elapsed,animals=JSON.stringify([...runtime.animals.values()]);runtime.tick(.08);
  assert.equal(sim.time,time);assert.equal(world.environment.elapsed,elapsed);assert.equal(JSON.stringify([...runtime.animals.values()]),animals);
  sim.togglePause();world.environment.running=false;runtime.tick(.08);assert.ok(sim.time>time);assert.equal(world.environment.elapsed,elapsed);
 }
});


test('legacy shared speeds adopt 2x life and 5x environment without changing the saved moment',()=>{
 const legacy={elapsed:987,running:false,weatherOverride:null,speed:20};
 assert.ok(validEnvironment(legacy));separateTimeSpeeds(legacy);
 assert.equal(lifeSpeed(legacy),2);assert.equal(environmentSpeed(legacy),5);
 assert.equal(legacy.elapsed,987);assert.equal(legacy.running,false);
 assert.ok(!validEnvironment({...legacy,lifeSpeed:0}));
 assert.ok(!validEnvironment({...legacy,lifeSpeed:NaN}));
});

test('life rates advance actors, boat transport and animal clocks independently and persist through reload',()=>{
 for(const speed of TIME_SPEEDS){
  const world=createMainVillage();world.environment.lifeSpeed=speed;world.environment.speed=5;
  const runtime=new VillageRuntime(world),start=world.environment.elapsed;
  for(let i=0;i<50;i++){runtime.tick(.08);advanceEnvironment(world.environment,.08,true);}
  assert.ok(Math.abs(runtime.simulation.time-4*speed)<1e-8);
  assert.equal(runtime.animationTime,runtime.simulation.time,'fire, smoke and other visual animation use the selected life rate');
  assert.ok(Math.abs(runtime.environmentTime-20)<1e-8);
  assert.ok(Math.abs(world.environment.elapsed-start-20)<1e-8);
  for(const animal of runtime.animals.values())assert.ok(Math.abs(animal.time-4*speed)<1e-8);
  const loaded=parseMainVillage(JSON.stringify({version:1,world}))!;
  assert.equal(lifeSpeed(loaded.environment),speed);assert.equal(environmentSpeed(loaded.environment),5);
 }
});

test('scene animation defaults to 2x, follows later life-speed changes without jumping, and pauses with life',()=>{
 const world=createMainVillage(),runtime=new VillageRuntime(world),sim=runtime.simulation as MainVillageSimulation;
 runtime.tick(1);assert.ok(Math.abs(runtime.animationTime-2)<1e-8);assert.ok(Math.abs(runtime.environmentTime-5)<1e-8);
 world.environment.speed=20;runtime.tick(1);assert.ok(Math.abs(runtime.animationTime-4)<1e-8,'changing daylight speed does not accelerate flames');
 const before=runtime.animationTime;world.environment.lifeSpeed=.5;assert.equal(runtime.animationTime,before,'changing speed cannot reset the animation phase');
 for(let i=0;i<100;i++)runtime.tick(.02);assert.ok(Math.abs(runtime.animationTime-before-1)<1e-8);
 sim.togglePause();runtime.tick(10);assert.ok(Math.abs(runtime.animationTime-before-1)<1e-8,'paused fire and smoke hold their phase');
 sim.togglePause();world.environment.running=false;runtime.tick(1);assert.ok(Math.abs(runtime.animationTime-before-1.5)<1e-8,'manual daylight previews keep life and fire running');
 const stopped=runtime.animationTime;runtime.clearBacklog();assert.equal(runtime.animationTime,stopped,'background resume never catches up hidden animation');
});
