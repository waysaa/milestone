import test from 'node:test';
import assert from 'node:assert/strict';
import {illustratedBridgeView} from './illustratedBridge.ts';
import {pathHeight,type Bridge} from './navigation.ts';
import {preciseScreenPoint} from './pixelProjection.ts';
const camera={x:0,y:0,scale:40,width:1000,height:700};
test('illustrated span shares actual bridge ends and ramp center at every rotation',()=>{
 for(const rotation of[0,.5,1.5,2.7]){
  const b:Bridge={x:2,z:3,rotation,length:6,width:.92,entryHeights:[.2,.6],rise:.7,kind:'logBridge'},copy=JSON.stringify(b),v=illustratedBridgeView(b,camera,1200008016);
  const a={x:b.x-Math.cos(rotation)*3,z:b.z+Math.sin(rotation)*3},end={x:b.x+Math.cos(rotation)*3,z:b.z-Math.sin(rotation)*3};
  assert.deepEqual(v.a,preciseScreenPoint(a,camera,1200008016,pathHeight(a,1200008016,[b])));
  assert.deepEqual(v.b,preciseScreenPoint(end,camera,1200008016,pathHeight(end,1200008016,[b])));
  assert.deepEqual(v.mid,preciseScreenPoint(b,camera,1200008016,pathHeight(b,1200008016,[b])));
  assert.ok(v.front[12].y>=v.back[12].y);
  for(const p of[...v.frontSide,...v.backSide,...v.frontRail,...v.backRail])assert.ok(p.x>=v.bounds.left&&p.x<=v.bounds.right&&p.y>=v.bounds.top&&p.y<=v.bounds.bottom);
  assert.equal(JSON.stringify(b),copy);
 }
});
test('wood walk remains an aligned narrower wooden deck, with bounded geometry',()=>{
 const v=illustratedBridgeView({x:0,z:0,length:2,rotation:0,kind:'wetlandWalk',width:.6,deckHeight:.3},camera,1);
 assert.equal(v.wooden,true);assert.equal(v.front.length,25);assert.equal(v.deck.length,50);assert.equal(v.frontSide.length,50);
});
