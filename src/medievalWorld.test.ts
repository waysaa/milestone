import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompanionWorld,parseLivingWorld,validPlan} from './livingWorld.ts';
import {createMedievalWorld,assignMedievalStyles} from './medievalWorld.ts';
import {eraElementCount} from './eraProgress.ts';
import {buildMedievalRoutes,sampleMedievalTraffic} from './medievalTransport.ts';
import {elementName} from './world.ts';
const ancient=createCompanionWorld(1200008016,100);
const medieval=createMedievalWorld(ancient,200);
test('medieval generation is independent, bounded and deterministic',()=>{
 const before=JSON.stringify(ancient),again=createMedievalWorld(ancient,200);
 assert.equal(JSON.stringify(ancient),before);assert.deepEqual(again,medieval);
 assert.notEqual(medieval.seed,ancient.seed);assert.equal(medieval.era,'medieval');assert.ok(validPlan(medieval));
 assert.ok(eraElementCount(medieval)>5&&eraElementCount(medieval)<40);
 assert.equal(medieval.events.length,0,'founding has no fabricated task reward');
 assert.equal(medieval.plan!.frame.width,57);
});
test('authored styles persist across future lots, growth and reload',()=>{
 const styles=medieval.plan!.lots.map(l=>l.element.medievalStyle).filter(Boolean);
 assert.ok(new Set(styles).size>=18);
 for(const e of medieval.elements.filter(e=>e.medievalStyle)){
  assert.equal(medieval.plan!.lots.find(l=>l.element.id===e.id)?.element.medievalStyle,e.medievalStyle);
  assert.ok(!/原始|草棚|兽皮/.test(elementName(e)));
 }
 const parsed=parseLivingWorld(JSON.stringify({version:6,world:medieval}));
 assert.ok(parsed);assert.equal(parsed.era,'medieval');
 assert.deepEqual(parsed.elements.map(e=>e.medievalStyle),medieval.elements.map(e=>e.medievalStyle));
 assert.deepEqual(assignMedievalStyles(medieval),medieval);
});
test('starter town has safe real transport and inactive ancient worlds have none',()=>{
 assert.equal(buildMedievalRoutes(ancient).length,0);
 const routes=buildMedievalRoutes(medieval);assert.ok(routes.length>0&&routes.length<=3);
 for(const route of routes){assert.ok(medieval.elements.some(e=>e.id===route.sourceId));assert.ok(medieval.elements.some(e=>e.id===route.targetId));}
 assert.deepEqual(sampleMedievalTraffic(medieval,5),sampleMedievalTraffic(medieval,5));
});
