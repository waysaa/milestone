import {spawn} from 'node:child_process';
import {delimiter,dirname} from 'node:path';
import {createInterface} from 'node:readline';
import {readTaskUsage,readTaskRequest} from './task-usage.mjs';

const missingThreadError=(error,id)=>['thread not loaded: '+id,'thread not found: '+id,'no rollout found for thread id '+id].some(message=>error?.message===message);

function spawnEnv(env=process.env){
 const nodeDir=dirname(process.execPath),entries=(env.PATH||'').split(delimiter).filter(Boolean);
 return entries.includes(nodeDir)?env:{...env,PATH:[...entries,nodeDir].join(delimiter)};
}

export class CodexReader{
 constructor(binary){this.binary=binary;this.next=0;this.pending=new Map();this.sources=new Map();this.paths=new Map();this.requests=new Map();}
 async connect(){
  if(this.ready)return this.ready;
  this.ready=(async()=>{
   const proc=this.proc=spawn(this.binary,['app-server','--stdio'],{stdio:['pipe','pipe','ignore'],env:spawnEnv()});
   proc.stdin?.on('error',()=>{});
   const lines=createInterface({input:proc.stdout});lines.on('line',line=>{try{const m=JSON.parse(line),p=this.pending.get(m.id);if(p){this.pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Object.assign(Error(m.error.message),{code:m.error.code,data:m.error.data})):p.resolve(m.result);}}catch{}});
   proc.on('error',e=>this.disconnected(e,proc));proc.on('exit',()=>this.disconnected(Error('Codex 状态连接已关闭'),proc));
   await this.request('initialize',{clientInfo:{name:'little_town',title:'小镇',version:'0.1.0'},capabilities:{experimentalApi:true}});proc.stdin.write(JSON.stringify({method:'initialized'})+'\n');
  })();try{await this.ready;}catch(e){this.ready=undefined;throw e;}
 }
 disconnected(error,proc=this.proc){if(proc!==this.proc)return;this.ready=undefined;this.sources.clear();this.paths.clear();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error);}this.pending.clear();}
 request(method,params){return new Promise((resolve,reject)=>{if(!this.proc||this.proc.exitCode!==null||this.proc.killed){reject(Error('Codex 状态连接已关闭'));return;}const id=++this.next,timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Codex 状态查询超时'));},8000);this.pending.set(id,{resolve,reject,timer});this.proc.stdin.write(JSON.stringify({id,method,params})+'\n');});}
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
