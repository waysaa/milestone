import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync,readdirSync,renameSync,existsSync,statSync} from 'node:fs';
import {join,resolve,extname,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {randomBytes,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {createInterface} from 'node:readline';
import {readTaskUsage,readTaskRequest} from './task-usage.mjs';
import {taskRequest} from './task-title.mjs';

const here=dirname(fileURLToPath(import.meta.url));
let release={version:'0.1.0',releaseId:'development'};try{release=JSON.parse(readFileSync(join(here,'release.json'),'utf8'));}catch{}
const core=await import(existsSync(join(here,'core.mjs'))?'./core.mjs':pathToFileURL(resolve(here,'../src/townCore.ts')).href);
const {newTownSnapshot,applyTaskEvent,pruneTownTasks,discardUnavailableTask,taskKey,restoreTownLandscape,reconcileEraGoals,updateTaskMetadata,validTaskEvent,resetTown,advanceTownEra,ERA_ELEMENT_LIMIT,validateTownWorld,validEnvironment,normalizeEnvironment}=core;
export const defaultDataDir=()=>process.env.TOWN_DATA_DIR||join(homedir(),'Library','Application Support','Little Town');
// Hooks supply lifecycle hints, never completion authority. Recheck even old
// queued `completed` events through Codex before allowing them into the core.
function verifiedInput(raw){
 if(!raw||!validTaskEvent(raw.event)||raw.event.source!=='codex'||raw.event.debug||!['event','stop'].includes(raw.kind))throw Error('仅接受 Codex 任务生命周期事件');
 return raw.kind==='stop'||raw.event.status==='completed'?{...raw,kind:'stop',event:{...raw.event,status:'unknown'}}:raw;
}
const missingThreadError=(error,id)=>['thread not loaded: '+id,'thread not found: '+id,'no rollout found for thread id '+id].some(message=>error?.message===message);

export class CodexReader{
 constructor(binary){this.binary=binary;this.next=0;this.pending=new Map();this.sources=new Map();this.paths=new Map();this.requests=new Map();}
 async connect(){
  if(this.ready)return this.ready;
  this.ready=(async()=>{
   const proc=this.proc=spawn(this.binary,['app-server','--stdio'],{stdio:['pipe','pipe','ignore']});
   const lines=createInterface({input:proc.stdout});lines.on('line',line=>{try{const m=JSON.parse(line),p=this.pending.get(m.id);if(p){this.pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Object.assign(Error(m.error.message),{code:m.error.code,data:m.error.data})):p.resolve(m.result);}}catch{}});
   proc.on('error',e=>this.disconnected(e,proc));proc.on('exit',()=>this.disconnected(Error('Codex 状态连接已关闭'),proc));
   await this.request('initialize',{clientInfo:{name:'little_town',title:'小镇',version:'0.1.0'}});proc.stdin.write(JSON.stringify({method:'initialized'})+'\n');
  })();try{await this.ready;}catch(e){this.ready=undefined;throw e;}
 }
 disconnected(error,proc=this.proc){if(proc!==this.proc)return;this.ready=undefined;this.sources.clear();this.paths.clear();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error);}this.pending.clear();}
 request(method,params){return new Promise((resolve,reject)=>{const id=++this.next,timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Codex 状态查询超时'));},8000);this.pending.set(id,{resolve,reject,timer});this.proc.stdin.write(JSON.stringify({id,method,params})+'\n');});}
 async loadThread(sessionId){
  try{const info=await this.request('thread/read',{threadId:sessionId});if(!info?.thread||typeof info.thread!=='object')throw Error('Codex 会话信息暂未完整返回');this.sources.set(sessionId,info.thread.source??'unknown');this.paths.set(sessionId,info.thread.path);return true;}
  catch(error){if(missingThreadError(error,sessionId)){this.sources.delete(sessionId);this.paths.delete(sessionId);return false;}throw error;}
 }
 async status(sessionId,taskId){
  await this.connect();if(!this.sources.has(sessionId)&&!await this.loadThread(sessionId))return {status:'unknown',missing:'thread'};const source=this.sources.get(sessionId);
  if(typeof source==='string'&&/^subAgent/.test(source)||source&&typeof source==='object'&&Object.hasOwn(source,'subAgent'))return {ignored:true,status:'unknown'};
  const turns=[],cursors=new Set();let cursor,turn,root,reloaded=false;
  do{
   const params={threadId:sessionId,limit:50,itemsView:'notLoaded',sortDirection:'desc',...(cursor?{cursor}:{})};let result;
   try{result=await this.request('thread/turns/list',params);}catch(error){
    if(!missingThreadError(error,sessionId)||reloaded)throw error;
    reloaded=true;if(!await this.loadThread(sessionId))return {status:'unknown',missing:'thread'};
    result=await this.request('thread/turns/list',params);
   }
   if(!Array.isArray(result?.data))throw Error('Codex 任务列表暂未完整返回');
   turns.push(...result.data);turn??=turns.find(t=>t.id===taskId);
   if(turn){root=turns.find(t=>t.id===(turn.rootTurnId??turn.id));if(root)break;}
   cursor=result.nextCursor;if(cursor&&cursors.has(cursor))throw Error('Codex 会话分页未推进');if(cursor)cursors.add(cursor);
  }while(cursor);
  if(!turn)return {status:'unknown',missing:'request'};
  if(!root)return {status:'unknown',missing:'root',rootTurnId:turn.rootTurnId??turn.id};
  const rootTurnId=turn.rootTurnId??turn.id,related=turns.filter(t=>(t.rootTurnId??t.id)===rootTurnId),latest=related[0]??turn;
  // A separate app-server sees an owner's unfinished persisted turn as interrupted.
  // Without an end timestamp this is not evidence of an actual interruption;
  // the native Interrupt hook remains the authoritative interruption signal.
  const status=latest.status==='interrupted'&&latest.completedAt==null?'unknown':latest.status;
  const usage=['completed','failed','interrupted'].includes(status)?await readTaskUsage(this.paths.get(sessionId),rootTurnId):undefined;
  const key=JSON.stringify([sessionId,rootTurnId]);let requestText=this.requests.get(key);
  if(!requestText){requestText=await readTaskRequest(this.paths.get(sessionId),rootTurnId);if(requestText)this.requests.set(key,requestText);}
  return {status,rootTurnId,completedAt:latest.completedAt,startedAt:root?.startedAt,...(usage?{usage}:{}),...(requestText?{requestText,title:requestText.replace(/\s+/g,' ').slice(0,160)}:{})};
 }
 close(){this.proc?.kill();}
}

export function createTownService({dataDir=defaultDataDir(),webRoot=resolve(here,'../dist/client'),codexBin=process.env.TOWN_CODEX_BIN||'codex',port=41831,migrationPort,verify}={}){
 mkdirSync(dataDir,{recursive:true,mode:0o700});const inbox=join(dataDir,'inbox'),processed=join(dataDir,'processed');mkdirSync(inbox,{recursive:true});mkdirSync(processed,{recursive:true});
 const db=new DatabaseSync(join(dataDir,'town.sqlite'));db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS inbox_events (id TEXT PRIMARY KEY, payload TEXT NOT NULL, settled INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS missing_requests (source TEXT NOT NULL, session_id TEXT NOT NULL, task_id TEXT NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(source,session_id,task_id));');
 const get=k=>{const row=db.prepare('SELECT value FROM settings WHERE key=?').get(k);return row?JSON.parse(row.value):undefined;},put=(k,v)=>db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').run(k,JSON.stringify(v));
 if(!get('token'))put('token',randomBytes(32).toString('hex'));if(!get('enabledAt')){let activation={enabledAt:Date.now()};try{activation=JSON.parse(readFileSync(join(dataDir,'activation.json'),'utf8'));}catch{}put('enabledAt',activation.enabledAt);put('clearedAt',activation.clearedAt??0);}
 const token=get('token'),reader=new CodexReader(codexBin),usageRetryAt=new Map(),missingReads=new Map();let state=get('snapshot'),lastIssue='',timer,checking;
 const save=next=>{put('snapshot',next);state=next;};
 const transaction=fn=>{const previous=state;db.exec('BEGIN IMMEDIATE');try{const value=fn();db.exec('COMMIT');return value;}catch(e){state=previous;db.exec('ROLLBACK');throw e;}};
 if(state){
  let restored=reconcileEraGoals(restoreTownLandscape(state));
  for(const task of restored.tasks.filter(t=>(t.debug||t.source==='debug')&&!t.credited))restored=discardUnavailableTask(restored,task.key);
  if(restored.sessions.some(s=>(s.debug||s.source==='debug')&&s.goal))restored={...restored,revision:restored.revision+1,sessions:restored.sessions.map(s=>s.debug||s.source==='debug'?{...s,goal:undefined}:s)};
  if(restored!==state)transaction(()=>save(restored));
 }
 // Planning a new map is CPU-heavy. Keep verification and reads responsive;
 // only commit the completed map together with the latest live credit ledger.
 const eraPreparations=new Map();let closing=false;
 const prepareEra=epoch=>{
  if(eraPreparations.has(epoch))return eraPreparations.get(epoch).promise;
  const at=Date.now(),worker=new Worker(new URL('./era-worker.mjs',import.meta.url),{workerData:{world:state.world,at},execArgv:[]});
  let timer,settled=false;
  const promise=new Promise((resolve,reject)=>{
   const finish=(error,world)=>{if(settled)return;settled=true;clearTimeout(timer);void worker.terminate();error?reject(error):resolve({world,at});};
   worker.once('message',result=>result.error?finish(Error(result.error)):finish(undefined,result.world));
   worker.once('error',error=>finish(error));worker.once('exit',code=>{if(!settled)finish(Error(closing?'小镇服务已停止':`新城准备中断 (${code})`));});
   timer=setTimeout(()=>finish(Error('新城准备超时，原有城镇仍已保留，请重试')),60000);
  }).finally(()=>eraPreparations.delete(epoch));
  eraPreparations.set(epoch,{promise,worker});return promise;
 };
 const apply=event=>{if(!state)return;const next=applyTaskEvent(state,event);if(next!==state)save(next);};
 const settleWatches=event=>db.prepare("UPDATE inbox_events SET settled=1 WHERE json_extract(payload,'$.kind')='stop' AND json_extract(payload,'$.event.source')=? AND json_extract(payload,'$.event.sessionId')=? AND json_extract(payload,'$.event.taskId')=?").run(event.source,event.sessionId,event.taskId);
 const nativeStart=event=>{
  const row=db.prepare("SELECT payload FROM inbox_events WHERE json_extract(payload,'$.kind')='event' AND json_extract(payload,'$.event.status')='started' AND json_extract(payload,'$.event.source')=? AND json_extract(payload,'$.event.sessionId')=? AND json_extract(payload,'$.event.taskId')=? ORDER BY json_extract(payload,'$.event.at') LIMIT 1").get(event.source,event.sessionId,event.taskId);
  return row?JSON.parse(row.payload).event:undefined;
 };
 const wasMissing=event=>db.prepare('SELECT 1 FROM missing_requests WHERE source=? AND session_id=? AND task_id=?').get(event.source,event.sessionId,event.taskId);
 const discardMissing=(event,result)=>{
  const ids=new Set([event.taskId,...(result.rootTurnId?[result.rootTurnId]:[]),...(result.missing==='thread'?state.tasks.filter(t=>t.source===event.source&&t.sessionId===event.sessionId&&!t.credited&&t.status!=='completed').map(t=>t.taskId):[])]);
  transaction(()=>{for(const taskId of ids){
   const target={...event,taskId},next=discardUnavailableTask(state,taskKey(target));if(next!==state)save(next);
   db.prepare('INSERT OR IGNORE INTO missing_requests(source,session_id,task_id,reason,at) VALUES(?,?,?,?,?)').run(event.source,event.sessionId,taskId,result.missing,Date.now());
   db.prepare("UPDATE inbox_events SET settled=1 WHERE json_extract(payload,'$.event.source')=? AND json_extract(payload,'$.event.sessionId')=? AND json_extract(payload,'$.event.taskId')=?").run(event.source,event.sessionId,taskId);
   missingReads.delete(taskKey(target));usageRetryAt.delete(taskKey(target));
  }});lastIssue='';
 };
 const receive=raw=>{
  raw=verifiedInput(raw);
  const id=raw.id;if(typeof id!=='string'||id.length>512)throw Error('事件编号无效');
  if(validTaskEvent(raw.event)&&wasMissing(raw.event))return;
  transaction(()=>{db.prepare('INSERT OR IGNORE INTO inbox_events(id,payload) VALUES(?,?)').run(id,JSON.stringify(raw));if(raw.event?.status==='started')db.prepare('INSERT OR IGNORE INTO inbox_events(id,payload) VALUES(?,?)').run(id+'-watch',JSON.stringify({...raw,id:id+'-watch',kind:'stop',watch:true}));});
 };
 // Recover watches closed by older releases on an unfinished persisted turn.
 // Replay only durable native evidence, never add credit or invent a task.
 if(state){
  const rows=db.prepare('SELECT id,payload FROM inbox_events ORDER BY rowid').all().map(r=>({...r,raw:JSON.parse(r.payload)})),latestNative=new Map();
  const key=e=>JSON.stringify([e.source,e.sessionId,e.taskId]);
  for(const {raw}of rows)if(raw.kind==='event'&&validTaskEvent(raw.event)){const old=latestNative.get(key(raw.event));if(!old||old.at<=raw.event.at)latestNative.set(key(raw.event),raw.event);}
  transaction(()=>{for(const {id,raw}of rows){
   if(!raw.watch)continue;const native=latestNative.get(key(raw.event)),task=state.tasks.find(t=>t.key===key(raw.event));
   if(!task||task.credited||task.status!=='interrupted'||!['started','waiting'].includes(native?.status))continue;
   apply({...native,status:'unknown',at:Math.max(task.at,native.at)});db.prepare('UPDATE inbox_events SET settled=0 WHERE id=?').run(id);
  }
   // Native terminal evidence closes watches even after its task row is removed.
   for(const native of latestNative.values())if(['interrupted','failed'].includes(native.status))settleWatches(native);
   const next=pruneTownTasks(state);if(next!==state)save(next);
  });
 }
 // Older snapshots can contain running rows whose verifier watch was lost.
 // Restore read-only verification from the saved request, never a completion.
 if(state)transaction(()=>{for(const task of state.tasks.filter(t=>t.source==='codex'&&t.status==='started'&&!t.credited)){
  if(wasMissing(task)){const next=discardUnavailableTask(state,task.key);if(next!==state)save(next);settleWatches(task);continue;}
  const watching=db.prepare("SELECT 1 FROM inbox_events WHERE settled=0 AND json_extract(payload,'$.kind')='stop' AND json_extract(payload,'$.event.source')=? AND json_extract(payload,'$.event.sessionId')=? AND json_extract(payload,'$.event.taskId')=?").get(task.source,task.sessionId,task.taskId);
  if(watching)continue;
  const id='reconcile-'+createHash('sha256').update(task.key+state.epoch).digest('hex'),raw={id,kind:'stop',watch:true,event:nativeStart(task)??task};
  db.prepare('INSERT INTO inbox_events(id,payload,settled) VALUES(?,?,0) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,settled=0').run(id,JSON.stringify(raw));
 }});
 function drain(){
  return checking??=Promise.resolve().then(drainQueue).finally(()=>{checking=undefined;});
 }
 async function drainQueue(){
  try{
   const files=readdirSync(inbox).filter(n=>n.endsWith('.json')).map(name=>{try{return {name,raw:JSON.parse(readFileSync(join(inbox,name),'utf8'))};}catch{return {name,raw:null};}}).sort((a,b)=>(a.raw?.event?.at??0)-(b.raw?.event?.at??0));
   for(const {name,raw}of files){try{receive(raw);renameSync(join(inbox,name),join(processed,name));}catch(e){lastIssue=e.message;}}
   if(!state)return;
   // Apply native events first so an interruption closes its watch before verification.
   const rows=db.prepare("SELECT id,payload FROM inbox_events WHERE settled=0 ORDER BY CASE WHEN json_extract(payload,'$.kind')='event' THEN 0 ELSE 1 END, rowid").all();
   for(const row of rows){
    if(db.prepare('SELECT settled FROM inbox_events WHERE id=?').get(row.id)?.settled)continue;
    let raw;try{raw=verifiedInput(JSON.parse(row.payload));}catch{db.prepare('UPDATE inbox_events SET settled=1 WHERE id=?').run(row.id);continue;}let event=raw.event,recoveredStart;
    if(validTaskEvent(event)&&wasMissing(event)){transaction(()=>db.prepare('UPDATE inbox_events SET settled=1 WHERE id=?').run(row.id));continue;}
    if(raw.kind==='stop'){
     if(!raw.watch)transaction(()=>apply({...event,status:'unknown'}));
     try{
      const result=await (verify??((s,t)=>reader.status(s,t)))(event.sessionId,event.taskId),status=typeof result==='string'?result:result?.status;
      const key=taskKey(event);
      if(['thread','request','root'].includes(result?.missing)){
       const count=(missingReads.get(key)??0)+1;missingReads.set(key,count);
       const task=state.tasks.find(t=>t.key===key),startedAt=task?.startedAt??nativeStart(event)?.at??event.at;
       // A start hook can arrive before its thread/turn is persisted. Require
       // repeated explicit absence and a short start-up grace, never a timeout.
       if(count>=2&&Date.now()-startedAt>=10000)discardMissing(event,result);
       continue;
      }
      missingReads.delete(key);
      if(result?.ignored){transaction(()=>{if(state.sessions.some(s=>s.sessionId===event.sessionId&&s.source==='codex'))save({...state,sessions:state.sessions.filter(s=>s.sessionId!==event.sessionId||s.source!=='codex'),tasks:state.tasks.filter(t=>t.sessionId!==event.sessionId||t.source!=='codex'),revision:state.revision+1});db.prepare('UPDATE inbox_events SET settled=1 WHERE id=?').run(row.id);});continue;}
      if(!['completed','interrupted','failed'].includes(status))continue;
      const root=typeof result==='object'?result.rootTurnId:undefined,original=state.tasks.find(t=>t.sessionId===event.sessionId&&t.taskId===(root??event.taskId));
      recoveredStart=nativeStart({...event,taskId:root??event.taskId});
      const millis=value=>value<1e12?value*1000:value;
      if(recoveredStart&&recoveredStart.at<state.enabledAt||original&&original.epoch!==state.epoch){transaction(()=>settleWatches(event));continue;}
      if(result?.startedAt!=null&&millis(result.startedAt)+1000<state.enabledAt){transaction(()=>{for(const taskId of new Set([event.taskId,root??event.taskId])){const target={...event,taskId},next=discardUnavailableTask(state,taskKey(target));if(next!==state)save(next);settleWatches(target);}db.prepare('UPDATE inbox_events SET settled=1 WHERE id=?').run(row.id);});continue;}
      event={...event,status,title:original?.title??recoveredStart?.title??event.title,requestText:original?.requestText??recoveredStart?.requestText??event.requestText,...(root?{taskId:root}:{}),...(result?.completedAt?{at:Math.max(event.at,millis(result.completedAt))}:{}),...(result?.usage?{usage:result.usage}:{}),...(result?.requestText?{requestText:result.requestText,title:result.title}:{})};lastIssue='';
     }catch(e){missingReads.delete(taskKey(event));lastIssue=e.message;continue;}
    }
    if(!validTaskEvent(event)){transaction(()=>db.prepare('UPDATE inbox_events SET settled=1 WHERE id=?').run(row.id));continue;}
    if(raw.kind==='event'&&event.status==='started')recoveredStart=nativeStart(event);
    transaction(()=>{
     if(['started','completed'].includes(event.status)&&recoveredStart&&!state.tasks.some(t=>t.source===event.source&&t.sessionId===event.sessionId&&t.taskId===event.taskId))apply(recoveredStart);
     apply(event);if(['completed','interrupted','failed'].includes(event.status)){settleWatches(event);if(event.taskId!==raw.event.taskId)settleWatches(raw.event);}
     db.prepare('UPDATE inbox_events SET settled=1 WHERE id=?').run(row.id);
    });
   }
   // Recover original request text, including older truncated attachment titles.
   // Enrichment only changes metadata, even for records from earlier worlds.
   for(const task of state.tasks.filter(t=>t.source==='codex'&&(!taskRequest(t.requestText)||t.credited&&!t.usage)&&(usageRetryAt.get(t.key)??0)<=Date.now()).slice(0,3)){
    usageRetryAt.set(task.key,Date.now()+60000);try{const result=await (verify??((s,t)=>reader.status(s,t)))(task.sessionId,task.taskId);if(result?.usage||result?.requestText)transaction(()=>save(updateTaskMetadata(state,task.key,{usage:result.usage,title:result.title,requestText:result.requestText})));}catch{}
   }
  }catch(e){lastIssue=e.message;}
 }
 const origins=new Set(['http://127.0.0.1:5173','http://localhost:5173']);
 const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
 const body=async req=>{let size=0,parts=[];for await(const part of req){size+=part.length;if(size>16*1024*1024)throw Error('请求体过大');parts.push(part);}return JSON.parse(Buffer.concat(parts).toString()||'{}');};
 const server=http.createServer(async(req,res)=>{
  const origin=req.headers.origin,own=`http://127.0.0.1:${server.address()?.port??port}`;
  if(origin&&origin!==own&&!origins.has(origin)){json(res,403,{error:'来源不匹配'});return;}
  if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');}
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
  const url=new URL(req.url,own);
  try{
   if(url.pathname==='/api/health'){json(res,200,{product:'little-town',version:release.version,releaseId:release.releaseId,ready:!!state,pid:process.pid});return;}
   if(url.pathname==='/api/session'&&req.method==='GET'){
    if(req.headers['sec-fetch-site']==='cross-site'&&!origins.has(origin)){json(res,403,{error:'请从小镇页面连接'});return;}
    json(res,200,{token,version:1});return;
   }
   if(url.pathname.startsWith('/api/')){
    if(req.headers.authorization!==`Bearer ${token}`){json(res,401,{error:'小镇连接已过期，请重新连接'});return;}
    if(req.method==='GET'&&url.pathname==='/api/state'){
     json(res,200,{snapshot:state&&String(state.revision)!==url.searchParams.get('since')?state:undefined,revision:state?.revision??-1,needsImport:!state,clearedAt:get('clearedAt')??0,connection:{codex:state?.tasks.some(t=>t.source==='codex')??false,pending:Number(db.prepare('SELECT count(*) AS n FROM inbox_events WHERE settled=0').get().n),issue:lastIssue}});return;
    }
    if(req.method==='POST'){
     if(!['/api/import','/api/checkpoint','/api/reset','/api/era/advance'].includes(url.pathname)){json(res,404,{error:'没有这个操作'});return;}
     const input=await body(req);
     if(url.pathname==='/api/import'){
      if(state){json(res,409,{error:'已有村落，当前进度已保留',snapshot:state});return;}
      const world=validateTownWorld(JSON.stringify({version:6,world:input.world}));if(!world)throw Error('村落存档校验未通过');if(world.createdAt<(get('clearedAt')??0))throw Error('此村落已被清除，请建立新的村落');
      transaction(()=>save(newTownSnapshot(world,get('enabledAt'))));await drain();json(res,200,{snapshot:state});return;
     }
     if(!state){json(res,409,{error:'请先打开小镇，连接原有村落'});return;}
     if(url.pathname==='/api/era/advance'){
      if(typeof input.epoch!=='string'||Object.keys(input).some(key=>key!=='epoch'))throw Error('时代升级仅接受当前村落标识');
      if(input.epoch!==state.epoch){const next=advanceTownEra(state,input.epoch);json(res,200,{snapshot:next});return;}
      if((state.era??state.world.era??'ancient')!=='ancient'||state.world.elements.filter(e=>e.kind!=='person').length<ERA_ELEMENT_LIMIT)throw Error('远古时代建设完成后才能建立中世纪新城');
      const prepared=await prepareEra(input.epoch);if(closing)throw Error('小镇服务已停止');
      transaction(()=>{const next=advanceTownEra(state,input.epoch,prepared.at,prepared.world);if(next!==state)save(next);});json(res,200,{snapshot:state});return;
     }
     if(url.pathname==='/api/checkpoint'){
      if(input.epoch!==state.epoch){json(res,409,{error:'村落已经更新',snapshot:state});return;}
      if(!validEnvironment(input.environment))throw Error('时钟状态无效');transaction(()=>save({...state,world:{...state.world,environment:normalizeEnvironment(input.environment)}}));json(res,200,{ok:true});return;
     }
     if(url.pathname==='/api/reset'){
      if(input.epoch!==state.epoch)throw Error('村落已经更新');const world=validateTownWorld(JSON.stringify({version:6,world:input.world}));if(!world)throw Error('新的村落校验未通过');
      if((world.era??'ancient')!==(state.era??state.world.era??'ancient'))throw Error('重新开始不能改变时代或覆盖历史城镇');
      if(!world.startingCamp||world.elements.length!==2||world.elements.filter(e=>e.kind==='person').length!==1||world.elements.filter(e=>e.kind==='dog').length!==1||world.events.length||world.paths.length||world.bridges.length)throw Error('重新开始必须从一位居民和一只狗的营地开始');
      transaction(()=>save(resetTown(state,world)));json(res,200,{snapshot:state});return;
     }
    }
    json(res,404,{error:'没有这个操作'});return;
   }
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
   let pathname=decodeURIComponent(url.pathname),file=resolve(webRoot,'.'+pathname);
   if(['/character','/character/','/original-3d.html'].includes(pathname)||url.searchParams.get('product')==='character'||url.searchParams.get('style')==='original'||url.searchParams.get('worlds')==='retained'){
    const target=new URL(url);target.pathname='/';for(const key of ['product','style','worlds'])target.searchParams.delete(key);
    res.writeHead(302,{Location:target.pathname+target.search,'Cache-Control':'no-store'});res.end();return;
   }
   if(pathname.startsWith('/character-demo/')||pathname.startsWith('/models/')){res.writeHead(404);res.end();return;}
   if(!file.startsWith(resolve(webRoot)+'/')&&file!==resolve(webRoot)){res.writeHead(403);res.end();return;}
   if(pathname==='/')file=join(webRoot,'index.html');
   else if(!existsSync(file)||statSync(file).isDirectory()){res.writeHead(404);res.end();return;}
   if(!existsSync(file)){res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'});res.end('小镇界面尚未构建');return;}
   const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.svg':'image/svg+xml','.woff2':'font/woff2'};
   const revalidate=extname(file)==='.html'||file===resolve(webRoot,'image-assets.json');
   res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':revalidate?'no-cache':'public, max-age=3600'});if(req.method==='HEAD')res.end();else res.end(readFileSync(file));
  }catch(e){json(res,400,{error:e.message});}
 });
 let migrationServer;
 const ensureMigration=async()=>{
  if(state||migrationServer||migrationPort===undefined)return;
  const alias=migrationServer=http.createServer(server.listeners('request')[0]);
  await new Promise(resolve=>{alias.once('error',()=>{if(migrationServer===alias)migrationServer=undefined;resolve();});alias.listen(migrationPort,'127.0.0.1',resolve);});
 };
 return {server,receive,drain,get snapshot(){return state;},get token(){return token;},get migrationAddress(){return migrationServer?.address();},async start(){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});await ensureMigration();writeFileSync(join(dataDir,'connection.json'),JSON.stringify({url:`http://127.0.0.1:${server.address().port}`,pid:process.pid,version:release.version,releaseId:release.releaseId}),{mode:0o600});timer=setInterval(()=>{void ensureMigration();void drain();},1500);timer.unref();void drain();return server.address();},async close(){closing=true;clearInterval(timer);for(const {worker}of eraPreparations.values())void worker.terminate();reader.close();if(migrationServer?.listening)await new Promise(resolve=>migrationServer.close(resolve));await new Promise(resolve=>server.close(resolve));db.close();}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const service=createTownService({port:Number(process.env.TOWN_PORT)||41831,migrationPort:!process.env.TOWN_PORT||process.env.TOWN_PORT==='41831'?5173:undefined,webRoot:process.env.TOWN_WEB_ROOT||resolve(here,'../web')});await service.start();
 process.on('SIGTERM',()=>void service.close().then(()=>process.exit(0)));process.on('SIGINT',()=>void service.close().then(()=>process.exit(0)));
 console.log('小镇已启动：http://127.0.0.1:'+(service.server.address().port));
}
