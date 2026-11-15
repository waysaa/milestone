import {elementName,type World,type WorldElement} from './world.ts';
import {residentName,sessionKey,type RewardGrant,type TownSnapshot,type TownTask} from './townCore.ts';
import {taskTitle} from '../runtime/task-title.mjs';
export {taskTitle} from '../runtime/task-title.mjs';

export type ConstructionRecord={
 id:string;eventId?:string;element:WorldElement;label:string;at:number;
 action:'built'|'expanded'|'improved';origin:'task'|'debug'|'legacy'|'initial';tasks:TownTask[];
};

/** Every credit belongs to one session; a grant spends the preceding cost credits. */
export function tasksForGrant(snapshot:TownSnapshot,grant:RewardGrant):TownTask[]{
 // Completed records are appended when credited, then frozen. A delayed terminal
 // verification can carry an older timestamp, so preserve credit order here.
 if(grant.taskKeys){const tasks=new Map(snapshot.tasks.map(t=>[t.key,t]));return grant.taskKeys.flatMap(key=>{const task=tasks.get(key);return task?[task]:[];});}
 const credits=snapshot.tasks.filter(t=>t.credited&&t.epoch===snapshot.epoch&&sessionKey(t)===grant.sessionId);
 const end=credits.findIndex(t=>t.key===grant.taskKey);
 return end<0?[]:credits.slice(Math.max(0,end-grant.goal.cost+1),end+1);
}

/** Include every member of grouped growth, later improvements, and the imported village. */
export function constructionHistory(world:World,snapshot?:TownSnapshot):ConstructionRecord[]{
 const canonical=snapshot?.world??world,elements=new Map(canonical.elements.map(e=>[e.id,e]));
 const grants=new Map(snapshot?.grants.map(g=>[g.eventId,g])??[]),changes=new Set(snapshot?.history?.map(c=>c.id));
 const covered=new Set<string>(),records:ConstructionRecord[]=[];
 for(const event of canonical.events){
  const grant=grants.get(event.id),tasks=grant&&snapshot?tasksForGrant(snapshot,grant):[];
  for(const id of new Set(event.elementIds?.length?event.elementIds:[event.elementId])){
   const element=elements.get(id);if(!element)continue;
   const action=id!==event.elementId?'built':event.kind==='expansion'?'expanded':event.kind==='renewal'?'improved':'built';
   if(action==='built')covered.add(id);
   const name=element.kind==='person'?residentName(element):elementName(element);
   records.push({id:event.id+':'+id,eventId:event.id,element,label:name+(action==='expanded'?' · 补种':action==='improved'?' · 改善':''),at:event.at,action,origin:grant?(grant.debug?'debug':'task'):changes.has(event.id)?'debug':'legacy',tasks});
  }
 }
 for(const element of canonical.elements)if(!covered.has(element.id))records.push({id:'initial:'+element.id,element,label:element.kind==='person'?residentName(element):elementName(element),at:element.createdAt,action:'built',origin:'initial',tasks:[]});
 return records.sort((a,b)=>b.at-a.at);
}

export function matchingHistory(records:ConstructionRecord[],query:string){
 const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return terms.length?records.filter(r=>{const text=[r.label,...r.tasks.map(t=>taskTitle(t.title))].join(' ').toLocaleLowerCase();return terms.every(term=>text.includes(term));}):records;
}
