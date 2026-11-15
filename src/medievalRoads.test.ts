import test from 'node:test';
import assert from 'node:assert/strict';
import {designedRoads} from './roadDesign.ts';
import {surfaceForSegment} from './pathSurface.ts';
import {sampleTerrain,type Point} from './terrain.ts';
import {segmentClear} from './navigation.ts';
import type {World,WorldElement} from './world.ts';

function fixture(){const seed=8016;let a:Point={x:-20,z:-20};outer:for(let x=-30;x<25;x+=2)for(let z=-20;z<20;z+=2)if(sampleTerrain(x,z,seed).waterDistance>4&&sampleTerrain(x+5,z,seed).waterDistance>4&&segmentClear({x,z},{x:x+5,z},seed,'walk')){a={x,z};break outer;}const b={x:a.x+5,z:a.z};
 const world={era:'medieval',seed,elements:[{id:'shop',kind:'stallGrain',settlementId:'town',access:b}],paths:[{id:'main',kind:'trail',settlementId:'town',points:[a,b]}],links:[],markets:[],bridges:[],scenery:[],settlements:[{id:'town',center:a,foundedAt:0}]}as unknown as World;return{world,a,b};}
test('synthetic inter-settlement links are paved in medieval worlds, without changing ancient defaults',()=>{
 const {world,a,b}=fixture();world.paths=[];world.elements=[];world.settlements.push({...world.settlements[0],id:'other',center:b});world.links=[{id:'link-town-other',from:'town',to:'other',mode:'walk',points:[a,b],landA:[],landB:[]}];
 const roads=designedRoads(world);assert.ok(roads.length);assert.ok(roads.every(r=>r.surface==='stone'));
 const ancient={...world,era:undefined},path={id:'link-town-other-0',kind:'trail' as const,settlementId:'town'};
 assert.equal(surfaceForSegment(world,path,a,b),'stone');assert.notEqual(surfaceForSegment(ancient,path,a,b),'pebble');
 assert.equal(surfaceForSegment(world,{...path,surface:'earth'},a,b),'earth','an explicit authored surface remains authoritative');
 assert.equal(surfaceForSegment(world,{...path,kind:'garden'},a,b),'earth');
});
test('medieval streets widen in clear space but retain narrow width next to built or reserved parcels',()=>{
 const {world,a,b}=fixture(),base=designedRoads({...world,era:undefined})[0].width,wider=designedRoads(world)[0].width;assert.ok(wider>base);assert.ok(wider<=.84);
 const blocker={id:'next-door',kind:'shelter',x:(a.x+b.x)/2,z:a.z+.4,rotation:0,access:a,settlementId:'town',boundary:[{x:-.3,z:-.15},{x:.3,z:-.15},{x:.3,z:.15},{x:-.3,z:.15}]}as WorldElement;
 const occupied={...world,elements:[...world.elements,blocker]};assert.equal(designedRoads(occupied).find(r=>r.pathId==='main')!.width,base);
 const reserved={...world,plan:{lots:[{element:blocker}],landscape:undefined}}as World;assert.equal(designedRoads(reserved)[0].width,base);
});
