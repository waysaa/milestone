import test from 'node:test';
import assert from 'node:assert/strict';
import {illustratedFenceSegments} from './illustratedFence.ts';
import {elementBoundary,type WorldElement} from './world.ts';
import {preciseScreenPoint} from './pixelProjection.ts';
const camera={x:0,y:0,scale:40,width:1000,height:700};
const fixture={id:'fence',kind:'corral',x:2,z:3,rotation:.4,boundary:[{x:-1,z:-1},{x:1,z:-.8},{x:1.2,z:1},{x:-1,z:.8}],access:{x:3,z:3}} as WorldElement;
test('illustrated fence follows each saved polygon edge and remains clickable',()=>{
 const before=JSON.stringify(fixture),segments=illustratedFenceSegments(fixture,camera,1200008016),vertices=elementBoundary(fixture).map(p=>preciseScreenPoint(p,camera,1200008016));
 for(const v of vertices)assert.ok(segments.some(s=>Math.hypot(s.a.x-v.x,s.a.y-v.y)<.001));
 for(const s of segments){assert.equal(s.depth,(s.a.y+s.b.y)/2);assert.ok(s.topA.y<s.a.y);for(const p of[s.a,s.b,s.topA,s.topB])assert.ok(p.x>=s.bounds.left&&p.x<=s.bounds.right&&p.y>=s.bounds.top&&p.y<=s.bounds.bottom);}
 assert.equal(segments.filter(s=>s.gate).length,1);assert.equal(JSON.stringify(fixture),before);
});
test('stone walls and garden fences keep boundary without fake gatehouses',()=>{
 const wall=illustratedFenceSegments({...fixture,kind:'stoneWall'},camera,1),garden=illustratedFenceSegments({...fixture,kind:'gardenFence'},camera,1);
 assert.ok(wall.every(s=>s.stone&&!s.gate));assert.ok(garden.every(s=>!s.stone&&!s.gate));assert.equal(wall.length,garden.length);
});
