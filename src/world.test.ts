import test from 'node:test';
import assert from 'node:assert/strict';
import { completeTask, counts, createSave, parseSave, placements, riverX, stageFor, WORLD_PRESETS } from './world.ts';

test('lots are reproducible, different between worlds, and clear of the stream and one another', () => {
  const variants = WORLD_PRESETS.map(p => placements(p.seed));
  assert.deepEqual(placements(8016), variants[0]);
  assert.notDeepEqual(variants[0], variants[1]);
  for (let n = 0; n < variants.length; n++) {
    const lots = variants[n];
    assert.ok(lots.length >= 10);
    for (const lot of lots) {
      assert.ok(Math.hypot(lot.x, lot.z) <= 5.45);
      assert.ok(Math.abs(lot.x - riverX(lot.z, WORLD_PRESETS[n].seed)) >= 1.08);
      for (const other of lots) if (other !== lot) assert.ok(Math.hypot(lot.x - other.x, lot.z - other.z) > 1.25);
    }
  }
});

test('replayed completion is idempotent and does not move the stage twice', () => {
  const original = createSave().worlds[0];
  const once = completeTask(original, 'feature', 'task-1', 100);
  const twice = completeTask(once, 'feature', 'task-1', 100);
  assert.equal(twice, once);
  assert.equal(original.events.length, 0);
  assert.equal(counts(twice).feature, 1);
});

test('all five task categories count separately and retain chronological history', () => {
  let world = createSave().worlds[0];
  for (const type of ['feature', 'fix', 'refactor', 'docs', 'test'] as const) world = completeTask(world, type, type, 100);
  assert.deepEqual(counts(world), { feature: 1, fix: 1, refactor: 1, docs: 1, test: 1 });
  assert.equal(world.events.at(-1)?.number, 5);
  assert.equal(world.events.length, 5);
});

test('save round trips and rejects corrupt, incompatible, or duplicate data', () => {
  const save = createSave();
  save.worlds[0] = completeTask(save.worlds[0], 'docs', 'event-1', 100);
  assert.deepEqual(parseSave(JSON.stringify(save)), save);
  assert.equal(parseSave('{broken'), null);
  assert.equal(parseSave(JSON.stringify({ ...save, version: 2 })), null);
  save.worlds[0].events.push(save.worlds[0].events[0]);
  assert.equal(parseSave(JSON.stringify(save)), null);
});

test('progress remains independent between worlds', () => {
  const save = createSave();
  save.worlds[0] = completeTask(save.worlds[0], 'feature', 'a', 100);
  assert.equal(save.worlds[1].events.length, 0);
  assert.equal(save.worlds[0].events.length, 1);
});

test('milestones stay within the ancient era and handle long sessions', () => {
  assert.equal(stageFor(7).index, 0);
  assert.equal(stageFor(8).index, 1);
  assert.equal(stageFor(20).index, 2);
  assert.equal(stageFor(40).index, 3);
  assert.equal(stageFor(1000).next, null);
});

test('feature tasks improve existing homes after all lots have been used', () => {
  let world = createSave().worlds[0];
  const capacity = placements(world.seed).length - 5;
  for (let i = 0; i <= capacity; i++) world = completeTask(world, 'feature', `feature-${i}`, i);
  assert.match(world.events.at(-1)!.message, /门廊|院落|家门口/);
  assert.equal(counts(world).feature, capacity + 1);
});
