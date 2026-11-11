import test from 'node:test';
import assert from 'node:assert/strict';
import {ERA_ELEMENT_LIMIT,eraElementCount,eraComplete,eraProgress} from './eraProgress.ts';
import {createCompanionWorld,growLivingWorld,parseLivingWorld} from './livingWorld.ts';
import {applyTaskEvent,newTownSnapshot,debugGrowth,reconcileEraGoals,constructionValue,prosperity,type TaskEvent,type RewardGoal} from './townCore.ts';
import {beginGrowthBatch,stepGrowthBatch} from './growthBatch.ts';
import type {World,WorldElement} from './world.ts';

const initial=createCompanionWorld(1200008016,1000);
const task=(sessionId:string,taskId:string,status:TaskEvent['status']='completed',at=2000):TaskEvent=>({version:1,source:'codex',sessionId,taskId,status,at,title:'真实请求'});
function withCount(count:number,base:World=initial):World{
 const elements=[...base.elements],sample=initial.elements.find(e=>e.kind==='dog')!;
 while(elements.filter(e=>e.kind!=='person').length<count)elements.push({...sample,kind:'moss',id:'capacity-fixture-'+elements.length});
 return{...base,elements};
}

test('every material counts once, independently of construction cost, residents and fixed forest',()=>{
 const sample=initial.elements[1],small={...sample,kind:'flowers'} as WorldElement,home={...sample,kind:'shelter'} as WorldElement,landmark={...home,landmark:'council'} as WorldElement;
 const world={...initial,elements:[initial.elements[0],small,home,landmark]};
 assert.ok(world.scenery.length>150);assert.equal(prosperity(world),3);assert.equal(eraElementCount(world),3);assert.equal(eraProgress(world),3/200);
 assert.deepEqual([constructionValue(small),constructionValue(home),constructionValue(landmark)],[1,2,3]);
 for(const n of[12,48,96,100,199,200]){const w=withCount(n);assert.equal(prosperity(w),n);assert.equal(eraProgress(w),n/200);assert.equal(eraComplete(w),n===200);}
});

test('the final two material slots are reserved once across concurrent requests and no third preview is promised',()=>{
 let state=newTownSnapshot(withCount(198),1000);
 for(const session of ['a','b','c'])state=applyTaskEvent(state,task(session,'work','started'));
 assert.ok(state.sessions[0].goal);assert.ok(state.sessions[1].goal);assert.equal(state.sessions[2].goal,undefined);
 assert.notEqual(state.sessions[0].goal!.element.id,state.sessions[1].goal!.element.id);
 state=applyTaskEvent(state,task('a','work','completed',3000));assert.equal(eraElementCount(state.world),199);
 state=applyTaskEvent(state,task('b','work','completed',3001));assert.equal(eraElementCount(state.world),200);assert.ok(state.sessions.every(s=>!s.goal));
 const world=state.world,grants=state.grants.length,history=state.history.length;
 state=applyTaskEvent(state,task('c','work','completed',3002));assert.deepEqual(state.world,world);assert.equal(state.grants.length,grants);assert.equal(state.history.length,history);assert.equal(state.tasks.at(-1)!.status,'completed');
});

test('a grouped founding which cannot fit releases its old reservation and keeps earned credits',()=>{
 const world=withCount(199),settlement=world.settlements.find(s=>s.foundedAt===null)!,home=world.plan!.lots.find(l=>l.element.kind==='shelter'&&l.element.settlementId===settlement.id)!.element;
 const goal:RewardGoal={id:'old-group',action:'found',element:home,label:'旧营地预留',cost:2,settlementId:settlement.id};
 let state=applyTaskEvent(newTownSnapshot(world,1000),task('a','old','started'));
 state.sessions[0].goal=goal;state.sessions[0].balance=1;
 const cleaned=reconcileEraGoals(state);assert.equal(cleaned.sessions[0].goal,undefined);assert.equal(cleaned.sessions[0].balance,1);assert.equal(cleaned.world,state.world);assert.equal(cleaned.tasks,state.tasks);
 state=applyTaskEvent(cleaned,task('a','next','started',3000));assert.equal(state.sessions[0].goal?.action,'add');
 state=applyTaskEvent(state,task('a','next','completed',3001));assert.equal(eraElementCount(state.world),200);assert.equal(state.world.settlements.find(s=>s.id===settlement.id)!.foundedAt,null);assert.ok(state.sessions.every(s=>!s.goal));
});

test('debug ten-event batches stop at the cap without duplicating the last history entry',()=>{
 const state=newTownSnapshot(withCount(199),1000),next=debugGrowth(state,10,'capacity-batch');
 assert.equal(eraElementCount(next.world),ERA_ELEMENT_LIMIT);assert.equal(new Set(next.history.map(c=>c.id)).size,next.history.length);
 assert.ok(next.history.length<=10);assert.equal(debugGrowth(next,10,'after-completion'),next);assert.equal(growLivingWorld(next.world,'after-completion'),next.world);
 assert.equal(beginGrowthBatch(next.world,10,'after-completion'),next.world);
 const queued={...next.world,growthBatch:{id:'previously-queued',total:10 as const,completed:3,startedAt:1}},cancelled=stepGrowthBatch(queued,5000);
 assert.equal(cancelled.growthBatch,undefined);assert.equal(cancelled.elements,queued.elements);assert.equal(cancelled.events,queued.events);
});

test('legacy over-cap saves retain every element and provenance while new construction stops',()=>{
 const world=withCount(205),state=newTownSnapshot(world,1000),before=JSON.stringify(state.world);
 assert.equal(prosperity(world),200);assert.equal(eraProgress(world),1);assert.equal(debugGrowth(state,5,'old-save'),state);assert.equal(growLivingWorld(world,'old-save'),world);
 const next=applyTaskEvent(state,task('after','new'));
 assert.equal(JSON.stringify(next.world),before);assert.equal(next.world.elements.length,world.elements.length);assert.equal(next.grants.length,0);assert.equal(next.history.length,0);assert.equal(next.tasks[0].status,'completed');
});

test('real requests reach exactly 200 with complete placements and never award extra elements after reload',()=>{
 let state=newTownSnapshot(initial,1000),requests=0;
 for(;requests<700&&!eraComplete(state.world);requests++){
  state=applyTaskEvent(state,task('real-cap','request-'+requests,'completed',3000+requests));
  assert.ok(eraElementCount(state.world)<=200);
 }
 assert.equal(eraElementCount(state.world),200,'normal play reaches the complete experience');assert.ok(requests<700);assert.ok(parseLivingWorld(JSON.stringify({version:6,world:state.world})));
 state=JSON.parse(JSON.stringify(state));const before=JSON.stringify(state.world),grants=state.grants.length,history=state.history.length;
 for(let i=0;i<20;i++)state=applyTaskEvent(state,task('later-'+i,'request','completed',10000+i));
 assert.equal(JSON.stringify(state.world),before);assert.equal(state.grants.length,grants);assert.equal(state.history.length,history);assert.ok(state.sessions.every(s=>!s.goal));
 const last=state.tasks.at(-1)!,usage={inputTokens:10,outputTokens:2,totalTokens:12};state=applyTaskEvent(state,{...last,at:20000,usage});
 assert.equal(state.tasks.at(-1)!.usage?.totalTokens,12);assert.equal(JSON.stringify(state.world),before);assert.equal(state.grants.length,grants);
});
