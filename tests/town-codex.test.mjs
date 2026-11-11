import test from 'node:test';
import assert from 'node:assert/strict';
import {CodexReader} from '../runtime/server.mjs';

test('completion recovery finds an older request beyond the latest fifty turns',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};
 const pages=[];reader.request=async(method,params)=>{
  if(method==='thread/read')return {thread:{source:'vscode'}};
  pages.push(params.cursor??null);
  return params.cursor?{data:[{id:'older-root',rootTurnId:'older-root',status:'completed',startedAt:100,completedAt:120}],nextCursor:null}:{data:Array.from({length:50},(_,i)=>({id:'newer-'+i,status:'completed'})),nextCursor:'older'};
 };
 assert.deepEqual(await reader.status('long-chat','older-root'),{status:'completed',rootTurnId:'older-root',startedAt:100,completedAt:120});
 assert.deepEqual(pages,[null,'older']);
});

test('automatic continuations across pages settle once using the latest outcome and original start',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};
 reader.request=async(method,params)=>{
  if(method==='thread/read')return {thread:{source:'vscode'}};
  return params.cursor?{data:[{id:'original',rootTurnId:'original',status:'completed',startedAt:100,completedAt:110}],nextCursor:null}:{data:[{id:'continuation',rootTurnId:'original',status:'inProgress',startedAt:111,completedAt:null}],nextCursor:'original-page'};
 };
 assert.deepEqual(await reader.status('long-chat','continuation'),{status:'inProgress',rootTurnId:'original',startedAt:100,completedAt:null});
});

test('a missing original request reports absence instead of crediting a continuation',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};
 reader.request=async method=>method==='thread/read'?{thread:{source:'vscode'}}:{data:[{id:'continuation',rootTurnId:'missing',status:'completed',startedAt:111,completedAt:120}],nextCursor:null};
 assert.deepEqual(await reader.status('long-chat','continuation'),{status:'unknown',missing:'root',rootTurnId:'missing'});
});

test('explicitly missing threads and fully paginated missing turns are distinct from lookup failures',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};
 reader.request=async()=>{throw Error('thread not loaded: gone');};
 assert.deepEqual(await reader.status('gone','turn'),{status:'unknown',missing:'thread'});
 reader.request=async()=>{throw Error('Codex 状态查询超时');};
 await assert.rejects(reader.status('temporary','turn'),/查询超时/);
 reader.request=async()=>({});
 await assert.rejects(reader.status('incomplete','turn'),/完整返回/);
 const pages=[];reader.request=async(method,params)=>{
  if(method==='thread/read')return {thread:{source:'vscode'}};
  pages.push(params.cursor??null);return {data:[{id:'other',status:'completed'}],nextCursor:params.cursor?null:'older'};
 };
 assert.deepEqual(await reader.status('existing','absent'),{status:'unknown',missing:'request'});assert.deepEqual(pages,[null,'older']);
 reader.request=async()=>({data:null});
 await assert.rejects(reader.status('existing','turn'),/完整返回/);
});

test('an unloaded cached thread is reloaded before treating its request as unavailable',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};reader.sources.set('owner','vscode');let reads=0,lists=0;
 reader.request=async method=>{
  if(method==='thread/read'){reads++;return {thread:{source:'vscode'}};}
  if(lists++===0)throw Error('thread not loaded: owner');
  return {data:[{id:'live',status:'inProgress',startedAt:100}],nextCursor:null};
 };
 assert.deepEqual(await reader.status('owner','live'),{status:'inProgress',rootTurnId:'live',startedAt:100,completedAt:undefined});assert.equal(reads,1);assert.equal(lists,2);
 reader.disconnected(Error('temporary disconnect'));assert.equal(reader.sources.size,0);assert.equal(reader.paths.size,0);
 await reader.status('owner','live');assert.equal(reads,2,'a fresh app-server loads the thread again');
 reader.request=async method=>{if(method==='thread/read')return {thread:{source:'vscode'}};throw Error('thread not loaded: owner');};
 await assert.rejects(reader.status('owner','live'),/thread not loaded/,'successful thread metadata is not proof that the conversation is gone');
});

test('the native structured subagent source never reaches completion accounting',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};
 reader.request=async method=>{
  assert.equal(method,'thread/read','subagents must be excluded before querying their turns');
  return {thread:{source:{subAgent:{thread_spawn:{parent_thread_id:'parent',depth:1}}}}};
 };
 assert.deepEqual(await reader.status('child','child-turn'),{ignored:true,status:'unknown'});
});

test('a running owner request reported interrupted without an end time stays unverified',async()=>{
 const reader=new CodexReader('unused');reader.connect=async()=>{};
 reader.request=async method=>method==='thread/read'?{thread:{source:'vscode'}}:{data:[{id:'live',status:'interrupted',startedAt:100,completedAt:null}],nextCursor:null};
 assert.deepEqual(await reader.status('chat','live'),{status:'unknown',rootTurnId:'live',startedAt:100,completedAt:null});
});
