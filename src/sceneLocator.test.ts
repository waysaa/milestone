import test from 'node:test';
import assert from 'node:assert/strict';
import {markedElement,markerPosition} from './sceneLocator.ts';
import {revealCameraPoint} from './cameraControls.ts';
import type {World,WorldElement} from './world.ts';
import type {VillageRuntime} from './villageRuntime.ts';

test('history locates its exact element, including initial residents and secondary grouped elements',()=>{
 const home={id:'home',kind:'shelter',x:2,z:3} as WorldElement,person={id:'resident',kind:'person',x:5,z:7} as WorldElement;
 const world={elements:[home,person],events:[{id:'new-group',elementId:home.id,elementIds:[home.id,person.id]}]} as World;
 const before=JSON.stringify(world);
 assert.equal(markedElement(world,'new-group'),home);
 assert.equal(markedElement(world,'new-group',{elementId:person.id,revision:1}),person);
 assert.equal(markedElement(world,null,{elementId:home.id,revision:2}),home);
 assert.equal(markedElement(world,'new-group',{elementId:'not-present-yet',revision:3}),undefined);
 assert.equal(JSON.stringify(world),before,'locating never adds or replays a growth event');
});
test('resident, animal and boat markers follow live positions and retain bridge height',()=>{
 const resident={x:9,z:11,y:1.2},animal={x:3,z:4},boat={x:15,z:18};
 const runtime={simulation:{actors:new Map([['resident',resident]]),boats:new Map([['boat',boat]])},animals:new Map([['animal',animal]])} as unknown as VillageRuntime;
 const person={id:'resident',kind:'person',x:0,z:0} as WorldElement;
 assert.equal(markerPosition(person,runtime),resident);resident.x=12;assert.equal(markerPosition(person,runtime).x,12);
 assert.equal(markerPosition({id:'animal',kind:'sheep'} as WorldElement,runtime),animal);
 assert.equal(markerPosition({id:'boat',kind:'cargoCanoe'} as WorldElement,runtime),boat);
 const home={id:'home',kind:'shelter',x:2,z:3} as WorldElement;assert.equal(markerPosition(home,runtime),home);
});
test('visible history selections preserve the current camera and zoom',()=>{
 const camera={x:2,y:3,scale:60,width:1440,height:900},world={} as World;
 assert.equal(revealCameraPoint(world,camera,{x:2,y:3},40,100),camera);
});
test('direct selection also marks saved scenery without changing the world',()=>{
 const tree={id:'tree-1',x:4,z:6,species:2,scale:1,model:0,rotation:0},world={elements:[],events:[],scenery:[tree]} as unknown as World;
 const before=JSON.stringify(world);assert.equal(markedElement(world,null,{elementId:tree.id,revision:1,reveal:false}),tree);
 assert.equal(JSON.stringify(world),before);
});
test('offscreen and HUD-covered targets are revealed without exceeding bounds or maximum zoom',()=>{
 const world={plan:{center:{x:0,y:0},frame:{width:57,height:35.625,layout:'watershed'}}} as World;
 const camera={x:0,y:0,scale:20,width:1440,height:900},before={...camera};
 for(const point of [{x:28,y:0},{x:18,y:0},{x:0,y:-17},{x:-27,y:0}]){
  const next=revealCameraPoint(world,camera,point,41,86),x=next.width/2+(point.x-next.x)*next.scale,y=next.height/2-(point.y-next.y)*next.scale;
  assert.ok(x>380&&x<1030);assert.ok(y>130&&y<750);assert.ok(next.scale>=41&&next.scale<=86);
 }
 assert.deepEqual(camera,before);
});
