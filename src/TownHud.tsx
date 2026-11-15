import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {TownIcon as PixelMark,type TownIconKind} from './TownIcons';
export {TownIcon as PixelMark} from './TownIcons';
import {prosperity,residentName,type TownSnapshot,type TownTask,type RewardGoal} from './townCore';
import {ERA_ELEMENT_LIMIT,ERA_COMPLETE_TITLE,ERA_COMPLETE_MESSAGE} from './eraProgress';
import {environmentAt,SEASONS,WEATHER_NAMES} from './environment';
import {loadPixelAssets} from './pixelAssets';
import {rewardSprite} from './elementSprite';
import type {TownConnection} from './townClient';
import {townTaskEntries,completedTaskGroups,completedTaskPage,constructionProgress,newlyCompletedTasks,type TaskListEntry,type CompletedTaskGroup} from './townTaskList';
import {elementName,type World,type WorldElement} from './world';
import {taskTitle,type ConstructionRecord} from './townHistory';
import {townEraName} from './townEraView';

export const obtainedTime=(at:number)=>new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(at);
export function TownInfo({saved,world,focusId,era,archived=false}:{saved:boolean;world:World;focusId:string;era?:string;archived?:boolean}){
 const env=environmentAt(world.environment,world.seed),settlement=world.settlements.find(s=>s.id===focusId)??world.settlements[0],value=prosperity(world),progress=value/ERA_ELEMENT_LIMIT;
 const minutes=Math.floor(env.hour*60),time=`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
 const weatherIcon:TownIconKind=env.weather,city=(era??world.era)==='medieval';
 return <><aside className="town-world-info town-hud-surface" aria-label="聚落信息">
  <span className="town-era-tag" aria-label="当前时代"><PixelMark kind="era"/>{townEraName(era??world.era)}{archived&&<small>纪念</small>}</span>
  <h1><PixelMark kind="home"/>{settlement.name}</h1>
  {!city&&<><span className="town-hud-item"><PixelMark kind={(['spring','summer','autumn','winter'] as const)[env.season]}/>{SEASONS[env.season]}季</span>
  <span className="town-hud-item" aria-label={'当前天气：'+WEATHER_NAMES[env.weather]}><PixelMark kind={weatherIcon}/>{WEATHER_NAMES[env.weather]}</span>
  <time className="town-hud-item"><PixelMark kind="clock"/>{time}</time></>}{city&&<span className="town-hud-item">白昼画卷</span>}
  <div className="town-prosperity"><PixelMark kind="sparkle"/><span>繁荣</span><div role="progressbar" aria-label="繁荣度" aria-valuemin={0} aria-valuemax={ERA_ELEMENT_LIMIT} aria-valuenow={value} aria-valuetext={`${value} / ${ERA_ELEMENT_LIMIT}`}><i style={{width:`${progress*100}%`}}/></div></div>
 </aside>{!saved&&<p className="town-save-warning" role="status">进度尚未保存</p>}</>;

}
/** View selection is local only; the active server era keeps collecting real work. */
export function TownEraJourney({snapshot,archiveEpoch,connected,temporary,onSelect,onAdvance}:{snapshot?:TownSnapshot;archiveEpoch?:string;connected:boolean;temporary:boolean;onSelect:(epoch?:string)=>void;onAdvance:()=>void}){
 const archives=snapshot?.archives??[],activeEra=snapshot?.era??snapshot?.world.era??'ancient',ready=!!snapshot&&activeEra==='ancient'&&prosperity(snapshot.world)>=ERA_ELEMENT_LIMIT;
 if(!archives.length&&!ready)return null;
 return <nav className="town-era-journey town-hud-surface" aria-label="时代历程">
  <div className="town-era-journey-tabs" role="group" aria-label="查看时代">
   {archives.map(archive=><button key={archive.epoch} aria-pressed={archiveEpoch===archive.epoch} onClick={()=>onSelect(archive.epoch)}><PixelMark kind="clock"/>{townEraName(archive.era)}<small>纪念</small></button>)}
   <button aria-pressed={!archiveEpoch} onClick={()=>onSelect()}><PixelMark kind="era"/>{townEraName(activeEra)}<small>建设中</small></button>
  </div>
  {archiveEpoch?<p className="town-era-journey-note">旧城只读 · 新任务仍记录在当前时代<button onClick={()=>onSelect()}>返回建设<PixelMark kind="chevron"/></button></p>:ready&&!temporary?<button className="town-era-advance" disabled={!connected} onClick={onAdvance}><PixelMark kind="sparkle"/><span>中世纪已解锁<small>{connected?'建立新城，保留远古部落':'连接本机后即可建立新城'}</small></span><PixelMark kind="chevron"/></button>:null}
 </nav>;
}
function ElementThumb({element}:{element:WorldElement}){
 if(element.era==='medieval')return <span className="town-reward-art city-record-symbol" aria-hidden="true"><PixelMark kind={element.kind==='person'?'home':'build'}/></span>;
 return <AncientElementThumb element={element}/>;
}
function AncientElementThumb({element}:{element:WorldElement}){
 const ref=useRef<HTMLCanvasElement>(null),[ready,setReady]=useState(false);
 useEffect(()=>{let cancelled=false;setReady(false);void loadPixelAssets().then(assets=>rewardSprite(element,assets)).then(frame=>{
  if(cancelled||!ref.current||!frame)return;
  // Fit the visible subject, rather than the atlas frame's transparent padding.
  // Small plants and animals get the same readable preview space as buildings.
  const source=document.createElement('canvas');source.width=frame.w;source.height=frame.h;
  const sourceContext=source.getContext('2d',{willReadFrequently:true})!;
  sourceContext.drawImage(frame.image,frame.x,frame.y,frame.w,frame.h,0,0,frame.w,frame.h);
  const pixels=sourceContext.getImageData(0,0,source.width,source.height).data;
  let left=source.width,top=source.height,right=-1,bottom=-1;
  for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++)if(pixels[(y*source.width+x)*4+3]>8){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
  if(right<left)return;
  left=Math.max(0,left-1);top=Math.max(0,top-1);right=Math.min(source.width-1,right+1);bottom=Math.min(source.height-1,bottom+1);
  const c=ref.current,ctx=c.getContext('2d')!,w=right-left+1,h=bottom-top+1,scale=Math.min((c.width-12)/w,(c.height-12)/h),width=w*scale,height=h*scale;
  ctx.clearRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=false;
  ctx.drawImage(source,left,top,w,h,(c.width-width)/2,(c.height-height)/2,width,height);setReady(true);
 }).catch(()=>{});return()=>{cancelled=true;};},[element.id,element.kind,element.variant,element.model,element.homeStyle,element.archetypeId,element.landmarkDesign]);
 return <span className="town-reward-art" aria-hidden="true">{!ready&&<PixelMark kind="build"/>}<canvas ref={ref} hidden={!ready} width="160" height="128"/></span>;
}
const statusLabel=(status:TownTask['status'])=>status==='completed'?'已完成':'进行中';
function TaskUsage({task}:{task:TownTask}){
 const usage=task.usage;
 return usage?<div className="town-token-usage" aria-label="任务 token 用量"><strong>{usage.totalTokens.toLocaleString('en-US')} <small>tokens</small></strong><span>输入 {usage.inputTokens.toLocaleString('en-US')} · 输出 {usage.outputTokens.toLocaleString('en-US')}</span>{usage.cachedInputTokens!==undefined&&<span>缓存输入 {usage.cachedInputTokens.toLocaleString('en-US')}</span>}</div>:<p className="town-task-usage-missing">Token 用量暂不可用</p>;
}
type InspectTask=(task:TownTask,record?:ConstructionRecord,goal?:RewardGoal)=>void;
const recordName=(r:ConstructionRecord)=>r.element.kind==='person'?residentName(r.element):elementName(r.element);
function TaskTitle({task}:{task:TownTask}){
 const ref=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{const label=ref.current!,box=label.parentElement!;const fit=()=>label.style.setProperty('--task-lines',String(Math.max(1,Math.floor(box.clientHeight/18))));fit();const observer=new ResizeObserver(fit);observer.observe(box);return()=>observer.disconnect();},[]);
 return <span ref={ref} className="town-task-title">{taskTitle(task.requestText??task.title)}</span>;
}
function ConstructionProgress({entry}:{entry:TaskListEntry}){
 const ref=useRef<HTMLSpanElement>(null),progress=constructionProgress(entry);
 useLayoutEffect(()=>{const track=ref.current;if(!track||!progress)return;const box=track.parentElement!,cost=progress.cost,fit=()=>{const gap=4*(cost-1),segment=Math.max(1,Math.floor((box.clientWidth-gap)/cost));track.style.width=`${segment*cost+gap}px`;};fit();const observer=new ResizeObserver(fit);observer.observe(box);return()=>observer.disconnect();},[progress?.cost]);
 if(!progress)return null;
 return <span className="town-construction-progress"><span className="town-progress-caption">{progress.remaining?`再完成 ${progress.remaining} 项任务即可建成`:'建设条件已达成'}</span><span ref={ref} className="town-progress" role="progressbar" aria-label={entry.goal!.label+'建设积累'} aria-valuemin={0} aria-valuemax={progress.cost} aria-valuenow={progress.filled} aria-valuetext={`已完成 ${progress.filled} 项，需要 ${progress.cost} 项任务`} data-segments={progress.cost}>{Array.from({length:progress.cost},(_,i)=><span key={i} className={i<progress.filled?'is-done':''}/>)}</span></span>;
}
function TaskCard({entry,phase,complete,onInspectTask}:{entry:TaskListEntry;phase?:'completing'|'arrived';complete?:boolean;onInspectTask:InspectTask}){
 const {task,goal,records}=entry,running=task.status==='started',finishing=phase==='completing',record=records[0],subject=goal?.element??record?.element,label=goal?.label??(record?recordName(record):complete?ERA_COMPLETE_TITLE:'待分配');
 return <article className={'town-task-card town-active-card '+(running?'is-running ':'')+(finishing?'is-completing ':'')} data-task={task.key} data-session={task.sessionId} data-status={task.status}>
  <button className="town-active-task-row" onClick={()=>onInspectTask(task,finishing?record:undefined,finishing?undefined:goal)} aria-label={'查看任务：'+taskTitle(task.requestText??task.title)}>
   <span className="town-goal-subject">{subject?<ElementThumb element={subject}/>:<span className="town-task-no-element"><PixelMark kind="build"/></span>}<strong>{label}</strong></span>
   <span className="town-active-copy"><span className="town-task-heading"><TaskTitle task={task}/></span><span className={'town-task-status '+(running?'is-running':'')} role="img" aria-label={statusLabel(task.status)}>{finishing?<span className="town-completion-check"><PixelMark kind="check"/>任务完成</span>:<>{running&&<span className="town-task-spinner" aria-hidden="true"/>}{statusLabel(task.status)}</>}</span><ConstructionProgress entry={entry}/></span>
  </button>
 </article>;
}
function CompletedGroup({group,transitions,complete,onInspectTask,onInspectElement}:{group:CompletedTaskGroup;transitions:Map<string,{phase:string}>;complete?:boolean;onInspectTask:InspectTask;onInspectElement:(record:ConstructionRecord)=>void}){
 return <article className="town-completed-group" data-group={group.id} style={{minHeight:Math.max(80,group.elements.length*80)}}>
  <div className="town-shared-column"><div className="town-shared-elements">{group.elements.length?group.elements.map(record=><button className="town-shared-element" key={record.element.id} onClick={()=>onInspectElement(record)} aria-label={'查看已生成元素：'+recordName(record)} data-element-id={record.element.id}><ElementThumb element={record.element}/><strong>{recordName(record)}</strong></button>):<span className="town-shared-empty"><PixelMark kind={complete?'check':'build'}/>{complete?ERA_COMPLETE_TITLE:'建设积累'}</span>}</div></div>
  <div className="town-shared-tasks">{group.entries.map(entry=><button key={entry.task.key} data-task={entry.task.key} data-status="completed" className={'town-task-card town-task-row '+(transitions.get(entry.task.key)?.phase==='arrived'?'is-arrived':'')} onClick={()=>onInspectTask(entry.task,entry.records[0])} aria-label={'查看任务：'+taskTitle(entry.task.requestText??entry.task.title)}><span className="town-task-copy"><TaskTitle task={entry.task}/></span></button>)}</div>
 </article>;
}
function RecordProvenance({record,expandUsage=false}:{record:ConstructionRecord;expandUsage?:boolean}){
 const {tasks}=record;
 if(!tasks.length)return <p className="town-history-source">{record.origin==='initial'?'初始村落 · 未关联任务':record.origin==='legacy'?'接入前生成 · 未记录任务':record.origin==='debug'?'调试生长 · 未关联真实任务':'任务标题未记录'}</p>;
 return <ol className="town-origin-tasks">{tasks.map(task=><li key={task.key}><details className="town-origin-task" open={expandUsage||undefined}><summary><PixelMark kind="check"/><span>{taskTitle(task.requestText??task.title)}</span><PixelMark kind="chevron"/></summary><div><p>{taskTitle(task.requestText??task.title)}</p><span>{task.debug?'调试任务':'Codex'} · <time dateTime={new Date(task.at).toISOString()}>{obtainedTime(task.at)}</time></span><TaskUsage task={task}/></div></details></li>)}</ol>;
}
export function TownTasks({snapshot,records,connected,connection,complete=false,onConnect,onInspectTask,onInspectElement,archive=false}:{archive?:boolean;snapshot?:TownSnapshot;records:ConstructionRecord[];connected:boolean;connection?:TownConnection;complete?:boolean;onConnect:()=>void;onInspectTask:InspectTask;onInspectElement:(record:ConstructionRecord)=>void}){
 const[limit,setLimit]=useState(24),[transitions,setTransitions]=useState<Map<string,{entry:TaskListEntry;phase:'completing'|'arrived'}>>(()=>new Map()),[announcement,setAnnouncement]=useState('');
 const previous=useRef(snapshot),previousEntries=useRef<TaskListEntry[]>([]),timers=useRef(new Set<ReturnType<typeof setTimeout>>()),entries=useMemo(()=>townTaskEntries(snapshot,records).filter(entry=>entry.task.epoch===snapshot?.epoch),[snapshot,records]);
 useEffect(()=>{
  if(!snapshot)return;
  if(previous.current?.epoch!==snapshot.epoch){for(const timer of timers.current)clearTimeout(timer);timers.current.clear();setTransitions(new Map());}
  const keys=new Set(newlyCompletedTasks(previous.current,snapshot)),before=previousEntries.current;previous.current=snapshot;previousEntries.current=entries;
  if(!keys.size)return;
  const finished=entries.filter(e=>keys.has(e.task.key)).map(entry=>{const old=before.find(e=>e.task.key===entry.task.key),grant=snapshot.grants.find(g=>g.taskKey===entry.task.key),goal=old?.goal??grant?.goal??entry.goal;return {...entry,goal,balance:grant?grant.goal.cost:old&&old.goal===goal?old.balance+1:entry.balance};});
  setTransitions(current=>new Map([...current,...finished.map(entry=>[entry.task.key,{entry,phase:'completing' as const}] as const)]));
  setAnnouncement(finished.map(e=>taskTitle(e.task.title)+'，已完成').join('；'));
  const schedule=(delay:number,fn:()=>void)=>{const timer=setTimeout(()=>{timers.current.delete(timer);fn();},delay);timers.current.add(timer);};
  schedule(1550,()=>setTransitions(current=>{const next=new Map(current);for(const key of keys){const value=next.get(key);if(value)next.set(key,{...value,phase:'arrived'});}return next;}));
  schedule(2100,()=>setTransitions(current=>{const next=new Map(current);for(const key of keys)next.delete(key);return next;}));
 },[snapshot,entries]);
 useEffect(()=>()=>{for(const timer of timers.current)clearTimeout(timer);},[]);
 const active=entries.filter(e=>e.task.status==='started'||transitions.get(e.task.key)?.phase==='completing').sort((a,b)=>b.task.startedAt-a.task.startedAt),done=entries.filter(e=>e.task.status==='completed'&&transitions.get(e.task.key)?.phase!=='completing'),linked=connected&&connection?.codex;
 const connectionLabel=connected?(linked?'Codex 已连接':'本机已连接，等待 Codex 的第一份工作'):'连接 Codex';
 const page=completedTaskPage(completedTaskGroups(done),limit);
 const card=(entry:TaskListEntry)=><TaskCard key={entry.task.key} complete={complete} entry={transitions.get(entry.task.key)?.entry??entry} phase={transitions.get(entry.task.key)?.phase} onInspectTask={onInspectTask}/>;
 return <aside className="town-tasks town-hud-surface" aria-label="任务与建设">
  <header className="town-tasks-heading"><h2><PixelMark kind="build"/>{archive?'时代建设记录':'任务'}</h2><button className="town-connection" onClick={onConnect} aria-label={connectionLabel} title={connectionLabel}><i className={linked?'is-connected':''}/>{connected?(linked?'已连接':'待开始'):'连接 Codex'}</button></header>
  {complete&&!archive&&<div className="town-experience-complete" role="status" aria-label={ERA_COMPLETE_TITLE}><PixelMark kind="check"/><div><strong>{(snapshot?.era??snapshot?.world.era??'ancient')==='ancient'?'远古篇章完成':ERA_COMPLETE_TITLE}</strong><p>{(snapshot?.era??snapshot?.world.era??'ancient')==='ancient'?'可以建立中世纪城镇，旧城会完整保留。':ERA_COMPLETE_MESSAGE}</p></div></div>}
  <div className="town-task-scroll">{!archive&&<details className="town-task-section" aria-label="进行中" open><summary className="town-task-section-heading"><h3>进行中</h3><span className="town-task-count">{active.length}</span><PixelMark kind="chevron"/></summary>{active.some(e=>e.goal)&&<p className="town-progress-legend"><PixelMark kind="build"/>建设积累：每段代表完成 1 项任务</p>}<div className="town-task-list">{active.map(card)}</div>{!active.length&&<div className="town-empty"><p>{connected?'等候下一份工作':'完成工作，添一处新风景。'}</p></div>}</details>}
   <details className="town-task-section town-completed" aria-label="已完成" open><summary className="town-task-section-heading"><h3>已完成</h3><span className="town-task-count">{done.length}</span><PixelMark kind="chevron"/></summary><div className="town-task-list">{page.groups.map(group=><CompletedGroup complete={complete} key={group.id} group={group} transitions={transitions} onInspectTask={onInspectTask} onInspectElement={onInspectElement}/>)}</div>{!done.length&&<div className="town-empty"><p>完成的任务会留在这里</p></div>}{page.remaining>0&&<button className="town-history-more" onClick={()=>setLimit(n=>n+24)}>继续查看 · 还有 {page.remaining} 项</button>}</details>
  </div><span className="town-task-announcement" role="status" aria-live="polite">{announcement}</span>
 </aside>;
}
export function TownInspector({element,goal,task,title,detail,records,onClose,locating=false}:{locating?:boolean;element?:WorldElement;goal?:RewardGoal;task?:TownTask;title?:string;detail:string;records:ConstructionRecord[];onClose:()=>void}){
 const item=goal?.element??element,[tasksOpen,setTasksOpen]=useState(true),otherRecords=task?records.map(r=>({...r,tasks:r.tasks.filter(t=>t.key!==task.key)})).filter(r=>r.tasks.length):records,taskCount=new Set(otherRecords.flatMap(r=>r.tasks.map(t=>t.key))).size;
 useEffect(()=>{setTasksOpen(true);},[item?.id,title,goal?.id]);
 return <section className={'town-inspector town-paper'+(locating?' is-locating':'')+(records.length||task?' has-records':'')} data-element-id={item?.id} role="dialog" aria-label={goal?'建设目标':'场景信息'}>
  <button className="town-close" aria-label="关闭场景信息" onClick={onClose}><PixelMark kind="close"/></button>
  <div className="town-inspector-summary"><div className="town-inspector-heading">{item&&<ElementThumb element={item}/>}<div><h2>{goal?.label??title}</h2><p>{detail}</p></div></div>{goal&&<p className="town-goal-note">这处风景已经预留，达标后自动建成。</p>}</div>
  {(task||!goal&&otherRecords.length>0)&&<div className="town-inspector-records">
   {task&&<div className="town-task-content"><h3 className="town-provenance-title">任务内容</h3><p>{taskTitle(task.requestText??task.title)}</p><span className="town-record-date">{statusLabel(task.status)} · {obtainedTime(task.startedAt)}</span><TaskUsage task={task}/></div>}
   {!goal&&otherRecords.length>0&&<>{taskCount===0?<h3 className="town-provenance-title">获得记录</h3>:<button className="town-provenance-toggle" aria-expanded={tasksOpen} onClick={()=>setTasksOpen(!tasksOpen)}><span>{task?'共同建设任务':'对应任务'}<small>{taskCount} 项</small></span><PixelMark kind="chevron"/></button>}{(tasksOpen||taskCount===0)&&<div className="town-provenance-content">{otherRecords.map(record=><div className="town-inspector-origin" key={record.id}>{(records.length>1||record.action!=='built')&&<span className="town-record-date">{record.action==='expanded'?'补种':record.action==='improved'?'改善':'获得于'} <time dateTime={new Date(record.at).toISOString()}>{obtainedTime(record.at)}</time></span>}<RecordProvenance record={record}/></div>)}</div>}</>}
  </div>}
 </section>;
}
export function TownSettings({children}:{children:ReactNode}){const[open,setOpen]=useState(false);return <aside className="town-debug"><button className={'town-debug-toggle '+(open?'is-open':'')} aria-expanded={open} aria-controls="town-debug-panel" onClick={()=>setOpen(!open)}><PixelMark kind="gear"/><span>设置</span></button>{open&&<section className="town-debug-panel town-paper" id="town-debug-panel" aria-label="小镇设置"><div className="town-debug-heading"><h2>设置</h2><button className="town-close" aria-label="关闭设置" onClick={()=>setOpen(false)}><PixelMark kind="close"/></button></div>{children}</section>}</aside>;}
export function TownModal({children,className,labelledBy,onClose}:{children:ReactNode;className:string;labelledBy:string;onClose:()=>void}){
 const panel=useRef<HTMLElement>(null),previousFocus=useRef(document.activeElement as HTMLElement|null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{
  const root=panel.current!;
  const controls=()=>Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')).filter(element=>element.getClientRects().length>0);
  if(!root.contains(document.activeElement))(controls()[0]??root).focus({preventScroll:true});
  const key=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close.current();return;}
   if(event.key!=='Tab')return;const items=controls(),first=items[0],last=items.at(-1);
   if(!first){event.preventDefault();root.focus();return;}
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  };
  root.addEventListener('keydown',key);return()=>{root.removeEventListener('keydown',key);if(previousFocus.current?.isConnected)previousFocus.current.focus({preventScroll:true});};
 },[]);
 return <div className="town-modal-backdrop" onClick={onClose}><section ref={panel} tabIndex={-1} className={className+' town-paper'} role="dialog" aria-modal="true" aria-labelledby={labelledBy} onClick={event=>event.stopPropagation()}>{children}</section></div>;
}
export function ConnectDialog({connected,connection,onClose,onRetry}:{connected:boolean;connection?:TownConnection;onClose:()=>void;onRetry:()=>void}){
 const[copied,setCopied]=useState(false),[copyError,setCopyError]=useState(false);
 return <TownModal className="town-connect-dialog" labelledBy="town-connect-title" onClose={onClose}>
  <button className="town-close" aria-label="关闭连接说明" onClick={onClose}><PixelMark kind="close"/></button>
  <h2 id="town-connect-title"><PixelMark kind="link"/>连接 Codex</h2><p className="town-dialog-lead">照常工作，让完成的任务长成新的风景。</p>
  <ol className="town-connect-steps"><li><b>01</b><div><strong>完成首次设置</strong><p>安装 npm 包后运行 little-town setup。</p></div></li><li><b>02</b><div><strong>信任任务接入</strong><p>在 Codex 的「设置 → Hooks」中审阅并信任小镇。</p></div></li><li><b>03</b><div><strong>开始下一份工作</strong><p>真实任务正常完成后，自动积累建设次数。</p></div></li></ol>
  <div className="town-connect-state"><i className={connected?'is-connected':''}/>{connected?(connection?.codex?'Codex 已连接':'本机已连接，等待第一份工作'):'本机程序尚未连接'}</div>
  {connection?.issue&&<details className="town-connection-diagnostics"><summary>连接详情</summary><p>{connection.issue}</p></details>}
  <div className="town-dialog-actions"><button className="town-secondary" onClick={onRetry}>重新检测</button><button className="town-primary" onClick={()=>void navigator.clipboard.writeText('运行 little-town setup 完成首次设置，然后在 Codex 的「设置 → Hooks」中审阅并信任小镇。以后通过 http://127.0.0.1:41831/ 打开。').then(()=>{setCopied(true);setCopyError(false);}).catch(()=>setCopyError(true))}>{copied?<><PixelMark kind="check"/>已复制</>:<>复制连接说明<PixelMark kind="arrow"/></>}</button></div>
  {copyError&&<p className="town-connection-issue" role="status">复制失败，请按上方步骤完成设置。</p>}<p className="town-dialog-foot">进度保存在本机，关闭页面也会继续记录工作。</p>
 </TownModal>;
}
