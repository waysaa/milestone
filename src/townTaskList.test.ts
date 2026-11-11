import test from 'node:test';
import assert from 'node:assert/strict';
import {townTaskEntries,matchingTasks,newlyCompletedTasks,completedTaskGroups,completedTaskPage,constructionProgress,type TaskListEntry} from './townTaskList.ts';
import {sessionKey,type TownTask,type TownSnapshot} from './townCore.ts';
import type {ConstructionRecord} from './townHistory.ts';
import type {WorldElement} from './world.ts';
const task=(id:string,status:TownTask['status']='completed',epoch='current'):TownTask=>({key:id,taskId:id,sessionId:'same-chat',source:'codex',version:1,status,epoch,at:Number(id)||100,startedAt:Number(id)||100,credited:status==='completed',title:'任务 '+id});
const snapshot=(tasks:TownTask[],epoch='current')=>({epoch,tasks,sessions:[{id:sessionKey(tasks[0]),balance:1,goal:{id:'next-goal',label:'新建筑'}}]} as TownSnapshot);

test('one conversation retains every request, with only its latest unfinished request showing the reserved goal',()=>{
 const tasks=[...Array.from({length:60},(_,i)=>task(String(i+1))),task('61','interrupted'),task('62','started')],before=JSON.stringify(tasks);
 const entries=townTaskEntries(snapshot(tasks),[]);
 assert.equal(entries.length,61);assert.equal(entries.filter(e=>e.goal).length,1);assert.equal(entries[0].task.key,'62');
 assert.equal(entries.find(e=>e.task.key==='61'),undefined);
 assert.equal(JSON.stringify(tasks),before);
 assert.equal(matchingTasks(entries,'任务 1').length,15,'search includes older completed requests and excludes discarded ones');
});
test('only ongoing and completed rows survive old snapshots, including a discarded latest request',()=>{
 const tasks=[task('1'),task('2','started'),...(['waiting','unknown','failed','interrupted'] as const).map((status,i)=>task(String(i+3),status))];
 const entries=townTaskEntries(snapshot(tasks),[]);
 assert.deepEqual(entries.map(e=>e.task.status),['started','completed']);assert.equal(entries[0].goal?.id,'next-goal');
});
test('every contributing request links to every element from a grouped reward',()=>{
 const tasks=[task('1'),task('2')],records=['营火','新居','开拓者'].map((label,i)=>({id:String(i),label,tasks} as ConstructionRecord));
 const entries=townTaskEntries(snapshot(tasks),records);
 for(const entry of entries)assert.deepEqual(entry.records,records);
 assert.equal(matchingTasks(entries,'新居').length,2);
});
test('a finished request keeps partial building progress visible until the next request starts',()=>{
 const done=task('1'),state=snapshot([done]);
 const completed=townTaskEntries(state,[])[0];
 assert.equal(completed.goal?.id,'next-goal');assert.equal(completed.balance,1);
 const next=townTaskEntries({...state,tasks:[done,task('2','started')]},[]);
 assert.equal(next.find(e=>e.task.key==='1')?.goal,undefined);
 assert.equal(next.find(e=>e.task.key==='2')?.goal?.id,'next-goal');
});
test('completion feedback runs only for newly completed requests, never reload, usage backfill, or reset',()=>{
 const started=snapshot([task('1','started')]),done=snapshot([task('1')]);
 assert.deepEqual(newlyCompletedTasks(undefined,done),[]);
 assert.deepEqual(newlyCompletedTasks(started,done),['1']);
 assert.deepEqual(newlyCompletedTasks(done,{...done,tasks:[{...done.tasks[0],usage:{totalTokens:20,inputTokens:15,outputTokens:5}}]}),[]);
 assert.deepEqual(newlyCompletedTasks(done,snapshot([task('1'),task('2')])),['2'],'a quick request completed between polls still animates');
 assert.deepEqual(newlyCompletedTasks(started,{...done,epoch:'new-world'}),[]);
 const entries=townTaskEntries(snapshot([task('1','completed','old-world'),task('2','started')]),[]);
 assert.equal(entries.length,2,'requests from earlier worlds remain readable');assert.equal(entries.find(e=>e.task.key==='1')?.goal,undefined);
});

const record=(id:string,elementId:string,tasks:TownTask[],at=100):ConstructionRecord=>({id,at,tasks,element:{id:elementId,kind:'shelter'} as WorldElement,label:'同名草棚',action:'built',origin:'task'});
const entry=(task:TownTask,records:ConstructionRecord[]=[]):TaskListEntry=>({task,records,balance:0});
test('several contributing requests share one exact element while every task stays a separate row',()=>{
 const a=task('1'),b=task('2'),r=record('build','hut',[a,b]),entries=[entry(a,[r]),entry(b,[r])],before=JSON.stringify(entries),groups=completedTaskGroups(entries);
 assert.equal(groups.length,1);assert.equal(groups[0].elements.length,1);assert.deepEqual(groups[0].entries.map(e=>e.task.key),['2','1']);assert.equal(groups[0].records.length,1);assert.equal(JSON.stringify(entries),before);
});
test('same names, same types and different world epochs do not merge distinct elements',()=>{
 const a=task('1'),b=task('2'),c=task('3','completed','older');
 const groups=completedTaskGroups([entry(a,[record('a','hut-a',[a])]),entry(b,[record('b','hut-b',[b])]),entry(c,[record('c','hut-a',[c])])]);
 assert.equal(groups.length,3);assert.equal(new Set(groups.map(g=>g.id)).size,3);
});
test('grouped rewards join transitively without repeating any task or element',()=>{
 const a=task('1'),b=task('2'),ra=record('a','hut',[a]),rb=record('b','fire',[a,b]),rc=record('c','pioneer',[b]);
 const [group]=completedTaskGroups([entry(a,[ra,rb]),entry(b,[rb,rc])]);
 assert.equal(group.entries.length,2);assert.equal(group.elements.length,3);assert.equal(group.records.length,3);assert.equal(new Set(group.entries.map(e=>e.task.key)).size,2);
});
test('later improvements reuse the shared element and retain all construction evidence',()=>{
 const a=task('1'),b=task('3'),built=record('built','hut',[a],10),improved={...record('improved','hut',[b],20),action:'improved' as const};
 const [group]=completedTaskGroups([entry(a,[built]),entry(b,[improved])]);assert.equal(group.elements.length,1);assert.equal(group.elements[0].id,'improved');assert.equal(group.records.length,2);
});
test('tasks without a generated element remain separate, and active tasks are excluded',()=>{
 const groups=completedTaskGroups([entry(task('1')),entry(task('2')),entry(task('3','started'))]);assert.equal(groups.length,2);assert.ok(groups.every(g=>!g.elements.length));
});
test('incremental pages include whole shared groups and retain all older tasks',()=>{
 const a=task('10'),b=task('9'),c=task('8'),d=task('7'),e=task('6'),r=record('shared','hut',[a,b,c]);
 const groups=completedTaskGroups([entry(e),entry(c,[r]),entry(a,[r]),entry(b,[r]),entry(d)]),first=completedTaskPage(groups,2);
 assert.equal(first.shown,3);assert.equal(first.remaining,2);assert.equal(first.groups.length,1);
 const next=completedTaskPage(groups,4);assert.equal(next.shown,4);assert.equal(next.remaining,1);assert.equal(completedTaskPage(groups,24).shown,5);
});
test('construction bars have one, two or three segments and only completed credits fill them',()=>{
 for(const cost of [1,2,3] as const){const e={...entry(task('1','started')),goal:{id:'goal',cost} as NonNullable<TaskListEntry['goal']>};assert.deepEqual(constructionProgress(e),{cost,filled:0,remaining:cost});assert.deepEqual(constructionProgress({...e,balance:cost-1}),{cost,filled:cost-1,remaining:1});assert.equal(constructionProgress({...e,balance:99})?.filled,cost);}
 assert.equal(constructionProgress(entry(task('1'))),undefined);
});
