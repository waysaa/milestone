import test from 'node:test';
import assert from 'node:assert/strict';
import {cityProgress,MEDIEVAL_CITY_BUILDING_IDS,MEDIEVAL_CITY_STALL_IDS} from './medievalCityProgress.ts';
import type {World} from './world.ts';
import type {RewardGrant} from './townCore.ts';
const world=(n:number)=>({elements:[...Array.from({length:n},(_,i)=>({id:`element-${i}`,kind:'shelter',createdAt:i})),{id:'resident',kind:'person',createdAt:-1}],events:[]} as unknown as World);
test('200 real points project to 14 buildings and three stalls plus improvements, without mutation',()=>{
 const w=world(200),before=JSON.stringify(w),p=cityProgress(w);
 assert.equal(p.totalBuilt,200);assert.equal(p.capacity,200);assert.equal(p.phase,'complete');assert.equal(p.assignments.length,200);
 assert.equal(p.assignments.filter(a=>a.category==='building').length,14);assert.equal(p.assignments.filter(a=>a.category==='stall').length,3);
 assert.equal(p.completedPlots.length,17);assert.equal(new Set(p.assignments.map(a=>a.id)).size,200);
 assert.equal(new Set(p.assignments.flatMap(a=>a.sourceIds)).size,200);assert.equal(JSON.stringify(w),before);
 assert.deepEqual(new Set(p.assignments.map(a=>a.plotId)),new Set([...MEDIEVAL_CITY_BUILDING_IDS,...MEDIEVAL_CITY_STALL_IDS]));
});
test('empty, reload, order changes and appended construction preserve honest stable projection',()=>{
 assert.equal(cityProgress(world(0)).assignments.length,0);assert.equal(cityProgress(world(0)).phase,'empty');
 const w=world(50),p=cityProgress(w);assert.deepEqual(cityProgress(JSON.parse(JSON.stringify(w))),p);
 w.elements.reverse();assert.deepEqual(cityProgress(w),p);
 const next=cityProgress(world(51));assert.deepEqual(next.assignments.slice(0,50),p.assignments);
 const over=cityProgress(world(205));assert.equal(over.totalBuilt,205);assert.equal(over.progress,1);assert.equal(over.assignments.length,200);assert.equal(over.assignments.flatMap(a=>a.sourceIds).length,205);
});
test('only recorded element/event/grant links are reported; events and residents award no points',()=>{
 const w=world(1);w.events=[{id:'event-real',elementId:'element-0',elementIds:['element-0','resident']},{id:'unbuilt',elementId:'missing',elementIds:['missing']}] as World['events'];
 const grant={id:'grant-real',elementIds:['element-0'],taskKey:'task-real',taskKeys:['task-real','task-second'],debug:true} as RewardGrant;
 const p=cityProgress(w,[grant]);assert.equal(p.totalBuilt,1);assert.equal(p.assignments.length,1);
 assert.deepEqual(p.assignments[0].sourceIds,['element-0']);assert.deepEqual(p.assignments[0].eventIds,['event-real']);
 assert.deepEqual(p.assignments[0].provenance[0].grants,[{id:'grant-real',taskKeys:['task-real','task-second'],debug:true}]);
 assert.equal(cityProgress(w).assignments[0].provenance[0].taskLink,'unavailable');
});

test('landmark bodies unlock across the era, with no detail preceding its body',()=>{
 const opening=cityProgress(world(25));assert.deepEqual(opening.assignments.filter(a=>a.category==='building').map(a=>a.plotId),['townhall','stone-house','merchant-house','smithy']);
 assert.equal(opening.assignments.filter(a=>a.category==='stall').length,0);
 const full=cityProgress(world(200)),bodies=new Set<string>();
 for(const item of full.assignments){if(item.category==='building'||item.category==='stall')bodies.add(item.plotId);else assert.ok(bodies.has(item.plotId),`${item.plotId} detail before construction`);}
 for(const [plot,threshold] of [['inn',40],['church',100],['orchard-court',180],['market-produce',35],['market-cloth',75],['market-bakery',120]] as const){
  assert.ok(!cityProgress(world(threshold-1)).assignments.some(a=>a.plotId===plot));
  assert.ok(cityProgress(world(threshold)).assignments.some(a=>a.plotId===plot));
 }
 assert.equal(cityProgress(world(0)).assignments.length,0,'townhall is not a free fake construction');
 for(let n=1;n<=200;n++)assert.equal(cityProgress(world(n)).assignments.flatMap(a=>a.sourceIds).length,n);
});
