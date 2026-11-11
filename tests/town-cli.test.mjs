import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,existsSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import net from 'node:net';
import {DatabaseSync} from 'node:sqlite';

test('packaged hooks spool immediately, launch one shared runtime, and retain data across stop/reinstall',async()=>{
 const plugin=resolve('dist/town-npm/package'),node=process.execPath,cli=join(plugin,'runtime/cli.mjs');
 assert.ok(existsSync(cli),'build the npm package first');
 const data=mkdtempSync(join(tmpdir(),'little-town-cli-')),server=net.createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));
 const env={...process.env,TOWN_DATA_DIR:data,TOWN_PORT:String(port),CODEX_HOME:join(data,'codex'),TOWN_LAUNCH_AGENTS_DIR:join(data,'agents'),PATH:'/usr/bin:/bin:/usr/sbin:/sbin'};mkdirSync(env.CODEX_HOME);
 const releaseFile=join(plugin,'runtime/release.json'),originalRelease=readFileSync(releaseFile,'utf8');
 const run=(command,input,extra=[])=>spawnSync(node,[cli,command,...extra],{env,input,encoding:'utf8',timeout:12000});
 const live=async()=>{try{const r=await fetch(`http://127.0.0.1:${port}/api/health`);return r.ok?await r.json():undefined;}catch{}};
 try{
  assert.equal(run('status').status,0,'the first-run setup loads the bundled runtime before lifecycle hooks');
  const begin=performance.now(),hook=run('hook',JSON.stringify({hook_event_name:'UserPromptSubmit',session_id:'isolated-hook-test',turn_id:'one',prompt:'检查本机任务队列是否持久保存'}));
  assert.equal(hook.status,0,hook.stderr);assert.equal(hook.stdout.trim(),'{}');assert.ok(performance.now()-begin<1000,'hooks finish inside the interrupt budget');
  for(let i=0;i<70&&!await live();i++)await new Promise(r=>setTimeout(r,100));assert.ok(await live());
  const answer=run('hook',JSON.stringify({hook_event_name:'UserPromptSubmit',session_id:'isolated-hook-test',turn_id:'answer',prompt:'<send_user_message_question_reply>\n'+JSON.stringify([{questionItemId:'a-long-internal-id-'.repeat(20),question:'确认连接？',answer:'已重新信任'}])+'\n</send_user_message_question_reply>'}));assert.equal(answer.status,0);
  const first=JSON.parse(readFileSync(join(data,'connection.json'),'utf8'));
  const wake=()=>new Promise((resolve,reject)=>{const p=spawn(node,[cli,'wake'],{env,stdio:'ignore'});p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error(String(code))));});await Promise.all([wake(),wake()]);
  assert.equal(JSON.parse(readFileSync(join(data,'connection.json'),'utf8')).pid,first.pid);
  await new Promise(r=>setTimeout(r,1600));assert.equal(run('stop').status,0);assert.ok(existsSync(join(data,'town.sqlite')));
  const captured=['inbox','processed'].flatMap(folder=>readdirSync(join(data,folder)).filter(n=>n.endsWith('.json')).map(n=>JSON.parse(readFileSync(join(data,folder,n),'utf8')))).find(p=>p.event?.taskId==='answer');assert.equal(captured?.event.title,'已重新信任','structured replies expose the human answer instead of internal metadata, before truncating the title');
  const db=new DatabaseSync(join(data,'town.sqlite'),{readOnly:true});assert.ok(db.prepare('SELECT count(*) AS n FROM inbox_events').get().n>=1,'work remains durable with no viewer');db.close();
  assert.equal(run('wake').status,0);assert.ok(!await live(),'stopping prevents subsequent hooks from waking the runtime');assert.equal(run('open',undefined,['--no-open','--no-autostart']).status,0);assert.ok(await live());assert.equal(run('clear-data').status,1);assert.ok(await live(),'missing confirmation cannot stop or erase the town');
  const prior=JSON.parse(readFileSync(join(data,'connection.json'),'utf8'));writeFileSync(releaseFile,JSON.stringify({...JSON.parse(originalRelease),releaseId:'isolated-upgrade-check'}));assert.equal(run('wake').status,0);assert.notEqual(JSON.parse(readFileSync(join(data,'connection.json'),'utf8')).pid,prior.pid,'an upgrade replaces the old runtime');assert.ok(existsSync(join(data,'town.sqlite')));writeFileSync(releaseFile,originalRelease);
  assert.equal(run('uninstall').status,0);assert.ok(existsSync(join(data,'town.sqlite')),'uninstall preserves user progress');
  assert.equal(run('clear-data',undefined,['--confirm']).status,0);const marker=JSON.parse(readFileSync(join(data,'activation.json'),'utf8'));assert.ok(marker.clearedAt>0);assert.ok(!existsSync(join(data,'town.sqlite')));
 }finally{writeFileSync(releaseFile,originalRelease);run('stop');rmSync(data,{recursive:true,force:true});}
});
