import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelResidentPlacement} from './pixelResidentPlacement.ts';
import {fromPlane,screenPoint} from './pixelProjection.ts';
import {groundHeight} from './terrain.ts';
import type {World} from './world.ts';
const world={seed:1200008016,elements:[],links:[],bridges:[],settlements:[]} as unknown as World;
const camera={x:0,y:0,scale:40,width:300,height:300};

test('parallel residents keep their actual front/back order while crossing shared pixel rows',()=>{
 const snappedOrders=new Set<string>();
 for(let i=0;i<100;i++){
  const actors=[{id:'near',foot:150+i*.08+.2},{id:'far',foot:150+i*.08}].map(a=>({...a,...fromPlane(0,-(a.foot-150)/camera.scale,.1),y:0,seated:false}));
  const exact=[...actors].sort((a,b)=>pixelResidentPlacement(world,a,camera).screen.y-pixelResidentPlacement(world,b,camera).screen.y);
  assert.deepEqual(exact.map(a=>a.id),['far','near']);
  snappedOrders.add([...actors].sort((a,b)=>screenPoint(a,camera,world.seed,0).y-screenPoint(b,camera,world.seed,0).y).map(a=>a.id).join(','));
 }
 assert.equal(snappedOrders.size,2,'sorting snapped feet reproduces alternating occlusion despite a fixed real order');
});

test('occluder tests share the rendered ground height and preserve explicit boat/boarding support',()=>{
 const actor={x:8,z:8,seated:false},ground=pixelResidentPlacement(world,actor,camera);
 assert.equal(ground.height,groundHeight(actor.x,actor.z,world.seed));
 const boarding=pixelResidentPlacement(world,{...actor,y:.73},camera),seated=pixelResidentPlacement(world,{...actor,seated:true,y:-.065},camera);
 assert.equal(boarding.height,.73);assert.equal(seated.height,-.065);
 assert.ok(Math.abs(seated.screen.y-boarding.screen.y)>.01);
});
