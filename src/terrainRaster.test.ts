import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleGround,resampleGround,paddedGroundCamera} from './terrainRaster.ts';
import {groundPlane} from './pixelProjection.ts';
import {riverPoint,landNear} from './terrain.ts';
import {groundRaster,fullGroundReady} from './terrainRasterCache.ts';

test('background masks sample the same projected dry ground and water in all landforms',()=>{
 for(const seed of[1200008016,1200003247,1200006179])for(const z of[-30,0,30]){
  const water=riverPoint(z,seed),land=landNear(seed,water,3);
  for(const[point,dry]of[[water,false],[land,true]]as const){const p=groundPlane(point,seed),camera={x:p.x,y:p.y,scale:20,width:9,height:9},r=sampleGround(seed,'living',camera),i=(1*3+1)*4+3;assert.equal(r.alpha[i]>0,dry,`${seed}/${z}/${dry}`);assert.equal(r.width,3);assert.equal(r.height,3);assert.deepEqual(sampleGround(seed,'living',camera),r);}
 }
});

test('an uncached visit never displays a coarse shoreline while the worker prepares its mask',()=>{
 const original=globalThis.Worker;let message:any,instance:any;
 class FakeWorker{onmessage:any;onerror:any;constructor(){instance=this;}postMessage(value:any){message=value;}terminate(){}}
 globalThis.Worker=FakeWorker as unknown as typeof Worker;
 try{const camera={x:2,y:3,scale:21,width:90,height:72},r=groundRaster(1200008016,'living',camera);assert.equal(r.provisional,undefined);assert.equal(r.width,30);assert.equal(fullGroundReady(1200008016,'living',camera),true);const full=sampleGround(1200008016,'living',camera);assert.deepEqual(r,full);instance.onmessage({data:{key:message.key,raster:full}});assert.deepEqual(groundRaster(1200008016,'living',camera),r);const smaller={...camera,x:2.2,width:18,height:18},projected=groundRaster(1200008016,'living',smaller);assert.equal(projected.width,6);assert.equal(projected.provisional,undefined);
 }finally{globalThis.Worker=original;}
});

test('panning caches use one world pixel lattice rather than shifting the river sampling grid',()=>{
 const a=paddedGroundCamera({x:2.032,y:3.127,scale:45,width:1440,height:900},317),b=paddedGroundCamera({...a,x:8.351,y:-2.341,width:1440,height:900},317);
 for(const c of[a,b]){assert.equal(c.width%6,0);assert.equal(c.height%6,0);assert.ok(Math.abs(c.x*c.scale/3-Math.round(c.x*c.scale/3))<1e-9);assert.ok(Math.abs(c.y*c.scale/3-Math.round(c.y*c.scale/3))<1e-9);}
});

test('wider terrain masks reproject translated and scaled views and reject uncovered corners',()=>{const origin={x:0,y:0,scale:1,width:18,height:18},source=sampleGround(1200003247,'living',origin),view={x:1,y:-1,scale:2,width:9,height:9},a=resampleGround(source,origin,view)!;assert.equal(a.width,3);assert.equal(a.provisional,true);assert.deepEqual(resampleGround(source,origin,view),a);assert.equal(resampleGround(source,origin,{...view,x:40}),undefined);});
