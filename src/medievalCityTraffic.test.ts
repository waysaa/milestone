import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCityTraffic,type CityTrafficPlan} from './medievalCityTraffic.ts';
const plan:CityTrafficPlan={routes:[
 ...Array.from({length:4},(_,i)=>({id:'street-'+i,kind:'walk' as const,points:[{x:100,y:100+i*30},{x:250,y:100+i*30},{x:250,y:200+i*30}],requires:['home']})),
 ...Array.from({length:2},(_,i)=>({id:'cart-'+i,kind:'cart' as const,points:[{x:400,y:400+i*30},{x:600,y:400+i*30}],requires:['market','stable']}))]};
test('traffic is gated by actual construction and explicit route opt-in',()=>{
 assert.equal(sampleCityTraffic(5,plan,{builtIds:new Set()}).length,0);
 assert.equal(sampleCityTraffic(5,plan,{builtIds:new Set(['home'])}).length,12);
 const actors=sampleCityTraffic(5,plan,{builtIds:new Set(['home','market','stable'])});
 assert.equal(actors.length,14);assert.equal(actors.filter(a=>a.kind==='cart').length,2);
 assert.equal(sampleCityTraffic(5,{routes:[{id:'not-built',kind:'walk',points:[{x:0,y:0},{x:9,y:9}]}]},{builtIds:new Set()}).length,0);
});
test('repeatable life-clock sampling, hidden suppression, no mutations and finite design-space depth',()=>{
 const progress={builtIds:new Set(['home','market','stable'])},before=JSON.stringify(plan);
 const a=sampleCityTraffic(80,plan,progress);assert.deepEqual(a,sampleCityTraffic(80,plan,progress));
 assert.notDeepEqual(a,sampleCityTraffic(81,plan,progress));
 assert.deepEqual(sampleCityTraffic(80,plan,{...progress,hidden:true}),[]);
 for(const actor of a){assert.equal(actor.depth,actor.y);assert.ok(Number.isFinite(actor.heading));}
 assert.equal(JSON.stringify(plan),before);
});
test('all actors stay on authored street center lines even after many round trips',()=>{
 for(let time=0;time<2000;time+=37)for(const actor of sampleCityTraffic(time,plan,{builtIds:new Set(['home','market','stable'])})){
  const route=plan.routes.find(r=>r.id===actor.routeId)!;
  assert.ok(route.points.slice(1).some((b,i)=>{const a=route.points[i];return Math.abs(Math.hypot(actor.x-a.x,actor.y-a.y)+Math.hypot(actor.x-b.x,actor.y-b.y)-Math.hypot(b.x-a.x,b.y-a.y))<1e-7;}));
 }
});
test('empty/degenerate routes never produce invalid actors',()=>{
 assert.deepEqual(sampleCityTraffic(0,{routes:[{id:'empty',kind:'walk',enabled:true,points:[]},{id:'zero',kind:'cart',enabled:true,points:[{x:0,y:0},{x:0,y:0}]}]},{builtIds:new Set()}),[]);
});
