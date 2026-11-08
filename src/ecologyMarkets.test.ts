import test from 'node:test';
import assert from 'node:assert/strict';
import {repairScenery,treeSiteIsDry,invalidScenery} from './ecology.ts';
import {createMainVillage,growMainVillage,parseMainVillage,villagePoint,SAMPLE_PARCELS} from './mainVillageWorld.ts';
import {createWorld,grow,parseSave,type World} from './world.ts';
import {ensureMarkets,marketsFor,marketBoundary,marketStalls,validMarkets,marketCourt,clearMarketCanopies} from './markets.ts';
import {elementBoundary} from './world.ts';
import {isAnimal} from './catalog.ts';
import {pointInside,polygonDistance,polygonsOverlap} from './footprints.ts';
import {waterDistance} from './terrain.ts';
import {samplePolyline} from './navigation.ts';
import {surfaceForPath,surfaceForSegment,junctionSurface} from './pathSurface.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {VillageSimulation} from './simulation.ts';

test('repair exactly the three manually authored underwater trunks without reseeding saved forests or progress',()=>{
 const safe=createMainVillage(),bad=structuredClone(safe),manual=[[-2,-10.4],[3,-1],[4,7]];
 for(const [i,id]of['sample-tree-5','sample-tree-8','sample-tree-9'].entries())Object.assign(bad.scenery.find(t=>t.id===id)!,villagePoint(...manual[i] as [number,number]));
 assert.equal(invalidScenery(bad).length,3);const original=JSON.stringify(bad),fixed=repairScenery(bad);assert.equal(JSON.stringify(bad),original,'repair must not mutate the loaded snapshot');assert.equal(invalidScenery(fixed).length,0);
 assert.deepEqual(fixed.elements,bad.elements);assert.deepEqual(fixed.events,bad.events);assert.deepEqual(fixed.paths,bad.paths);assert.deepEqual(fixed.markets,bad.markets);assert.equal(fixed.seed,bad.seed);assert.equal(fixed.scenery.length,bad.scenery.length);
 for(const tree of bad.scenery){const after=fixed.scenery.find(t=>t.id===tree.id)!;if(treeSiteIsDry(tree,bad.seed))assert.deepEqual(after,tree);else{assert.equal(after.species,tree.species);assert.equal(after.model,tree.model);assert.equal(after.scale,tree.scale);assert.equal(after.rotation,tree.rotation);}}
 assert.equal(repairScenery(fixed),fixed,'a compatible save must be stable on every subsequent load');
});

test('v5 and sample compatibility adds explicit market data and repairs invalid roots while preserving existing seed, elements, events and safe scenery',()=>{
 const sample=createMainVillage();delete sample.markets;sample.paths=sample.paths.filter(p=>!p.id.startsWith('market-'));Object.assign(sample.scenery.find(t=>t.id==='sample-tree-5')!,villagePoint(-2,-10.4));
 const loaded=parseMainVillage(JSON.stringify({version:1,world:sample}))!;assert.ok(loaded);assert.equal(loaded.seed,sample.seed);assert.deepEqual(loaded.elements,sample.elements);assert.deepEqual(loaded.events,sample.events);assert.equal(invalidScenery(loaded).length,0);assert.ok(marketsFor(loaded).length);assert.deepEqual(parseMainVillage(JSON.stringify({version:1,world:loaded})),loaded);
 const worlds=[8016,3247,6179].map(seed=>createWorld(seed,'saved-'+seed,0)),save={version:5,activeId:worlds[0].id,worlds};const parsed=parseSave(JSON.stringify(save))!;assert.ok(parsed);
 for(const world of worlds){const after=parsed.worlds.find(w=>w.id===world.id)!;assert.equal(after.seed,world.seed);assert.deepEqual(after.elements,world.elements);assert.deepEqual(after.scenery,world.scenery);assert.equal(invalidScenery(after).length,0);}
});

function assertMarketParcels(world:World){
 const stalls=marketStalls(world),solids=world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind));
 assert.ok(validMarkets(world));
 for(const [i,stall]of stalls.entries()){
  const poly=marketBoundary(stall);assert.ok(poly.every(p=>waterDistance(p.x,p.z,world.seed)>=.4));assert.ok(waterDistance(stall.access.x,stall.access.z,world.seed)>.4);assert.ok(!pointInside(stall.access,poly));
  for(const e of solids)assert.ok(!polygonsOverlap(poly,elementBoundary(e),.14),stall.id+' overlaps '+e.id);
  for(const other of stalls.slice(i+1))assert.ok(!polygonsOverlap(poly,marketBoundary(other),.14));
  for(const home of world.settlements.flatMap(s=>s.homeLots))assert.ok(Math.hypot(home.x-stall.x,home.z-stall.z)>=2.25);
 }
 for(const market of world.markets??[])for(const path of market.connectors)for(const p of samplePolyline(path.points,.2)){
  assert.ok(waterDistance(p.x,p.z,world.seed)>.17);for(const stall of stalls)assert.ok(polygonDistance(p,marketBoundary(stall))>.11,path.id+' enters '+stall.id);
  for(const e of solids.filter(e=>!['flowers','reeds','fern','moss','mushrooms'].includes(e.kind)))assert.ok(polygonDistance(p,elementBoundary(e))>.11,path.id+' enters '+e.id);
 }
}
test('market footprints and all connectors are real dry civic parcels, preserve housing and all sample extension reservations',()=>{
 let sample=createMainVillage();assert.equal(marketsFor(sample).length,1);assert.equal(marketsFor(sample)[0].stalls.length,4);assertMarketParcels(sample);
 for(const stall of marketStalls(sample))for(const [x,z]of SAMPLE_PARCELS){const p=villagePoint(x,z);assert.ok(Math.hypot(p.x-stall.x,p.z-stall.z)>=2.55);}
 for(let i=0;i<6;i++)sample=growMainVillage(sample,'market-parcel-'+i,i+1);assert.equal(sample.events.length,6);assertMarketParcels(sample);
 for(const seed of[8016,3247,6179]){
  let world=createWorld(seed,'market-'+seed,0);assert.equal(marketsFor(world).length,0,'camp must not look like a full village market');assert.equal(world.markets?.length,1,'reserve civic land before gardens');
  const before=JSON.stringify(world.markets);for(let i=0;i<12;i++)world=grow(world,'market-saved-'+i,i+1);assert.ok(marketsFor(world).length);assertMarketParcels(world);const current=world.markets![0];assert.deepEqual(current.stalls,JSON.parse(before!)[0].stalls,'growing the village must not reroll its marketplace');
  assert.deepEqual(ensureMarkets(world),world);
 }
});

test('market supply and exchange use the same residents, cargo handoffs, home assignments and canoe',()=>{
 const world=createMainVillage(),sim=new MainVillageSimulation(world),boat=sim.boats.get(sim.canoeId)!,people=world.elements.filter(e=>e.kind==='person'),homes=people.map(p=>p.homeId),seen=new Set<string>(),purchases=new Set<string>();
 for(let i=0;i<7500;i++){sim.tick(.08);for(const r of sim.records){if(r.to?.startsWith('market-'))seen.add(r.to);if(r.from?.startsWith('market-')&&r.to?.startsWith('home-')&&r.goods)purchases.add(r.to+':'+r.goods);}assert.equal(sim.boats.get(sim.canoeId),boat);}
 assert.equal(seen.size,4);assert.ok(sim.marketDeliveries>=8);assert.ok(sim.records.some(r=>r.from?.startsWith('market-')&&r.to?.startsWith('home-')));// Sold goods can now be in the merchant's hands or in a home after a proven market purchase.
 const marketInventory=(kind:'pottery'|'cloth'|'tools')=>[...sim.marketStocks.values()].reduce((n,s)=>n+(s[kind]??0),0)+[...sim.marketMerchants.values()].reduce((n,d)=>{const cargo=sim.actors.get(d.residentId)?.cargo;return n+(cargo?.kind===kind?cargo.amount:0);},0)+[...sim.stocks].filter(([id])=>purchases.has(id+':'+kind)).reduce((n,[,s])=>n+(s[kind]??0),0);
 for(const kind of['pottery','cloth','tools']as const)assert.ok(marketInventory(kind)>0,kind+' remains in a real counter, merchant load or purchased home stock');assert.deepEqual(people.map(p=>p.homeId),homes);assert.equal(sim.actors.size,people.length);
 const before=JSON.stringify(Object.fromEntries(sim.marketStocks));sim.paused=true;sim.tick(.08);assert.equal(JSON.stringify(Object.fromEntries(sim.marketStocks)),before);
});

test('seeded village markets run collection, real deliveries, browsing and home return without adding a fixed crowd',()=>{
 for(const seed of[8016,3247,6179]){
  let world=createWorld(seed,'trade-'+seed,0);for(let i=0;i<12;i++)world=grow(world,'trade-'+i,i+1);const sim=new VillageSimulation(world),count=sim.actors.size;let carried=false,home=false;
  for(let i=0;i<7500;i++){sim.tick(.08);for(const a of sim.actors.values()){carried ||= !!a.cargo;home ||= !!a.inside;}}
  assert.ok(sim.completedMarketDeliveries>=3);assert.ok(carried&&home);assert.equal(sim.actors.size,count);assert.ok(sim.marketRecords.some(r=>r.to?.startsWith('market-')));
  for(const stock of sim.marketStocks.values())for(const n of Object.values(stock))assert.ok(Number.isFinite(n)&&n!>=0);
 }
});

test('roads derive four stable primitive surfaces and shared-junction priority is independent of draw order',()=>{
 const world=createMainVillage(),types=new Set(world.paths.map(p=>surfaceForPath(world,p)));for(const kind of['earth','pebble','stone','boardwalk'])assert.ok(types.has(kind as any));
 for(const path of world.paths)assert.equal(surfaceForPath(world,path),surfaceForPath(world,{...path,points:[...path.points]}));
 assert.equal(junctionSurface(['earth','stone','pebble']),'stone');assert.equal(junctionSurface(['pebble','earth','stone']),'stone');assert.equal(junctionSurface(['boardwalk','stone']),'boardwalk');
 const path=world.paths[0];assert.equal(surfaceForSegment(world,{...path,surface:'stone'},path.points[0],path.points[1]),'stone');
});

// Canopy clearance is one local construction change, never a forest re-roll.
test('new and saved markets clear only crowns over the occupied civic court and remain stable after reload',()=>{
 const world=createMainVillage(),market=marketsFor(world)[0],centre=market.center,inside={id:'market-overlap',...centre,species:0,model:1,scale:1,rotation:1.2},outside={id:'market-unaffected',x:centre.x+14,z:centre.z+14,species:3,model:2,scale:.8,rotation:.3};
 const occupied={...world,scenery:[...world.scenery,inside,outside]},fixed=clearMarketCanopies(occupied);assert.ok(!fixed.scenery.some(t=>t.id===inside.id));assert.deepEqual(fixed.scenery.find(t=>t.id===outside.id),outside);
 for(const tree of occupied.scenery.filter(t=>t.id!==inside.id))if(polygonDistance(tree,marketCourt(market))>=1.4*tree.scale+.35)assert.deepEqual(fixed.scenery.find(t=>t.id===tree.id),tree);
 assert.equal(clearMarketCanopies(fixed),fixed);assert.deepEqual(ensureMarkets(fixed),fixed);const loaded=parseMainVillage(JSON.stringify({version:1,world:occupied}))!;assert.ok(!loaded.scenery.some(t=>t.id===inside.id));assert.deepEqual(loaded.scenery.find(t=>t.id===outside.id),outside);
});
