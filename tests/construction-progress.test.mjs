import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogue} from '../runtime/construction-catalog.mjs';
import {constructionWorld,projectEra,eraBudgets} from '../runtime/construction-progress.mjs';

const seeds = Object.fromEntries(Object.keys(eraBudgets).map(era=>[era,137]));
function completed(id, at) { return {id:String(id), state:'completed', completedAt:at}; }
function useDays(n, days) {
  return Array.from({length:n*days},(_,i)=>completed(i, Date.UTC(2026,1,1+Math.floor(i/n),6,i%n)));
}

test('the survey opens on a running task and its repair retains the first house contribution', () => {
  const city = tasks => projectEra('ancient',137,catalogue('ancient',137),tasks);
  const work = {id:'login',state:'running',completedAt:null};
  assert.equal(city([]).sites.length,0);
  assert.equal(city([work]).sites[0].earned,0);
  const repair = {...work,completedAt:2000};
  assert.equal(city([repair,repair]).progress,0);
  assert.equal(city([repair,repair]).sites[0].earned,1);
  const house = city([completed('order',3000),repair]).lots[1];
  assert.equal(house.builtAt,3000);
  assert.deepEqual(house.taskIds,['login','order']);
});

test('the bound timezone decides the working date and two intense days cannot finish ancient', () => {
  const lots = catalogue('ancient',137);
  const turns = [completed(1, Date.parse('2026-01-01T15:59:00Z')), completed(2, Date.parse('2026-01-01T16:01:00Z'))];
  assert.equal(projectEra('ancient',137,lots,turns,'Asia/Shanghai').budget,4);
  assert.ok(Math.abs(projectEra('ancient',137,lots,turns,'UTC').budget-8/3)<1e-9);
  const rush = projectEra('ancient',137,lots,useDays(50,2));
  assert.ok(rush.progress>0 && rush.progress<rush.max);
  assert.ok(rush.budget<8);
});

test('archives stop receiving work and the next era inherits the daily ordinal after offline replay', () => {
  const all = useDays(1,8);
  all.push(completed('handoff',all.at(-1).completedAt + 60000));
  const project = tasks=>constructionWorld({seeds, timeZone:'UTC', tasks});
  const before = project(all.slice(0,-1));
  const after = project(all.toReversed());
  const archived = after.eras.ancient, next = after.eras.medieval;
  assert.equal(after.activeEra,'medieval');
  assert.deepEqual(archived,before.eras.ancient);
  assert.equal(archived.progress,199);
  assert.equal(archived.lots.at(-1).taskIds.length,4);
  assert.ok(Math.abs(next.budget-2/3)<1e-9);
  assert.deepEqual(next.lots[1].taskIds,['handoff']);
  assert.ok(Object.values(after.eras).every(city=>city.lots.every(lot=>new Set(lot.taskIds).size===lot.earned)));
});
