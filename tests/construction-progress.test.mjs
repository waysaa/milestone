import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogue,legacyConstructionRules} from '../runtime/construction-catalog.mjs';
import {constructionWorld,projectEra,eraBudgets} from '../runtime/construction-progress.mjs';

const seeds = Object.fromEntries(Object.keys(eraBudgets).map(era=>[era,137]));
const oldCatalogue = (era,seed) => catalogue(era,seed,undefined,legacyConstructionRules);
const oldEra = (era,seed,lots,tasks,zone) => projectEra(era,seed,lots,tasks,zone,legacyConstructionRules);
function completed(id, at) { return {id:String(id), state:'completed', completedAt:at}; }
function useDays(n, days) {
  return Array.from({length:n*days},(_,i)=>completed(i, Date.UTC(2026,1,1+Math.floor(i/n),6,i%n)));
}

test('the survey opens on a running task and its repair retains the first house contribution', () => {
  const city = tasks => oldEra('ancient',137,oldCatalogue('ancient',137),tasks);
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
  const lots = oldCatalogue('ancient',137);
  const turns = [completed(1, Date.parse('2026-01-01T15:59:00Z')), completed(2, Date.parse('2026-01-01T16:01:00Z'))];
  assert.equal(oldEra('ancient',137,lots,turns,'Asia/Shanghai').budget,4);
  assert.ok(Math.abs(oldEra('ancient',137,lots,turns,'UTC').budget-8/3)<1e-9);
  const rush = oldEra('ancient',137,lots,useDays(50,2));
  assert.ok(rush.progress>0 && rush.progress<rush.max);
  assert.ok(rush.budget<8);
});

test('archives stop receiving work and the next era inherits the daily ordinal after offline replay', () => {
  const all = useDays(1,8);
  all.push(completed('handoff',all.at(-1).completedAt + 60000));
  const project = tasks=>constructionWorld({seeds, timeZone:'UTC', tasks, rules:legacyConstructionRules});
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

test('a real completed task line supplies only one site until the first home takes five', () => {
  const seed = 3290253433, lots = catalogue('ancient',seed);
  const original = completed('本地启动',100);
  const events = [original,{...original,state:'running',completedAt:200},
    ...Array.from({length:5},(_,i)=>completed('task-'+i,1000+i))];
  const city = tasks=>projectEra('ancient',seed,lots,tasks);
  assert.equal(city([{id:'start',state:'running'}]).sites[0].earned,0);
  for (let earned=1; earned<5; earned++) {
    const progress = city(events.slice(0,earned+1));
    assert.equal(progress.progress,0);
    assert.equal(progress.sites.length,1);
    assert.equal(progress.sites[0].earned,earned);
    assert.deepEqual(progress.lots.slice(2).flatMap(lot=>lot.taskIds),[]);
  }
  const afterFive = city(events.slice(0,6));
  assert.equal(afterFive.progress,1);
  assert.equal(afterFive.lots[1].builtAt,1003);
  assert.equal(afterFive.sites.length,0);
  const afterSix = city(events.toReversed());
  assert.equal(afterSix.progress,1);
  assert.deepEqual(afterSix.sites[0].taskIds,['task-4']);
  assert.deepEqual(afterSix.lots.filter(lot=>lot.taskIds.includes(original.id)).map(lot=>lot.step),[1]);
  assert.deepEqual(afterSix.lots.filter(lot=>/公共谷仓|渔网晒架/.test(lot.name)).flatMap(lot=>lot.taskIds),[]);
});

test('each era hands off to a different credit, including same-time completions and offline replay', () => {
  const manifests = Object.fromEntries(Object.entries(seeds).map(([era,seed])=>[era,catalogue(era,seed)]));
  const costs = {animal:3, goods:3, equipment:3, garden:5, home:5, vehicle:5,
    building:10, dock:10, bridge:10, vessel:10, landmark:20};
  const tasks = [];
  const boundaries = {};
  for (const [era,lots] of Object.entries(manifests)) {
    assert.equal(lots[0].required,0);
    for (const lot of lots.slice(era==='ancient'?1:100)) {
      assert.equal(lot.required,era==='sailing'&&lot.step===lots.length-1?20:costs[lot.kind]);
      for (let i=0;i<lot.required;i++) {
        tasks.push(completed(String(tasks.length).padStart(6,'0'),1000));
      }
    }
    boundaries[era] = tasks.length;
    const nextEra = Object.keys(seeds)[Object.keys(seeds).indexOf(era)+1];
    if (nextEra) {
      const atBoundary = constructionWorld({seeds,manifests,tasks}).eras[nextEra];
      assert.equal(atBoundary.progress,99);
      assert.equal(atBoundary.lots.filter(lot=>lot.initial).length,100);
      assert.ok(atBoundary.lots.slice(0,100).every(lot=>!lot.required && !lot.taskIds.length));
      assert.equal(atBoundary.lots[100].earned,0);
    }
  }
  const split = boundaries.ancient;
  const mid = constructionWorld({seeds,manifests,tasks:tasks.slice(0,split+1)});
  assert.equal(mid.activeEra,'medieval');
  assert.equal(mid.eras.medieval.sites[0].step,100);
  assert.equal(mid.eras.sailing.progress,0);
  assert.deepEqual(mid.eras.medieval.sites[0].taskIds,[tasks[split].id]);
  const entire = constructionWorld({seeds,manifests,tasks:tasks.toReversed()});
  assert.deepEqual(Object.values(entire.eras).flatMap(town=>town.lots.flatMap(lot=>lot.taskIds)),tasks.map(t=>t.id));
  for (const town of Object.values(entire.eras)) assert.equal(town.progress,town.max);
});
