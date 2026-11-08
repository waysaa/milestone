import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LivingVillageSimulation} from './livingSimulation.ts';
import {marketMerchantStand} from './marketResidents.ts';
import {marketsFor} from './markets.ts';
import {onBridge,pathHeight} from './navigation.ts';
import {pointInside} from './footprints.ts';
import {elementBoundary,type World} from './world.ts';
import {boardingHeight,dockSurfaces} from './waterfront.ts';
import {diversifyHomes} from './homeAppearance.ts';
import {parseLivingWorld} from './livingWorld.ts';
const fixture=():World=>JSON.parse(readFileSync(new URL('../tests/fixtures/village-polish-2026-11-08/current-world.json',import.meta.url),'utf8'));
const life=()=>JSON.parse(readFileSync(new URL('../tests/fixtures/village-polish-2026-11-08/before-life.json',import.meta.url),'utf8'));
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);

test('captured stuck social approaches move, finish their chat and resume work inside their real parcels',()=>{
 const world=fixture();world.environment.running=false;world.environment.elapsed=600;world.environment.weatherOverride='clear';
 const sim=new LivingVillageSimulation(world),before=life();sim.time=before.time;
 for(const actor of before.actors)Object.assign(sim.actors.get(actor.id)!,actor);
 for(const job of before.inspection.jobs)(sim as any).jobs.set(job.id,structuredClone(job));
 const stuck=before.actors.filter((a:any)=>a.partnerId&&a.mode==='travel');assert.ok(stuck.length>=6);
 const completed=new Set<string>(),moved=new Set<string>();let fieldWork=0;
 for(let i=0;i<3000;i++){sim.tick(.08);
  for(const old of stuck){const a=sim.actors.get(old.id)!;if(dist(a,old)>1)moved.add(a.id);if(a.partnerId!==old.partnerId)completed.add(a.id);}
  for(const a of sim.actors.values())if(a.mode==='work'&&['plant','sow','harvest'].includes(a.activity)){
   const target=world.elements.find(e=>e.id===a.targetId);if(target&&['herbs','rice','millet','wheat','vegetables','flax','hemp','gourd','taro','lotus'].includes(target.kind)){assert.ok(pointInside(a,elementBoundary(target)),a.id+' must resume at the actual planted parcel');fieldWork++;}
  }
 }
 assert.equal(moved.size,stuck.length);assert.equal(completed.size,stuck.length);assert.ok(fieldWork>20);
});

test('grown bridges carry visible real visitors while alternate visits retain actual same-canoe trips',()=>{
 const world=fixture();world.environment.elapsed=600;world.environment.running=false;const sim=new LivingVillageSimulation(world);sim.nextVisit=Infinity;const fish=new Set(sim.inspection.fishing.map(f=>f.actorId)),person=[...sim.actors.values()].find(a=>a.homeSettlementId==='village-0'&&!fish.has(a.id))!;
 assert.ok(person.inside,'the departure reproduces a resident leaving home');
 assert.ok(sim.startJourney([person.id],'village-0','village-3','visit','walk'));
 assert.equal(person.inside,false);assert.ok([...sim.journeys.values()][0].legs.every(l=>l.mode!=='sail'));
 let crossing=0;for(let i=0;i<4500&&sim.journeys.size;i++){sim.tick(.08);if(world.bridges.some(b=>onBridge(person,b))){crossing++;assert.equal(person.inside,false);assert.equal(person.seated,false);assert.ok(pathHeight(person,world.seed,world.bridges)>.15);}}
 assert.ok(crossing>15,'a person actually traverses the deck in both directions');assert.equal(sim.completedVisits,1);
 assert.ok(sim.startJourney([person.id],'village-0','village-3','visit','water'));const trip=[...sim.journeys.values()][0],ids=[...trip.boats.values()],boats=ids.map(id=>sim.boats.get(id));assert.ok(ids.length);
 let sailing=0,landing=0;for(let i=0;i<6000&&sim.journeys.size;i++){sim.tick(.08);if(person.mode==='sail'){sailing++;assert.ok(person.seated);assert.equal(person.inside,false);}if(person.mode==='land')landing++;}
 assert.ok(sailing>20&&landing>10);assert.equal(sim.completedVisits,2);ids.forEach((id,i)=>assert.equal(sim.boats.get(id),boats[i]));
});

test('all current independent stalls acquire distinct real merchants at reachable visible counter sides',()=>{
 const world=fixture();world.environment.elapsed=600;world.environment.running=false;const before=JSON.stringify(world),stalls=marketsFor(world).flatMap(m=>m.stalls),points=stalls.map(s=>{const stand=marketMerchantStand(world,s);assert.ok(stand,s.id);assert.ok(dist(stand.point,s.access)<2.8);return stand.point;});
 for(let i=0;i<points.length;i++)for(const p of points.slice(i+1))assert.ok(dist(points[i],p)>.45);
 const sim=new LivingVillageSimulation(world);for(let i=0;i<2250;i++)sim.tick(.08);
 assert.equal(sim.marketMerchants.size,stalls.length);assert.equal(new Set([...sim.marketMerchants.values()].map(d=>d.residentId)).size,stalls.length);
 for(const duty of sim.marketMerchants.values()){const actor=sim.actors.get(duty.residentId)!;assert.equal(duty.phase,'trade');assert.ok(duty.arrived);assert.equal(actor.inside,false);assert.ok(dist(actor,duty.point)<.15);}
 assert.equal(sim.actors.size,world.elements.filter(e=>e.kind==='person').length);assert.equal(JSON.stringify(world),before);
});

test('a newly grown first stall gains an existing merchant who actually walks to open it',()=>{
 const read=(name:string):World=>JSON.parse(readFileSync(new URL('../tests/fixtures/village-polish-2026-11-08/'+name+'.json',import.meta.url),'utf8')),before=read('first-stall-before'),after=read('first-stall-after');
 before.environment.elapsed=after.environment.elapsed=600;before.environment.running=after.environment.running=false;
 const sim=new LivingVillageSimulation(before);for(let i=0;i<200;i++)sim.tick(.08);
 const people=new Map(sim.actors),homes=new Map(after.elements.filter(e=>e.kind==='person').map(e=>[e.id,e.homeId])),stall=marketsFor(after).flatMap(m=>m.stalls)[0];assert.ok(stall);assert.equal(marketsFor(before).length,0);
 sim.sync(after);let assignedAt:number|undefined,openedAt:number|undefined,start:{x:number;z:number}|undefined;
 for(let i=0;i<1800;i++){sim.tick(.08);const duty=sim.marketMerchants.get(stall.id);if(duty&&assignedAt===undefined){assignedAt=sim.time;start={...sim.actors.get(duty.residentId)!};}if(duty?.arrived&&duty.phase==='trade'){openedAt=sim.time;assert.ok(dist(start!,sim.actors.get(duty.residentId)!)>.3);assert.equal(after.elements.find(e=>e.id===duty.residentId)!.homeId,homes.get(duty.residentId));break;}}
 assert.ok(assignedAt!==undefined&&assignedAt<40);assert.ok(openedAt!==undefined&&openedAt<130);
 for(const[id,actor]of people)assert.equal(sim.actors.get(id),actor);
 assert.equal(sim.actors.size,after.elements.filter(e=>e.kind==='person').length);
});

test('nine saved communal appearances preserve every existing footprint, resident and home',()=>{
 const world=fixture(),old=JSON.stringify(world),varied=diversifyHomes(world),homes=varied.elements.filter(e=>e.kind==='shelter'&&e.variant%6===4);
 assert.equal(new Set(homes.map(e=>e.homeStyle)).size,9);assert.equal(JSON.stringify(world),old);
 assert.deepEqual(varied.elements.map(({homeStyle,...e})=>e),world.elements);assert.deepEqual(varied.paths,world.paths);
 const reread=parseLivingWorld(JSON.stringify({version:5,world:varied}));assert.ok(reread);assert.deepEqual(reread.elements.map(e=>e.homeStyle),varied.elements.map(e=>e.homeStyle));assert.equal(diversifyHomes(varied),varied);
});

test('boarding stays on the pier until stepping into the boat, landing regains the same deck surface',()=>{
 const world=fixture();for(const dock of dockSurfaces(world)){assert.ok(dock.height>=.22);assert.equal(boardingHeight(dock.height,0,true),dock.height);assert.equal(boardingHeight(dock.height,.6,true),dock.height);assert.ok(Math.abs(boardingHeight(dock.height,1,true)+.065)<1e-10);assert.ok(Math.abs(boardingHeight(dock.height,0,false)+.065)<1e-10);assert.equal(boardingHeight(dock.height,.4,false),dock.height);assert.equal(boardingHeight(dock.height,1,false),dock.height);}
});
