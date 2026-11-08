import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreshMainVillage,createMainVillage,growMainVillage,parseMainVillage,sampleGroundHeight,sampleWaterway,villagePoint,SAMPLE_ID,SAMPLE_SEED} from './mainVillageWorld.ts';
import {isAnimal} from './catalog.ts';
import {elementBoundary,type World} from './world.ts';
import {distanceToSegment,samplePolyline} from './navigation.ts';
import {polygonDistance,polygonsOverlap} from './footprints.ts';
import {marketBoundary,marketCourt} from './markets.ts';
import {marketMerchantStand} from './marketResidents.ts';
import {fromTerrain,groundHeight,themeFor,waterDistance} from './terrain.ts';

const roundTrip=(world:World)=>parseMainVillage(JSON.stringify({version:1,world}));
const solids=(world:World)=>world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind));

test('legacy192 stays deterministic and seed-aware helpers default to its saved geometry',()=>{
 const world=createMainVillage();assert.equal(world.seed,SAMPLE_SEED);assert.equal(world.createdAt,0);
 assert.deepEqual(createMainVillage(192,0),world);assert.deepEqual(roundTrip(world),world);
 assert.deepEqual(villagePoint(-7,0),villagePoint(-7,0,192));assert.deepEqual(sampleWaterway(),sampleWaterway(192));
 assert.equal(sampleGroundHeight(world.elements[0]),groundHeight(world.elements[0].x,world.elements[0].z,192));
 const existing=JSON.stringify(world);growMainVillage(world,'immutable-append',7);assert.equal(JSON.stringify(world),existing);
});

test('new river, valley and wetland samples retain their actual seed, routes and saved progress',()=>{
 for(const seed of[42,31,6179]){
  const world=createMainVillage(seed,12345);assert.equal(world.seed,seed);assert.equal(world.theme,themeFor(seed));assert.equal(world.createdAt,12345);assert.equal(world.id,SAMPLE_ID);
  assert.deepEqual(createMainVillage(seed,12345),world);assert.deepEqual(roundTrip(world),world);
  assert.deepEqual(world.settlements[0].center,villagePoint(-7,0,seed));
  assert.notDeepEqual(sampleWaterway(seed),sampleWaterway());
  assert.equal(sampleGroundHeight(world.settlements[0].center,seed),groundHeight(world.settlements[0].center.x,world.settlements[0].center.z,seed));
  for(const p of samplePolyline(sampleWaterway(seed).fishing,.35))assert.ok(waterDistance(p.x,p.z,seed)<-.42,'fishing must follow this seed water');
  assert.ok(waterDistance(sampleWaterway(seed).dock.land.x,sampleWaterway(seed).dock.land.z,seed)>.2);
  for(const e of solids(world))for(const p of elementBoundary(e))assert.ok(waterDistance(p.x,p.z,seed)>-.15,`${seed}:${e.id} water footprint`);
  for(const path of world.paths)for(const p of samplePolyline(path.points,.3))assert.ok(waterDistance(p.x,p.z,seed)>.2,`${seed}:${path.id} wet route`);
 }
 const old=createMainVillage(),alternate=createMainVillage(42);
 const signature=(world:World)=>[-12,-3,7,14].map(z=>[-10,-2,5].map(x=>{const p=fromTerrain(x,z,world.seed);return groundHeight(p.x,p.z,world.seed).toFixed(5);}));
 assert.notDeepEqual(signature(old),signature(alternate),'a new seed must change the actual terrain, not only an id');
 const invalid={...alternate,seed:NaN};assert.equal(roundTrip(invalid),null);
 assert.equal(roundTrip({...alternate,theme:'wetland'}),null);
});

test('explicit fresh restart selects new terrain and clears only its own expansion history; reload does not reroll',()=>{
 let old=createMainVillage();for(let i=0;i<9;i++)old=growMainVillage(old,'old-'+i,100+i);
 const before=JSON.stringify(old),random=Math.random;let fresh:World;
 try{Math.random=()=>42/30000000;fresh=createFreshMainVillage(old.seed,45678);}finally{Math.random=random;}
 assert.equal(fresh!.seed,42);assert.notEqual(fresh!.seed,old.seed);assert.equal(fresh!.createdAt,45678);assert.equal(fresh!.events.length,0);assert.equal(fresh!.elements.some(e=>e.id.startsWith('sample-growth-')),false);
 assert.equal(JSON.stringify(old),before,'fresh creation cannot clear the supplied world');
 const expanded=growMainVillage(fresh!,'fresh-first',45679);assert.deepEqual(roundTrip(expanded),expanded);assert.deepEqual(roundTrip(old),old);
 try{Math.random=()=>42/30000000;assert.notEqual(createFreshMainVillage(42,45680).seed,42);}finally{Math.random=random;}
});

test('at least30 successive expansions per terrain append dry reachable parcels without moving saved elements or roads',()=>{
 for(const seed of[192,42,31,6179]){
  let world=createMainVillage(seed,1000);const initial=world,merchantPoints=(initial.markets??[]).flatMap(m=>m.stalls.map(s=>marketMerchantStand(initial,s)?.point).filter(p=>p!==undefined));
  for(let i=0;i<30;i++){
   const before=world,next=growMainVillage(world,'repeatable-'+i,2000+i),added=next.elements.at(-1)!,path=next.paths.at(-1)!,poly=elementBoundary(added);
   assert.notEqual(next,before);assert.equal(next.events.length,i+1);assert.equal(next.elements.length,before.elements.length+1);assert.equal(next.paths.length,before.paths.length+1);
   assert.deepEqual(next.elements.slice(0,-1),before.elements);assert.deepEqual(next.paths.slice(0,-1),before.paths);assert.deepEqual(next.settlements,before.settlements);
   for(const e of solids(before))assert.ok(!polygonsOverlap(poly,elementBoundary(e),.14),`${seed}/${i} overlaps ${e.id}`);
   for(const point of merchantPoints)assert.ok(polygonDistance(point,poly)>.3,'future buildings preserve the real merchant body and counter apron');
   for(const m of before.markets??[]){assert.ok(!polygonsOverlap(poly,marketCourt(m),1));for(const s of m.stalls)assert.ok(!polygonsOverlap(poly,marketBoundary(s),.25));}
   for(const p of samplePolyline([...poly,poly[0]],.3))assert.ok(waterDistance(p.x,p.z,seed)>.2,`${seed}/${i} wet footprint`);
   assert.deepEqual(path.points.at(-1),added.access);
   assert.ok(before.paths.some(p=>p.points.some((b,j)=>j>0&&distanceToSegment(path.points[0],p.points[j-1],b)<1e-7)),'new access joins a real existing road');
   for(const p of samplePolyline(path.points,.25)){
    assert.ok(waterDistance(p.x,p.z,seed)>.2,`${seed}/${i} wet access`);
    for(const e of solids(next).filter(e=>!['flowers','reeds'].includes(e.kind)))assert.ok(polygonDistance(p,elementBoundary(e))>.11,`${seed}/${i} access crosses ${e.id}`);
   }
   const retained=new Map(next.scenery.map(t=>[t.id,t]));for(const tree of before.scenery){
    if(retained.has(tree.id))assert.deepEqual(retained.get(tree.id),tree,'saved forest cannot shuffle');
    else assert.ok(polygonDistance(tree,poly)<=.8||path.points.some((b,j)=>j>0&&distanceToSegment(tree,path.points[j-1],b)<=.7),'only the new parcel/actual access corridor may clear trees');
   }
   assert.equal(growMainVillage(next,'repeatable-'+i,99999),next,'same event id is idempotent');world=next;
  }
  assert.equal(world.events.length,30);assert.deepEqual(world.elements.slice(0,initial.elements.length),initial.elements);assert.deepEqual(roundTrip(world),world);
  assert.equal(world.events.at(-1)?.number,30);
 }
});
