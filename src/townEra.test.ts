import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompanionWorld} from './livingWorld.ts';
import {advanceTownEra,applyTaskEvent,newTownSnapshot,resetTown,worldEpoch,type TaskEvent} from './townCore.ts';
import {tasksForGrant} from './townHistory.ts';
import {eraElementCount} from './eraProgress.ts';
const initial=createCompanionWorld(1200008016,1000);
const event=(taskId:string,status:TaskEvent['status']='completed',at=2000):TaskEvent=>({version:1,source:'codex',sessionId:'era-test',taskId,status,at,title:'真实根请求'});
// A full town fixture, not an exposed production growth route.
function fullTown(){let state=newTownSnapshot(structuredClone(initial),1000);const dog=state.world.elements.find(e=>e.kind==='dog')!;state.world={...state.world,elements:[...state.world.elements,...Array.from({length:200-eraElementCount(state.world)},(_,i)=>({...dog,id:'fixture-'+i}))]};state.originWorld=structuredClone(state.world);return state;}

test('legacy ancient town must be complete before an independent era can open',()=>{
 const state=newTownSnapshot(initial,1000);delete state.era;
 assert.throws(()=>advanceTownEra(state,state.epoch,3000),/建设完成/);
 assert.equal(state.archives,undefined);
});

test('advancing archives the exact town and is idempotent for the old epoch',()=>{
 const state=fullTown(),before=JSON.stringify(state),next=advanceTownEra(state,state.epoch,3000);
 assert.equal(JSON.stringify(state),before,'the source snapshot is immutable');
 assert.equal(next.era,'medieval');assert.equal(next.world.era,'medieval');assert.notEqual(next.epoch,state.epoch);
 assert.equal(next.archives?.length,1);assert.deepEqual(next.archives![0].world,state.world);assert.deepEqual(next.archives![0].history,state.history);
 assert.ok(eraElementCount(next.world)<200);assert.deepEqual(next.originWorld,next.world);
 assert.equal(advanceTownEra(next,state.epoch,4000),next);assert.throws(()=>advanceTownEra(next,next.epoch,4000),/后续时代/);
 assert.throws(()=>advanceTownEra(state,'stale',3000),/已经更新/);
 const reloaded=JSON.parse(JSON.stringify(next));assert.equal(advanceTownEra(reloaded,state.epoch,4000),reloaded);
});

test('running tasks follow the active era and a late old-epoch completion is credited once',()=>{
 let state=applyTaskEvent(fullTown(),event('running','started',2000));const oldEpoch=state.epoch;
 state=advanceTownEra(state,oldEpoch,3000);const archive=JSON.stringify(state.archives);
 assert.equal(state.tasks[0].epoch,state.epoch);assert.equal(state.tasks[0].originEpoch,oldEpoch);
 state=applyTaskEvent(state,{...event('running','completed',4000),epoch:oldEpoch});
 assert.equal(state.tasks[0].credited,true);assert.equal(state.sessions[0].completed,1);
 assert.equal(JSON.stringify(state.archives),archive,'building in the active era cannot touch the archived town');
 const duplicate=applyTaskEvent(state,event('running','completed',4000));assert.equal(duplicate,state);
});

test('unspent old credits fund new construction with exact cross-era provenance',()=>{
 let state=fullTown();for(let i=0;i<3;i++)state=applyTaskEvent(state,event('saved-'+i,'completed',2000+i));
 assert.equal(state.sessions[0].balance,3);const oldEpoch=state.epoch;state=advanceTownEra(state,oldEpoch,3000);
 assert.equal(state.sessions[0].balance,3);assert.equal(state.grants.length,0,'the transition itself spends no work credit');
 assert.equal(state.sessions[0].creditTaskKeys?.length,3);
 state=applyTaskEvent(state,event('new-work','completed',4000));
 assert.ok(state.grants.length>0);const used=new Set<string>();
 for(const grant of state.grants){const credits=tasksForGrant(state,grant);assert.equal(credits.length,grant.goal.cost);for(const task of credits){assert.ok(!used.has(task.key));used.add(task.key);}}
 assert.ok([...used].some(key=>key.includes('saved-')),'archived-era credit still has real task provenance');
 assert.equal(state.sessions[0].balance+state.grants.reduce((sum,g)=>sum+g.goal.cost,0),4);
 const before=state.sessions[0].completed;state=applyTaskEvent(state,event('saved-0','completed',5000));assert.equal(state.sessions[0].completed,before,'old credited work cannot be credited again');
});

test('reset keeps archived towns and does not recursively copy archive history',()=>{
 const state=advanceTownEra(fullTown(),worldEpoch(initial),3000),archive=state.archives;
 assert.equal(Object.hasOwn(archive![0],'archives'),false);
 const reset=resetTown(state,{...state.world,createdAt:5000},5000);assert.equal(reset.archives,archive);
});
