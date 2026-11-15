import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createActorAtlas,getActorFrame,validateV3ActorMetadata,type ActorMetadata} from './pixelActors.ts';
const root=new URL('../public/illustrated/medieval/',import.meta.url);
const metadata=(i:number)=>JSON.parse(readFileSync(new URL(`actor-${i}.json`,root),'utf8')) as ActorMetadata;
test('illustrated residents preserve ten identities and four honest distinct outfits',()=>{
 const manifest=JSON.parse(readFileSync(new URL('actors.json',root),'utf8'));
 assert.equal(manifest.atlases.length,10);assert.equal(new Set(manifest.atlases.map((a:any)=>a.image)).size,4);assert.equal(manifest.distinctAppearances,4);
 for(let i=0;i<10;i++){const m=metadata(i);validateV3ActorMetadata(m);assert.equal(m.archetype,i);assert.equal(m.style,'illustrated');assert.equal(m.cellWidth,128);}
});
test('illustrated actions use whole smooth poses with actual walking, carrying, work and paddle frames',()=>{
 const actors=Array.from({length:10},(_,i)=>createActorAtlas({} as CanvasImageSource,metadata(i)));
 const request={era:'medieval' as const,archetypeId:0,variant:0,facing:0,time:.4,speed:1,mode:'travel',activity:'walk'};
 const walk=getActorFrame(actors,request)!;assert.equal(walk.smooth,true);assert.equal(walk.action,'walk');
 const carry=getActorFrame(actors,{...request,cargo:{kind:'grain',amount:1} as any})!;assert.equal(carry.action,'carry-grain');assert.notEqual(carry.x,walk.x);
 const work=getActorFrame(actors,{...request,mode:'work',activity:'cook'})!;assert.equal(work.action,'work');assert.notEqual(work.x,walk.x);
 const paddle=getActorFrame(actors,{...request,seated:true,paddling:true,mode:'sail'})!;assert.equal(paddle.action,'paddle');assert.equal(paddle.ax,paddle.seat.x);assert.equal(paddle.ay,paddle.seat.y);
 assert.equal(actors[0].frames.get('walk/E/0')!.flip,false);assert.equal(actors[0].frames.get('walk/W/0')!.flip,true);
});
test('illustrated transport has loaded and empty whole-cart four-direction gait frames',()=>{
 const m=JSON.parse(readFileSync(new URL('transport.json',root),'utf8'));assert.equal(m.frames.length,16);assert.equal(m.smooth,true);assert.equal(m.cols,4);assert.equal(m.rows,4);
 for(const frame of m.frames){assert.ok(frame.bounds[2]>frame.bounds[0]);assert.ok(frame.bounds[3]>frame.bounds[1]);assert.ok(frame.anchor[1]<=frame.bounds[3]);}
});
