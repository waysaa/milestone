import test from 'node:test';
import assert from 'node:assert/strict';
import {clampPlanView} from './worldPlan.ts';
import type {World} from './world.ts';
test('settlement dragging stays near its selected one-screen framing, while overview stays fixed',()=>{
 const world={plan:{center:{x:10,y:20},frame:{width:80,height:50}}}as World,view={x:12,y:17,width:1440,height:900,scale:45,close:true};
 assert.deepEqual(clampPlanView(world,100,-100,view),{x:14.4,y:15.5});assert.deepEqual(clampPlanView(world,12,17,view),{x:12,y:17});
 assert.deepEqual(clampPlanView(world,100,-100,{...view,scale:15,close:false}),{x:10,y:20});
});
