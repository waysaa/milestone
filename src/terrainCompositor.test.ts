import test from 'node:test';
import assert from 'node:assert/strict';
import {TerrainCompositor} from './terrainCompositor.ts';
import type {PixelAssets} from './pixelAssets.ts';
import type {World} from './world.ts';

test('static composition keeps one active and the latest pending camera and settles worker failures',async()=>{
 const originalWorker=globalThis.Worker,originalBitmap=globalThis.createImageBitmap;
 let instance:any;const sent:any[]=[];
 class FakeWorker{onmessage:any;onerror:any;constructor(){instance=this;}postMessage(value:any){sent.push(value);}terminate(){}}
 globalThis.Worker=FakeWorker as unknown as typeof Worker;
 globalThis.createImageBitmap=(async()=>({close(){}})) as unknown as typeof createImageBitmap;
 try{
  const image={width:1,height:1,getContext:()=>({getImageData:()=>({data:new Uint8ClampedArray(4)})})},atlas={image,frames:[]},assets={surfaces:atlas,fences:atlas,nature:atlas} as unknown as PixelAssets;
  const compositor=new TerrainCompositor(assets),world={elements:[]} as unknown as World,camera={x:0,y:0,width:100,height:100,scale:16};
  instance.onmessage({data:{ready:true}});
  const first=compositor.request(world,camera,0),obsolete=compositor.request(world,{...camera,x:1},0),latest=compositor.request(world,{...camera,x:2},0);
  assert.equal(await obsolete,undefined);assert.equal(sent.length,2,'asset initialization and one active view');
  await instance.onmessage({data:{id:sent[1].id,result:{pixels:{},stats:{},cpuMs:7}}});
  assert.equal((await first)?.cpuMs,7);assert.equal(sent.length,3);assert.equal(sent[2].camera.x,2,'intermediate camera work was never sent');
  instance.onerror({message:'unavailable'});assert.equal(await latest,undefined);
  assert.equal(await compositor.request(world,camera,0),undefined,'a failed worker settles further requests for fallback');
 }finally{globalThis.Worker=originalWorker;globalThis.createImageBitmap=originalBitmap;}
});
