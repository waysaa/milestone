import {
  appendFileSync,
  existsSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {constructionDataDir} from './construction-install.mjs';
import {turnKey} from './construction-tasks.mjs';
import {taskRequest} from './task-title.mjs';

import {AGY_HOOK_NAME, editAgyHooks, shQuote} from './agy-hook-launcher.mjs';
export {AGY_HOOK_NAME, removeAgyHooks} from './agy-hook-launcher.mjs';
const IDLE_STALE_MS = 15000;
const MISSING_GRACE_MS = 10000;
const MAX_HOOK_TRANSCRIPT_BYTES = 8 * 1024 * 1024;

export function defaultAgyHooksPath(env = process.env) {
  return env.CONSTRUCTION_AGY_HOOKS_PATH || join(homedir(), '.gemini', 'config', 'hooks.json');
}

export function agyEventsPath(dataDir = constructionDataDir()) {
  return join(dataDir, 'agy-events.jsonl');
}

export function shouldAutoInstallAgyHooks(dataDir = constructionDataDir(), env = process.env) {
  if (env.CONSTRUCTION_DISABLE_AGY_HOOKS === '1') return false;
  if (env.CONSTRUCTION_AGY_HOOKS_PATH) return true;
  if (env.CONSTRUCTION_DATA_DIR && resolve(dataDir) !== resolve(join(homedir(), 'Library', 'Application Support', 'Three Era Town'))) {
    return false;
  }
  return true;
}

export function agyHookCommand({
  nodePath = process.execPath,
  dataDir = constructionDataDir(),
  hooksPath = defaultAgyHooksPath(),
  cliPath = fileURLToPath(new URL('./construction-cli.mjs', import.meta.url)),
} = {}) {
  return [nodePath, join(dataDir, 'agy-hook-launcher.mjs'), hooksPath, cliPath].map(shQuote).join(' ') + ' agy-hook';
}

export function installAgyHooks({
  dataDir = constructionDataDir(),
  hooksPath = defaultAgyHooksPath(),
  nodePath = process.execPath,
  cliPath = fileURLToPath(new URL('./construction-cli.mjs', import.meta.url)),
} = {}) {
  mkdirSync(dataDir,{recursive:true,mode:0o700});
  const launcher = join(dataDir,'agy-hook-launcher.mjs');
  const source = new URL('./agy-hook-launcher.mjs',import.meta.url);
  if (!existsSync(launcher) || !readFileSync(launcher).equals(readFileSync(source))) {
    const temp = launcher + '.' + process.pid + '.tmp';
    try { copyFileSync(source,temp); renameSync(temp,launcher); }
    finally { rmSync(temp,{force:true}); }
  }
  const command = agyHookCommand({nodePath, cliPath, hooksPath, dataDir});
  const changed = editAgyHooks(hooksPath, config => {
    config[AGY_HOOK_NAME] = {
      ...config[AGY_HOOK_NAME],
      PreInvocation: [{type: 'command', command, timeout: 5}],
      Stop: [{type: 'command', command, timeout: 5}],
    };
  });
  return {hooksPath, command, changed};
}

export function hasAgyHooks({hooksPath = defaultAgyHooksPath()} = {}) {
  try {
    if (!existsSync(hooksPath)) return false;
    const parsed = JSON.parse(readFileSync(hooksPath, 'utf8'));
    const entry = parsed?.[AGY_HOOK_NAME];
    if (!entry || typeof entry !== 'object' || entry.enabled === false) return false;
    return Array.isArray(entry.PreInvocation) && entry.PreInvocation.length > 0 &&
      Array.isArray(entry.Stop) && entry.Stop.length > 0;
  } catch {
    return false;
  }
}

export function extractAgyRequestText(content) {
  if (typeof content !== 'string') return '';
  const wrapped = content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  if (wrapped) return taskRequest(wrapped[1]);
  const stripped = content
    .replace(/<(ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|SYSTEM_MESSAGE|IDE_CONTEXT|WORKSPACE_CONTEXT)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .trim();
  return taskRequest(stripped);
}

function findLatestUserStepInTranscript(transcriptPath) {
  if (typeof transcriptPath !== 'string' || !transcriptPath) return null;
  try {
    const st = statSync(transcriptPath);
    if (!st.isFile() || st.size === 0 || st.size > MAX_HOOK_TRANSCRIPT_BYTES) return null;
    const raw = readFileSync(transcriptPath, 'utf8');
    let latest = null;
    for (const line of raw.split('\n')) {
      if (!line.includes('"USER_INPUT"') || !line.includes('"USER_EXPLICIT"')) continue;
      let record;
      try { record = JSON.parse(line); } catch { continue; }
      if (record.type === 'USER_INPUT' && record.source === 'USER_EXPLICIT' && Number.isSafeInteger(record.step_index)) {
        const text = extractAgyRequestText(record.content);
        if (text) latest = record.step_index;
      }
    }
    return latest;
  } catch {
    return null;
  }
}

export function recordAgyHookEvent(payload, {dataDir = constructionDataDir(), now = Date.now} = {}) {
  const event = payload?.hookEventName;
  if (!['PreInvocation', 'Stop'].includes(event)) return null;
  const conversationId = typeof payload?.conversationId === 'string' ? payload.conversationId.trim() : '';
  if (!conversationId) return null;
  const transcriptPath = typeof payload?.transcriptPath === 'string' ? payload.transcriptPath : '';
  const workspacePaths = Array.isArray(payload?.workspacePaths)
    ? payload.workspacePaths.filter(p => typeof p === 'string' && p)
    : [];
  const cwd = typeof payload?.cwd === 'string' ? payload.cwd : '';
  const userStepIndex = findLatestUserStepInTranscript(transcriptPath);
  const record = {
    event,
    at: now(),
    conversationId,
    transcriptPath,
    cwd,
    workspacePaths,
    modelName: typeof payload?.modelName === 'string' ? payload.modelName : '',
    lastUserInput: typeof payload?.lastUserInput === 'string' ? payload.lastUserInput.slice(0, 4096) : '',
    ...(userStepIndex != null ? {userStepIndex} : {}),
    ...(Number.isSafeInteger(payload?.invocationNum) ? {invocationNum: payload.invocationNum} : {}),
    ...(Number.isSafeInteger(payload?.initialNumSteps) ? {initialNumSteps: payload.initialNumSteps} : {}),
    ...(Number.isSafeInteger(payload?.executionNum) ? {executionNum: payload.executionNum} : {}),
    ...(typeof payload?.terminationReason === 'string' ? {terminationReason: payload.terminationReason} : {}),
    ...(typeof payload?.error === 'string' && payload.error ? {error: payload.error.slice(0, 512)} : {}),
    ...(typeof payload?.fullyIdle === 'boolean' ? {fullyIdle: payload.fullyIdle} : {}),
    ...(typeof payload?.continuationActive === 'boolean' ? {continuationActive: payload.continuationActive} : {}),
  };
  mkdirSync(dataDir, {recursive: true, mode: 0o700});
  appendFileSync(agyEventsPath(dataDir), JSON.stringify(record) + '\n', {encoding: 'utf8', mode: 0o600});
  return record;
}

export async function handleAgyHook({
  stdin = process.stdin,
  stdout = process.stdout,
  dataDir = constructionDataDir(),
  now = Date.now,
} = {}) {
  let event = '';
  try {
    let raw = '';
    for await (const chunk of stdin) raw += chunk;
    if (raw.trim()) {
      const payload = JSON.parse(raw);
      event = payload?.hookEventName ?? '';
      recordAgyHookEvent(payload, {dataDir, now});
    }
  } catch {
    // Never block or fail Antigravity hook execution.
  }
  stdout.write(event === 'Stop' ? '{"decision":"allow"}\n' : '{}\n');
}

function locateSummariesDb(transcriptPath) {
  if (typeof transcriptPath !== 'string' || !transcriptPath) return null;
  let dir = dirname(transcriptPath);
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, 'conversation_summaries.db');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

function readConversationSummary(dbPath, conversationId) {
  if (!dbPath || !conversationId) return null;
  let db;
  try {
    db = new DatabaseSync(dbPath, {readOnly: true});
    db.exec('PRAGMA busy_timeout=1000;');
    const row = db.prepare(
      'SELECT status, parent_conversation_id, nesting_depth, killed, workspace_uris FROM conversation_summaries WHERE conversation_id = ?'
    ).get(conversationId);
    let hasParent = Boolean(row?.parent_conversation_id) || Number(row?.nesting_depth ?? 0) > 0;
    if (!hasParent) {
      try {
        const parent = db.prepare('SELECT parent_id FROM conversation_parents WHERE conversation_id = ?').get(conversationId);
        if (parent?.parent_id) hasParent = true;
      } catch { /* Older schemas may not have conversation_parents. */ }
    }
    if (!row && !hasParent) return null;
    let project = '';
    if (typeof row?.workspace_uris === 'string' && row.workspace_uris) {
      try {
        const uris = JSON.parse(row.workspace_uris);
        const first = Array.isArray(uris) ? uris[0] : '';
        if (typeof first === 'string' && first.startsWith('file://')) {
          project = fileURLToPath(first);
        }
      } catch {
        const match = row.workspace_uris.match(/file:\/\/[^\s,"'\]]+/);
        if (match) {
          try { project = fileURLToPath(match[0]); } catch {}
        }
      }
    }
    return {
      status: row?.status ?? '',
      isSubagent: hasParent,
      killed: Boolean(row?.killed),
      project,
    };
  } catch {
    return null;
  } finally {
    try { db?.close(); } catch {}
  }
}

export function parseAgyTranscript(transcriptPath) {
  const raw = readFileSync(transcriptPath, 'utf8');
  const turns = [];
  let current = null;
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    let record;
    try { record = JSON.parse(line); } catch { continue; }
    if (record.type === 'USER_INPUT' && record.source === 'USER_EXPLICIT' && Number.isSafeInteger(record.step_index)) {
      const requestText = extractAgyRequestText(record.content);
      if (!requestText) continue;
      const parsedTime = Date.parse(record.created_at);
      current = {
        stepIndex: record.step_index,
        startedAt: Number.isFinite(parsedTime) ? parsedTime : null,
        requestText,
        usage: {inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, totalTokens: 0},
        hasUsage: false,
        hasResponse: false,
      };
      turns.push(current);
      continue;
    }
    if (current && record.type === 'PLANNER_RESPONSE') {
      current.hasResponse = true;
      const input = record.input_tokens;
      const output = record.output_tokens;
      if (Number.isSafeInteger(input) && input >= 0 && Number.isSafeInteger(output) && output >= 0) {
        const cached = Number.isSafeInteger(record.cache_read_tokens) && record.cache_read_tokens >= 0
          ? record.cache_read_tokens
          : 0;
        current.usage.cachedInputTokens += cached;
        current.usage.inputTokens += input + cached;
        current.usage.outputTokens += output;
        current.usage.totalTokens = current.usage.inputTokens + current.usage.outputTokens;
        current.hasUsage = true;
      }
    }
  }
  return turns;
}

function readEventLog(eventsPath, cache) {
  cache.eventLog ??= {ino: null, offset: 0, fragment: '', byConversation: new Map()};
  const state = cache.eventLog;
  if (!existsSync(eventsPath)) return state.byConversation;
  let st;
  try { st = statSync(eventsPath); } catch { return state.byConversation; }
  if (state.ino !== st.ino || st.size < state.offset) {
    state.ino = st.ino;
    state.offset = 0;
    state.fragment = '';
    state.byConversation = new Map();
  }
  if (st.size === state.offset) return state.byConversation;
  const buf = readFileSync(eventsPath);
  const chunk = buf.subarray(state.offset, st.size).toString('utf8');
  state.offset = st.size;
  const lines = (state.fragment + chunk).split('\n');
  state.fragment = lines.pop() ?? '';
  for (const line of lines) {
    if (!line.trim()) continue;
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    if (!ev?.conversationId || !['PreInvocation', 'Stop'].includes(ev.event) || !Number.isFinite(ev.at)) continue;
    let convo = state.byConversation.get(ev.conversationId);
    if (!convo) {
      convo = {conversationId: ev.conversationId, transcriptPath: '', project: '', events: []};
      state.byConversation.set(ev.conversationId, convo);
    }
    if (ev.transcriptPath) convo.transcriptPath = ev.transcriptPath;
    const project = ev.workspacePaths?.[0] || ev.cwd;
    if (project) convo.project = project;
    convo.events.push(ev);
  }
  return state.byConversation;
}

function matchEventToTurn(ev, turns) {
  if (Number.isSafeInteger(ev.userStepIndex)) {
    const exact = turns.find(t => t.stepIndex === ev.userStepIndex);
    if (exact) return exact;
  }
  const candidates = turns.filter(t => t.startedAt == null || t.startedAt <= ev.at + 2000);
  if (!candidates.length) return null;
  if (ev.lastUserInput) {
    const clean = extractAgyRequestText(ev.lastUserInput) || ev.lastUserInput.trim();
    if (clean) {
      for (let i = candidates.length - 1; i >= 0; i--) {
        if (candidates[i].requestText === clean || candidates[i].requestText.startsWith(clean.slice(0, 80))) {
          return candidates[i];
        }
      }
    }
  }
  return candidates.at(-1);
}

function resolveTurnStart(turn, events) {
  const firstPre = events.find(e => e.event === 'PreInvocation')?.at ?? events[0]?.at ?? null;
  if (turn.startedAt == null) return firstPre;
  if (firstPre != null && Math.floor(firstPre / 1000) === Math.floor(turn.startedAt / 1000)) {
    return firstPre;
  }
  return turn.startedAt;
}

export async function discoverAgy(
  {dataDir = constructionDataDir(), boundAt, since, known = [], now = Date.now} = {},
  cache = {},
) {
  const byConversation = readEventLog(agyEventsPath(dataDir), cache);
  cache.conversations ??= new Map();
  cache.missing ??= new Map();
  const stored = new Map(known.map(row => [row.id, row]));
  const updates = [];
  const after = Math.max(boundAt - 1000, (since ?? boundAt) - 15000);
  const currentTime = now();

  // Check known running agy tasks whose conversations are missing from events log
  for (const row of known) {
    if (row.completedAt !== null) continue;
    if (!byConversation.has(row.sessionId)) {
      const firstMissing = cache.missing.get(row.id) ?? currentTime;
      cache.missing.set(row.id, firstMissing);
      if (currentTime - firstMissing >= MISSING_GRACE_MS) {
        updates.push({id: row.id, discard: true});
        cache.missing.delete(row.id);
      }
    }
  }

  for (const convo of byConversation.values()) {
    const liveInConvo = known.filter(row => row.sessionId === convo.conversationId && row.completedAt === null);
    const latestEventAt = convo.events.at(-1)?.at ?? 0;

    let fileStat = null;
    if (convo.transcriptPath) {
      try { fileStat = statSync(convo.transcriptPath); } catch { fileStat = null; }
    }
    if (!fileStat || !fileStat.isFile()) {
      for (const row of liveInConvo) {
        const firstMissing = cache.missing.get(row.id) ?? currentTime;
        cache.missing.set(row.id, firstMissing);
        if (currentTime - firstMissing >= MISSING_GRACE_MS) {
          updates.push({id: row.id, discard: true});
          cache.missing.delete(row.id);
        }
      }
      continue;
    }

    const signature = [convo.events.length, latestEventAt, fileStat.ino, fileStat.size, fileStat.mtimeMs].join('/');
    const checkpoint = cache.conversations.get(convo.conversationId);
    if (!liveInConvo.length && checkpoint?.signature === signature && (latestEventAt < after || currentTime - checkpoint.checked < 60000)) {
      continue;
    }

    const summary = readConversationSummary(locateSummariesDb(convo.transcriptPath), convo.conversationId);
    if (summary?.isSubagent) {
      for (const row of known.filter(row => row.sessionId === convo.conversationId)) updates.push({id: row.id, discard: true});
      cache.conversations.set(convo.conversationId, {signature, checked: currentTime});
      continue;
    }

    let turns;
    try {
      turns = parseAgyTranscript(convo.transcriptPath);
    } catch {
      updates.issue = '部分 agy 会话待读取';
      continue;
    }

    const eventsByStep = new Map();
    for (const ev of convo.events) {
      const turn = matchEventToTurn(ev, turns);
      if (!turn) continue;
      let list = eventsByStep.get(turn.stepIndex);
      if (!list) {
        list = [];
        eventsByStep.set(turn.stepIndex, list);
      }
      list.push(ev);
    }

    const project = convo.project || summary?.project || '';
    for (const turn of turns) {
      const turnEvents = eventsByStep.get(turn.stepIndex);
      if (!turnEvents?.length) continue;
      const id = turnKey('agy:' + convo.conversationId, 'step:' + turn.stepIndex);
      cache.missing.delete(id);
      const prior = stored.get(id);
      const startedAt = resolveTurnStart(turn, turnEvents);
      if (!startedAt || startedAt < boundAt) continue;

      const lastEvent = turnEvents.at(-1);
      const stopped = lastEvent.event === 'Stop';
      const isLatest = turn === turns.at(-1);
      const canceled = stopped && (lastEvent.error || lastEvent.terminationReason !== 'NO_TOOL_CALL');
      const abandoned = (isLatest && summary?.killed) || (!stopped && summary?.status === 'CASCADE_RUN_STATUS_IDLE'
        && currentTime - lastEvent.at >= IDLE_STALE_MS);
      if (canceled || abandoned) {
        if (summary) updates.push({id, discard:true, spentTokens:turn.hasUsage ? turn.usage.totalTokens : prior?.usage?.totalTokens ?? null});
        else if (prior) updates.push({id, discard:true});
        continue;
      }
      const continuing = lastEvent.continuationActive === true || lastEvent.fullyIdle === false;
      const verified = stopped && !continuing && summary && turn.hasResponse &&
        (!isLatest || summary.status === 'CASCADE_RUN_STATUS_IDLE');
      if (!verified && prior?.completedAt && !continuing && stopped) continue;
      const usage = turn.hasUsage ? turn.usage : prior?.usage;
      updates.push({
        id, source: 'agy', sessionId: convo.conversationId, rootId: 'step:' + turn.stepIndex,
        project, requestText: turn.requestText, startedAt,
        completedAt: verified ? Math.max(startedAt, lastEvent.at) : null,
        ...(usage ? {usage} : {}),
      });
    }
    cache.conversations.set(convo.conversationId, {signature, checked: currentTime});
  }

  updates.receivedEvents = [...byConversation.values()].some(convo => convo.events.at(-1)?.at >= boundAt);
  return updates;
}

export function createAgyDiscovery({
  dataDir = constructionDataDir(),
  hooksPath = defaultAgyHooksPath(),
  now = Date.now,
} = {}) {
  let cache, binding;
  return {
    close() {},
    async scan(input) {
      if (binding !== input.boundAt) {
        binding = input.boundAt;
        cache = {};
      }
      const updates = await discoverAgy({...input, dataDir, now}, cache);
      updates.hooksInstalled = hasAgyHooks({hooksPath});
      return updates;
    },
  };
}
