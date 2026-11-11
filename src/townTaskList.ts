import {listedTaskStatus,sessionKey,type RewardGoal,type TownSnapshot,type TownTask} from './townCore.ts';
import {taskTitle,type ConstructionRecord} from './townHistory.ts';

export type TaskListEntry={task:TownTask;goal?:RewardGoal;balance:number;records:ConstructionRecord[]};
export type CompletedTaskGroup={id:string;entries:TaskListEntry[];elements:ConstructionRecord[];records:ConstructionRecord[]};

/** Connected requests share one set of exact elements, including grouped rewards. */
export function completedTaskGroups(entries:TaskListEntry[]):CompletedTaskGroup[]{
 const ordered=entries.filter(e=>e.task.status==='completed').sort((a,b)=>b.task.at-a.task.at),parents=ordered.map((_,i)=>i),owners=new Map<string,number>();
 const root=(i:number):number=>parents[i]===i?i:(parents[i]=root(parents[i]));
 for(const [i,entry]of ordered.entries())for(const record of entry.records){const key=entry.task.epoch+':'+record.element.id,previous=owners.get(key);if(previous!==undefined)parents[root(i)]=root(previous);else owners.set(key,i);}
 const groups=new Map<number,TaskListEntry[]>();for(const [i,entry]of ordered.entries()){const key=root(i);groups.set(key,[...(groups.get(key)??[]),entry]);}
 return [...groups.values()].map(group=>{
  const records=[...new Map(group.flatMap(e=>e.records).map(r=>[r.id,r])).values()].sort((a,b)=>b.at-a.at),elements=[...new Map([...records].reverse().map(r=>[r.element.id,r])).values()];
  return{id:group[0].task.epoch+':'+(elements.map(r=>r.element.id).sort().join('|')||group[0].task.key),entries:group,elements,records};
 }).sort((a,b)=>b.entries[0].task.at-a.entries[0].task.at);
}

/** A display page never cuts a shared element away from its contributing rows. */
export function completedTaskPage(groups:CompletedTaskGroup[],budget:number){
 const visible:CompletedTaskGroup[]=[];let shown=0;
 for(const group of groups){if(shown>=budget)break;visible.push(group);shown+=group.entries.length;}
 return{groups:visible,shown,remaining:groups.reduce((n,g)=>n+g.entries.length,0)-shown};
}
export function constructionProgress(entry:TaskListEntry){
 if(!entry.goal)return;
 const cost=entry.goal.cost,filled=Math.max(0,Math.min(cost,Math.floor(entry.balance)));
 return{cost,filled,remaining:cost-filled};
}
/** A row is a root request, even when several requests share one conversation. */
export function townTaskEntries(snapshot:TownSnapshot|undefined,records:ConstructionRecord[]):TaskListEntry[]{
 if(!snapshot)return [];
 const byTask=new Map<string,ConstructionRecord[]>(),sessions=new Map(snapshot.sessions.map(s=>[s.id,s])),latest=new Map<string,TownTask>();
 for(const record of records)for(const task of record.tasks)byTask.set(task.key,[...(byTask.get(task.key)??[]),record]);
 const tasks=snapshot.tasks.filter(t=>listedTaskStatus(t.status));
 for(const task of tasks){const id=sessionKey(task),previous=latest.get(id);if(!previous||task.startedAt>=previous.startedAt)latest.set(id,task);}
 return tasks.map(task=>{const session=sessions.get(sessionKey(task));return {task,goal:task.epoch===snapshot.epoch&&(task.status!=='completed'||(session?.balance??0)>0)&&latest.get(sessionKey(task))===task?session?.goal:undefined,balance:session?.balance??0,records:byTask.get(task.key)??[]};}).sort((a,b)=>b.task.at-a.task.at);
}
export function matchingTasks(entries:TaskListEntry[],query:string){
 const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return entries.filter(({task,goal,records})=>{const text=[taskTitle(task.title),goal?.label,...records.map(r=>r.label)].join(' ').toLocaleLowerCase();return terms.every(term=>text.includes(term));});
}
/** Initial load and metadata backfills never replay a completion animation. */
export function newlyCompletedTasks(previous:TownSnapshot|undefined,next:TownSnapshot){
 if(!previous||previous.epoch!==next.epoch)return [];
 const completed=new Set(previous.tasks.filter(t=>t.status==='completed').map(t=>t.key));
 return next.tasks.filter(t=>t.epoch===next.epoch&&t.status==='completed'&&!completed.has(t.key)).map(t=>t.key);
}
