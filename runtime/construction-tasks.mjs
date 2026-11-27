import {createHash} from 'node:crypto';

export function turnKey(sessionId, rootId) {
  return createHash('sha256').update(JSON.stringify([sessionId, rootId])).digest('hex');
}

const segmenter = new Intl.Segmenter('zh', {granularity: 'word'});
const generic = new Set(('现在 开始 之前 之后 这个 这些 一个 一下 一些 可以 然后 完成 需要 帮我 请 帮 做 实现 创建 添加 改为 调整 修改 修复 修好 优化 继续 还是 我们 我觉得 觉得 刚才 昨天 前面 之前 原来 回去 回头 再次 方案 任务 新增 增加 页面 流程 功能 问题 样式 后续 效果 ' +
  'the this that for from into new with use add implement create make fix change update please could also feature page again back previous').split(' '));
const newGoal = /^(?:新(?:的)?任务|接下来(?:另做|新做)|另(?:做|起|开)|另外(?:做一个|做个|新做|开发)|换个(?:任务|工作)|独立(?:做|实现)|(?:new|separate|different) (?:task|feature|goal)\b)/iu;
const continuation = /^(?:请|帮我|再|先|现在|然后|麻烦|我觉得|这个|这里|能不能|能再|please\s+|can you\s+)*\s*(?:继续|调整|微调|还[是有需]|改一下|改成|修改|补充|补上|修好这个|修一下|重做|优化一下|再试|往[左右前后]|按[照这]|可以[，,。]|好[，,。]|接着|对[，,。]|continue|tweak|adjust|try again|yes\b)/iu;
const refinement = /^(?:(?:请|帮我|再|先)*把.{1,50}(?:改|换|放到|移|挪|加大|缩小|调|去掉|删掉|修好)|(?:我觉得|我没理解|我不理解|刚才提到|你刚才说的)|(?:好|可以|继续|没问题|确定|是的|嗯|行|ok|yes)[。.!！\s]*$)/iu;
const referBack = /回到|回去|回头|之前的?|前面的?|刚才的?|原来的?|昨天的?|上次的?|回归|back to|revisit|previous/iu;
const deliverable = /^(?:请|帮我|现在|开始|接下来|然后|再|\s)*(?:做(?:一个|个)?|开发|实现|创建|新增|新建|添加|build\b|create\b|implement\b|add\b)/iu;

function words(text) {
  return new Set([...segmenter.segment(text.slice(0, 500).toLowerCase())]
    .filter(part => part.isWordLike && part.segment.length > 1 && !generic.has(part.segment))
    .map(part => part.segment));
}

function relatedLine(candidates, terms, refers, startsDeliverable = false) {
  let best, bestScore = 0, ambiguous = false;
  for (const line of candidates || []) {
    const shared = [...terms].filter(term => line.subjects.has(term)).length;
    if (!shared) continue;
    if (startsDeliverable && shared < terms.size) continue;
    const ratio = shared / Math.max(1, Math.min(terms.size, line.subjects.size));
    if (!refers && shared < 2 && ratio < .5) continue;
    const score = shared + ratio / 2;
    if (score > bestScore) { best = line; bestScore = score; ambiguous = false; }
    else if (score === bestScore) ambiguous = true;
  }
  return ambiguous ? undefined : best;
}

function chooseLine(row, terms, bySession, byProject) {
  const text = row.requestText;
  if (newGoal.test(text)) return row.id;
  const local = bySession.get(row.sessionId);
  const refers = referBack.test(text), follows = continuation.test(text) || refinement.test(text);
  const related = relatedLine(local, terms, refers || follows, !refers && !follows && deliverable.test(text));
  if (related) return related.id;
  // A named return can resume work in another chat of the same project.
  // An unnamed "continue" only follows the last request in this conversation.
  if (refers) {
    const previous = relatedLine(byProject.get(row.project), terms, true);
    if (previous) return previous.id;
  }
  if (follows && local?.size) return [...local].at(-1).id;
  return row.id;
}

function remember(index, key, line) {
  if (!index.has(key)) index.set(key, new Set());
  const recent = index.get(key);
  recent.delete(line);
  recent.add(line);
}

function addTurn(lines, id, row) {
  const title = row.requestText.replace(/\s+/g, ' ').slice(0, 110);
  let line = lines.get(id);
  if (!line) {
    line = {id, sessionId: row.sessionId, project: row.project, title, requestText: row.requestText,
      startedAt: row.startedAt, completedAt: null, state: 'running', turns: [], subjects: new Set()};
    lines.set(id, line);
  }
  line.turns.push({id: row.id, sessionId: row.sessionId, title, requestText: row.requestText, startedAt: row.startedAt,
    completedAt: row.completedAt, state: row.completedAt == null ? 'running' : 'completed', ...(row.usage ? {usage: row.usage} : {})});
  if (row.id === id) Object.assign(line, {sessionId:row.sessionId, title, requestText:row.requestText});
  if (row.completedAt != null) {
    line.completedAt = Math.min(line.completedAt ?? Infinity, row.completedAt);
  }
  return line;
}

export function taskLines(rows, assignments = {}) {
  const lines = new Map();
  const order = [...rows].sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
  const bySession = new Map(), byProject = new Map();
  const targets = new Set(Object.values(assignments));
  for (const row of order) {
    const terms = words(row.requestText);
    const id = assignments[row.id] ?? (targets.has(row.id) ? row.id : chooseLine(row, terms, bySession, byProject));
    const line = addTurn(lines, id, row);
    for (const term of terms) line.subjects.add(term);
    remember(bySession, row.sessionId, line);
    remember(byProject, row.project, line);
  }
  for (const line of lines.values()) {
    delete line.subjects;
    line.state = line.turns.some(turn => turn.state === 'running') ? 'running' : 'completed';
    if (line.turns.every(turn => turn.usage)) {
      line.usage = {};
      for (const field of Object.keys(line.turns[0].usage)) {
        if (line.turns.every(t => Number.isFinite(t.usage[field]))) {
          line.usage[field] = line.turns.reduce((n, t) => n + t.usage[field], 0);
        }
      }
    }
  }
  return [...lines.values()].sort((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));
}

// A correction moves one request. Keep all other observed requests in this
// project on their present lines, even when the moved turn founded its line.
export function reviseTaskAssignments(lines, existing, turnId, targetTaskId) {
  const source = lines.find(line => line.turns.some(turn => turn.id === turnId));
  if (!source) throw Error('找不到这轮请求。');
  const target = targetTaskId == null ? null : lines.find(line => line.id === targetTaskId);
  if (targetTaskId != null && (!target || target.project !== source.project)) throw Error('请选择同一项目的任务线。');
  if (target?.id === source.id || (!target && source.turns.length === 1)) return existing;
  const next = {...existing};
  for (const line of lines.filter(line => line.project === source.project)) {
    const remaining = line.turns.filter(turn => turn.id !== turnId);
    const id = line.id === turnId && remaining.length ? remaining[0].id : line.id;
    for (const turn of remaining) next[turn.id] = id;
  }
  next[turnId] = target?.id ?? turnId;
  return next;
}
