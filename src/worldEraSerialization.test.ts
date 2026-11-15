import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,grow,type World} from './world.ts';

test('untagged ancient creation and growth do not introduce undefined era fields',()=>{
 let world=createWorld(8016,'存档兼容',1000);
 world=grow(world,'serialization-growth',2000);
 assert.ok(world.elements.length>0);
 for(const element of world.elements)assert.equal(Object.hasOwn(element,'era'),false,element.id);
 assert.deepEqual(JSON.parse(JSON.stringify(world.elements)),world.elements);
});

test('explicit era metadata survives new element creation and serialization',()=>{
 const ancient=createWorld(8016,'时代标记',1000);
 for(const era of ['ancient','medieval'] as const){
  const world:World={...ancient,era};
  const next=grow(world,'tagged-'+era,2000);
  const added=next.elements.filter(e=>!world.elements.some(old=>old.id===e.id));
  assert.ok(added.length>0);
  for(const element of added)assert.equal(element.era,era);
  assert.deepEqual(JSON.parse(JSON.stringify(added)),added);
 }
});
