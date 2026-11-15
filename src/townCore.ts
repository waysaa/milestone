import {definition,type ElementKind} from './catalog.ts';
import {createMedievalWorld} from './medievalWorld.ts';
export {createMedievalWorld} from './medievalWorld.ts';
export {ERA_ELEMENT_LIMIT} from './eraProgress.ts';
import {ERA_ELEMENT_LIMIT,eraComplete,eraElementCount,eraProsperity} from './eraProgress.ts';
import {LANDMARKS,MAX_LANDMARKS} from './landmarks.ts';
import {stallCanGrow,ensureMarkets} from './markets.ts';
import {installPlannedLot} from './plannedWorld.ts';
import {hash} from './random.ts';
import {growLivingWorld} from './livingWorld.ts';
import {ensureVillageLandscape} from './villageLandscape.ts';
export {parseLivingWorld as validateTownWorld} from './livingWorld.ts';
export {validEnvironment,normalizeEnvironment} from './environment.ts';
import {normalizeEnvironment} from './environment.ts';
import {appendElement,elementName,foodCapacity,summaries,POPULATION_LIMITS,type World,type WorldElement} from './world.ts';

/** The provider-independent contract. Only a confirmed terminal request earns credit. */
export type TaskStatus='started'|'waiting'|'completed'|'interrupted'|'failed'|'unknown';
export type TaskUsage={totalTokens:number;inputTokens:number;outputTokens:number;cachedInputTokens?:number;reasoningOutputTokens?:number};
export type TaskEvent={version:1;source:string;sessionId:string;taskId:string;status:TaskStatus;at:number;title?:string;requestText?:string;epoch?:string;debug?:boolean;usage?:TaskUsage};
export type TownTask=TaskEvent&{key:string;epoch:string;credited:boolean;startedAt:number;observedStart?:boolean;originEpoch?:string};
export type RewardGoal={id:string;action:'add'|'expand'|'improve'|'found';element:WorldElement;label:string;cost:1|2|3;settlementId:string};
export type TownSession={id:string;source:string;sessionId:string;title:string;updatedAt:number;completed:number;balance:number;status:TaskStatus;goal?:RewardGoal;debug?:boolean;creditTaskKeys?:string[]};
export type RewardGrant={id:string;sessionId:string;taskKey:string;goal:RewardGoal;at:number;eventId:string;elementIds:string[];debug?:boolean;taskKeys?:string[]};
export type WorldPatch={elements:WorldElement[];paths:World['paths'];bridges:World['bridges'];settlements:World['settlements'];scenery:World['scenery'];removedScenery:string[];events:World['events']};
export type TownChange={id:string;at:number;patch:WorldPatch};
export type TownEra='ancient'|'medieval';
export type TownEraArchive=Omit<TownSnapshot,'archives'>&{era:TownEra;archivedAt:number};
export type TownSnapshot={era?:TownEra;archives?:TownEraArchive[];version:1;revision:number;epoch:string;enabledAt:number;world:World;originWorld:World;history:TownChange[];sessions:TownSession[];tasks:TownTask[];grants:RewardGrant[]};
/** Restore a backdrop erased by the old opening, including replay's origin.
 * Retain the saved construction plan, tasks, credits and construction history. */
export function restoreTownLandscape(snapshot:TownSnapshot):TownSnapshot{
 const restore=(world:World)=>{if(!world)return world;const environment=normalizeEnvironment(world.environment),current=environment===world.environment?world:{...world,environment};return current.plan?.landscape&&!current.scenery.length?ensureVillageLandscape(current):current;};
 const world=restore(snapshot.world),originWorld=restore(snapshot.originWorld);
 return world===snapshot.world&&originWorld===snapshot.originWorld?snapshot:{...snapshot,world,originWorld,revision:snapshot.revision+1};
}
const bridgeKey=(b:World['bridges'][number])=>b.id??`${b.x}:${b.z}:${b.kind}`;
export function worldPatch(before:World,after:World):WorldPatch{
 const changed=<T>(old:T[],next:T[],id:(item:T)=>string)=>{const map=new Map(old.map(v=>[id(v),JSON.stringify(v)]));return next.filter(v=>map.get(id(v))!==JSON.stringify(v));};
 const kept=new Set(after.scenery.map(s=>s.id));
 return{elements:changed(before.elements,after.elements,e=>e.id),paths:changed(before.paths,after.paths,p=>p.id),bridges:changed(before.bridges,after.bridges,bridgeKey),settlements:changed(before.settlements,after.settlements,s=>s.id),scenery:changed(before.scenery,after.scenery,s=>s.id),removedScenery:before.scenery.filter(s=>!kept.has(s.id)).map(s=>s.id),events:after.events.filter(e=>!before.events.some(old=>old.id===e.id))};
}
export function applyWorldPatch(world:World,patch:WorldPatch):World{
 const upsert=<T>(old:T[],changes:T[],id:(item:T)=>string)=>{const map=new Map(old.map(v=>[id(v),v]));for(const item of changes)map.set(id(item),item);return [...map.values()];};
 const removed=new Set(patch.removedScenery);
 return {...world,elements:upsert(world.elements,patch.elements,e=>e.id),paths:upsert(world.paths,patch.paths,p=>p.id),bridges:upsert(world.bridges,patch.bridges,bridgeKey),settlements:upsert(world.settlements,patch.settlements,s=>s.id),scenery:upsert(world.scenery.filter(s=>!removed.has(s.id)),patch.scenery,s=>s.id),events:upsert(world.events,patch.events,e=>e.id)};
}
export function presentTownWorld(snapshot:TownSnapshot,seen:ReadonlySet<string>):World{
 snapshot=restoreTownLandscape(snapshot);
 if(!snapshot.originWorld||!snapshot.history?.some(c=>!seen.has(c.id)))return snapshot.world.plan?.landscape&&!snapshot.world.scenery.length?ensureVillageLandscape(snapshot.world):snapshot.world;
 let world=snapshot.originWorld;for(const change of snapshot.history)if(seen.has(change.id))world=applyWorldPatch(world,change.patch);
 world={...world,environment:snapshot.world.environment};return world.plan?.landscape&&!world.scenery.length?ensureVillageLandscape(world):world;
}
export const worldEpoch=(world:World)=>`${world.id}:${world.seed}:${world.createdAt}`;
export const taskKey=(event:Pick<TaskEvent,'source'|'sessionId'|'taskId'>)=>JSON.stringify([event.source,event.sessionId,event.taskId]);
export const sessionKey=(event:Pick<TaskEvent,'source'|'sessionId'>)=>JSON.stringify([event.source,event.sessionId]);
export const listedTaskStatus=(status:TaskStatus)=>status==='started'||status==='completed';
/** Discard unfinished rows and their reservations, retaining earned credits and construction. */
function removeTaskRecords(snapshot:TownSnapshot,keys:ReadonlySet<string>):TownSnapshot{
 const removed=snapshot.tasks.filter(t=>keys.has(t.key));if(!removed.length)return snapshot;
 const tasks=snapshot.tasks.filter(t=>!keys.has(t.key)),affected=new Set(removed.filter(t=>t.epoch===snapshot.epoch).map(sessionKey));
 const sessions=snapshot.sessions.flatMap(session=>{
  if(!affected.has(session.id))return [session];
  const remaining=tasks.filter(t=>t.epoch===snapshot.epoch&&sessionKey(t)===session.id),running=remaining.some(t=>t.status==='started');
  if(!remaining.length&&!session.completed&&!session.balance)return [];
  return [{...session,status:running?'started' as const:'completed' as const,goal:running?session.goal:undefined}];
 });
 return {...snapshot,revision:snapshot.revision+1,tasks,sessions};
}
/** Upgrade saved task lists without replaying rewards or changing the village. */
export function pruneTownTasks(snapshot:TownSnapshot):TownSnapshot{
 return removeTaskRecords(snapshot,new Set(snapshot.tasks.filter(t=>!listedTaskStatus(t.status)).map(t=>t.key)));
}
/** A missing provider request cannot revoke earned construction or its provenance. */
export function discardUnavailableTask(snapshot:TownSnapshot,key:string):TownSnapshot{
 const task=snapshot.tasks.find(t=>t.key===key);
 return !task||task.credited||task.status==='completed'?snapshot:removeTaskRecords(snapshot,new Set([key]));
}
export function validTaskUsage(value:unknown):value is TaskUsage{
 const u=value as TaskUsage;
 return !!u&&['totalTokens','inputTokens','outputTokens'].every(k=>Number.isSafeInteger(u[k as keyof TaskUsage])&&u[k as keyof TaskUsage]!>=0)&&['cachedInputTokens','reasoningOutputTokens'].every(k=>u[k as keyof TaskUsage]===undefined||Number.isSafeInteger(u[k as keyof TaskUsage])&&u[k as keyof TaskUsage]!>=0)&&u.totalTokens===u.inputTokens+u.outputTokens&&(u.cachedInputTokens??0)<=u.inputTokens&&(u.reasoningOutputTokens??0)<=u.outputTokens;
}
export function validTaskEvent(value:unknown):value is TaskEvent{
 const e=value as TaskEvent;return !!e&&e.version===1&&['source','sessionId','taskId'].every(k=>typeof e[k as keyof TaskEvent]==='string'&&(e[k as keyof TaskEvent] as string).length>0&&(e[k as keyof TaskEvent] as string).length<=256)&&['started','waiting','completed','interrupted','failed','unknown'].includes(e.status)&&Number.isFinite(e.at)&&e.at>=0&&(e.title===undefined||typeof e.title==='string'&&e.title.length<=160)&&(e.requestText===undefined||typeof e.requestText==='string'&&e.requestText.length<=65536)&&(e.usage===undefined||validTaskUsage(e.usage));
}
export function constructionValue(e:WorldElement):1|2|3{return e.landmark?3:['home','building'].includes(definition(e.kind).group)||definition(e.kind).covered?2:1;}
export const prosperity=eraProsperity;
const withNames=(world:World):World=>({...world,elements:world.elements.map(e=>e.kind==='person'&&!e.displayName?{...e,displayName:residentName(e)}:e)});
export function newTownSnapshot(world:World,at=Date.now()):TownSnapshot{world=withNames(world);return{era:world.era??'ancient',version:1,revision:0,epoch:worldEpoch(world),enabledAt:at,world,originWorld:structuredClone(world),history:[],sessions:[],tasks:[],grants:[]};}
const FOUNDING_KINDS:ElementKind[]=['shelter','fire','vegetables','millet','waterSteps'];
type GoalConstruction=Pick<RewardGoal,'action'|'element'|'settlementId'>;
function goalElementIds(world:World,goal:GoalConstruction):string[]{
 if(goal.action!=='found')return[goal.element.id];
 const ids=new Set<string>(),present=new Set(world.elements.map(e=>e.id));
 const include=(id:string)=>{if(present.has(id)||ids.has(id))return;ids.add(id);const lot=world.plan?.lots.find(l=>l.element.id===id);for(const dependency of lot?.structures??[])include(dependency);};
 for(const kind of FOUNDING_KINDS){const lot=world.plan?.lots.find(l=>l.element.settlementId===goal.settlementId&&l.element.kind===kind);if(lot)include(lot.element.id);}
 return[...ids];
}
function goalSlots(world:World,goal:GoalConstruction){
 if(goal.action!=='add'&&goal.action!=='found')return 0;
 const present=new Set(world.elements.map(e=>e.id));return goalElementIds(world,goal).filter(id=>!present.has(id)).length;
}
const reservedIds=(state:TownSnapshot)=>new Set(state.sessions.flatMap(s=>s.goal?goalElementIds(state.world,s.goal):[]));
/** Release only unbuilt reservations; saved elements, earned credits and task provenance stay intact. */
export function reconcileEraGoals(snapshot:TownSnapshot):TownSnapshot{
 let remaining=ERA_ELEMENT_LIMIT-eraElementCount(snapshot.world),changed=false;const reserved=new Set<string>(),present=new Set(snapshot.world.elements.map(e=>e.id));
 const sessions=snapshot.sessions.map(session=>{
  const goal=session.goal;if(!goal)return session;
  const ids=goalElementIds(snapshot.world,goal),slots=goalSlots(snapshot.world,goal),unavailable=goal.action==='add'&&present.has(goal.element.id)||goal.action==='found'&&snapshot.world.settlements.find(s=>s.id===goal.settlementId)?.foundedAt!==null;
  if(eraComplete(snapshot.world)||unavailable||slots>remaining||ids.some(id=>reserved.has(id))){changed=true;return{...session,goal:undefined};}
  remaining-=slots;for(const id of ids)reserved.add(id);return session;
 });
 return changed?{...snapshot,sessions,revision:snapshot.revision+1}:snapshot;
}
function chooseGoal(state:TownSnapshot,session:TownSession):RewardGoal|undefined{
 if(eraComplete(state.world))return;
 const available=ERA_ELEMENT_LIMIT-eraElementCount(state.world)-state.sessions.reduce((n,s)=>n+(s.goal?goalSlots(state.world,s.goal):0),0);if(available<=0)return;
 const w=state.world,reserved=reservedIds(state),present=new Set(w.elements.map(e=>e.id)),active=w.settlements.filter(s=>s.foundedAt!==null),count=w.events.length,landmarks=w.elements.filter(e=>e.landmark).length+state.sessions.filter(s=>s.goal?.element.landmark).length;
 const eligible=(e:WorldElement)=>!reserved.has(e.id)&&active.some(s=>s.id===e.settlementId)&&stallCanGrow(w,e.kind,e.settlementId)&&(definition(e.kind).unlockAt??0)<=count+1&&!(definition(e.kind).requires??[]).some(k=>!w.elements.some(v=>v.settlementId===e.settlementId&&v.kind===k))&&(!e.parentId||present.has(e.parentId))&&(!e.landmark||landmarks<MAX_LANDMARKS&&count+1>=LANDMARKS[e.landmark].at);
 const lots=(w.plan?.lots??[]).filter(l=>!present.has(l.element.id)&&eligible(l.element)&&(l.structures??[]).every(id=>w.bridges.some(b=>b.id===id)));
 const score=(e:WorldElement)=>{
  const st=summaries(w,e.settlementId),s=w.settlements.find(s=>s.id===e.settlementId)!;
  const urban=w.era==='medieval'?(e.medievalStyle?180+(w.elements.some(v=>v.medievalStyle===e.medievalStyle)?0:260):['plant','natural'].includes(definition(e.kind).group)?-140:0):0;
  return urban+(w.era!=='medieval'&&session.completed===0&&constructionValue(e)===1?1000:0)+(e.landmark?1800:0)+(e.kind==='shelter'&&st.beds-st.people<3&&st.people<POPULATION_LIMITS[s.role]?800:0)+((definition(e.kind).food??0)>0&&foodCapacity(w,e.settlementId)<st.people+3?600:0)+(!w.elements.some(v=>v.kind===e.kind)?200:0)+hash(session.id+':'+session.completed+':'+e.id)%71;
 };
 lots.sort((a,b)=>score(b.element)-score(a.element));
 let action:RewardGoal['action']='add',element=lots[0]?.element;
 const next=w.settlements.find(s=>s.foundedAt===null),threshold=next?[24,56,96,144][next.order-1]:Infinity;
 if(next&&count+1>=threshold&&!state.sessions.some(s=>s.goal?.action==='found')){const home=w.plan?.lots.find(l=>l.element.settlementId===next.id&&l.element.kind==='shelter');if(home){const founding={action:'found' as const,element:home.element,settlementId:next.id};if(goalSlots(w,founding)<=available&&goalElementIds(w,founding).every(id=>!reserved.has(id))){action='found';element=home.element;}}}
 if(!element){
  const candidates=w.elements.filter(e=>e.kind!=='person'&&!['cargoCanoe','canoeLanding','logBridge','steppingStones','wetlandWalk'].includes(e.kind)&&!reserved.has(e.id)&&(e.cultivation&&e.cultivation.level<e.cultivation.maximum||(e.improvement??0)<4));
  candidates.sort((a,b)=>score(b)-score(a));element=candidates[0];if(!element)return;
  action=element.cultivation&&element.cultivation.level<element.cultivation.maximum?'expand':'improve';
 }
 const label=action==='found'?`${w.settlements.find(s=>s.id===element.settlementId)!.name} · ${w.era==='medieval'?'新街区':'新营地'}`:elementName(element)+(action==='expand'?' · 补种':action==='improve'?' · 改善':'');
 return{id:`goal-${hash(state.epoch+session.id+session.completed+element.id+action)}`,action,element:structuredClone(element),label,cost:action==='found'?2:constructionValue(element),settlementId:element.settlementId};
}
function installGoal(world:World,goal:RewardGoal,at:number,eventId:string):World{
 let w=world,ids:string[]=[];const e=goal.element;
 if(goal.action==='add'){
  const lot=w.plan?.lots.find(l=>l.element.id===e.id);if(!lot)throw Error('建设地块已不可用');
  w=installPlannedLot(w,{...lot,element:structuredClone(e)},at);if(!w.elements.some(v=>v.id===e.id))throw Error('建设通路尚未就绪');ids=[e.id];
 }else if(goal.action==='found'){
  const settlement=w.settlements.find(s=>s.id===goal.settlementId)!;
  w={...w,settlements:w.settlements.map(s=>s.id===settlement.id?{...s,foundedAt:at}:s),paths:[...w.paths,...(w.plan?.roads??[]).filter(p=>p.id==='hub-'+settlement.id&&!w.paths.some(v=>v.id===p.id))]};
  for(const kind of FOUNDING_KINDS){const lot=w.plan?.lots.find(l=>l.element.settlementId===settlement.id&&l.element.kind===kind);if(lot)w=installPlannedLot(w,lot,at,true);}
  for(let i=0;i<3;i++)w=appendElement(w,settlement,'person',`pioneer-${eventId}-${i}`,at);
  ids=w.elements.filter(v=>!world.elements.some(old=>old.id===v.id)).map(v=>v.id);
 }else{
  const current=w.elements.find(v=>v.id===e.id);if(!current)throw Error('改善对象已不可用');
  const changed=goal.action==='expand'&&current.cultivation?{...current,cultivation:{...current.cultivation,level:current.cultivation.level+1},boundary:current.cultivation.outline.map(p=>({x:p.x*(.4+.15*(current.cultivation!.level+1)),z:p.z*(.4+.15*(current.cultivation!.level+1))}))}:{...current,improvement:(current.improvement??0)+1};
  w={...w,elements:w.elements.map(v=>v.id===e.id?changed:v)};ids=[e.id];
 }
 // Population remains supported by real homes, food and the existing nine-event cadence.
 if(goal.action!=='found'&&(world.events.length+1)%9===0){
  const s=w.settlements.find(s=>{const st=summaries(w,s.id);return s.foundedAt!==null&&st.people<st.beds&&st.people<foodCapacity(w,s.id)&&st.people<POPULATION_LIMITS[s.role]&&summaries(w).people<POPULATION_LIMITS.world;});
  if(s){const id=`resident-${eventId}`;w=appendElement(w,s,'person',id,at);ids.push(id);}
 }
 const primary=w.elements.find(v=>v.id===e.id)??w.elements.find(v=>v.id===ids[0])!;
 return withNames(ensureMarkets({...w,events:[...w.events,{id:eventId,at,elementId:primary.id,elementIds:ids,kind:goal.action==='found'?'founding':goal.action==='expand'?'expansion':goal.action==='improve'?'renewal':'element',settlementId:goal.settlementId,focus:{x:primary.x,z:primary.z},message:goal.label+(goal.action==='add'?(w.era==='medieval'?'在城镇里建成了':'在部落里建成了'):'完成了'),number:w.events.length+1}]}));
}
/** Text and usage corrections never change status, credits, grants or the world. */
export function updateTaskMetadata(snapshot:TownSnapshot,key:string,metadata:Pick<TaskEvent,'title'|'requestText'|'usage'>):TownSnapshot{
 const task=snapshot.tasks.find(t=>t.key===key);if(!task)return snapshot;
 const updates=Object.fromEntries(Object.entries(metadata).filter(([,v])=>v!==undefined));
 const next={...task,...updates};if(!validTaskEvent(next)||JSON.stringify(next)===JSON.stringify(task))return snapshot;
 return {...snapshot,revision:snapshot.revision+1,tasks:snapshot.tasks.map(t=>t.key===key?next:t)};
}
export function applyTaskEvent(snapshot:TownSnapshot,event:TaskEvent):TownSnapshot{
 if(!validTaskEvent(event))throw Error('无效任务事件');
 snapshot=reconcileEraGoals(snapshot);
 const key=taskKey(event),old=snapshot.tasks.find(t=>t.key===key);
 if(event.at<snapshot.enabledAt||event.epoch&&event.epoch!==snapshot.epoch&&!(old?.originEpoch===event.epoch&&old.epoch===snapshot.epoch&&!old.credited)||old&&(old.epoch!==snapshot.epoch||event.at<old.at))return snapshot;
 // Late metadata must never spend credits or replay construction.
 if(old?.credited){
  return updateTaskMetadata(snapshot,key,{usage:event.usage,title:event.title,requestText:event.requestText});
 }
 if(!listedTaskStatus(event.status))return removeTaskRecords(snapshot,new Set([key]));
 const state={...structuredClone({...snapshot,archives:undefined}),...(snapshot.archives?{archives:snapshot.archives}:{})},id=sessionKey(event);let session=state.sessions.find(s=>s.id===id);
 if(!session){session={id,source:event.source,sessionId:event.sessionId,title:event.title??'新的工作',updatedAt:event.at,completed:0,balance:0,status:event.status,debug:event.debug};state.sessions.push(session);}
 const task:TownTask={...old,...event,key,epoch:old?.epoch??state.epoch,credited:false,startedAt:old?.startedAt??event.at,observedStart:old?.observedStart||event.status==='started'};
 state.tasks=state.tasks.filter(t=>t.key!==key).concat(task);session.title=event.title??session.title;session.updatedAt=Math.max(session.updatedAt,event.at);session.status=event.status;
 if(!session.goal)session.goal=chooseGoal(state,session);
 if(event.status==='completed'){
  const credits=session.creditTaskKeys??(session.balance?snapshot.tasks.filter(t=>t.credited&&t.epoch===snapshot.epoch&&sessionKey(t)===id).slice(-session.balance).map(t=>t.key):[]);
  session.creditTaskKeys=[...credits,key];task.credited=true;session.completed++;session.balance++;
  while(session.goal&&session.balance>=session.goal.cost){
   const goal=session.goal,eventId=`reward-${hash(key+goal.id)}`;
   const previous=state.world,built=installGoal(state.world,goal,event.at,eventId);if(eraElementCount(built)>ERA_ELEMENT_LIMIT){session.goal=undefined;break;}state.world=built;session.balance-=goal.cost;const taskKeys=session.creditTaskKeys.splice(0,goal.cost);
   (state.history??=[]).push({id:eventId,at:event.at,patch:worldPatch(previous,state.world)});
   state.grants.push({id:eventId,sessionId:id,taskKey:key,goal,at:event.at,eventId,elementIds:state.world.events.at(-1)!.elementIds,debug:event.debug,taskKeys});
   session.goal=undefined;session.goal=chooseGoal(state,session);
  }
 }
 state.revision++;return reconcileEraGoals(state);
}
/** Enter a new era without destroying the completed town or spending any credit.
 * The source epoch makes retries safe and rejects a second transition from a stale view.
 * Running requests move with the active town; their original epoch remains traceable. */
export function advanceTownEra(snapshot:TownSnapshot,sourceEpoch:string,at=Date.now(),preparedWorld?:World):TownSnapshot{
 if(sourceEpoch!==snapshot.epoch){
  if(snapshot.archives?.some(a=>a.epoch===sourceEpoch)&&snapshot.era==='medieval')return snapshot;
  throw Error('时代已经更新，请重新查看小镇');
 }
 if((snapshot.era??snapshot.world.era??'ancient')!=='ancient')throw Error('后续时代尚未开放');
 if(!eraComplete(snapshot.world))throw Error('远古时代建设完成后才能建立中世纪新城');
 if(!Number.isFinite(at)||at<snapshot.world.createdAt)throw Error('时代时间无效');
 const {archives:previousArchives,...current}=snapshot;
 const archive:TownEraArchive={...structuredClone(current),era:'ancient',archivedAt:at};
 const world=withNames(preparedWorld??createMedievalWorld(snapshot.world,at));
 if(world.era!=='medieval'||worldEpoch(world)===snapshot.epoch||eraComplete(world))throw Error('中世纪新城尚未准备好');
 const epoch=worldEpoch(world);
 const sessions=snapshot.sessions.map(session=>({...session,goal:undefined,creditTaskKeys:session.creditTaskKeys??(session.balance?snapshot.tasks.filter(t=>t.credited&&t.epoch===snapshot.epoch&&sessionKey(t)===session.id).slice(-session.balance).map(t=>t.key):[])}));
 const tasks=snapshot.tasks.map(task=>task.epoch===snapshot.epoch&&!task.credited&&task.status==='started'?{...task,epoch,originEpoch:task.originEpoch??task.epoch}:task);
 return {...snapshot,era:'medieval',world,originWorld:structuredClone(world),epoch,revision:snapshot.revision+1,history:[],grants:[],sessions,tasks,archives:[...(previousArchives??[]),archive]};
}
export function resetTown(snapshot:TownSnapshot,world:World,at=Date.now()):TownSnapshot{return{...newTownSnapshot(world,at),revision:snapshot.revision+1,tasks:snapshot.tasks,...(snapshot.archives?{archives:snapshot.archives}:{})};}
export function debugGrowTown(snapshot:TownSnapshot,id:string):World{
 if(eraComplete(snapshot.world))return snapshot.world;
 const reserved=reservedIds(snapshot),before=new Map(snapshot.world.elements.map(e=>[e.id,JSON.stringify(e)]));
 for(let i=0;i<24;i++){const next=growLivingWorld(snapshot.world,`${id}:${i}`);if([...reserved].every(id=>JSON.stringify(next.elements.find(e=>e.id===id))===before.get(id)))return next;}
 throw Error('当前建设目标已预留位置，暂时没有其他合适的生长。');
}
export function debugGrowth(snapshot:TownSnapshot,count:number,id:string):TownSnapshot{
 snapshot=reconcileEraGoals(snapshot);if(eraComplete(snapshot.world))return snapshot;
 const next={...snapshot,history:[...(snapshot.history??[])],revision:snapshot.revision+1};
 for(let i=0;i<count&&!eraComplete(next.world);i++){const grown=debugGrowTown(next,`${id}:${i}`);if(grown===next.world)break;const world=withNames(grown),event=world.events.at(-1)!;next.history.push({id:event.id,at:event.at,patch:worldPatch(next.world,world)});next.world=world;}
 return reconcileEraGoals(next);
}
export function residentName(e:WorldElement){if(e.displayName)return e.displayName;const first=['阿','小','','山','木','溪','禾','青'],last=['禾','苇','石','岚','叶','生','陶','芦','川','满','杉','葵','羽','宁','秋','朵'];const n=hash(e.id+':'+e.variant);return first[n%first.length]+last[Math.floor(n/first.length)%last.length];}
