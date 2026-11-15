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

test('silent startup and silent composition time out, normal slow warmup does not',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const original=globalThis.Worker;let instance:any,terminations=0;const sent:any[]=[];
 class SilentWorker{onmessage:any;onerror:any;constructor(){instance=this;}postMessage(v:any){sent.push(v);}terminate(){terminations++;}}
 globalThis.Worker=SilentWorker as unknown as typeof Worker;
 const image={width:1,height:1,getContext:()=>({getImageData:()=>({data:new Uint8ClampedArray(4)})})},atlas={image,frames:[]},assets={surfaces:atlas,fences:atlas,nature:atlas} as unknown as PixelAssets,world={elements:[]} as unknown as World,camera={x:0,y:0,width:100,height:100,scale:16};
 try{
  const startup=new TerrainCompositor(assets),a=startup.request(world,camera,0);t.mock.timers.tick(14999);assert.equal(terminations,0);t.mock.timers.tick(1);assert.equal(await a,undefined);assert.equal(terminations,1);
  instance.onmessage({data:{ready:true}});assert.equal(await startup.request(world,camera,0),undefined,'late ready cannot restart a failed worker');
  const slow=new TerrainCompositor(assets),b=slow.request(world,camera,0);t.mock.timers.tick(10000);instance.onmessage({data:{ready:true}});t.mock.timers.tick(29999);assert.equal(terminations,1,'warmup and useful task each have their own budget');t.mock.timers.tick(1);assert.equal(await b,undefined);assert.equal(terminations,2);
  instance.onmessage({data:{id:sent.at(-1).id,result:{pixels:{},stats:{},cpuMs:1}}});assert.equal(await slow.request(world,camera,0),undefined);
 }finally{globalThis.Worker=original;t.mock.timers.reset();}
});

test('bitmap decoding retains the watchdog, releases queued jobs on timeout and closes late bitmaps',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const originalWorker=globalThis.Worker,originalBitmap=globalThis.createImageBitmap;
 let instance:any,decode!:(image:any)=>void,closed=0,terminated=0,decodeCalls=0;const sent:any[]=[];
 class FakeWorker{onmessage:any;onerror:any;constructor(){instance=this;}postMessage(v:any){sent.push(v);}terminate(){terminated++;}}
 globalThis.Worker=FakeWorker as unknown as typeof Worker;
 globalThis.createImageBitmap=(()=>{decodeCalls++;return new Promise(resolve=>{decode=resolve;});}) as unknown as typeof createImageBitmap;
 try{
  const image={width:1,height:1,getContext:()=>({getImageData:()=>({data:new Uint8ClampedArray(4)})})},atlas={image,frames:[]},assets={surfaces:atlas,fences:atlas,nature:atlas} as unknown as PixelAssets;
  const compositor=new TerrainCompositor(assets),world={elements:[]} as unknown as World,camera={x:0,y:0,width:100,height:100,scale:16};
  instance.onmessage({data:{ready:true}});
  let settled=false;const first=compositor.request(world,camera,0);first.then(()=>{settled=true;});
  const response={data:{id:sent.at(-1).id,result:{pixels:{},stats:{},cpuMs:1}}};
  const decoding=instance.onmessage(response);await instance.onmessage(response);assert.equal(decodeCalls,1,'duplicate replies do not launch another decoder');
  const queued=compositor.request(world,{...camera,x:1},0);assert.equal(sent.length,2,'decoding still occupies the active slot');
  t.mock.timers.tick(29999);await Promise.resolve();assert.equal(settled,false);
  t.mock.timers.tick(1);assert.equal(await first,undefined);assert.equal(await queued,undefined);assert.equal(terminated,1);
  decode({close(){closed++;}});await decoding;assert.equal(closed,1,'late bitmap is released, never delivered or leaked');
  assert.equal(await compositor.request(world,camera,0),undefined);assert.equal(sent.length,2);
 }finally{globalThis.Worker=originalWorker;globalThis.createImageBitmap=originalBitmap;t.mock.timers.reset();}
});
