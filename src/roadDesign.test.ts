import test from 'node:test';
import assert from 'node:assert/strict';
import {designedRoads} from './roadDesign.ts';
import {fieldLayout,leaveField} from './fieldWork.ts';
import {outline,pointInside,transformPolygon} from './footprints.ts';
import {samplePolyline} from './navigation.ts';
import type {World,WorldElement} from './world.ts';
import type {Point} from './terrain.ts';

function network(){return{seed:1200008016,elements:[],paths:[],links:[],markets:[],settlements:[{id:'village-0',center:{x:0,z:0},foundedAt:0}]}as unknown as World;}
function path(world:World,id:string,points:Point[]){world.paths.push({id,points,settlementId:'village-0',kind:'trail'});}
function destination(world:World,id:string,kind:WorldElement['kind'],access:Point){world.elements.push({id,kind,settlementId:'village-0',access}as WorldElement);}

test('a dead-end to a single flower or animal is walkable data but has no constructed road',()=>{
 const w=network();path(w,'flowers',[{x:0,z:0},{x:4,z:0}]);path(w,'animal',[{x:0,z:0},{x:0,z:3}]);destination(w,'flowers','flowers',{x:4,z:0});destination(w,'animal','deer',{x:0,z:3});
 const before=JSON.stringify(w);assert.deepEqual(designedRoads(w),[]);assert.equal(JSON.stringify(w),before);
});
test('shared approaches survive up to a real workplace junction, with their unused plant tail removed',()=>{
 const w=network();path(w,'plant-approach',[{x:0,z:0},{x:6,z:0}]);path(w,'home',[{x:3,z:3},{x:3,z:0}]);path(w,'mill',[{x:1,z:-3},{x:1,z:0}]);destination(w,'plant','flowers',{x:6,z:0});destination(w,'home','shelter',{x:3,z:3});destination(w,'mill','grainMill',{x:1,z:-3});
 const roads=designedRoads(w);assert.ok(roads.length>0);assert.ok(roads.every(r=>Math.max(r.a.x,r.b.x)<=3));
 const shared=roads.find(r=>r.a.z===0&&r.b.z===0&&Math.min(r.a.x,r.b.x)===0)!;const home=roads.find(r=>r.pathId==='home')!;assert.ok(shared.width>home.width);assert.ok(roads.some(r=>r.pathId==='mill'));
 assert.equal(designedRoads(w),roads);
});
test('work furrows stay inside all six actual field organizations and leave planting room',()=>{
 for(const shape of ['cove','contour','garden','paddy','ribbon','mixed'] as const)for(const level of[.55,.7,.85,1]){
  const e={kind:'millet',x:8,z:-4,rotation:.8,variant:17,boundary:outline(shape,17,2).map(p=>({x:p.x*level,z:p.z*level})),access:{x:5,z:-4}}as WorldElement;
  const layout=fieldLayout(e),poly=transformPolygon(e.boundary,e,e.rotation);assert.ok(layout.sites.length>=1,shape);assert.ok(layout.crops.length>0,shape);
  for(const p of layout.sites)assert.ok(pointInside(p,poly),shape);
  for(let i=1;i<layout.sites.length;i++)for(const p of samplePolyline([layout.sites[i-1],layout.sites[i]],.05))assert.ok(pointInside(p,poly),shape+' must not cross an unplanted outside gap');
  const exit=leaveField(e,layout.sites.at(-1)!);assert.deepEqual(exit.at(-1),e.access);assert.deepEqual(fieldLayout(e),layout);
 }
});

test('a smaller cultivated patch has a narrow walked entry from its reserved gate',()=>{
 const w=network(),e={id:'grain',kind:'millet',settlementId:'village-0',x:4,z:0,rotation:0,variant:17,boundary:outline('mixed',17,1),access:{x:1.5,z:0}}as WorldElement;w.elements.push(e);path(w,'grain',[{x:0,z:0},e.access]);const before=JSON.stringify(w),roads=designedRoads(w),entry=roads.find(r=>r.pathId==='field-entry-grain')!;assert.ok(entry);assert.deepEqual(entry.a,e.access);assert.ok(pointInside(entry.b,transformPolygon(e.boundary,e,e.rotation)));assert.ok(entry.width<roads.find(r=>r.pathId==='grain')!.width);assert.equal(JSON.stringify(w),before);
});

test('intersecting saved approaches share a junction and a single tree across settlements',()=>{
 const w=network();path(w,'horizontal',[{x:0,z:0},{x:8,z:0}]);path(w,'vertical',[{x:4,z:-3},{x:4,z:3}]);path(w,'detour',[{x:0,z:0},{x:4,z:3}]);destination(w,'mill','grainMill',{x:4,z:-3});destination(w,'home','shelter',{x:4,z:3});destination(w,'store','granary',{x:8,z:0});
 const before=JSON.stringify(w),roads=designedRoads(w);assert.equal(JSON.stringify(w),before);assert.ok(roads.some(r=>r.a.x===4&&r.a.z===0||r.b.x===4&&r.b.z===0));
 const parent=new Map<string,string>(),key=(p:Point)=>p.x.toFixed(3)+':'+p.z.toFixed(3),root=(k:string):string=>parent.has(k)?root(parent.get(k)!):k;
 for(const r of roads){const a=root(key(r.a)),b=root(key(r.b));assert.notEqual(a,b,'visible routes may not form redundant triangular detours');parent.set(a,b);}
});
