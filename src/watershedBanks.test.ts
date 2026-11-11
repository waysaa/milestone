import test from 'node:test';
import assert from 'node:assert/strict';
import {oneScreenLayout} from './oneScreenLayout.ts';
import {EXPANDED_MAP_FRAME} from './worldPlan.ts';
import {toTerrain,riverX,waterDistance,type Point} from './terrain.ts';
import {createCompanionWorld,growLivingWorld,parseLivingWorld} from './livingWorld.ts';
import {summaries,foodCapacity} from './world.ts';

test('watershed planning reserves a reachable opposite-bank village and keeps each home on its own bank',()=>{
 for(const seed of [1204324563,1200008016,1200003247,1200006179]){
  const bank=(p:Point)=>{const n=toTerrain(p.x,p.z,seed);return Math.sign(n.x-riverX(n.z,seed));};
  const layout=oneScreenLayout(seed,EXPANDED_MAP_FRAME),[main,opposite]=layout.settlements;
  assert.notEqual(bank(main.center),bank(opposite.center),String(seed));
  assert.ok(layout.links.some(link=>link.to===opposite.id&&link.mode==='water'),'the first opposite-bank settlement has a real water route');
  for(const s of layout.settlements)for(const home of s.homeLots){
   assert.equal(bank(home),bank(s.center),'homes must belong to the actual local bank');
   assert.ok(waterDistance(home.x,home.z,seed)>2.3);
  }
  const world=createCompanionWorld(seed,1000);
  assert.equal(new Set(world.settlements.map(s=>bank(s.center))).size,2,'the final supported plan must retain the opposite bank after pruning');
  for(const s of world.settlements.slice(1)){
   assert.ok(world.plan!.lots.some(l=>l.element.settlementId===s.id&&l.element.kind==='shelter'));
   assert.ok(world.plan!.lots.some(l=>l.element.settlementId===s.id&&['vegetables','millet','rice','berries','orchard','wheat','taro','lotus','hazel','gourd'].includes(l.element.kind)));
  }
 }
});

test('150 materials form real supported villages on both banks while the fixed woodland remains intact',()=>{
 const seed=1204324563,bank=(p:Point)=>{const n=toTerrain(p.x,p.z,seed);return Math.sign(n.x-riverX(n.z,seed));};
 let world=createCompanionWorld(seed,1000);
 const forest=new Map(world.scenery.filter(t=>t.id.startsWith('forest-fringe-')).map(t=>[t.id,t]));
 for(let step=0;world.elements.filter(e=>e.kind!=='person').length<150&&step<350;step++){
  let next=world;
  for(let attempt=0;attempt<24;attempt++){const candidate=growLivingWorld(world,`forest-bank-${step}-${attempt}`,2000+step);if(candidate.elements.filter(e=>e.kind!=='person').length<=150){next=candidate;break;}}
  assert.notEqual(next,world);world=next;
 }
 assert.equal(world.elements.filter(e=>e.kind!=='person').length,150);
 const active=world.settlements.filter(s=>s.foundedAt!==null);
 assert.equal(new Set(active.map(s=>bank(s.center))).size,2);
 for(const s of active){const stats=summaries(world,s.id);assert.ok(stats.people>=3&&stats.beds>=stats.people&&foodCapacity(world,s.id)>=stats.people);}
 assert.ok(forest.size>150);for(const [id,tree] of forest)assert.deepEqual(world.scenery.find(t=>t.id===id),tree);
 assert.deepEqual(parseLivingWorld(JSON.stringify({version:6,world}))?.scenery,world.scenery);
});
