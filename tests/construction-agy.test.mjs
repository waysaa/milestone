import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {PassThrough} from 'node:stream';
import test from 'node:test';
import {
  AGY_HOOK_NAME,
  createAgyDiscovery,
  discoverAgy,
  extractAgyRequestText,
  handleAgyHook,
  hasAgyHooks,
  installAgyHooks,
  removeAgyHooks,
  recordAgyHookEvent,
} from '../runtime/agy-discovery.mjs';
import {createDiscovery} from '../runtime/construction-discovery.mjs';
import {createConstructionService} from '../runtime/construction-service.mjs';
import {constructionTasks, turnKey} from '../runtime/construction-tasks.mjs';

function makeTranscript(baseDir, conversationId, lines) {
  const dir = join(baseDir, 'brain', conversationId, '.system_generated', 'logs');
  mkdirSync(dir, {recursive: true});
  const path = join(dir, 'transcript.jsonl');
  writeFileSync(path, lines.map(row => JSON.stringify(row)).join('\n') + '\n');
  return path;
}

function makeSummariesDb(baseDir, rows) {
  const dbPath = join(baseDir, 'conversation_summaries.db');
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversation_summaries (
      conversation_id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT '',
      parent_conversation_id TEXT NOT NULL DEFAULT '',
      nesting_depth INTEGER NOT NULL DEFAULT 0,
      killed INTEGER NOT NULL DEFAULT 0,
      workspace_uris TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS conversation_parents (
      conversation_id TEXT PRIMARY KEY,
      parent_id TEXT NOT NULL
    );
  `);
  const insert = db.prepare(
    'INSERT OR REPLACE INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const row of rows) {
    insert.run(
      row.conversation_id,
      row.status ?? 'CASCADE_RUN_STATUS_IDLE',
      row.parent_conversation_id ?? '',
      row.nesting_depth ?? 0,
      row.killed ? 1 : 0,
      row.workspace_uris ?? ''
    );
  }
  db.close();
  return dbPath;
}

test('installAgyHooks merges cleanly without clobbering existing hooks and respects enabled flag', t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-hooks-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const hooksPath = join(dir, 'config', 'hooks.json');
  mkdirSync(join(dir, 'config'), {recursive: true});
  writeFileSync(hooksPath, JSON.stringify({
    'user-linter': {PostToolUse: [{matcher: 'edit_file', hooks: [{type: 'command', command: './lint.sh'}]}]},
  }, null, 2));

  assert.equal(hasAgyHooks({hooksPath}), false);
  const first = installAgyHooks({dataDir:dir,hooksPath, nodePath: '/usr/local/bin/node', cliPath: '/opt/town/construction-cli.mjs'});
  assert.equal(first.changed, true);
  assert.equal(hasAgyHooks({hooksPath}), true);

  const saved = JSON.parse(readFileSync(hooksPath, 'utf8'));
  assert.ok(saved['user-linter'], 'existing user hook is preserved');
  assert.equal(saved[AGY_HOOK_NAME].PreInvocation.length, 1);
  assert.equal(saved[AGY_HOOK_NAME].Stop.length, 1);
  assert.match(saved[AGY_HOOK_NAME].Stop[0].command, /agy-hook$/);

  const second = installAgyHooks({dataDir:dir,hooksPath, nodePath: '/usr/local/bin/node', cliPath: '/opt/town/construction-cli.mjs'});
  assert.equal(second.changed, false);

  saved[AGY_HOOK_NAME].enabled = false;
  writeFileSync(hooksPath, JSON.stringify(saved));
  assert.equal(hasAgyHooks({hooksPath}), false);
  installAgyHooks({dataDir:dir,hooksPath,cliPath:'/new/cli.mjs'});
  assert.equal(hasAgyHooks({hooksPath}), false);
  assert.equal(removeAgyHooks(hooksPath,'/old/cli.mjs'),false);
  assert.equal(removeAgyHooks(hooksPath,'/new/cli.mjs'),true);
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(hooksPath))),['user-linter']);
});

test('handleAgyHook responds with valid contract JSON for PreInvocation, Stop, and malformed stdin', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-hook-io-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));

  async function invoke(input) {
    const stdin = new PassThrough();
    const stdout = new PassThrough();
    let out = '';
    stdout.on('data', chunk => { out += chunk.toString('utf8'); });
    const done = handleAgyHook({stdin, stdout, dataDir: dir, now: () => 1796000000000});
    stdin.end(input);
    await done;
    return JSON.parse(out);
  }

  assert.deepEqual(await invoke(JSON.stringify({
    hookEventName: 'PreInvocation',
    conversationId: 'conv-1',
    cwd: '/tmp/proj',
    lastUserInput: '帮我修一下样式',
  })), {});

  assert.deepEqual(await invoke(JSON.stringify({
    hookEventName: 'Stop',
    conversationId: 'conv-1',
    terminationReason: 'NO_TOOL_CALL',
  })), {decision: 'allow'});

  assert.deepEqual(await invoke('{not-json'), {});
});

test('discoverAgy verifies completed turns, follow-ups, continuations, token usage, cancellations, and subagent filtering', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-discover-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const dataDir = join(dir, 'town');
  const agyRoot = join(dir, 'antigravity');

  const boundAt = Date.parse('2026-12-07T10:00:00.000Z');
  const tOld = '2026-12-07T09:59:50Z';
  const t1 = '2026-12-07T10:00:10Z';
  const t2 = '2026-12-07T10:01:00Z';
  const t3 = '2026-12-07T10:02:00Z';

  const mainTranscript = makeTranscript(agyRoot, 'conv-main', [
    {step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: tOld, content: '<USER_REQUEST>\n绑定前的旧任务\n</USER_REQUEST>'},
    {step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: tOld, input_tokens: 100, cache_read_tokens: 0, output_tokens: 50},
    {step_index: 2, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: t1, content: '<USER_REQUEST>\n接入 agy 监听\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>'},
    {step_index: 3, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: t1, input_tokens: 1000, cache_read_tokens: 0, output_tokens: 200},
    {step_index: 4, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: t1, input_tokens: 300, cache_read_tokens: 1000, output_tokens: 150},
    {step_index: 5, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: t2, content: '<USER_REQUEST>\n把标签颜色调柔和一点\n</USER_REQUEST>'},
    {step_index: 6, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: t2, input_tokens: 500, cache_read_tokens: 1500, output_tokens: 100},
    {step_index: 7, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: t3, content: '<USER_REQUEST>\n中途取消的任务\n</USER_REQUEST>'},
  ]);

  const subTranscript = makeTranscript(agyRoot, 'conv-sub', [
    {step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: t1, content: '<USER_REQUEST>\n子代理调研任务\n</USER_REQUEST>'},
    {step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: t1, input_tokens: 500, cache_read_tokens: 0, output_tokens: 80},
  ]);

  makeSummariesDb(agyRoot, [
    {conversation_id: 'conv-main', status: 'CASCADE_RUN_STATUS_RUNNING', workspace_uris: '["file:///Users/test/time"]'},
    {conversation_id: 'conv-sub', status: 'CASCADE_RUN_STATUS_IDLE', parent_conversation_id: 'conv-main', nesting_depth: 1},
  ]);

  // Turn 0 (before boundAt)
  recordAgyHookEvent({
    hookEventName: 'Stop', conversationId: 'conv-main', transcriptPath: mainTranscript,
    userStepIndex: 0, terminationReason: 'NO_TOOL_CALL',
  }, {dataDir, now: () => Date.parse(tOld) + 2000});

  // Turn 1 (step 2): multiple PreInvocations + continuation + final Stop
  recordAgyHookEvent({
    hookEventName: 'PreInvocation', conversationId: 'conv-main', transcriptPath: mainTranscript,
    cwd: '/Users/test/time', invocationNum: 1, lastUserInput: '接入 agy 监听',
  }, {dataDir, now: () => Date.parse(t1) + 200});
  // Manually tag step 2 by simulating transcript at that moment via separate event with exact step
  // Rewrite with explicit step indices to mirror real incremental transcript writes
  rmSync(join(dataDir, 'agy-events.jsonl'));
  const append = (ev) => writeFileSync(join(dataDir, 'agy-events.jsonl'), JSON.stringify(ev) + '\n', {flag: 'a'});
  append({event: 'PreInvocation', at: Date.parse(t1) + 200, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 2, lastUserInput: '接入 agy 监听'});
  append({event: 'PreInvocation', at: Date.parse(t1) + 800, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 2, lastUserInput: '接入 agy 监听'});
  append({event: 'Stop', at: Date.parse(t1) + 1500, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 2, terminationReason: 'NO_TOOL_CALL', continuationActive: true});
  append({event: 'Stop', at: Date.parse(t1) + 3000, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 2, terminationReason: 'NO_TOOL_CALL', fullyIdle: true});

  // Turn 2 (step 5): currently running
  append({event: 'PreInvocation', at: Date.parse(t2) + 100, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 5, lastUserInput: '把标签颜色调柔和一点'});

  // Turn 3 (step 7): started then canceled
  append({event: 'PreInvocation', at: Date.parse(t3) + 100, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 7, lastUserInput: '中途取消的任务'});
  append({event: 'Stop', at: Date.parse(t3) + 900, conversationId: 'conv-main', transcriptPath: mainTranscript, cwd: '/Users/test/time', userStepIndex: 7, terminationReason: 'USER_CANCELED'});

  // Subagent conversation: must be ignored
  append({event: 'PreInvocation', at: Date.parse(t1) + 300, conversationId: 'conv-sub', transcriptPath: subTranscript, cwd: '/Users/test/time', userStepIndex: 0});
  append({event: 'Stop', at: Date.parse(t1) + 1200, conversationId: 'conv-sub', transcriptPath: subTranscript, cwd: '/Users/test/time', userStepIndex: 0, terminationReason: 'NO_TOOL_CALL'});

  const priorCanceledId = turnKey('agy:conv-main', 'step:7');
  const cache = {};
  const updates = await discoverAgy({
    dataDir,
    boundAt,
    since: boundAt,
    known: [{id: priorCanceledId, source: 'agy', sessionId: 'conv-main', rootId: 'step:7', requestText: '中途取消的任务', startedAt: Date.parse(t3), completedAt: null}],
    now: () => Date.parse(t3) + 2000,
  }, cache);

  const byRoot = new Map(updates.filter(u => !u.discard).map(u => [u.rootId, u]));
  assert.deepEqual([...byRoot.keys()], ['step:2', 'step:5']);
  assert.ok(updates.some(u => u.id === priorCanceledId && u.discard === true), 'canceled open task is discarded');

  const first = byRoot.get('step:2');
  assert.equal(first.source, 'agy');
  assert.equal(first.requestText, '接入 agy 监听');
  assert.equal(first.completedAt, Date.parse(t1) + 3000);
  assert.deepEqual(first.usage, {
    inputTokens: 2300,
    cachedInputTokens: 1000,
    outputTokens: 350,
    totalTokens: 2650,
  });

  const running = byRoot.get('step:5');
  assert.equal(running.completedAt, null);
  assert.equal(running.requestText, '把标签颜色调柔和一点');
});

test('multi-source discovery combines agy and codex tasks and keeps working when only one source is available', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'town-multi-source-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const dataDir = join(dir, 'town');
  const agyRoot = join(dir, 'antigravity');
  const hooksPath = join(dir, 'hooks.json');
  installAgyHooks({dataDir:dir,hooksPath, nodePath: process.execPath, cliPath: '/tmp/construction-cli.mjs'});

  const boundAt = Date.parse('2026-12-07T10:00:00.000Z');
  const t1 = '2026-12-07T10:00:05Z';
  const transcript = makeTranscript(agyRoot, 'conv-live', [
    {step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: t1, content: '<USER_REQUEST>\n用 agy 建第一间屋\n</USER_REQUEST>'},
    {step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: t1, input_tokens: 400, cache_read_tokens: 100, output_tokens: 60},
  ]);
  mkdirSync(dataDir, {recursive: true});
  writeFileSync(join(dataDir, 'agy-events.jsonl'), JSON.stringify({
    event: 'Stop',
    at: Date.parse(t1) + 1200,
    conversationId: 'conv-live',
    transcriptPath: transcript,
    cwd: '/Users/test/time',
    userStepIndex: 0,
    terminationReason: 'NO_TOOL_CALL',
  }) + '\n');

  makeSummariesDb(agyRoot,[{conversation_id:'conv-live'}]);

  // Case 1: Codex unavailable, agy connected -> service stays connected and credits agy work
  const agyOnlyDiscovery = createDiscovery({
    dataDir,
    hooksPath,
    codex: {close() {}, async scan() { throw Error('找不到 Codex'); }},
    agy: createAgyDiscovery({dataDir, hooksPath, now: () => Date.parse(t1) + 2000}),
  });
  let svc = createConstructionService({dataDir, port: 0, discovery: agyOnlyDiscovery, now: () => boundAt, interval: 60000});
  try {
    await svc.scan();
    const snap = await svc.snapshot();
    assert.equal(snap.connected, true);
    assert.equal(snap.sources.agy.connected, true);
    assert.equal(snap.sources.codex.connected, false);
    assert.match(snap.issue, /仅监听 agy/);
    assert.equal(snap.tasks.length, 1);
    assert.equal(snap.tasks[0].source, 'agy');
    assert.equal(snap.world.eras.ancient.sites[0].earned, 1);
  } finally {
    await svc.close();
  }

  // Case 2: Both codex and agy connected -> both contribute to the same town
  const bothDiscovery = createDiscovery({
    dataDir,
    hooksPath,
    codex: {
      close() {},
      async scan() {
        return [{
          id: turnKey('codex-thread', 'turn-1'),
          source: 'codex',
          sessionId: 'codex-thread',
          rootId: 'turn-1',
          project: '/Users/test/time',
          requestText: '用 codex 继续建设',
          startedAt: Date.parse(t1) + 3000,
          completedAt: Date.parse(t1) + 4000,
        }];
      },
    },
    agy: createAgyDiscovery({dataDir, hooksPath, now: () => Date.parse(t1) + 5000}),
  });
  svc = createConstructionService({dataDir, port: 0, discovery: bothDiscovery, now: () => boundAt, interval: 60000});
  try {
    await svc.scan();
    const snap = await svc.snapshot();
    assert.equal(snap.connected, true);
    assert.equal(snap.issue, '');
    assert.equal(snap.sources.agy.connected, true);
    assert.equal(snap.sources.codex.connected, true);
    assert.deepEqual(snap.tasks.map(task => task.source), ['agy', 'codex']);
    assert.equal(snap.world.eras.ancient.sites[0].earned, 2);
  } finally {
    await svc.close();
  }
});

test('extractAgyRequestText strips wrapper tags and legacy rows default source to codex', () => {
  assert.equal(
    extractAgyRequestText('<USER_REQUEST>\n实现双源监听\n</USER_REQUEST>\n<ADDITIONAL_METADATA>meta</ADDITIONAL_METADATA>'),
    '实现双源监听'
  );
  const [legacy] = constructionTasks([{
    id: 'legacy-1',
    sessionId: 's1',
    project: 'time',
    requestText: '旧存档任务',
    startedAt: 1000,
    completedAt: 2000,
  }]);
  assert.equal(legacy.source, 'codex');
});


test('usage survives cancellation and reload, while successive scans credit only verified final responses', async t => {
  const dir = mkdtempSync(join(tmpdir(),'town-agy-lifecycle-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const hooksPath=join(dir,'hooks.json'), dataDir=join(dir,'town'), boundAt=Date.now()-10000;
  installAgyHooks({dataDir,hooksPath});
  const discovery=()=>createDiscovery({dataDir,hooksPath,expectAgyHooks:true,
    codex:{async scan(){throw Error('Codex unavailable');},close(){}}});
  const open=()=>createConstructionService({dataDir,discovery:discovery(),now:()=>boundAt});
  let svc=open();
  t.after(()=>svc.close());
  async function check(earned,total,connected){
    await svc.scan();
    const snap=await svc.snapshot();
    assert.equal(snap.world.eras.ancient.sites[0]?.earned ?? 0,earned);
    assert.equal(snap.tokenUsage.total,total);
    assert.equal(snap.connected,connected);
    return snap;
  }
  const pending=await check(0,0,false);
  assert.equal(pending.sources.agy.hooksInstalled,true);
  assert.match(pending.issue,/等待首次任务/);
  const ids=['canceled','completed'];
  makeSummariesDb(dir,ids.map(conversation_id=>({conversation_id})));
  for(const [index,id] of ids.entries()){
    const transcriptPath=makeTranscript(dir,id,[
      {step_index:0,source:'USER_EXPLICIT',type:'USER_INPUT',created_at:new Date(boundAt+1000).toISOString(),content:'任务 '+id},
      {step_index:1,source:'MODEL',type:'PLANNER_RESPONSE',input_tokens:11,cache_read_tokens:3,output_tokens:1},
    ]);
    const stop = extra=>recordAgyHookEvent({hookEventName:'Stop',conversationId:id,transcriptPath,
      terminationReason:'NO_TOOL_CALL',...extra},{dataDir});
    stop({fullyIdle:false,continuationActive:true});
    await check(0,15*(index+1),true);
    stop(index===0?{terminationReason:'USER_CANCELED'}:{fullyIdle:true,continuationActive:false});
    const state=await check(index,15*(index+1),true);
    assert.equal(state.tasks.length,index);
  }
  await svc.close();svc=open();
  const state=await check(1,30,true);
  assert.deepEqual(state.tokenUsage,{total:30,missing:0,measured:2});
  await check(1,30,true);
});
