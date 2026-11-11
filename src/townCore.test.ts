import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,parseLivingWorld} from './livingWorld.ts';
import {LIVING_SEED_BASE} from './terrain.ts';
import {applyTaskEvent,pruneTownTasks,discardUnavailableTask,updateTaskMetadata,applyWorldPatch,debugGrowth,newTownSnapshot,resetTown,constructionValue,residentName,validTaskEvent,type TaskEvent} from './townCore.ts';
import {constructionHistory,matchingHistory,tasksForGrant} from './townHistory.ts';
const initial=createLivingWorld(LIVING_SEED_BASE+8016,1000);
const event=(sessionId:string,taskId:string,status:TaskEvent['status']='completed',at=2000):TaskEvent=>({version:1,source:'codex',sessionId,taskId,status,at,title:'完成一个真实工作请求'});

test('real usage persists in provenance and late enrichment cannot award or replay growth',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','tokens'));
 const world=state.world,grants=state.grants,sessions=state.sessions,usage={inputTokens:1200,outputTokens:300,totalTokens:1500,cachedInputTokens:800};
 state=applyTaskEvent(state,{...event('a','tokens'),usage});
 assert.equal(state.world,world);assert.equal(state.grants,grants);assert.equal(state.sessions,sessions);
 assert.deepEqual(constructionHistory(state.world,JSON.parse(JSON.stringify(state))).find(r=>r.tasks.length)?.tasks[0].usage,usage);
 assert.equal(applyTaskEvent(state,{...event('a','tokens'),usage}),state);
 assert.equal(validTaskEvent({...event('a','bad'),usage:{...usage,totalTokens:-1}}),false);
 assert.equal(validTaskEvent({...event('a','bad'),usage:{...usage,inputTokens:NaN}}),false);
 assert.equal(validTaskEvent({...event('a','bad'),usage:{...usage,cachedInputTokens:2000}}),false);
 assert.equal(validTaskEvent({...event('a','zero'),usage:{inputTokens:0,outputTokens:0,totalTokens:0}}),true);
});

test('recovering a truncated task title only changes metadata, including old-world records',()=>{
 const state=applyTaskEvent(newTownSnapshot(initial,1000),{...event('a','title'),title:'# Files mentioned by the user: /tmp/clipboard.png'}),task=state.tasks[0];
 const corrected=updateTaskMetadata(state,task.key,{title:'优化任务列表',requestText:'优化任务列表\n整行悬停与点击打开详情。'});
 assert.equal(corrected.world,state.world);assert.equal(corrected.grants,state.grants);assert.equal(corrected.history,state.history);assert.equal(corrected.sessions,state.sessions);
 assert.equal(corrected.tasks[0].status,task.status);assert.equal(corrected.tasks[0].credited,task.credited);assert.equal(corrected.tasks[0].at,task.at);
 assert.equal(corrected.tasks[0].requestText,'优化任务列表\n整行悬停与点击打开详情。');
 assert.equal(updateTaskMetadata(corrected,task.key,{title:'优化任务列表'}),corrected);
 const oldWorld={...state,epoch:'later-world'};
 assert.equal(updateTaskMetadata(oldWorld,task.key,{title:'优化任务列表'}).tasks[0].title,'优化任务列表');
});

test('a first completion grants its exact preview and duplicate or late starts cannot grant again',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','1','started'));
 const goal=state.sessions[0].goal!;assert.equal(goal.cost,1);assert.ok(!state.world.elements.some(e=>e.id===goal.element.id));
 state=applyTaskEvent(state,event('a','1'));assert.equal(state.grants.length,1);assert.equal(state.grants[0].goal.id,goal.id);assert.equal(state.world.elements.find(e=>e.id===goal.element.id)?.variant,goal.element.variant);
 assert.equal(applyTaskEvent(state,event('a','1')),state);assert.equal(applyTaskEvent(state,event('a','1','started')),state);
 assert.ok(parseLivingWorld(JSON.stringify({version:6,world:state.world})),'rewarded world remains loadable');
});
test('parallel sessions reserve different parcels and accumulate independently through reload',()=>{
 let state=newTownSnapshot(initial,1000);state=applyTaskEvent(state,event('a','1','started'));state=applyTaskEvent(state,event('b','1','started'));
 const a=state.sessions[0].goal!,b=state.sessions[1].goal!;assert.notEqual(a.element.id,b.element.id);
 state=applyTaskEvent(state,event('a','1'));assert.equal(state.sessions[1].completed,0);assert.equal(state.sessions[1].goal?.id,b.id);
 state=JSON.parse(JSON.stringify(state));state=applyTaskEvent(state,event('b','1'));assert.equal(state.grants[1].goal.id,b.id);
});
test('other task states delete the row and reservation without rewarding or changing the world',()=>{
 for(const status of ['waiting','unknown','failed','interrupted'] as const){
  const started=applyTaskEvent(newTownSnapshot(initial,1000),event('a','1','started')),world=started.world,history=started.history;
  const state=applyTaskEvent(started,event('a','1',status));
  assert.equal(state.tasks.length,0);assert.equal(state.sessions.length,0);assert.equal(state.grants.length,0);assert.equal(state.world,world);assert.equal(state.history,history);
  assert.equal(applyTaskEvent(state,event('a','1',status)),state,'duplicate discarded events are inert');
  const next=applyTaskEvent(state,event('a','2','started'));assert.ok(next.sessions[0].goal);assert.equal(next.sessions[0].balance,0);assert.equal(next.tasks[0].taskId,'2');
  assert.equal(applyTaskEvent(state,{...event('a','old'),at:999}),state);
 }
});
test('discarded tasks release previews but preserve earned building credits and all construction',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','first'));
 for(let i=0;i<40&&state.sessions[0].goal?.cost!==2;i++)state=applyTaskEvent(state,event('a','warm-'+i,'completed',3000+i));
 assert.equal(state.sessions[0].goal?.cost,2);
 state=applyTaskEvent(state,event('a','partial','completed',4000));assert.equal(state.sessions[0].balance,1);
 state=applyTaskEvent(state,event('a','cancelled','started',5000));
 const before=state,started=state.tasks.at(-1)!;
 state=applyTaskEvent(state,event('a','cancelled','interrupted',6000));
 assert.equal(state.sessions[0].goal,undefined);assert.equal(state.sessions[0].balance,1);assert.equal(state.sessions[0].completed,before.sessions[0].completed);
 assert.equal(state.world,before.world);assert.equal(state.grants,before.grants);assert.equal(state.history,before.history);assert.ok(state.tasks.every(t=>t.status==='completed'));
 const legacy={...before,tasks:before.tasks.map(t=>t.key===started.key?{...t,status:'interrupted' as const}:t)};
 const cleaned=pruneTownTasks(legacy);assert.equal(cleaned.sessions[0].goal,undefined);assert.equal(cleaned.sessions[0].balance,1);assert.equal(cleaned.world,legacy.world);assert.equal(pruneTownTasks(cleaned),cleaned);
 state=applyTaskEvent(state,event('a','next','started',7000));assert.ok(state.sessions[0].goal);assert.equal(state.sessions[0].balance,1);
 state=applyTaskEvent(state,event('a','next','completed',8000));assert.ok(state.tasks.every(t=>['started','completed'].includes(t.status)));
 assert.equal(applyTaskEvent(state,event('a','next','interrupted',9000)).tasks.at(-1)?.status,'completed','late interruption cannot remove rewarded provenance');
});
test('removing a request keeps the reservation used by another running request in its conversation',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','1','started'));state=applyTaskEvent(state,event('a','2','started',3000));const goal=state.sessions[0].goal;
 state=applyTaskEvent(state,event('a','2','failed',4000));assert.equal(state.tasks.length,1);assert.equal(state.sessions[0].goal,goal);assert.equal(state.sessions[0].status,'started');
});
test('provider disappearance deletes only unconfirmed rows and preserves completed provenance and the village',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','earned'));
 state=applyTaskEvent(state,event('a','missing','started',3000));const before=state,completed=state.tasks.find(t=>t.taskId==='earned')!,missing=state.tasks.find(t=>t.taskId==='missing')!;
 assert.equal(discardUnavailableTask(state,completed.key),state);assert.equal(discardUnavailableTask(state,'absent'),state);
 state=discardUnavailableTask(state,missing.key);
 assert.deepEqual(state.tasks,[completed]);assert.equal(state.sessions[0].goal,undefined);assert.equal(state.sessions[0].completed,before.sessions[0].completed);assert.equal(state.sessions[0].balance,before.sessions[0].balance);
 assert.equal(state.world,before.world);assert.equal(state.history,before.history);assert.equal(state.grants,before.grants);
});
test('normal buildings require two completions and landmarks require three with stable chosen art',()=>{
 let state=newTownSnapshot(initial,1000),task=0,foundBuilding=false,foundLandmark=false;
 for(let i=0;i<130;i++){
  state=applyTaskEvent(state,event('a',String(++task),'started',2000+task));const goal=state.sessions[0].goal!;
  const grants=state.grants.length,balance=state.sessions[0].balance;
  state=applyTaskEvent(state,event('a',String(task),'completed',2000+task));
  if(goal.cost===2){foundBuilding=true;if(balance===0)assert.equal(state.grants.length,grants);}
  if(goal.cost===3){foundLandmark=true;assert.ok(goal.element.landmark);if(balance<2)assert.equal(state.grants.length,grants);}
  assert.ok(state.world.elements.filter(e=>e.landmark).length<=3);
  if(i%20===0)assert.ok(parseLivingWorld(JSON.stringify({version:6,world:state.world})),'long-lived rewards preserve placement, access and homes');
 }
 assert.ok(foundBuilding);assert.ok(foundLandmark);
});
test('reset isolates old in-flight requests and identities remain deterministic',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','1','started'));const oldEpoch=state.epoch;
 state=resetTown(state,{...initial,createdAt:9000},9000);assert.equal(applyTaskEvent(state,{...event('a','1','completed',10000),epoch:oldEpoch}),state);
 assert.equal(applyTaskEvent(state,event('a','1','completed',10000)),state);
 const person=initial.elements.find(e=>e.kind==='person')!;assert.equal(residentName(person),residentName(structuredClone(person)));assert.ok(residentName(person).length>=1);assert.equal(constructionValue(initial.elements.find(e=>e.kind==='shelter')!),2);
});
test('offline construction history replays in order without replacing current residents or stealing a preview',()=>{
 let state=newTownSnapshot(initial,1000);const origin=JSON.stringify(state.originWorld);
 state=applyTaskEvent(state,event('a','1','started'));const reserved=state.sessions[0].goal!;
 state=debugGrowth(state,5,'manual');assert.ok(!state.world.elements.some(e=>e.id===reserved.element.id));
 for(let i=0;i<12;i++)state=applyTaskEvent(state,event('b',String(i),'completed',3000+i));
 assert.equal(JSON.stringify(state.originWorld),origin,'the imported grown village remains the presentation origin');
 let replay=state.originWorld;for(const change of state.history){const next=applyWorldPatch(replay,change.patch);assert.ok(next.events.length>replay.events.length);replay=next;}
 assert.deepEqual(replay.elements,state.world.elements);assert.deepEqual(replay.paths,state.world.paths);assert.deepEqual(replay.scenery,state.world.scenery);assert.deepEqual(replay.settlements,state.world.settlements);
});
test('history associates every spent credit with its element across sessions and reload',()=>{
 let state=newTownSnapshot(initial,1000);
 for(let i=0;i<40;i++){
  const session=i%2?'a':'b';
  state=applyTaskEvent(state,{...event(session,String(i),'completed',3000+i),title:`${session} · 工作 ${i}`});
  state=applyTaskEvent(state,event(session,'failed-'+i,'failed',3000+i));
 }
 assert.deepEqual([...new Set(state.grants.map(g=>g.goal.cost))].sort(),[1,2,3]);
 const used=new Set<string>();
 for(const grant of state.grants){
  const tasks=tasksForGrant(state,grant);assert.equal(tasks.length,grant.goal.cost);assert.equal(tasks.at(-1)?.key,grant.taskKey);
  for(const task of tasks){assert.equal(task.credited,true);assert.equal(JSON.stringify([task.source,task.sessionId]),grant.sessionId);assert.ok(!used.has(task.key),'a request cannot fund two different constructions');used.add(task.key);}
 }
 assert.deepEqual(constructionHistory(state.world,state),constructionHistory(state.world,JSON.parse(JSON.stringify(state))));
});
test('delayed terminal verification keeps funding in credited order instead of timestamp order',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','first'));
 for(let i=0;i<40&&state.sessions[0].goal?.cost!==2;i++)state=applyTaskEvent(state,event('a','warm-'+i,'completed',3000+i));
 assert.equal(state.sessions[0].goal?.cost,2);assert.equal(state.sessions[0].balance,0);
 state=applyTaskEvent(state,event('a','credited-first','completed',10000));state=applyTaskEvent(state,event('a','verified-later','completed',6000));
 assert.deepEqual(tasksForGrant(state,state.grants.at(-1)!).map(t=>t.taskId),['credited-first','verified-later']);
});
test('history includes every member of grouped construction with the same actual task',()=>{
 let state=applyTaskEvent(newTownSnapshot(initial,1000),event('a','grouped'));
 const grant=state.grants[0],person={...initial.elements.find(e=>e.kind==='person')!,id:'history-new-resident',displayName:'小岚',createdAt:2000};
 state.world.elements.push(person);state.world.events.at(-1)!.elementIds.push(person.id,person.id);grant.elementIds.push(person.id);
 const records=constructionHistory(state.world,state),added=records.filter(r=>r.eventId===grant.eventId);
 assert.equal(added.length,2);assert.equal(added.find(r=>r.element.id===person.id)?.label,'小岚');
 assert.ok(added.every(r=>r.origin==='task'&&r.tasks[0].key===grant.taskKey));
 assert.ok(state.world.elements.every(e=>records.some(r=>r.element.id===e.id)),'no generated element is omitted');
});
test('history keeps initial, imported and debug growth honest about missing task links',()=>{
 const state=debugGrowth(newTownSnapshot(initial,1000),2,'history-debug'),records=constructionHistory(state.world,state);
 assert.ok(records.some(r=>r.origin==='initial'));assert.ok(records.some(r=>r.origin==='debug'));assert.ok(records.every(r=>r.tasks.length===0));
 const imported=constructionHistory(state.world,newTownSnapshot(state.world,5000));assert.ok(imported.some(r=>r.origin==='legacy'));assert.ok(imported.every(r=>r.tasks.length===0));
 const offline=constructionHistory(state.world);assert.ok(state.world.elements.every(e=>offline.some(r=>r.element.id===e.id)));
});
test('improvements retain the original acquisition and never mislabel a new resident as an improvement',()=>{
 const world=structuredClone(initial),home=world.elements.find(e=>e.kind==='shelter')!,person={...world.elements.find(e=>e.kind==='person')!,id:'renewal-resident',createdAt:5000};
 world.elements.push(person);world.events.push({id:'renewal-history',at:5000,elementId:home.id,elementIds:[home.id,person.id],kind:'renewal',settlementId:home.settlementId,focus:home,message:'改善',number:1});
 const before=JSON.stringify(world),records=constructionHistory(world);
 assert.deepEqual(records.filter(r=>r.element.id===home.id).map(r=>r.action),['improved','built']);
 assert.equal(records.find(r=>r.element.id===person.id)?.action,'built');assert.equal(JSON.stringify(world),before);
});
test('history search finds full task text and elements outside the first page',()=>{
 const state=applyTaskEvent(newTownSnapshot(initial,1000),{...event('a','search'),title:'Implement Cargo Transfer'}),records=constructionHistory(state.world,state);
 const hits=matchingHistory(records,'CARGO transfer');assert.ok(hits.length>0);assert.ok(hits.every(r=>r.tasks.some(t=>t.title==='Implement Cargo Transfer')));
 assert.deepEqual(matchingHistory(records,'  '),records);assert.equal(matchingHistory(records,'no-such-element-7391').length,0);
 const oldest=records.at(-1)!;assert.ok(matchingHistory(records,oldest.label).some(r=>r.id===oldest.id));
});
