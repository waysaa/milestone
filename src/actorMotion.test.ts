import test from 'node:test';
import assert from 'node:assert/strict';
import {newActorMotionState,sampleActorMotion,actorPhaseAtCycle,uniformActorPlateLayout,type MotionInput} from './actorMotion.ts';
const input:MotionInput={time:0,angle:0,speed:1,duration:.78,pause:0,group:'locomotion',locomotion:true,seedOffset:0,frozen:false};

test('one locomotion cycle keeps its support phase across walk/carry duration and speed changes',()=>{
 const state=newActorMotionState();sampleActorMotion(state,input);
 const before=sampleActorMotion(state,{...input,time:.31});
 const changed=sampleActorMotion(state,{...input,time:.31,duration:.9});assert.ok(Math.abs(changed.cycle-before.cycle)<1e-12);
 const speedChanged=sampleActorMotion(state,{...input,time:.31,duration:.9,speed:1.15});assert.ok(Math.abs(speedChanged.cycle-before.cycle)<1e-12);
 const advanced=sampleActorMotion(state,{...input,time:.36,duration:.9,speed:1.15});assert.ok(Math.abs(advanced.cycle-(before.cycle+.05*1.15/.9))<1e-12);
});
test('freezing holds the exact cycle and direction and resuming never catches up frozen wall time',()=>{
 const state=newActorMotionState();sampleActorMotion(state,input);const a=sampleActorMotion(state,{...input,time:.27});
 const b=sampleActorMotion(state,{...input,time:8,angle:Math.PI,frozen:true});assert.equal(a.cycle,b.cycle);assert.equal(a.direction,b.direction);
 const c=sampleActorMotion(state,{...input,time:40,angle:Math.PI,frozen:true});assert.equal(b.cycle,c.cycle);assert.equal(b.direction,c.direction);
 const d=sampleActorMotion(state,{...input,time:42});assert.equal(a.cycle,d.cycle);assert.equal(a.direction,d.direction);
 const e=sampleActorMotion(state,{...input,time:42.05});assert.ok(Math.abs(e.cycle-(a.cycle+.05/.78))<1e-12);
});
test('octant boundary noise is held, a deliberate crossing settles, and a full turn stays responsive',()=>{
 const state=newActorMotionState();sampleActorMotion(state,input);
 for(const [t,degrees]of[[.03,22],[.06,23],[.09,22],[.12,24],[.15,21]])assert.equal(sampleActorMotion(state,{...input,time:t,angle:degrees*Math.PI/180}).direction,0);
 assert.equal(sampleActorMotion(state,{...input,time:.18,angle:34*Math.PI/180}).direction,0);
 assert.equal(sampleActorMotion(state,{...input,time:.27,angle:34*Math.PI/180}).direction,1);
 assert.equal(sampleActorMotion(state,{...input,time:.3,angle:Math.PI}).direction,4);
});
test('a new work clip enters preparation and authored frame holds remain independent of the cycle speed',()=>{
 const state=newActorMotionState();sampleActorMotion(state,input);sampleActorMotion(state,{...input,time:.3});
 const work={...input,time:.31,group:'work:harvest',locomotion:false,pause:.5,duration:1.2};assert.equal(sampleActorMotion(state,work).cycle,0);
 assert.equal(sampleActorMotion(state,{...work,time:.7}).cycle,0);assert.ok(sampleActorMotion(state,{...work,time:1.1}).cycle>0);
 const spec={name:'work',frames:4,duration:1.2,frameDurations:[.1,.1,.8,.2]};assert.equal(actorPhaseAtCycle(.12,spec),1);assert.equal(actorPhaseAtCycle(.6,spec),2);assert.equal(actorPhaseAtCycle(.94,spec),3);
});
test('fixed native plates use one integer anchor and one uniform sampler for differently trimmed poses',()=>{
 const a=uniformActorPlateLayout({x:0,y:0,w:14,h:28,ax:6,ay:28,baseW:48},941/20*1.3);
 const b=uniformActorPlateLayout({x:40,y:20,w:17,h:27,ax:48,ay:47,baseW:48},941/20*1.3);
 assert.equal(a.nativeSize,b.nativeSize);assert.deepEqual(a.destination,b.destination);assert.equal(a.destination.width,a.destination.height);assert.equal(a.destination.width%2,0);
 assert.equal(a.sourceDestination.x+6,a.nativeAnchor.x);assert.equal(b.sourceDestination.x+8,b.nativeAnchor.x);
 assert.equal(a.destination.x+a.nativeAnchor.x*a.ratio,0);assert.equal(a.destination.y+a.nativeAnchor.y*a.ratio,0);
 const long=uniformActorPlateLayout({x:0,y:0,w:150,h:150,ax:25,ay:25,baseW:48},60),short=uniformActorPlateLayout({x:0,y:0,w:14,h:28,ax:6,ay:28,baseW:48},60);assert.ok(long.sourceDestination.x>=0&&long.sourceDestination.y>=0);assert.ok(long.sourceDestination.x+150<=long.nativeSize&&long.sourceDestination.y+150<=long.nativeSize);assert.equal(long.ratio,short.ratio);
});

test('a first observed non-locomotion clip starts its authored preparation even at a late world time',()=>{
 const state=newActorMotionState(),work={...input,time:97.6,group:'work:harvest',locomotion:false,pause:.6,duration:1.4,seedOffset:8.1};
 assert.equal(sampleActorMotion(state,work).cycle,0);assert.equal(sampleActorMotion(state,{...work,time:98}).cycle,0);assert.ok(sampleActorMotion(state,{...work,time:98.4}).cycle>0);
 const gait=newActorMotionState();assert.notEqual(sampleActorMotion(gait,{...input,time:97.6,seedOffset:8.1}).cycle,0);
});
