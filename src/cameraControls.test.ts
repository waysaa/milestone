import test from 'node:test';
import assert from 'node:assert/strict';
import {stepZoomCamera,ZOOM_STEPS} from './cameraControls.ts';
import {EXPANDED_MAP_FRAME} from './worldPlan.ts';
import type {World} from './world.ts';
const world={plan:{center:{x:0,y:0},frame:EXPANDED_MAP_FRAME}} as World;
test('zoom buttons use the same bounded, reversible scale steps at desktop sizes',()=>{
 for(const [width,height] of [[1440,900],[1280,800]]){
  const baseScale=20;let view={x:0,y:0,scale:baseScale,width,height};
  for(const zoom of ZOOM_STEPS.slice(1)){view=stepZoomCamera(world,view,1,baseScale);assert.equal(view.scale,baseScale*zoom);}
  assert.deepEqual(stepZoomCamera(world,view,10,baseScale),view);
  for(const zoom of [...ZOOM_STEPS].reverse().slice(1)){view=stepZoomCamera(world,view,-1,baseScale);assert.equal(view.scale,baseScale*zoom);}
  assert.deepEqual(stepZoomCamera(world,view,-10,baseScale),view);
 }
});
test('legacy fractional zoom snaps on the next button press and rapid clicks stay bounded',()=>{
 const view={x:0,y:0,scale:31.1,width:1440,height:900};
 assert.equal(stepZoomCamera(world,view,1,20).scale,40);assert.equal(stepZoomCamera(world,view,-1,20).scale,30);
 assert.equal(stepZoomCamera(world,view,3,20).scale,60);assert.equal(stepZoomCamera(world,view,1000,20).scale,80);assert.equal(stepZoomCamera(world,view,-1000,20).scale,20);
});
