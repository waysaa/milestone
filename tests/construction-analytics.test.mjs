import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openAnalytics} from '../packages/milestone/analytics.mjs';

function fixture(t) {
  const dataDir=mkdtempSync(join(tmpdir(),'town-analytics-'));
  const db=new DatabaseSync(join(dataDir,'construction.sqlite'));
  db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT); CREATE TABLE roots(id TEXT PRIMARY KEY,body TEXT);');
  const time=new Date(2026,10,12,12).getTime();
  let at=time, status=200, revision=0, analytics;
  const calls=[];
  const options={dataDir,token:'phc_test',region:'EU',version:'test',now:()=>at,
    send:async(url,options)=>{calls.push({url,...JSON.parse(options.body)});return new Response(null,{status});}};
  function reopen(){analytics?.close();analytics=openAnalytics(options);return analytics;}
  function world(count,era='ancient'){
    const house={taskIds:count?['private-task-id']:[],builtAt:count>=2?at:null};
    const city={lots:[{},house],max:200,progress:count>=2?1:0};
    db.prepare('INSERT OR REPLACE INTO roots VALUES(?,?)').run('private-task-id',JSON.stringify({source:'agy',
      project:'/private/secret',requestText:'secret task text',completedAt:at}));
    const value={activeEra:era,eras:{ancient:city,medieval:{max:300,progress:3}}};
    const set=db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)');set.run('revision',String(++revision));set.run('world',JSON.stringify(value));
  }
  t.after(()=>{analytics?.close();db.close();rmSync(dataDir,{recursive:true,force:true});});
  return {options,calls,reopen,world,advance(ms){at+=ms;},status(code){status=code;}};
}

test('default-on visits, progress, actual task and house, cross-day revisit and payload allowlist',async t=>{
  const f=fixture(t), a=f.reopen();f.world(0);
  assert.equal(a.enabled(),true);a.observe();await a.flush();assert.deepEqual(f.calls,[]);
  a.observe(true);a.observe(true);f.advance(1000);f.world(1);a.observe();
  f.advance(1000);f.world(2);a.observe();f.world(2,'medieval');a.observe();
  f.advance(86400000);a.observe();a.observe(true);a.observe(true);await a.flush();
  const {url,batch}=f.calls[0];
  assert.equal(url,'https://eu.i.posthog.com/batch/');
  assert.deepEqual(batch.map(e=>e.event),['town_first_opened','town_progress','town_first_task_credited','town_first_house_built','town_progress','town_progress','town_returned']);
  assert.equal(batch[2].properties.source,'agy');assert.equal(batch.at(-1).properties.progress_percent,1);
  assert.equal(new Set(batch.map(e=>e.properties.distinct_id)).size,1);
  assert.doesNotMatch(JSON.stringify(batch),/private|secret|requestText|taskIds|seed/);
  assert.equal(new Set(batch.map(e=>e.uuid)).size,batch.length);
});

test('offline retries keep ids across restarts, withdrawal clears queue, pre-upgrade milestones are not replayed',async t=>{
  const f=fixture(t);f.world(2);f.advance(5000);let a=f.reopen();
  a.observe(true);f.status(503);await a.flush();
  assert.deepEqual(f.calls[0].batch.map(e=>e.event),['town_first_opened','town_progress']);
  a=f.reopen();a.observe(true);await a.flush();assert.deepEqual(f.calls[1],f.calls[0]);
  f.status(200);await a.flush();await a.flush();assert.equal(f.calls.length,3);
  f.advance(86400000);a.observe(true);a.consent(false);await a.flush();assert.equal(f.calls.length,3);
  a=f.reopen();assert.equal(a.enabled(),false);a.observe(true);await a.flush();assert.equal(f.calls.length,3);
  assert.equal(openAnalytics({...f.options,token:'phx_private'}),null);
  assert.equal(openAnalytics({...f.options,region:'https://other.invalid'}),null);
});
