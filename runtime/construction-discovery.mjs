import {accessSync, constants, createReadStream, statSync} from 'node:fs';
import {homedir} from 'node:os';
import {delimiter, join} from 'node:path';
import {CodexReader} from './codex-reader.mjs';
import {taskRequest} from './task-title.mjs';
import {readTaskUsages} from './task-usage.mjs';
import {normalizeSource, turnKey} from './construction-tasks.mjs';
import {createAgyDiscovery, defaultAgyHooksPath, shouldAutoInstallAgyHooks} from './agy-discovery.mjs';
import {constructionDataDir} from './construction-install.mjs';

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

export function createCodexDiscovery(binary) {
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

export function createDiscovery(options) {
  const opts = typeof options === 'string' ? {binary: options} : (options ?? {});
  const dataDir = opts.dataDir ?? constructionDataDir();
  const hooksPath = opts.hooksPath ?? defaultAgyHooksPath();
  const codex = opts.codex ?? createCodexDiscovery(opts.binary);
  const agy = opts.agy ?? createAgyDiscovery({dataDir, hooksPath});
  const expectAgyHooks = opts.expectAgyHooks ?? shouldAutoInstallAgyHooks(dataDir);
  return {
    close() {
      codex?.close?.();
      agy?.close?.();
    },
    async scan(input) {
      const known = input.known ?? [];
      const codexKnown = known.filter(row => normalizeSource(row.source) === 'codex');
      const agyKnown = known.filter(row => normalizeSource(row.source) === 'agy');
      const [codexResult, agyResult] = await Promise.allSettled([
        codex.scan({...input, since:input.sinceBySource?.codex ?? input.since, known: codexKnown}),
        agy.scan({...input, since:input.sinceBySource?.agy ?? input.since, known: agyKnown}),
      ]);
      const updates = [];
      const sources = {
        codex: {connected: false, issue: ''},
        agy: {connected: false, hooksInstalled: false, issue: ''},
      };
      if (codexResult.status === 'fulfilled') {
        updates.push(...codexResult.value);
        sources.codex = {connected: true, issue: codexResult.value.issue || ''};
      } else {
        sources.codex = {connected: false, issue: codexResult.reason?.message || '无法读取本机 codex'};
      }
      if (agyResult.status === 'fulfilled') {
        updates.push(...agyResult.value);
        const hooksInstalled = Boolean(agyResult.value.hooksInstalled);
        sources.agy = {
          connected: hooksInstalled && Boolean(agyResult.value.receivedEvents),
          hooksInstalled,
          issue: agyResult.value.issue || '',
        };
      } else {
        sources.agy = {connected: false, hooksInstalled: false, issue: agyResult.reason?.message || '无法读取本机 agy'};
      }
      const issues = [];
      if (sources.codex.issue) issues.push(sources.codex.issue);
      if (sources.agy.issue) issues.push(sources.agy.issue);
      if (!sources.codex.connected && sources.agy.connected) {
        issues.push('当前仅监听 agy');
      } else if (!sources.agy.connected && expectAgyHooks) {
        issues.push(sources.agy.hooksInstalled ? 'agy 已配置，等待首次任务事件' : 'agy 钩子已停用或尚未安装');
      }
      if (issues.length) updates.issue = issues.join('；');
      updates.sources = sources;
      return updates;
    },
  };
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
  // Old ledger rows can predate usage collection. Reopen their thread to recover
  // recorded counters, without rescanning unavailable history on every poll.
  cache.usageChecked ??= new Map();
  for (const row of known) {
    if (threads.has(row.sessionId)) continue;
    if (row.completedAt != null) {
      if (row.usage || !row.rootId || Date.now()-(cache.usageChecked.get(row.sessionId) ?? 0)<600000) continue;
      cache.usageChecked.set(row.sessionId,Date.now());
    }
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
    let usageByRoot;
    const ledgerRows = known.filter(row => row.sessionId === thread.id);
    const missingUsage = ledgerRows.filter(row => row.completedAt != null && !row.usage);
    if (missingUsage.length) {
      usageByRoot = await readTaskUsages(thread.path);
      for (const row of missingUsage) {
        const usage = usageByRoot?.get(row.rootId);
        if (usage) updates.push({...row, usage});
      }
    }
    const liveInThread = ledgerRows.filter(row => row.completedAt === null);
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
      const requestText = nativePrompt(root);
      if (!requestText) continue;
      let canceled = last.status === 'failed' || (last.status === 'interrupted' && last.completedAt != null);
      if (last.status === 'interrupted' && !canceled) {
        aborted ??= await abortedTurns(thread.path,cache.rollouts);
        canceled = aborted.has(last.id);
      }
      if (canceled) {
        usageByRoot ??= await readTaskUsages(thread.path) ?? new Map();
        updates.push({id, discard:true, spentTokens:usageByRoot.get(root.id)?.totalTokens ?? prior?.usage?.totalTokens ?? null});
        continue;
      }
      const completedAt = last.status === 'completed' ? ms(last.completedAt) : null;
      if (last.status === 'completed' && !completedAt) continue;
      if (prior?.completedAt && !completedAt) continue;
      usageByRoot ??= await readTaskUsages(thread.path) ?? new Map();
      const usage = usageByRoot.get(root.id) ?? prior?.usage;
      updates.push({id, source:'codex', sessionId:thread.id, rootId:root.id, project:thread.cwd || '', requestText, startedAt:start,
        completedAt: prior?.completedAt ?? completedAt, ...(usage ? {usage} : {})});
    }
    cache.threads.set(thread.id,{signature,checked:Date.now()});
    if (!aborted && thread.path) cache.rollouts.delete(thread.path);
  }
  return updates;
}
