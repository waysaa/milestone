import assert from 'node:assert/strict';
import test from 'node:test';
import {constructionTasks} from '../runtime/construction-tasks.mjs';

const requests = ['做一个登录页', '把验证码放到下一步', '补上验证码过期的提示', '做订单导出', '回去再修登录页'];
const turns = requests.map((requestText, i) => ({
  id: String(i), project: 'shop', sessionId: 'a', startedAt: 100 + i * 10, completedAt: 103 + i * 10, requestText
}));

test('each user turn has its own task, completion and token usage, including repeated follow-ups', () => {
  const rows = turns.map(turn => ({...turn, requestText:'继续', usage:{inputTokens:4,outputTokens:2}}));
  rows.at(-1).completedAt = null;
  const tasks = constructionTasks(rows.toReversed());
  assert.deepEqual(tasks.map(task => task.turns.map(turn => turn.id)),rows.map(row => [row.id]));
  for (const [i,task] of tasks.entries()) {
    assert.equal(task.id,rows[i].id);
    assert.equal(task.completedAt,rows[i].completedAt);
    assert.equal(task.state,i === rows.length-1 ? 'running' : 'completed');
    assert.deepEqual(task.usage,rows[i].usage);
  }
});
