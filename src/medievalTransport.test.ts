import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMedievalRoutes,sampleMedievalTraffic,MEDIEVAL_CART_LIMIT} from './medievalTransport.ts';
import {segmentClear,distanceToSegment} from './navigation.ts';
import {sampleTerrain,type Point} from './terrain.ts';
import {initialEnvironment} from './environment.ts';
import type {World,WorldElement} from './world.ts';
import type {Settlement} from './settlement.ts';

function fixture():World{
 const seed=8016;let base:Point|undefined;
 for(let x=-30;x<=30&&!base;x+=2)for(let z=-20;z<=20;z+=2){const samples=[{x,z},{x:x+6,z},{x:x+6,z:z+5}];if(samples.every(p=>sampleTerrain(p.x,p.z,seed).waterDistance>3)&&segmentClear(samples[0],samples[1],seed,'walk')&&segmentClear(samples[1],samples[2],seed,'walk')){base={x,z};break;}}
 assert.ok(base);const a=base,b={x:a.x+6,z:a.z},c={x:b.x,z:b.z+5};
 const element=(id:string,kind:WorldElement['kind'],access:Point):WorldElement=>({id,kind,x:access.x-2,z:access.z+2,access,settlementId:'town',districtId:'trade',rotation:0,variant:0,model:0,boundary:[{x:-.4,z:-.4},{x:.4,z:-.4},{x:.4,z:.4},{x:-.4,z:.4}],createdAt:0});
 return{era:'medieval',id:'transport-test',layoutVersion:2,seed,theme:'plain',createdAt:0,name:'城镇',environment:initialEnvironment(),scenery:[],elements:[element('mill','grainMill',a),element('market','stallGrain',c)],events:[],settlements:[{id:'town',center:a,foundedAt:0,role:'main',order:0} as Settlement],links:[],bridges:[],paths:[{id:'main-street',kind:'trail',settlementId:'town',surface:'stone',points:[a,b,c]}]};
}
test('medieval cart follows the bent connected street and never cuts through the block',()=>{
 const world=fixture(),routes=buildMedievalRoutes(world);assert.equal(routes.length,1);assert.equal(routes[0].sourceId,'mill');assert.equal(routes[0].targetId,'market');assert.equal(routes[0].cargo,'grain');assert.equal(routes[0].length,11);
 const road=world.paths[0].points;for(let t=0;t<100;t+=.25){for(const vehicle of sampleMedievalTraffic(world,t)){assert.ok(Math.min(...road.slice(1).map((p,i)=>distanceToSegment(vehicle,road[i],p)))<1e-7);assert.ok(Number.isFinite(vehicle.facing));}}
});
test('no medieval traffic appears in ancient worlds or disconnected road graphs',()=>{
 const world=fixture();assert.deepEqual(buildMedievalRoutes({...world,era:'ancient'}),[]);
 const [a,b,c]=world.paths[0].points;const disconnected={...world,paths:[{...world.paths[0],points:[a,{x:b.x-1,z:b.z}]},{...world.paths[0],id:'island',points:[{x:b.x,z:b.z+1},c]}]};
 assert.deepEqual(buildMedievalRoutes(disconnected),[]);assert.deepEqual(buildMedievalRoutes({...world,paths:[]}),[]);
});
test('clock-based traffic pauses deterministically, unloads and returns empty',()=>{
 const world=fixture();assert.deepEqual(sampleMedievalTraffic(world,17),sampleMedievalTraffic(world,17));const phases=new Set<string>();
 for(let t=0;t<70;t+=.1){const v=sampleMedievalTraffic(world,t)[0];phases.add(v.phase);if(v.phase==='returning')assert.equal(v.loaded,false);if(!v.moving)assert.ok(v.phase==='loading'||v.phase==='unloading');}
 assert.deepEqual([...phases].sort(),['loading','outbound','returning','unloading']);assert.deepEqual(sampleMedievalTraffic(world,NaN),sampleMedievalTraffic(world,0));
});
test('environment-only snapshots reuse routes; topology changes invalidate cache',()=>{
 const world=fixture(),routes=buildMedievalRoutes(world);assert.equal(buildMedievalRoutes({...world,environment:{...world.environment,elapsed:300}}),routes);
 assert.notEqual(buildMedievalRoutes({...world,paths:world.paths.map(p=>({...p}))}),routes);
 assert.deepEqual(buildMedievalRoutes({...world,elements:world.elements.filter(e=>e.id!=='market')}),[]);
});
test('traffic stays bounded and only uses built active destinations',()=>{
 const world=fixture(),source=world.elements[0];world.elements=[...world.elements,...Array.from({length:20},(_,i)=>({...source,id:'mill-'+i}))];assert.equal(buildMedievalRoutes(world).length,MEDIEVAL_CART_LIMIT);
 const unfounded={...world,settlements:world.settlements.map(s=>({...s,foundedAt:null}))};assert.deepEqual(buildMedievalRoutes(unfounded),[]);
});
test('a building newly blocking the only street disables the route instead of driving through it',()=>{
 const world=fixture(),bend=world.paths[0].points[1],blocker={...world.elements[0],id:'road-obstruction',kind:'shelter' as const,x:bend.x,z:bend.z,access:{...bend},boundary:[{x:-.5,z:-.5},{x:.5,z:-.5},{x:.5,z:.5},{x:-.5,z:.5}]};
 assert.equal(buildMedievalRoutes(world).length,1);assert.deepEqual(buildMedievalRoutes({...world,elements:[...world.elements,blocker]}),[]);
});
