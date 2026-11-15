import test from 'node:test';
import assert from 'node:assert/strict';
import {createLivingWorld,validPlan,parseLivingWorld} from './livingWorld.ts';
import {densifyMedievalLayout,MEDIEVAL_HOUSING_TARGET,MEDIEVAL_INFILL_MIN_SPACING} from './medievalLayout.ts';
import {definition,isAnimal} from './catalog.ts';
import {elementBoundary,type World} from './world.ts';
import {polygonsOverlap} from './footprints.ts';
import {LIVING_RECIPES,recipeInputs} from './livingRecipes.ts';

const source:World={...createLivingWorld(1201176646,1),era:'medieval'};
const before=JSON.stringify(source),result=densifyMedievalLayout(source);
const added=result.plan!.lots.filter(l=>l.element.id.startsWith('medieval-infill-'));
test('fresh medieval infill is deterministic, bounded, nonmutating and persistable',()=>{
 assert.equal(JSON.stringify(source),before);
 assert.deepEqual(densifyMedievalLayout(source),result);
 assert.equal(densifyMedievalLayout(result),result);
 assert.ok(validPlan(result));
 assert.ok(parseLivingWorld(JSON.stringify({version:6,world:result})));
 assert.equal(result.plan!.frame.width,57);
 const originalHomes=source.plan!.lots.filter(l=>l.element.kind==='shelter').length;
 assert.ok(result.plan!.lots.filter(l=>l.element.kind==='shelter').length<=Math.max(MEDIEVAL_HOUSING_TARGET,originalHomes),'spacious plan must not maximize density');
 for(const a of added)for(const b of added)if(a!==b)assert.ok(Math.hypot(a.element.x-b.element.x,a.element.z-b.element.z)>MEDIEVAL_INFILL_MIN_SPACING-.001,'new homes retain garden gaps');
 assert.deepEqual(result.elements,source.elements,'opening residents and structures remain intact');
 const ancient={...source,era:'ancient' as const};assert.equal(densifyMedievalLayout(ancient),ancient);
});
test('new homes preserve physical footprints, entrances and road dependency targets',()=>{
 const pathIds=new Set([...result.plan!.roads,...result.plan!.lots.flatMap(l=>l.paths)].map(p=>p.id));
 for(const lot of added){
  assert.ok(lot.element.access);assert.ok(lot.paths.length);
  assert.ok(lot.dependencies.length,'access must connect to an existing street');
  for(const dep of lot.dependencies)assert.ok(pathIds.has(dep));
  for(const other of result.plan!.lots){
   if(other.element.id===lot.element.id||isAnimal(other.element.kind)||other.element.kind==='person')continue;
   assert.equal(polygonsOverlap(elementBoundary(lot.element),elementBoundary(other.element),.27),false,`${lot.element.id} overlaps ${other.element.id}`);
  }
 }
});
test('pruning preserves built lots, explicit requirements and every production recipe family',()=>{
 const kept=new Map(result.plan!.lots.map(l=>[l.element.id,l]));
 for(const e of source.elements)if(source.plan!.lots.some(l=>l.element.id===e.id))assert.ok(kept.has(e.id));
 for(const lot of result.plan!.lots){
  if(lot.element.parentId)assert.ok(kept.has(lot.element.parentId));
  for(const kind of definition(lot.element.kind).requires??[])if(source.plan!.lots.some(l=>l.element.settlementId===lot.element.settlementId&&l.element.kind===kind))assert.ok(result.plan!.lots.some(l=>l.element.settlementId===lot.element.settlementId&&l.element.kind===kind));
 }
 const signature=(e:typeof source.elements[number])=>{const r=LIVING_RECIPES[e.kind];return r?.output?[e.settlementId,r.output,...recipeInputs(r).map(i=>i.kind).sort()].join(':'):null;};
 const families=new Set(result.plan!.lots.map(l=>signature(l.element)));
 for(const lot of source.plan!.lots){const sig=signature(lot.element);if(sig)assert.ok(families.has(sig),`lost production family ${sig}`);}
});
