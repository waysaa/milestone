import {accessSync, constants, createReadStream, statSync} from 'node:fs';
import {homedir} from 'node:os';
import {delimiter, join} from 'node:path';
import {CodexReader} from './codex-reader.mjs';
import {taskRequest} from './task-title.mjs';
import {readTaskUsage} from './task-usage.mjs';
import {turnKey} from './construction-tasks.mjs';

const ms = n => Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : null;
const userSources = ['vscode', 'cli', 'exec', 'appServer'];

function nativePrompt(turn) {
  for (const item of turn.items ?? []) {
    if (item.type !== 'userMessage') continue;
    const raw = item.content?.filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    if (!raw || /^(?:<codex_internal_context\b|<subagent_notification\b|<turn_aborted\b|This is an app-generated request|Message Type: (?:MESSAGE|NEW_TASK|FINAL_ANSWER))/i.test(raw)) continue;
    const request = taskRequest(raw);
    if (request) return request;
  }
}

async function abortedTurns(path, cache) {
  if (!path) return new Set();
  let file;
  try { file = statSync(path); } catch { return new Set(); }
  let prior = cache.get(path);
  if (!prior || prior.ino !== file.ino || prior.offset > file.size) {
    prior = {ino:file.ino, offset:0, active:null, aborted:new Set()};
  }
  if (file.size === prior.offset) return prior.aborted;
  const input = createReadStream(path,{encoding:'utf8',start:prior.offset,end:file.size-1});
  let fragment = '', offset = prior.offset, active = prior.active;
  const aborted = new Set(prior.aborted);
  try {
    for await (const chunk of input) {
      const lines = (fragment + chunk).split('\n');
      fragment = lines.pop();
      for (const line of lines) {
        offset += Buffer.byteLength(line)+1;
        if (!line.includes('task_started') && !line.includes('turn_aborted')) continue;
        let r;
        try { r = JSON.parse(line); } catch { continue; }
        if (r.type !== 'event_msg') continue;
        if (r.payload?.type === 'task_started') active = r.payload.turn_id ?? r.payload.turn_attribution?.turn_id;
        if (r.payload?.type === 'turn_aborted') aborted.add(r.payload.turn_id ?? active);
      }
    }
    cache.set(path,{ino:file.ino,offset,active,aborted});
  } catch { return prior.aborted; }
  finally { input.destroy(); }
  return aborted;
}

async function pages(reader, method, args, visit) {
  const seen = new Set();
  let cursor;
  do {
    const page = await reader.request(method, {...args, ...(cursor ? {cursor} : {})});
    if (!Array.isArray(page?.data)) throw Error('Codex 未完整返回任务列表');
    if (!await visit(page.data)) break;
    cursor = page.nextCursor;
    if (cursor && seen.has(cursor)) throw Error('Codex 分页未推进');
    seen.add(cursor);
  } while (cursor);
}

export function findCodexBinary(env = process.env, applicationDirs = [join(homedir(), 'Applications'), '/Applications']) {
  const override = env.CONSTRUCTION_CODEX_BIN || env.TOWN_CODEX_BIN;
  if (override) return override;

  const candidates = (env.PATH || '').split(delimiter).filter(Boolean).map(dir => join(dir, 'codex'));
  for (const dir of applicationDirs) {
    candidates.push(join(dir, 'ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex'),
      join(dir, 'Codex.app/Contents/Resources/codex'));
  }
  for (const path of candidates) {
    try {
      accessSync(path, constants.X_OK);
      if (statSync(path).isFile()) return path;
    } catch { /* Try the next install location. */ }
  }
  throw Error('找不到 Codex。请安装 Codex 桌面应用，或将 codex 命令加入终端 PATH 后重新启动采集器。');
}

export function createDiscovery(binary) {
  let reader, cache, binding;
  return {close:() => reader?.close(), async scan(input) {
    reader ??= new CodexReader(binary || findCodexBinary());
    if (binding !== input.boundAt) {
      binding = input.boundAt;
      cache = {rollouts:new Map(), threads:new Map()};
    }
    try {
      return await discover(reader, input, cache);
    } catch (error) {
      reader.close();
      reader = undefined;
      throw error;
    }
  }};
}

// Query both lists after a restart. Only the verified turn end time can earn
// credit; thread timestamps are used solely to bound discovery and catch-up.
export async function discover(reader, {boundAt, since, known = []}, cache = {rollouts:new Map(), threads:new Map()}) {
  await reader.connect();
  const after = Math.max(boundAt - 1000, since - 15000);
  const threads = new Map();
  for (const archived of [false, true]) {
    await pages(reader, 'thread/list', {sortKey:'updated_at', limit:50, archived, sourceKinds:userSources}, threadsPage => {
      for (const thread of threadsPage) {
        if (ms(thread.updatedAt) < after) return false;
        if (thread.ephemeral || thread.parentThreadId || thread.agentRole || !userSources.includes(thread.source)) continue;
        threads.set(thread.id, thread);
      }
      return true;
    });
  }
  const updates = [];
  cache.missing ??= new Map();
  function retryThread(id,error) {
    const gone = ['thread not found: '+id,'no rollout found for thread id '+id].includes(error?.message);
    if (gone) {
      const first = cache.missing.get(id);
      if (first !== undefined && Date.now()-first >= 10000) {
        for (const row of known.filter(row => row.sessionId === id && row.completedAt == null)) updates.push({id:row.id,discard:true});
        return;
      }
      cache.missing.set(id,first ?? Date.now());
    } else { cache.missing.delete(id); }
    updates.issue = '部分 Codex 会话待读取';
  }
  const stored = new Map(known.map(row => [row.id, row]));
  for (const row of known) {
    if (row.completedAt !== null || threads.has(row.sessionId)) continue;
    try {
      const {thread} = await reader.request('thread/read', {threadId:row.sessionId});
      if (thread) threads.set(thread.id, thread);
    } catch(e) { retryThread(row.sessionId,e); }
  }
  for (const thread of threads.values()) {
    const checkpoint = cache.threads.get(thread.id);
    let signature;
    if (thread.path) {
      try { const f = statSync(thread.path); signature = [thread.updatedAt,f.ino,f.size,f.mtimeMs].join('/'); } catch {}
    }
    if (signature && checkpoint?.signature === signature && Date.now()-checkpoint.checked < 60000) continue;
    const liveInThread = known.filter(row => row.sessionId === thread.id && row.completedAt === null);
    const cutoff = Math.max(boundAt, Math.min(after, ...liveInThread.map(row => row.startedAt)));
    const turns = [];
    try {
      await pages(reader, 'thread/turns/list', {threadId:thread.id, limit:24, sortDirection:'desc', itemsView:'summary'}, data => {
        turns.push(...data);
        return data.length > 0 && data.some(t => (ms(t.startedAt) ?? 0) + 1000 >= cutoff || ms(t.completedAt) >= cutoff);
      });
      cache.missing.delete(thread.id);
    } catch(e) { retryThread(thread.id,e); continue; }
    const latest = new Map();
    for (const t of turns) {
      const rootId = t.rootTurnId || t.id;
      if (!latest.has(rootId)) latest.set(rootId, t);
    }
    let aborted;
    for (const root of turns) {
      if ((root.rootTurnId || root.id) !== root.id) continue;
      const last = latest.get(root.id), id = turnKey(thread.id, root.id), prior = stored.get(id);
      const promptTime = root.items?.find(item => item.type === 'userMessage' && Number.isFinite(item.startedAtMs))?.startedAtMs;
      const start = promptTime ?? ms(root.startedAt);
      if (!start || start < boundAt || (thread.forkedFromId && start < ms(thread.createdAt))) continue;
      if (prior?.completedAt && prior.usage && last.status === 'completed') continue;
      const requestText = nativePrompt(root);
      if (!requestText) continue;
      if (last.status === 'failed' || (last.status === 'interrupted' && last.completedAt != null)) {
        if (prior && !prior.completedAt) updates.push({id, discard:true});
        continue;
      }
      if (last.status === 'interrupted') {
        aborted ??= await abortedTurns(thread.path,cache.rollouts);
        if (aborted.has(last.id)) {
          if (prior && !prior.completedAt) updates.push({id,discard:true});
          continue;
        }
      }
      const completedAt = last.status === 'completed' ? ms(last.completedAt) : null;
      if (last.status === 'completed' && !completedAt) continue;
      if (prior?.completedAt && !completedAt) continue;
      const usage = completedAt ? prior?.usage ?? await readTaskUsage(thread.path, root.id) : undefined;
      updates.push({id, sessionId:thread.id, rootId:root.id, project:thread.cwd || '', requestText, startedAt:start,
        completedAt: prior?.completedAt ?? completedAt, ...(usage ? {usage} : {})});
    }
    cache.threads.set(thread.id,{signature,checked:Date.now()});
    if (!aborted && thread.path) cache.rollouts.delete(thread.path);
  }
  return updates;
}
