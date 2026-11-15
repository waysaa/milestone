import test from 'node:test';
import assert from 'node:assert/strict';
import {STALL_KINDS,STALL_DESIGNS} from './marketCatalog.ts';
import {MEDIEVAL_DESIGNS,medievalStallStyle,getMedievalStyles} from './medievalArt.ts';

test('all live market kinds and persisted stall elements resolve to the same real medieval frame',()=>{
 for(const kind of STALL_KINDS){
  const element=STALL_DESIGNS[kind].elementKind;
  const style=medievalStallStyle(kind);
  assert.ok(style,kind);
  assert.equal(medievalStallStyle(element),style,element);
  assert.ok(MEDIEVAL_DESIGNS.some(d=>d.id===style));
  assert.deepEqual(getMedievalStyles(element),[style]);
 }
 assert.equal(medievalStallStyle('not-a-market'),undefined);
});
