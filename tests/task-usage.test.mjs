import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readTaskUsage} from '../runtime/task-usage.mjs';
const start=(turn,root=turn)=>({type:'event_msg',payload:{type:'task_started',turn_id:turn,root_turn_id:root}});
const count=(input,output,cache=0)=>({type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{input_tokens:input,output_tokens:output,total_tokens:input+output,cached_input_tokens:cache}}}});
const complete={type:'event_msg',payload:{type:'task_complete'}};
async function fixture(records,fn){const dir=mkdtempSync(join(tmpdir(),'town-usage-')),path=join(dir,'rollout.jsonl');try{writeFileSync(path,records.map(r=>JSON.stringify(r)).join('\n')+'\n');await fn(path);}finally{rmSync(dir,{recursive:true,force:true});}}

test('usage counts cumulative deltas once, combines continuations and excludes unrelated requests',async()=>{
 await fixture([start('older'),count(100,10,50),complete,start('root'),count(300,30,150),count(300,30,150),complete,start('other'),count(400,40,170),complete,start('continued','root'),count(600,60,270),complete],async path=>{
  assert.deepEqual(await readTaskUsage(path,'root'),{inputTokens:400,outputTokens:40,totalTokens:440,cachedInputTokens:200});
  assert.deepEqual(await readTaskUsage(path,'other'),{inputTokens:100,outputTokens:10,totalTokens:110,cachedInputTokens:20});
  assert.equal(await readTaskUsage(path,'missing'),undefined);
 });
});
test('missing and reset counters stay unavailable, while recorded zero remains zero',async()=>{
 assert.equal(await readTaskUsage('/not-a-real-rollout','root'),undefined);
 await fixture([start('root'),complete],async path=>assert.equal(await readTaskUsage(path,'root'),undefined));
 await fixture([start('root'),count(0,0),complete],async path=>assert.equal((await readTaskUsage(path,'root')).totalTokens,0));
 await fixture([start('root'),count(100,10),count(20,2),complete],async path=>assert.equal(await readTaskUsage(path,'root'),undefined));
});
test('an unknown cached-input baseline is omitted instead of counted as zero',async()=>{
 const first=count(100,10);delete first.payload.info.total_token_usage.cached_input_tokens;
 await fixture([start('older'),first,complete,start('root'),count(300,30,150),complete],async path=>{
  assert.deepEqual(await readTaskUsage(path,'root'),{inputTokens:200,outputTokens:20,totalTokens:220});
 });
});
