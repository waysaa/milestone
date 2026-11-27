import assert from 'node:assert/strict';
import test from 'node:test';
import {taskLines,reviseTaskAssignments} from '../runtime/construction-tasks.mjs';

const requests = ['做一个登录页', '把验证码放到下一步', '补上验证码过期的提示', '做订单导出', '回去再修登录页'];
const turns = requests.map((requestText, i) => ({
  id: String(i), project: 'shop', sessionId: 'a', startedAt: 100 + i * 10, completedAt: 103 + i * 10, requestText
}));

test('a new deliverable in a chat earns its own credit and a later repair restores the original line', () => {
  const lines = taskLines(turns.toReversed());
  assert.deepEqual(lines.map(line => line.turns.map(t => t.id)), [['0','1','2','4'], ['3']]);
  const repair = {...turns[4], completedAt:null};
  const [login] = taskLines([...turns.slice(0,4), repair]);
  assert.equal(login.completedAt, 103);
  assert.equal(login.state, 'running');
});

test('a named return can join another chat in the same project, while unrelated projects keep their own line', () => {
  const other = {...turns[4], sessionId:'b', requestText:'继续昨天的登录页'};
  const [login,order] = taskLines([...turns.slice(0,4),other]);
  assert.equal(login.turns.at(-1).id, other.id);
  assert.equal(order.turns.length, 1);
  assert.equal(taskLines([turns[0],{...other,project:'other'}]).length, 2);
  assert.equal(taskLines([turns[0],{...other,requestText:'继续'}]).length, 2);
});

test('separate deliverables may concern the same part of a product', () => {
  const rows = ['做订单导出','做订单退款','回去调整订单导出的字段'].map((requestText,i)=>({...turns[i],requestText}));
  assert.deepEqual(taskLines(rows).map(line=>line.turns.map(t=>t.id)),[['0','2'],['1']]);
});

test('a saved grouping can move a request to a later line while retaining the target title and oldest verified completion', () => {
  const merged = taskLines([turns[0],turns[3]], {'0':'3'});
  assert.equal(merged.length,1);
  assert.equal(merged[0].id,'3');
  assert.equal(merged[0].title,turns[3].requestText);
  assert.equal(merged[0].completedAt,103);
});

test('moving or splitting the founding turn preserves every other task and survives replay', () => {
  const lines = taskLines(turns);
  for (const target of ['3',null]) {
    const assignments = reviseTaskAssignments(lines, {}, '0', target);
    const groups = taskLines(turns, assignments);
    assert.deepEqual(groups.find(g => g.id === '1').turns.map(t => t.id), ['1','2','4']);
    assert.deepEqual(groups.find(g => g.id === (target ?? '0')).turns.map(t => t.id), target ? ['0','3'] : ['0']);
    assert.equal(groups.length, target ? 2 : 3);
  }
});
