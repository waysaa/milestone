import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGround} from './terrainRaster.ts';
const camera={x:0,y:0,width:18,height:17,scale:16},seed=1201176646;
let serial=0;
async function isolated(){const path='./terrainRasterCache.ts?test='+serial++;return import(path);}
async function eventuallyRaster(api:any){for(let i=0;i<100;i++){const raster=api.groundRaster(seed,'living',camera);if(raster&&!raster.provisional)return raster;await new Promise(r=>setTimeout(r,2));}throw Error('fallback did not complete');}
test('absent Worker uses exact bounded-row sampler rather than waiting forever',async()=>{
 const original=globalThis.Worker;globalThis.Worker=undefined as unknown as typeof Worker;
 try{const api=await isolated(),raster=await eventuallyRaster(api);assert.deepEqual(raster,sampleGround(seed,'living',camera));assert.ok(api.fullGroundReady(seed,'living',camera));}finally{globalThis.Worker=original;}
});
test('silent raster worker times out and ignores late replies; warm normal worker stays fast',async t=>{
 const original=globalThis.Worker;let instance:any,terminated=0;const sent:any[]=[];
 class FakeWorker{onmessage:any;onerror:any;constructor(){instance=this;}postMessage(v:any){sent.push(v);}terminate(){terminated++;}}
 globalThis.Worker=FakeWorker as unknown as typeof Worker;
 try{
  const normal=await isolated();normal.groundRaster(seed,'living',camera);const raster=sampleGround(seed,'living',camera);instance.onmessage({data:{key:sent.at(-1).key,raster}});assert.deepEqual(normal.groundRaster(seed,'living',camera),raster);assert.equal(terminated,0);
  t.mock.timers.enable({apis:['setTimeout']});const silent=await isolated();silent.groundRaster(seed,'living',camera);t.mock.timers.tick(19999);assert.equal(terminated,0);t.mock.timers.tick(1);assert.equal(terminated,1);
  // Restore real timers before advancing the scheduled fallback callback.
  t.mock.timers.tick(1);t.mock.timers.reset();const result=await eventuallyRaster(silent);assert.deepEqual(result,raster);
  instance.onmessage({data:{key:sent.at(-1).key,raster:{bad:true}}});assert.deepEqual(silent.groundRaster(seed,'living',camera),raster);
 }finally{globalThis.Worker=original;t.mock.timers.reset();}
});
test('raster worker onerror activates fallback and does not spawn retry storms',async()=>{
 const original=globalThis.Worker;let instance:any,started=0;
 class BrokenWorker{onmessage:any;onerror:any;constructor(){started++;instance=this;}postMessage(){}terminate(){}}
 globalThis.Worker=BrokenWorker as unknown as typeof Worker;
 try{const api=await isolated();api.groundRaster(seed,'living',camera);instance.onerror({message:'HMR worker lost'});assert.deepEqual(await eventuallyRaster(api),sampleGround(seed,'living',camera));api.groundRaster(seed,'living',{...camera,x:1});assert.equal(started,1);}finally{globalThis.Worker=original;}
});
test('primeGround also resolves after a worker error instead of abandoning initial loading',async()=>{
 const original=globalThis.Worker;let instance:any;
 class BrokenWorker{onmessage:any;onerror:any;constructor(){instance=this;}postMessage(){}terminate(){}}
 globalThis.Worker=BrokenWorker as unknown as typeof Worker;
 try{const api=await isolated(),primed=api.primeGround(seed,'living',camera);instance.onerror({message:'load failure'});await primed;assert.ok(api.groundRaster(seed,'living',camera),'wide priming reference supplies the opening view');}finally{globalThis.Worker=original;}
});
