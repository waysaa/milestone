import test from 'node:test';
import assert from 'node:assert/strict';
import {createMainVillage,growMainVillage,parseMainVillage,sampleWaterway} from './mainVillageWorld.ts';
import {MainVillageSimulation} from './mainVillageSimulation.ts';
import {capacity,elementBoundary,foodCapacity} from './world.ts';
import {isAnimal} from './catalog.ts';
import {polygonDistance,polygonsOverlap,pointInside} from './footprints.ts';
import {samplePolyline} from './navigation.ts';
import {waterDistance} from './terrain.ts';
import {setHour} from './environment.ts';

test('main village has real homes, accessible parcels and a connected road network outside buildings',()=>{
 const w=createMainVillage(),people=w.elements.filter(e=>e.kind==='person'),homes=w.elements.filter(e=>e.kind==='shelter');assert.equal(people.length,16);assert.equal(homes.length,6);assert.ok(foodCapacity(w)>=people.length);
 for(const h of homes){const n=people.filter(p=>p.homeId===h.id).length;assert.ok(n>0&&n<=capacity(h));}
 assert.equal(new Set(people.slice(0,10).map(e=>e.archetypeId)).size,10);
 const lots=w.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind));
 for(let i=0;i<lots.length;i++){const e=lots[i];assert.ok(elementBoundary(e).every(p=>waterDistance(p.x,p.z,w.seed)>-.15),e.id+' has an unsuitable water footprint');for(const other of lots.slice(i+1))assert.ok(!polygonsOverlap(elementBoundary(e),elementBoundary(other),.14),e.id+' overlaps '+other.id);}
 for(const path of w.paths)for(const p of samplePolyline(path.points,.2)){assert.ok(waterDistance(p.x,p.z,w.seed)>.2);for(const e of lots.filter(e=>!['flowers','reeds'].includes(e.kind)))assert.ok(polygonDistance(p,elementBoundary(e))>.13,path.id+' crosses '+e.id);}
 for(const p of w.elements.filter(e=>e.enclosureId)){const pen=w.elements.find(e=>e.id===p.enclosureId)!;assert.ok(pointInside(p,elementBoundary(pen)));}
 for(const p of samplePolyline(sampleWaterway().fishing,.2))assert.ok(waterDistance(p.x,p.z,w.seed)<-1.1);
});

test('three minutes without growth complete production, home deliveries and a same-canoe fishing round trip',()=>{
 const world=createMainVillage(),sim=new MainVillageSimulation(world),boat=sim.boats.get(sim.canoeId)!,seen=new Set<string>(),loaded=new Set<string>();let homeEntries=0,arrivals=0,boarded=false;
 for(let i=0;i<2250;i++){
  sim.tick(.08);
  for(const a of sim.actors.values()){if(a.taskLabel)seen.add(a.taskLabel);if(a.cargo)loaded.add(a.cargo.kind);if(a.inside)homeEntries++;if(a.mode==='work')arrivals++;if(a.id==='villager-6'&&a.mode==='sail'){assert.ok(a.seated);boarded=true;}}
  assert.equal(sim.boats.get(sim.canoeId),boat);assert.equal(sim.boats.size,1);
  for(const s of sim.stocks.values())for(const count of Object.values(s))assert.ok(Number.isFinite(count)&&count!>=0);
 }
 assert.ok(sim.deliveries>=15);assert.ok(sim.meals>=9);assert.ok(sim.boatTrips>=1);assert.ok(sim.cycles>=20);assert.ok(homeEntries>0&&arrivals>0&&boarded);
 for(const kind of['grain','vegetables','fish','flour','meal','clay','pottery','fiber','cloth','water','tools'])assert.ok(loaded.has(kind),'missing visible cargo '+kind);
 assert.ok(sim.records.some(r=>r.from==='grain-field'&&r.to==='main-granary'));
 assert.ok(sim.records.some(r=>r.to?.startsWith('home-')));
 assert.ok(sim.records.some(r=>r.from==='fishing-water'&&r.to==='main-dock'));
 assert.equal(world.events.length,0,'daily life must run without growth clicks');
});

test('new stores, ovens and grain fields join subsequent real task cycles',()=>{
 let w=createMainVillage();const sim=new MainVillageSimulation(w),before=new Set(w.elements.map(e=>e.id));
 // Hashes choose different facilities through the same random-growth entry point.
 for(const id of['extension-a','extension-b','extension-c','extension-d','extension-e','extension-f'])w=growMainVillage(w,id,1);
 sim.sync(w);for(let i=0;i<6500;i++)sim.tick(.08);
 const added=w.elements.filter(e=>!before.has(e.id));assert.equal(added.length,6);assert.ok(added.some(e=>e.kind==='granary'));assert.ok(added.some(e=>e.kind==='millet'));assert.ok(added.some(e=>e.kind==='earthOven'));
 assert.ok([...sim.stocks.entries()].some(([id,s])=>!before.has(id)&&(s.grain??0)>0),'new facility must receive actual goods');
 assert.ok(sim.meals>0&&sim.deliveries>20);
});

test('sample progress is isolated and round-trips without mutating the existing worlds; night returns residents home',()=>{
 const w=createMainVillage(),raw=JSON.stringify({version:1,world:w});assert.deepEqual(parseMainVillage(raw),w);assert.equal(parseMainVillage('{bad'),null);assert.equal(parseMainVillage(JSON.stringify({version:5,world:w})),null);
 setHour(w.environment,22);const sim=new MainVillageSimulation(w);for(let i=0;i<1100;i++)sim.tick(.08);assert.ok([...sim.actors.values()].filter(a=>a.inside).length>=14);
 const time=sim.time;sim.paused=true;sim.tick(.08);assert.equal(sim.time,time);
});
