import test from 'node:test';
import assert from 'node:assert/strict';
import {createMainVillage,sampleWaterway} from './mainVillageWorld.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {VillageSimulation} from './simulation.ts';
import {MarketResidents,marketMerchantStand,marketMerchantVisibility} from './marketResidents.ts';
import {marketsFor,marketBoundary,MARKET_GOODS} from './markets.ts';
import {createWorld,grow,type World} from './world.ts';
import {obstaclesFor} from './settlement.ts';
import {segmentClear} from './navigation.ts';
import {polygonDistance} from './footprints.ts';
import {waterDistance} from './terrain.ts';
import {setHour} from './environment.ts';
import type {Goods} from './goods.ts';
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function assertStands(world:World){
 for(const market of marketsFor(world))for(const stall of market.stalls){
  const stand=marketMerchantStand(world,stall);assert.ok(stand,stall.id+' has a reachable merchant side');
  assert.ok(distance(stand.point,stall.access)>=.7&&distance(stand.point,stall.access)<=2.8,'merchant keeps a distinct reachable counter corner, within handoff distance');
  assert.ok(waterDistance(stand.point.x,stand.point.z,world.seed)>.35);
  for(const other of market.stalls)assert.ok(polygonDistance(stand.point,marketBoundary(other))>=.17);
  for(let i=1;i<stand.fromAccess.length;i++)assert.ok(segmentClear(stand.fromAccess[i-1],stand.fromAccess[i],world.seed,'walk',obstaclesFor(world),world.bridges),'walk around the counter, not through it');
 }
}

test('four real sample residents walk to dry merchant sides while all original cargo and canoe chains continue',()=>{
 const world=createMainVillage(),before=JSON.stringify(world),sim=new MainVillageSimulation(world),identities=new Map([...sim.actors]),starts=new Map([...sim.actors].map(([id,a])=>[id,{x:a.x,z:a.z}])),boat=sim.boats.get(sim.canoeId),goods=new Set<Goods>(),arrived=new Set<string>();
 assertStands(world);
 for(let i=0;i<2250;i++){
  sim.tick(.08);for(const a of sim.actors.values())if(a.cargo)goods.add(a.cargo.kind);
  for(const duty of sim.marketMerchants.values()){const a=sim.actors.get(duty.residentId)!;if(duty.phase==='trade'){arrived.add(duty.stallId);assert.ok(distance(a,duty.point)<.15);assert.ok(distance(starts.get(a.id)!,a)>1);assert.equal(a.inside,false);}}
 }
 assert.equal(sim.marketMerchants.size,4);assert.equal(new Set([...sim.marketMerchants.values()].map(d=>d.residentId)).size,4);assert.equal(arrived.size,4);
 assert.equal(sim.actors.get('villager-8')!.marketStallId,undefined,'water courier must keep its unique supply job');
 for(const kind of['grain','vegetables','fish','flour','meal','clay','pottery','fiber','cloth','water','tools']as const)assert.ok(goods.has(kind),kind+' still visibly travels');
 assert.ok(sim.deliveries>=15&&sim.meals>=9&&sim.boatTrips>=1);assert.equal(sim.boats.get(sim.canoeId),boat);assert.equal(sim.actors.size,16);
 for(const[id,actor]of identities)assert.equal(sim.actors.get(id),actor);assert.equal(JSON.stringify(world),before,'staffing never changes saved identities, homes or layout');
 const frozen=JSON.stringify({time:sim.time,actors:[...sim.actors],stocks:[...sim.stocks],duties:[...sim.marketMerchants]});sim.paused=true;sim.tick(.08);
 assert.equal(JSON.stringify({time:sim.time,actors:[...sim.actors],stocks:[...sim.stocks],duties:[...sim.marketMerchants]}),frozen,'pause also freezes merchant displays and exchanges');
});

test('stocked stalls receive real suppliers and buyers in front of their present merchant',()=>{
 const world=createMainVillage(),sim=new MainVillageSimulation(world),supplied=new Set<string>(),customers=new Set<string>();let carriedHome=false,sorting=false;
 for(let i=0;i<7500;i++){
  const previous=sim.time;sim.tick(.08);
  for(const r of sim.records.filter(r=>r.at>previous&&r.goods&&r.amount))if(r.to?.startsWith('market-')){
   supplied.add(r.to);const duty=sim.marketMerchants.get(r.to)!;assert.ok(duty?.arrived&&duty.phase==='trade');assert.ok(distance(sim.actors.get(duty.residentId)!,duty.point)<.15);
  }
  for(const a of sim.actors.values()){
   if(a.marketStallId&&a.cargo&&a.taskLabel?.includes('整理'))sorting=true;
   if(!a.marketStallId&&a.targetId?.startsWith('market-')&&['chat','wait'].includes(a.mode))customers.add(a.id);
   if(!a.marketStallId&&a.cargo&&a.targetId?.startsWith('home-'))carriedHome=true;
  }
  for(const stock of sim.stocks.values())for(const count of Object.values(stock))assert.ok(count!==undefined&&Number.isFinite(count)&&count>=0);
 }
 assert.equal(supplied.size,4);assert.ok(sim.marketDeliveries>=8);assert.ok(customers.size>=3);assert.ok(carriedHome&&sorting);
 assert.ok([...sim.marketMerchants.values()].every(d=>d.interactions>0));
 assert.ok(sim.records.some(r=>r.from?.startsWith('market-')&&r.to?.startsWith('home-')),'actual purchased goods reach a real home');
 const shelfCloth=[...sim.marketStocks.values()].reduce((n,s)=>n+(s.cloth??0),0),heldCloth=[...sim.marketMerchants.values()].reduce((n,d)=>n+(sim.actors.get(d.residentId)?.cargo?.kind==='cloth'?sim.actors.get(d.residentId)!.cargo!.amount:0),0),homeCloth=world.elements.filter(e=>e.kind==='shelter').reduce((n,e)=>n+sim.stock(e.id,'cloth'),0);
 assert.ok(shelfCloth+heldCloth+homeCloth>0);assert.ok(sim.records.some(r=>r.from?.endsWith('-textiles')&&r.to?.startsWith('home-')&&r.goods==='cloth'),'a sold-out cloth shelf is explained by real cloth delivered home');
});

test('merchant display stock is conserved and the same residents close, walk home and reopen',()=>{
 const world=createMainVillage(),sim=new MainVillageSimulation(world),merchants=new MarketResidents(world,()=>{}),stocks=new Map<string,Partial<Record<Goods,number>>>();merchants.configure(['villager-10','villager-12','villager-14','villager-15']);
 for(const stall of marketsFor(world)[0].stalls)stocks.set(stall.id,{[MARKET_GOODS[stall.kind][0]]:2});
 const total=()=>[...stocks.values()].reduce((n,s)=>n+Object.values(s).reduce((a,b)=>a+(b??0),0),0)+[...merchants.assignments.values()].reduce((n,d)=>n+(sim.actors.get(d.residentId)?.cargo?.amount??0),0);
 let displayed=false;for(let i=1;i<=1800;i++){merchants.tick(i*.08,.08,sim.actors,stocks);displayed ||= [...merchants.assignments.values()].some(d=>!!sim.actors.get(d.residentId)?.cargo);assert.equal(total(),8);}
 assert.equal(merchants.assignments.size,4);assert.ok(displayed);const roster=[...merchants.assignments.values()].map(d=>d.residentId);
 setHour(world.environment,22);for(let i=1801;i<=3600;i++)merchants.tick(i*.08,.08,sim.actors,stocks);
 for(const duty of merchants.assignments.values()){const a=sim.actors.get(duty.residentId)!,home=world.elements.find(e=>e.id===duty.homeId)!;assert.equal(duty.phase,'home');assert.ok(a.inside);assert.ok(distance(a,home.access)<.05);assert.equal(a.cargo,undefined);}
 assert.equal(total(),8);setHour(world.environment,10);for(let i=3601;i<=5400;i++)merchants.tick(i*.08,.08,sim.actors,stocks);
 assert.deepEqual([...merchants.assignments.values()].map(d=>d.residentId),roster);assert.ok([...merchants.assignments.values()].every(d=>d.phase==='trade'&&d.arrived));assert.equal(total(),8);
});

test('all three seeded village markets gain existing local merchants without consuming the supplier population',()=>{
 for(const seed of[8016,3247,6179]){
  let world=createWorld(seed,'merchant-'+seed,0);for(let i=0;i<12;i++)world=grow(world,'merchant-growth-'+i,i+1);assertStands(world);
  const before=JSON.stringify(world),sim=new VillageSimulation(world),count=sim.actors.size,arrived=new Set<string>();
  for(let i=0;i<4000;i++){sim.tick(.08);for(const d of sim.marketMerchants.values())if(d.phase==='trade'&&d.arrived)arrived.add(d.stallId);}
  const stalls=marketsFor(world).flatMap(m=>m.stalls);assert.equal(sim.marketMerchants.size,stalls.length);assert.equal(arrived.size,stalls.length);
  assert.ok(sim.actors.size-sim.marketMerchants.size>=2);assert.equal(sim.actors.size,count);assert.ok(sim.completedMarketDeliveries>=2);
  for(const duty of sim.marketMerchants.values()){const person=world.elements.find(e=>e.id===duty.residentId)!;assert.equal(person.homeId,duty.homeId);assert.equal(person.settlementId,duty.settlementId);}
  assert.equal(JSON.stringify(world),before);
 }
});

test('fresh sample seeds use their own waterway and all four merchant routes',()=>{
 for(const seed of[42,31,6179]){const world=createMainVillage(seed,100),sim=new MainVillageSimulation(world);assert.deepEqual(sim.waterway,sampleWaterway(seed));assertStands(world);for(let i=0;i<1700;i++)sim.tick(.08);assert.equal(sim.marketMerchants.size,4);assert.ok([...sim.marketMerchants.values()].every(d=>d.arrived&&d.phase==='trade'));}
});

test('fixed-isometric merchant corners avoid the observed cloth canopy and foreground granary occlusions',()=>{
 const world=createMainVillage(22588587),before=JSON.stringify(world),market=marketsFor(world)[0];assertStands(world);
 // Actual prior standing points captured in the 22588587 desktop audit; no resident-specific offsets enter production code.
 const obscured={textiles:{x:-8.112020670272917,z:2.1557432061383714},tools:{x:-7.951865302930928,z:5.0533054418443175}};
 for(const kind of['textiles','tools']as const){const stall=market.stalls.find(s=>s.kind===kind)!,stand=marketMerchantStand(world,stall)!;assert.ok(stand.visibilityScore<marketMerchantVisibility(world,obscured[kind]),kind+' has a clearer head/torso projection');assert.equal(marketMerchantStand(world,stall),stand,'ordinary reads do not recompute or shuffle the station');}
 const points=market.stalls.map(s=>marketMerchantStand(world,s)!.point);for(let i=0;i<points.length;i++)for(const other of points.slice(i+1))assert.ok(distance(points[i],other)>.45,'merchant stations stay distinct');
 assert.equal(JSON.stringify(world),before,'visibility-aware residents never move saved facilities or roads');
});
