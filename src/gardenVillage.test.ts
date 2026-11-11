import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PIXEL_ANIMAL_KINDS,getAnimalFrame,type AnimalFrame,type PixelAnimals} from './pixelAnimals.ts';
import {ANIMAL_PROFILES,animalWalkingChance,nextQuietAnimalBehavior} from './animalBehavior.ts';
import {MIN_ZOOM,zoomCamera} from './cameraControls.ts';
import {EXPANDED_MAP_FRAME} from './worldPlan.ts';
import {GroundTiles} from './terrainTiles.ts';
import {planePoint} from './pixelProjection.ts';
import {waterDistance,groundHeight} from './terrain.ts';
import type {World} from './world.ts';
import {readRuntimeImageFile} from './qa/runtimeImageFile.ts';

test('all fourteen complete atlases have eight walk phases, quiet transitions and one body registration per view',()=>{
 assert.equal(PIXEL_ANIMAL_KINDS.length,14);
 for(const kind of PIXEL_ANIMAL_KINDS){const base=new URL('../public/pixel/v11/'+kind,import.meta.url),asset=readRuntimeImageFile(base.pathname+'.png'),meta=JSON.parse(readFileSync(base.pathname+'.json','utf8'));assert.equal(meta.sourceHash,createHash('sha256').update(asset.bytes).digest('hex'));assert.equal(asset.width,meta.width);assert.equal(asset.height,meta.height);assert.equal(meta.frames.length,60);for(const direction of ['E','SE','S','NE','N']){const row=meta.frames.filter((f:any)=>f.direction===direction);assert.deepEqual(row.map((f:any)=>f.phase),Array.from({length:12},(_,i)=>i));assert.equal(new Set(row.map((f:any)=>f.nativeScale)).size,1,'one scale for walking/standing/feeding');assert.equal(new Set(row.map((f:any)=>f.bodyOrigin.y)).size,1);assert.ok(row.every((f:any)=>f.supportFoot&&f.contentBounds.width>10&&f.contentBounds.height>10));}}
});
test('modern animal frames use travelled gait and complete lowering, feeding and raising poses',()=>{
 const frames=new Map<string,AnimalFrame>();for(let i=0;i<12;i++)for(const action of ['walk','idle','feed','rest'] as const)frames.set(`${action}/SE/${i}`,{phase:i,action} as AnimalFrame);
 const animals:PixelAnimals=new Map([['horse',{image:{} as CanvasImageSource,frames}]]),facing=0,request={kind:'horse',facing,time:0,walking:true,seed:0};
 // Select a facing which really projects into SE, rather than assuming world axes.
 for(let i=0;i<8;i++){const r={...request,facing:i/8*Math.PI*2,gait:.5},f=getAnimalFrame(animals,r);if(f){assert.equal(f.phase,4);for(const [behavior,phase] of [['idle',8],['lower',9],['feed',10],['raise',11],['rest',8]] as const)assert.equal(getAnimalFrame(animals,{...r,walking:false,behavior})?.phase,phase);}}
 for(let i=0;i<8;i++){const r={...request,facing:i/8*Math.PI*2,reducedMotion:true};assert.equal(getAnimalFrame(animals,{...r,gait:.1}),getAnimalFrame(animals,{...r,gait:.9}),'reduced motion holds one complete pose across travelled phases');}
});
test('species have differentiated nocturnal and crepuscular schedules without a global movement ban',()=>{
 for(const kind of PIXEL_ANIMAL_KINDS){assert.ok(ANIMAL_PROFILES[kind]);assert.ok(animalWalkingChance(kind,22,0)>0);assert.ok(animalWalkingChance(kind,22,1)<animalWalkingChance(kind,22,0));}
 assert.ok(animalWalkingChance('fox',22,0)>animalWalkingChance('sheep',22,0)*4);assert.ok(animalWalkingChance('rabbit',6,0)>animalWalkingChance('rabbit',12,0));assert.equal(nextQuietAnimalBehavior('lower',0).behavior,'feed');assert.equal(nextQuietAnimalBehavior('feed',0).behavior,'raise');assert.equal(nextQuietAnimalBehavior('raise',0).behavior,'idle');
});
test('farthest pointer zoom equals the saved overview and centers a fully visible buildable frame',()=>{
 assert.deepEqual([EXPANDED_MAP_FRAME.width,EXPANDED_MAP_FRAME.height],[57,35.625]);assert.equal(MIN_ZOOM,1);const world={plan:{frame:EXPANDED_MAP_FRAME,center:{x:0,y:0}}} as World,view={x:4,y:3,scale:40,width:1440,height:900},z=zoomCamera(world,view,.01,20,{x:140,y:120});assert.equal(z.scale,20);assert.equal(z.x,0);assert.equal(z.y,0);
});
test('fixed world tiles are reused across pans and LODs with the same deterministic shoreline',()=>{
 const tiles=new GroundTiles(),camera={x:4,y:4,scale:16,width:96,height:96},a=tiles.raster(1200008016,'living',camera),count=tiles.size;assert.deepEqual(tiles.raster(1200008016,'living',camera),a);assert.equal(tiles.size,count);tiles.raster(1200008016,'living',{...camera,scale:32});assert.equal(tiles.size,count);assert.ok(a.alpha.some(n=>n===255)||a.alpha.every(n=>n===0));
});
