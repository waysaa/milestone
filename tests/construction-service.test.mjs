import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {discover} from '../runtime/construction-discovery.mjs';
import {createConstructionService} from '../runtime/construction-service.mjs';
import {turnKey} from '../runtime/construction-tasks.mjs';

const now = 1795751111234;
const sec = Math.floor(now/1000);
const prompt = (id,text,at=now+30) => ({id,rootTurnId:id,startedAt:sec,completedAt:sec+2,status:'completed',items:[{type:'userMessage',startedAtMs:at,content:[{type:'text',text}]}]});
const thread = (id,opts) => ({id,source:'vscode',updatedAt:sec+3,cwd:'/private/test',...opts});

test('discover real roots across projects and archive, by native millisecond and latest continuation status',async () => {
  const roots = [prompt('old','绑定之前',now-1),prompt('auth','做登录页'),prompt('bill','做订单导出'),prompt('admin','<codex_internal_context>injected</codex_internal_context>'),prompt('no-end','未获核验')];
  roots.at(-1).completedAt = null;
  const continuation = {...prompt('auto','继续'),rootTurnId:'bill',status:'inProgress',completedAt:null};
  const requests = [];
  const reader = {connect:async()=>{},request:async(method,args) => {
    if (method==='thread/list') return {data:args.archived ? [thread('archive')] : [thread('work'),thread('sub',{source:{subAgent:{}}})]};
    requests.push(args.threadId);
    return {data:args.threadId==='work'?[continuation,...roots]:[prompt('archived','画公园') ]};
  }};
  const rows = await discover(reader,{boundAt:now,since:now});
  assert.deepEqual(requests,['work','archive']);
  assert.deepEqual(rows.map(t=>[t.rootId,t.completedAt]),[['auth',(sec+2)*1000],['bill',null],['archived',(sec+2)*1000]]);
  assert.equal(rows[0].startedAt,now+30);
});

test('confirmed missing or interrupted open requests retire independently, and past completed work survives',async () => {
  const dir = mkdtempSync(join(tmpdir(),'era-missing-'));
  const path = join(dir,'rollout.jsonl');
  const abort = {...prompt('aborted','修复'),status:'interrupted',completedAt:null};
  const known = ['deleted-open','deleted-done'].map((id,i)=>({id,sessionId:'deleted',completedAt:i?now:null}));
  known.push({id:turnKey('work','aborted'),sessionId:'work',completedAt:null,startedAt:now});
  writeFileSync(path,JSON.stringify({type:'event_msg',payload:{type:'turn_aborted',turn_id:'aborted'}})+'\n');
  const reader = {connect:async()=>{},request:async(method,args) => {
    if (method==='thread/list') return {data:args.archived?[]:[thread('work',{path})]};
    if (method==='thread/read') throw Error('thread not found: deleted');
    return {data:[abort,prompt('done','制作木屋')]};
  }};
  try {
    const cache = {threads:new Map(),rollouts:new Map(),missing:new Map([['deleted',Date.now()-30000]])};
    const result = await discover(reader,{boundAt:now,since:now,known},cache);
    assert.ok(result.some(r=>r.id==='deleted-open' && r.discard));
    assert.ok(!result.some(r=>r.id==='deleted-done'));
    assert.ok(result.some(r=>r.id===turnKey('work','aborted') && r.discard));
    assert.ok(result.some(r=>r.rootId==='done' && r.completedAt));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('durable settlement without a browser, restart, deduplication, authorised corrections and local API access',async ()=>{
  const dir = mkdtempSync(join(tmpdir(),'era-service-'));
  const events=['实现登录页面','另做订单导出'].map((text,i)=>({id:'root'+i,sessionId:'sid',project:'time',requestText:text,startedAt:now+i,completedAt:now+100+i}));
  let batch=events;
  const discovery = {close(){},async scan(){return batch;}};
  let svc = createConstructionService({dataDir:dir,port:0,discovery,now:()=>now,interval:60000});
  try {
    await svc.start(); await svc.scan();
    const db = new DatabaseSync(join(dir,'construction.sqlite'),{readOnly:true});
    const read = key=>JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(key).value);
    assert.equal(read('world').eras.ancient.progress>0,true,'settled on disk before first viewer request');
    const layouts=read('manifests'),seeds=read('seeds'),revision=read('revision');
    assert.deepEqual(read('assignments'),{root0:'root0',root1:'root1'});
    assert.equal(layouts.ancient.length,200); assert.equal(layouts.medieval.length,300);
    await svc.scan();assert.equal(read('revision'),revision);
    await svc.close(); batch=[];
    svc=createConstructionService({dataDir:dir,port:0,discovery,interval:60000});
    await svc.start(); await svc.scan();
    const base='http://127.0.0.1:'+svc.server.address().port+'/api/construction/';
    for (const origin of ['https://example.com','http://127.0.0.1:8888','null']) {
      assert.equal((await fetch(base+'session',{headers:{origin}})).status,403);
    }
    assert.equal((await fetch(base+'state')).status,401);
    const {token}=await (await fetch(base+'session',{headers:{origin:'http://localhost:5173'}})).json();
    const headers={Authorization:'Bearer '+token};
    const snapshot=await (await fetch(base+'state',{headers})).json();
    assert.deepEqual(snapshot.seeds,seeds);assert.equal(snapshot.boundAt,now);
    assert.equal(snapshot.tasks.length,2);assert.deepEqual(read('manifests'),layouts);
    assert.deepEqual(await (await fetch(base+'state?since='+snapshot.revision,{headers})).json(),{revision:snapshot.revision});
    const corrected=await (await fetch(base+'assign',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({turnId:'root1',taskId:'root0'})})).json();
    assert.equal(corrected.tasks.length,1);assert.deepEqual(read('world'),corrected.world);
    assert.equal(corrected.world.eras.ancient.progress,0,'one verified source alone cannot finish the first home');
    assert.equal((await fetch(base+'debug/grow',{method:'POST',headers})).status,404);
    db.close();
  }finally{await svc.close();rmSync(dir,{recursive:true,force:true});}
});
