import test from 'node:test';
import assert from 'node:assert/strict';
import {pixelBridgeView} from './pixelBridgeView.ts';
import type {Sprite} from './pixelAssets.ts';
import type {World} from './world.ts';
test('bridge raster geometry stays identical through subpixel and large camera translations',()=>{
 const bridge={x:3,z:7,rotation:.31,length:8.3,entryHeights:[.4,.7],kind:'logBridge'} as World['bridges'][number];
 const frames=Array.from({length:4},(_,i)=>({x:i*100,y:0,w:100,h:100,endA:{x:i*100+5,y:30},endB:{x:i*100+95,y:35+i*12}})) as Sprite[],camera={x:3.2,y:4.8,scale:43.243,width:1440,height:900};
 const base=pixelBridgeView(bridge,camera,42,frames),key=(v:typeof base)=>[v.rotation.toFixed(4),v.ratio.toFixed(4),v.chosen.flip,v.frame.x].join(':');
 for(const dx of[.001,.02,.2,1,11.31])for(const dy of[-5.1,.002,.1,2]){
  const next=pixelBridgeView(bridge,{...camera,x:camera.x+dx,y:camera.y+dy},42,frames);
  assert.equal(key(next),key(base));assert.ok(Math.abs(next.mid.x-base.mid.x+dx*camera.scale)<1e-9);assert.ok(Math.abs(next.mid.y-base.mid.y-dy*camera.scale)<1e-9);
 }
});
