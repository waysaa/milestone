import assert from 'node:assert/strict';
import test from 'node:test';
import {islandFerryLeg} from './city-life.js';
import {stops,trainCycle,trainPosition} from './transit.js';

test('both legs of the metro call at all three platforms and turn back continuously',()=>{
  const calls=[];
  let previous=trainPosition(0);
  for(let step=0;step<=trainCycle*20;step++){
    const t=step/20,x=trainPosition(t);
    assert(x>=stops[0].x && x<=stops.at(-1).x);
    assert(Math.abs(x-previous)<.6,'train position jumped');
    const station=stops.find(s=>s.x===x && trainPosition(t+.5)===x);
    if(station && calls.at(-1)!==station.name)calls.push(station.name);
    previous=x;
  }
  assert.deepEqual(calls,[stops[0].name,stops[1].name,stops[2].name,stops[1].name,stops[0].name]);
  assert.equal(trainPosition(-1),trainPosition(trainCycle-1));
});

import {avenues,streets,portAvenues,portStreets,boulevard,railZ,islands} from './island-plan.js';

function inside(x,z,polygon){
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;
  }
  return hit;
}

test('streets and platforms fit the two grassy islands and the bridge spans open water',()=>{
  for(const [xs,zs,loop] of [[avenues,streets,islands[0]],[portAvenues,portStreets,islands[1]]]){
    for(const x of xs)for(const z of zs)assert(inside(x,z,loop),'submerged junction at '+[x,z]);
  }
  for(const [i,stop] of stops.entries()){
    for(const end of [-12,12])assert(inside(stop.x+end,railZ,islands[i===2?1:0]));
  }
  for(const z of [boulevard,railZ]){
    assert(inside(121,z,islands[0]));assert(inside(202,z,islands[1]));
    assert(islands.every(loop=>!inside(162,z,loop)));
  }
});

import {southStreets,southBlocks,causeways,originalGridArea} from './island-plan.js';
import {bridgeHeight} from './south-bay.js';
import {streetTraffic} from './road-network.js';

test('the southern city adds one original urban footprint entirely on dry land',()=>{
  assert.equal(southBlocks.length,42);
  assert(Math.abs(southBlocks.reduce((sum,b)=>sum+b.w*b.d,0)-originalGridArea)<1e-8);
  for(const x of avenues)for(const z of southStreets)assert(inside(x,z,islands.at(-1)));
  for(const x of causeways){
    assert(inside(x,88,islands[0])&&inside(x,152,islands.at(-1)));
    assert(islands.every(loop=>!inside(x,121,loop)));
    assert.equal(bridgeHeight(88),0);assert.equal(bridgeHeight(152),0);
    assert(bridgeHeight(121)>4);
  }
});

test('city traffic queues, serves the stops and keeps circulating on both bridges',()=>{
  const sim=streetTraffic(),crossed=new Set(),served=new Set();
  let visits=0;
  for(let k=0;k<2400;k++){
    const t=k/10;sim.step(.1,t);
    for(const car of sim.cars){
      assert(Number.isFinite(car.x)&&Number.isFinite(car.z)&&Number.isFinite(car.yaw));
      if(car.z>115&&car.z<130)crossed.add(Math.round(car.x/10));
      if(car.bus && car.waitUntil>t){
        assert.equal(car.d,car.edge.stopAt);
        served.add(car.edge);visits++;
      }
    }
  }
  assert.equal(sim.busStops.length,12);
  assert(visitedBothDirections(served));
  assert(visits>100);
  for(const x of causeways)assert(crossed.has(Math.round(x/10)));
  const lanes=new Set(sim.cars.map(c=>c.edge));
  for(const lane of lanes)for(let i=1;i<lane.cars.length;i++){
    assert(lane.cars[i-1].d-lane.cars[i].d>=5.8-1e-6);
  }
  function visitedBothDirections(edges){
    return [64,218].every(z=>[-1,1].every(sign=>[...edges].some(e=>e.dx===sign&&e.from.z===z)));
  }
});

import {railway,highway,airportRoad,gardenRoad,quayRoad,coastDrive,flightCycle,flightPose,intercityCycle,intercityDistance,stationDistance} from './regional-routes.js';
import {surveyed,surveyFrame} from './survey.js';
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {vehicleModel,bikeModel,ferryModel} from './mobile-models.js';
import {roadNetwork,lanePosition,laneTurn,surveyBusStops} from './road-network.js';
import {lanePoints,nearestOnStreet,onBlock,streetTypes,streetSample,surveyLine} from './borough-streets.js';

test('mainland continues beyond town and the curved roads and airport share the traffic network',()=>{
  const land=islands.at(-1);
  for(const p of [[-800,320],[880,480],[345,301],[-5,390]])assert(inside(...p,land));
  for(const path of [highway,railway,airportRoad,gardenRoad,quayRoad])for(const [x,z] of path.points.filter((_,i)=>i%11===0))assert(inside(x,z,land));
  for(const [x,z] of coastDrive.points)assert(inside(x,z,islands[0]));
  const edges=roadNetwork(),start=edges.find(e=>e.from.x===-15&&e.from.z===0).from,seen=new Set([start]),queue=[start];
  while(queue.length){for(const e of queue.pop().out)if(!seen.has(e.to)){seen.add(e.to);queue.push(e.to);}}
  assert.equal(seen.size,new Set(edges.map(e=>e.from)).size);
  assert(edges.some(e=>e.path===airportRoad)&&edges.some(e=>e.path===coastDrive));
  assert(!edges.some(e=>e.from.x===-15&&e.from.z===184&&e.to.x===-15&&e.to.z===218));
  for(const x of avenues)for(const z of southStreets)assert(inside(...surveyed(x,z),land));
  const line=[184,218,252,284,316].map(z=>surveyed(-48,z)[0]);
  assert(Math.max(...line)-Math.min(...line)>26);
});

test('flights approach and take off beyond the city, with a grounded taxi and gate dwell',()=>{
  const first=flightPose(0),last=flightPose(flightCycle-.01);
  assert(first.position.x< -1500&&last.position.x>1500);
  assert(first.position.y>200&&last.position.y>200);
  const gate=flightPose(77).position;
  assert(gate.distanceTo(flightPose(94).position)<.001);
  let prev=first.position;
  for(let t=.1;t<flightCycle;t+=.1){
    const p=flightPose(t);assert(p.position.y>=.31);
    assert(p.position.distanceTo(prev)<7,'aircraft jumped inside the route');
    if(t>=54&&t<126)assert(Math.abs(p.position.y-.31)<.002);
    prev=p.position;
  }
});
test('intercity services call at the mainland station mid-journey in both directions',()=>{
  for(const reverse of [false,true]){
    const inbound=intercityDistance(0,reverse),outbound=intercityDistance(intercityCycle-.01,reverse);
    assert(Math.abs(inbound-stationDistance)>1000&&Math.abs(outbound-stationDistance)>1000);
    assert((inbound-stationDistance)*(outbound-stationDistance)<0);
    assert.equal(intercityDistance(71.1,reverse),stationDistance);
    assert.equal(intercityDistance(83.9,reverse),stationDistance);
    for(let t=1;t<intercityCycle;t++)assert(Math.abs(intercityDistance(t,reverse)-intercityDistance(t-1,reverse))<17);
  }
});

test('curved mainland parcels preserve wall angles, building proportions and level floors',()=>{
  for(const {x,z} of southBlocks){
    const frame=surveyFrame(x,z),center=new Vector3(x,0,z).applyMatrix4(frame);
    const [px,pz]=surveyed(x,z);
    assert(Math.hypot(center.x-px,center.z-pz)<1e-8);
    const a=new Vector3(x+10,0,z).applyMatrix4(frame).sub(center);
    const b=new Vector3(x,0,z+10).applyMatrix4(frame).sub(center);
    assert(Math.abs(a.length()-10)<1e-8&&Math.abs(b.length()-10)<1e-8);
    assert(Math.abs(a.dot(b))<1e-8&&a.y===0&&b.y===0);
  }
});

test('all road vehicle models are grounded, finite, and fit the traffic lane and queue',()=>{
  for(const kind of ['sedan','hatch','wagon','suv','mpv','pickup','taxi','van','bus','truck','scooter','bicycle']){
    const g=kind==='bicycle'?bikeModel():vehicleModel(kind);
    g.computeBoundingBox();
    const bounds=g.boundingBox,size=bounds.getSize(new Vector3());
    assert(size.z<5.8&&size.x<1.9&&size.y>.70,kind);
    assert(Math.abs(bounds.min.y)<.045,kind+' tire contact');
    assert(g.attributes.position.count===g.attributes.color.count,kind);
    assert(g.attributes.normal.array.every(Number.isFinite),kind);
    g.dispose();
  }
});

import {airfieldPaving,pavementHeight} from './airfield.js';
import {cyclistPose,cycleWidth,seasideCycle} from './regional-routes.js';
import {constrainCityTarget,overviewTarget,residentialCamera} from './camera-bounds.js';

test('grounded flight positions lie on one continuous pavement including both runway exits',()=>{
  const tiles=airfieldPaving.map(polygon=>polygon.map(([x,z])=>({x,z})));
  for(let t=0;t<flightCycle;t+=.037){
    const {position:p}=flightPose(t);
    if(p.y>pavementHeight+.02)continue;
    assert.equal(tiles.filter(tile=>inside(p.x,p.z,tile)).length,1,'pavement at flight second '+t);
  }
  for(let z=255.11;z<316;z+=.63)for(let x=209.51;x<432.5;x+=.97){
    assert(tiles.filter(tile=>inside(x,z,tile)).length<=1,'overlapping airfield surfaces');
  }
});

test('both cycling lanes and their turning circles fit the dry promenade clear of the street',()=>{
  const land=islands.at(-1);
  for(let d=0;d<seasideCycle.length;d+=.29)for(const side of [-1,1]){
    const p=seasideCycle.sample(d,side*cycleWidth/2);
    assert(inside(p.x,p.z,land)&&p.z<southStreets[0]-3.2,'paving overlaps shore or street');
  }
  // Include multiple full laps and check that the rider faces the direction of travel at each endpoint.
  for(let d=0;d<500;d+=.13){
    const p=cyclistPose(d),next=cyclistPose(d+.02);
    const nearest=seasideCycle.sample(seasideCycle.distanceAt(p.x,p.z));
    assert(Math.hypot(nearest.x-p.x,nearest.z-p.z)<cycleWidth/2-.25);
    const dx=next.x-p.x,dz=next.z-p.z;
    assert(Math.hypot(dx,dz)<.045);
    assert(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)>.012);
  }
});

test('full overview is the pan limit, with developed districts reachable at detail zoom',()=>{
  for(const [x,z] of [[-254,-85],[265,-87],[434,260],[5,390],[104.5,16],[-75,142]]){
    const t=new Vector3(x,2,z);constrainCityTarget(t,75,900);
    assert.deepEqual([t.x,t.z],[x,z]);
  }
  for(const height of [0,2,31,80]){
    const t=new Vector3(-40,height,150);
    constrainCityTarget(t,810,900);
    const settled=t.clone();
    for(let i=0;i<120;i++)constrainCityTarget(t,810,900);
    assert.ok(t.distanceTo(settled)<1e-10,'a stationary camera must not drift between frames');
  }
  for(const [x,z] of [[4000,0],[0,-4000],[-1800,1800],[1800,1800]]){
    const t=new Vector3(x,1,z);constrainCityTarget(t,75,900);
    assert(t.x>=-264&&t.x<=449&&t.z>=-118&&t.z<=442);
    constrainCityTarget(t,900,900);
    assert.deepEqual(t.toArray(),overviewTarget);
  }
});

import {airlinerModel,landingGear} from './airliner.js';
import {elevation,officeFinishes,housingFinishes} from './elevations.js';
import {ring} from './mesh.js';

test('aircraft have two solid swept wings, a vertical tail and separate ground-contact gear',()=>{
  const ray=new Raycaster();
  for(let i=0;i<3;i++){
    const hull=airlinerModel(i),gear=landingGear(i),aircraft=new Mesh(hull);
    hull.computeBoundingBox();gear.computeBoundingBox();
    const size=hull.boundingBox.getSize(new Vector3());
    assert(size.x/size.z>.88&&size.x/size.z<1.08);
    assert(Math.abs(gear.boundingBox.min.y)<.001&&hull.boundingBox.min.y>.20);
    for(const s of [-1,1]){
      for(const [origin,direction] of [[8,-1],[-4,1]]){
        ray.set(new Vector3(s*4,origin,-.8),new Vector3(0,direction,0));
        assert(ray.intersectObject(aircraft).length,'wing winding on side '+s);
      }
      ray.set(new Vector3(s*4,3.62,-6.3*(i===1?1.06:i===2?.92:1)),new Vector3(-s,0,0));
      assert(ray.intersectObject(aircraft).length,'tail has thickness on both sides');
    }
    assert(hull.attributes.normal.array.every(Number.isFinite));
    hull.dispose();gear.dispose();aircraft.material.dispose();
  }
});

test('office and residential windows have recessed back panes and a solid return to each opening',()=>{
  for(const kit of [officeFinishes[0],housingFinishes[2]]){
    const outline=ring(0,0,10,8,.04),surfaces=[];
    elevation({surface:g=>surfaces.push(g)},kit,outline,outline,0,6);
    const pane=surfaces.find(g=>g.hasAttribute('room')),shell=surfaces.find(g=>!g.hasAttribute('room'));
    const back=pane.attributes.position,wall=shell.attributes.position;
    const frontZ=4-kit.depth;
    assert(Array.from({length:back.count},(_,i)=>back.getZ(i)).some(z=>Math.abs(z-frontZ)<1e-5));
    assert(Array.from({length:wall.count},(_,i)=>wall.getZ(i)).some(z=>Math.abs(z-frontZ)<1e-5));
    assert.equal(pane.attributes.room.count,pane.attributes.uv.count);
    assert(new Set(pane.attributes.room.array).size>10);
    for(const g of surfaces)g.dispose();
  }
});

import {CityMeshes} from './mesh.js';

test('modern junctions, road markings and sidewalk corners have a single wearing surface at each stage',()=>{
  const plan=surveyModern(2),streets=constructionStreets(plan),buckets=new Map();
  const at=step=>{
    if(!buckets.has(step))buckets.set(step,new CityMeshes());
    return buckets.get(step);
  };
  const {block}=plan.lots[1];
  paveStreets(streets,at,[block.x-block.w/2+2,block.z]);
  const material=new MeshBasicMaterial({side:DoubleSide});
  const regions=[
    [-80.6,-92.92,4.5], // Junction shared with the first neighbourhood streets.
    [-84.78,-58.49,3.8], // Roadside corners where two strips reach the same turn.
    [124.95,181.10,3.6], // A zebra crossing intersects the former centre marking.
    [17.185,-235.185,5], // An avenue meets the surveyed residential streets.
  ];
  const down=new Vector3(0,-1,0),ray=new Raycaster();
  let exposed=0;
  for(const [cx,cz,radius] of regions){
    const nearby=[];
    for(const [step,bucket] of buckets)for(const geometries of bucket.surfaces.values())for(const g of geometries){
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      if(min.x<=cx+radius&&max.x>=cx-radius&&min.z<=cz+radius&&max.z>=cz-radius)nearby.push({mesh:new Mesh(g,material),step});
    }
    for(const stage of [85,197,317,plan.lots.length-1]){
      const surfaces=nearby.filter(p=>p.step<=stage).map(p=>p.mesh);
      for(let z=cz-radius+.072;z<cz+radius;z+=.217)for(let x=cx-radius+.053;x<cx+radius;x+=.173){
        ray.set(new Vector3(x,4,z),down);
        const hits=ray.intersectObjects(surfaces,false).filter(h=>h.face.normal.y>.96);
        if(!hits.length)continue;
        exposed++;
        if(hits.length>=2)assert.ok(hits[0].point.y-hits[1].point.y>.012,`stage ${stage} layered road at ${x}, ${z}`);
      }
    }
  }
  assert.ok(exposed>1000);
  for(const bucket of buckets.values())for(const geometries of bucket.surfaces.values())for(const g of geometries)g.dispose();
  material.dispose();
});

import {neighborhoods,approachDistrict} from './districts.js';
import {roadClearance} from './street-clearance.js';

test('concert square and airport approach lots leave both traffic lanes clear',()=>{
  const mesh=new CityMeshes(),mats={glass:officeFinishes,home:housingFinishes,houseRoofs:new Map(),roofs:[]};
  // Only the solid footprints are needed for this survey.
  mesh.surface=()=>{};
  neighborhoods(mesh,mats);let concertPlazas=0;
  for(const items of mesh.batches.values()){
    for(const [matrix,paint] of items){
      if(paint.getHexString()!=='e9d2a7')continue;
      concertPlazas++;
      for(const side of [-1,1]){
        const p=new Vector3(0,0,side*.5).applyMatrix4(matrix);
        assert(roadClearance(p.x,p.z)>.65,'concert plaza reaches the carriageway');
      }
    }
  }
  assert.equal(concertPlazas,1);mesh.batches.clear();approachDistrict(mesh,mats);
  let frontageCount=0;
  for(const items of mesh.batches.values())for(const [matrix,paint] of items){
    if(!['e0d59e','cfc7aa'].includes(paint.getHexString()))continue;
    frontageCount++;
    for(let i=0;i<=8;i++)for(const side of [-.5,.5]){
      for(const [u,v] of [[i/8-.5,side],[side,i/8-.5]]){
        const p=new Vector3(u,0,v).applyMatrix4(matrix);
        assert(roadClearance(p.x,p.z)>.10,'a lot overlaps traffic at '+[p.x,p.z]);
      }
    }
  }
  assert(frontageCount>15);
});

test('inland background continues past the highway and rail endpoints in every direction',()=>{
  const land=islands.at(-1);
  for(const x of [-4000,-2000,0,2000,4000]){
    assert(inside(x,1100,land));assert(inside(x,3900,land));
  }
  for(const route of [railway,highway])for(const d of [0,route.length]){
    const p=route.sample(d),target=new Vector3(p.x,1,p.z);
    constrainCityTarget(target,75,740);
    assert(Math.hypot(p.x-target.x,p.z-target.z)>1300);
  }
});

test('aircraft speed is continuous through approach, rollout, gate, pushback and departure',()=>{
  const step=.05;
  let last=flightPose(0).position,previousSpeed;
  for(let t=step;t<flightCycle;t+=step){
    const p=flightPose(t).position,speed=p.distanceTo(last)/step;
    if(previousSpeed!==undefined)assert.ok(Math.abs(speed-previousSpeed)/step<3.1,'speed change at '+t);
    last=p;previousSpeed=speed;
  }
});

import {createHash} from 'node:crypto';
import {Box3} from 'three';
import {landmarkDesigns} from './city-landmark-plan.js';
import {cityLandmark,landmarkBridge} from './city-landmark-models.js';
import {towerNames} from './metropolitan-districts.js';
import {modernFamily,surveyModern} from './modern-plan.js';
import {constructionStreets,paveStreets} from './construction-streets.js';

test('modern seeds reserve dry parcels and open the road to each facility within its own construction step',()=>{
  const busStops=streetTraffic().busStops,counts=[],families=new Set(),towerKits=new Set(),foundTowers=new Set();
  const founders=new Set(),finales=new Set(),fleets=new Set(),landmarkSets=new Set(),stadiumSites=new Set(),models=new Set();
  for(let i=0;i<100;i++){
    const seed=Math.imul(i,2654435761)>>>0,plan=surveyModern(seed,busStops),roads=constructionStreets(plan);
    counts.push(plan.lots.length);families.add(modernFamily(seed));
    assert.equal(plan.lots.length,plan.stage.size);
    assert.equal(plan.lots[0].id,'dog');
    const founder=plan.lots[1];
    assert(residentialDesigns.has(founder.kind)&&!gardens.includes(founder.kind));
    assert.deepEqual([founder.block.x,founder.block.z],plan.home);
    const firstStreet=[...roads.links.values()].filter(link=>link.step===1);
    assert.equal(firstStreet.length,1);
    assert.equal(firstStreet[0].a.x,avenues[founder.block.i]);assert.equal(firstStreet[0].a.x,firstStreet[0].b.x);
    founders.add(founder.kind);const finale=plan.lots.at(-1);
    assert(finale.block?.region==='island'&&finale.milestone&&finale.constructionKind==='landmark');
    finales.add(finale.design??finale.id);fleets.add(plan.ferries.join('/'));
    assert(plan.landmarks.length>=6&&plan.landmarks.length<=8);
    assert.deepEqual(new Set(plan.landmarks),new Set(plan.lots.filter(l=>l.milestone)));
    const designs=plan.landmarks.map(l=>l.design??l.id);
    assert.equal(new Set(designs).size,designs.length);
    landmarkSets.add(designs.sort().join('/'));
    const sports=plan.landmarks.find(l=>l.id==='metro-stadium'),site=sports.worldSite;
    assert(site.width>=55&&site.depth>=39);stadiumSites.add(sports.access.join('/'));
    assert.equal(sports.access[0],'borough');assert(sports.curb.every(Number.isFinite));
    if(sports.design==='aquaticArena')assert(sports.shoreGap>=0&&sports.shoreGap<=24);
    const selection=plan.landmarks.filter(l=>landmarkDesigns[l.design]);
    assert.deepEqual(new Set(selection.map(l=>landmarkDesigns[l.design].family)),new Set(['tower','bridge','sports','culture']));
    for(const l of selection){
      models.add(l.design);assert.equal(l.name,landmarkDesigns[l.design].name);assert(Number.isFinite(l.worldSite.x)&&Number.isFinite(l.worldSite.z));
      if(l.constructionKind==='bridge')assert(l.id==='bridge-south'||l.id==='bridge-south-east');
      else assert.equal(l.constructionKind,'landmark');
    }
    assert.equal(new Set(plan.ferries).size,3);
    assert.equal(new Set(plan.marina).size,4);
    for(const design of ['gableRow','courtFlats','lanternLofts','musicLawn','waterGarden']){
      assert(plan.lots.some(l=>l.design===design&&l.block&&l.name!==l.kind));
    }
    assert(!plan.lots.some(l=>/道路|公路|步道|街道|高速/.test(l.name)));
    assert(plan.blocks.some(b=>b.region==='island'&&b.i===plan.district[0]&&b.j===plan.district[1]));
    assert(plan.lots.length>=920&&plan.lots.length<=1060,`lot count ${plan.lots.length} for seed ${seed}`);
    assert(plan.lots.filter(l=>l.block).length>=plan.lots.length*.60);
    assert(plan.blocks.reduce((sum,b)=>sum+b.w*b.d,0)>2.9*originalGridArea*2);
    const towers=new Set(plan.lots.map(l=>l.kind).filter(k=>Object.hasOwn(towerNames,k)));
    assert.deepEqual(towers,new Set(plan.metro.towers));assert(towers.size>=4&&towers.size<=6);
    towerKits.add([...towers].sort().join(','));for(const t of towers)foundTowers.add(t);
    for(const c of plan.metro.centers)assert(plan.lots.some(l=>l.block===c&&towers.has(l.kind)));
    assert(plan.stage.has('quay')&&plan.stage.has('feeder'));
    assert.equal(plan.shores.length,1+plan.geography.islets.length);
    assert.equal(plan.shores.length>1,plan.family===1);
    assert.equal(inside(0,1900,plan.shores[0]),plan.family!==2);
    for(const block of plan.blocks){
      for(const dx of [-.45,.45])for(const dz of [-.45,.45]){
        const xy=block.field?onBlock(block,block.x+dx*block.w,block.z+dz*block.d):surveyed(block.x+dx*block.w,block.z+dz*block.d);
        assert(inside(...xy,plan.shores[0]),'wet parcel '+seed+'/'+block.id);
      }
    }
    for(const path of [railway,highway])for(const [x,z] of path.points.filter((_,i)=>i%16===0)){
      if(Math.abs(x)<=plan.routeLimit)assert(inside(x,z,plan.shores[0]),'offshore route '+seed+'/'+[x,z]);
    }
    for(const {pier,points} of plan.passages){
      assert(plan.stage.get(pier)<plan.stage.get('islet-ferry'));
      const out=islandFerryLeg(points).path,back=islandFerryLeg([...points].reverse()).path;
      for(const [arrive,depart] of [[out,back],[back,out]]){
        assert(arrive.getPoint(1).distanceTo(depart.getPoint(0))<1e-8);
        assert(arrive.getTangent(1).dot(depart.getTangent(0))>.99,'ferry keeps its heading at the berth');
        const n=Math.ceil(arrive.getLength()/3);
        for(let k=0;k<=n;k++){
          const {x,y:z}=arrive.getPoint(k/n);
          assert(!plan.shores.some(s=>inside(x,z,s)),'dry ferry route '+seed+'/'+[x,z]);
        }
      }
    }
    const neighborhoods=plan.blocks.filter(b=>b.field),network=roadNetwork(null,neighborhoods);
    const origin=network.find(e=>e.from.x===-15&&e.from.z===0).from,connected=new Set([origin]);
    for(const node of connected)for(const edge of node.out)connected.add(edge.to);
    const boundary=new Set(neighborhoods.flatMap(b=>b.streetSides));
    const motor=[...boundary].filter(s=>s.type&&s.type!=='path');
    assert(motor.length<boundary.size*.72);
    assert.deepEqual(new Set(plan.metro.streets.map(s=>s.type)),new Set(Object.keys(streetTypes)));
    // Earliest usable route from the founding block. An already paved but
    // isolated street does not give its first household access to the city.
    const founded=plan.lots[1].block,entry=network.find(e=>e.from.x===avenues[founded.i]&&e.from.z===streets[founded.j]).from;
    const reachable=new Map([[entry,1]]),pending=[entry],opening=new Map(network.map(e=>[e,roads.edgeStep(e)]));
    for(let i=0;i<pending.length;i++){
      const node=pending[i];
      for(const edge of node.out){
        const when=Math.max(reachable.get(node),opening.get(edge));
        if(when<(reachable.get(edge.to)??Infinity)){reachable.set(edge.to,when);pending.push(edge.to);}
      }
    }
    const byAddress=new Map(network.map(e=>[e.from.x+','+e.from.z+'/'+e.to.x+','+e.to.z,e]));
    for(const b of neighborhoods){
      for(const street of b.streetSides.filter(s=>s.type&&s.type!=='path')){
        const e=byAddress.get(street.ax+','+street.az+'/'+street.bx+','+street.bz);
        assert(e&&Math.max(opening.get(e),reachable.get(e.from))<=b.step,'disconnected address at its opening '+seed+'/'+b.id);
      }
      const access=b.lane==='x'?[1,3]:b.lane==='z'?[0,2]:[0,1,2,3];
      assert(access.some(i=>b.streetSides[i].type&&b.streetSides[i].type!=='path'));
    }
    for(const s of plan.metro.streets){
      const p=streetTypes[s.type];
      for(const fraction of [0,.25,.5,.75,1])for(const side of [-1,1]){
        assert(inside(...streetSample(s,s.length*fraction,side*(p.width/2+p.walk)),plan.shores[0]),'wet roadside '+seed+'/'+s.key);
      }
    }
    if(plan.shoreWalk)checkShoreWalk(plan,roads);
    for(const edge of network){
      if(edge.street){
        assert(connected.has(edge.from)&&connected.has(edge.to));
        assert.notEqual(edge.street.type,'path');
        const d=edge.length*.43,center=lanePosition(edge,d,true),lane=lanePosition(edge,d);
        assert(Math.abs(Math.hypot(lane[0]-center[0],lane[1]-center[1])-streetTypes[edge.street.type].lane)<1e-7);
      }
      const step=roads.edgeStep(edge);
      assert(Number.isInteger(step)&&step>0&&step<plan.lots.length,'uncommissioned road');
    }
    for(const {a,b,step} of roads.links.values()){
      assert(Number.isInteger(step)&&step>0&&step<plan.lots.length);
      assert(a.step<=step&&b.step<=step);
      if(a.x<=121&&a.z<100&&b.z<100){
        for(const t of [0,.25,.5,.75,1]){
          const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
          assert(inside(x,z,plan.shores[0]),'road enters inlet '+seed+'/'+[x,z]);
        }
      }
    }
    const after=(child,parent)=>assert(plan.stage.get(child)>plan.stage.get(parent),child+' precedes '+parent);
    for(let k=0;k<2;k++){
      after('ferry-'+k,'pier-south');after('ferry-'+k,'pier-north');after('crane-'+k,'quay');
      after('harbor-train-'+k,'metro-2');
    }
    for(let k=0;k<6;k++)after('yacht-'+k,'marina-'+Math.floor(k/2));
    for(let k=0;k<3;k++)after('aircraft-'+k,'airport');
    after('metro-0','metro');after('airport','runway');after('feeder','crane-1');
    assert.deepEqual(surveyModern(seed,busStops).lots,plan.lots);
  }
  assert.equal(families.size,3);assert(new Set(counts).size>5);
  assert(towerKits.size>50);assert.deepEqual(foundTowers,new Set(Object.keys(towerNames)));
  assert.equal(founders.size,6);assert.equal(fleets.size,6);
  assert.deepEqual(finales,new Set(['wheel','concert','tidal','broadcast',...Object.keys(landmarkDesigns).filter(k=>['tower','culture'].includes(landmarkDesigns[k].family))]));
  assert.deepEqual(models,new Set(Object.keys(landmarkDesigns)));
  assert(landmarkSets.size>=80&&stadiumSites.size>=30);
});

test('the three working ferries have distinct hulls inside the surveyed berth envelope',()=>{
  const sizes=new Set();
  for(const kind of ['launch','sunDeck','catamaran']){
    const geometry=ferryModel(kind);geometry.computeBoundingBox();
    const {x,y,z}=geometry.boundingBox.getSize(new Vector3());
    assert(x<=3.50&&z<=9.0&&y>1.3,kind);
    assert(geometry.boundingBox.min.y<=.01&&geometry.boundingBox.max.y>1);
    sizes.add([x,y,z].join('/'));geometry.dispose();
  }
  assert.equal(sizes.size,3);
});

test('uncommissioned vehicles leave the lane, crossing and court queues when rewinding',()=>{
  const roads=streetTraffic();
  const edges=new Set(roads.cars.map(c=>c.edge));
  roads.setOpen(()=>true,()=>false);
  assert(roads.cars.every(c=>!c.active));
  assert([...edges].every(e=>!e.cars.length&&!e.to.occupant));
  const admissions=new Set(roads.cars.filter((c,i)=>i%8===0));
  roads.setOpen(()=>true,c=>admissions.has(c));
  for(let n=0;n<200;n++)roads.step(.1,n*.1);
  assert(roads.cars.every(c=>c.active===admissions.has(c)));
  roads.setOpen(()=>true,()=>true);
  for(let n=200;n<250;n++)roads.step(.1,n*.1);
  for(const edge of edges){
    for(let i=1;i<edge.cars.length;i++)assert(edge.cars[i-1].d-edge.cars[i].d>=5.8-1e-6);
  }
  roads.setOpen(()=>false);
  assert(roads.cars.every(c=>!c.active&&!c.edge.cars.includes(c)));
});

import {gardens,homeStyles,residentialDesigns} from './residential-plan.js';

function checkShoreWalk(plan,roads){
  const walk=plan.shoreWalk,shore=plan.shores[0];
  assert.equal(roads.shoreWalk,walk);
  assert.equal(walk.entries.length,2);
  assert.equal(walk.step,Math.max(...walk.entries.map(e=>e.step)));
  assert.notEqual(walk.entries[0].block,walk.entries[1].block);
  const occupied=plan.lots.filter(l=>l.plot).map(({plot:p})=>({...p,cos:Math.cos(p.angle),sin:Math.sin(p.angle)}));
  function dryAndClear(x,z){
    assert(inside(x,z,shore),'wet public walk '+plan.seed);
    const lot=occupied.find(p=>{
      const dx=x-p.x,dz=z-p.z;
      return Math.abs(dx*p.cos-dz*p.sin)<p.width/2&&Math.abs(dx*p.sin+dz*p.cos)<p.depth/2;
    });
    assert(!lot,'public walk cuts through a private or civic plot '+plan.seed+' at '+[x,z]);
  }
  function checkPavement(line,width){
    const intervals=Math.ceil(line.length/1.5);
    for(let n=0;n<=intervals;n++)for(const side of [-width/2,0,width/2]){
      dryAndClear(...streetSample(line,line.length*n/intervals,side));
    }
  }
  for(const [i,e] of walk.entries.entries()){
    const owner=plan.blocks.find(b=>b.id===e.block),streetEnd=e.points[0],shoreEnd=e.points.at(-1);
    assert.equal(owner.step,e.step);
    function hasOpenFrontage(point){
      return owner.streetSides.some(s=>{
        if(!s.type||nearestOnStreet(s,...point).dist>streetTypes[s.type].width/2+.35)return false;
        const open=s.type==='path'?roads.footways.get(s):roads.edgeStep({from:{x:s.ax,z:s.az},to:{x:s.bx,z:s.bz}});
        return open<=e.step;
      });
    }
    if(e.fromLane){
      assert(owner.lane);
      const lane=lanePoints(owner),ends=[lane[0],lane.at(-1)];
      const start=ends.findIndex(p=>Math.hypot(p[0]-streetEnd[0],p[1]-streetEnd[1])<1e-7);
      assert.notEqual(start,-1,'shore walk misses inner passage');
      assert(hasOpenFrontage(ends[1-start]),'shore passage lacks a connected entrance '+plan.seed+'/'+owner.id);
    }else{
      assert(hasOpenFrontage(streetEnd),'no open sidewalk at shore approach');
    }
    const landing=i===0?walk.line.points[0]:walk.line.points.at(-1);
    assert(Math.hypot(landing[0]-shoreEnd[0],landing[1]-shoreEnd[1])<1e-7);
    checkPavement(surveyLine(e.points),e.fromLane?1.52:1.85);
  }
  checkPavement(walk.line,2.95);
}

function checkStraightSurvey(plan){
  const blocks=plan.blocks.filter(b=>b.field),n=plan.metro.grid[1].length-1;
  for(const b of blocks){
    for(const [start,end] of [[0,4],[4,24],[24,20],[20,0]]){
      const a=b.field[start],z=b.field[end];
      for(let k=1;k<=3;k++){
        const p=b.field[start+(end-start)*k/4];
        assert(Math.hypot(p[0]-a[0]-(z[0]-a[0])*k/4,p[1]-a[1]-(z[1]-a[1])*k/4)<1e-6,'bowed block boundary '+b.id);
      }
    }
    // The outer coastal and inland terraces are rigid. Measure their two
    // dimensions and a diagonal, so a shared shear cannot pass as rotation.
    if(b.j<=1||b.j>=n-2){
      const [a,e,f]=[b.field[0],b.field[4],b.field[24]];
      const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      assert(Math.abs(distance(a,e)-b.w)<1e-6&&Math.abs(distance(e,f)-b.d)<1e-6);
      assert(Math.abs(distance(a,f)-Math.hypot(b.w,b.d))<1e-6,'sheared outer terrace '+b.id);
    }
  }
  // Follow successive actual avenue segments with the same bearing, excluding
  // the rounded corner sections. At least one through run spans several blocks.
  const straight=new Map();
  for(const s of plan.metro.streets.filter(s=>s.type==='avenue')){
    const a=s.points[0],b=s.points.at(-1),dx=(b[0]-a[0])/s.length,dz=(b[1]-a[1])/s.length;
    if(!s.points.every(p=>Math.abs(dx*(p[1]-a[1])-dz*(p[0]-a[0]))<.05))continue;
    const axis=s.ax===s.bx?'z':'x';
    straight.set(s.ax+','+s.az+axis,{end:s.bx+','+s.bz+axis,dx,dz,length:s.length});
  }
  let longest=0;
  for(const first of straight.values()){
    let length=first.length,next=straight.get(first.end);
    while(next&&next.dx*first.dx+next.dz*first.dz>.9999){
      length+=next.length;next=straight.get(next.end);
    }
    longest=Math.max(longest,length);
  }
  assert(longest>80,'no long straight avenue in '+plan.seed);
}

function checkPlotFrontage(seed,l){
  const b=l.block;
  const p=l.plot,sin=Math.sin(p.angle),cos=Math.cos(p.angle);
  assert(Math.min(p.width,p.depth)>=6,'unusable frontage '+seed+'/'+l.id);
  const polygon=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz])=>{
    const [x,z]=onBlock(b,b.x+l.dx+sx*l.w/2,b.z+l.dz+sz*l.d/2);return {x,z};
  });
  for(const u of [-p.width/2,p.width/2])for(const v of [-p.depth/2,p.depth/2]){
    assert(inside(p.x+u*cos+v*sin,p.z-u*sin+v*cos,polygon),'building leaves its plot '+seed+'/'+l.id);
  }
  let frontage=b.streetSides[l.front];
  if(l.onLane){
    const offset=b.lane==='x'?l.dz:l.dx;
    assert.equal(l.front,b.lane==='x'?(offset>0?2:0):(offset>0?3:1));
    assert(Math.abs(offset)-(b.lane==='x'?l.d:l.w)/2>=1.09);
    frontage={points:lanePoints(b)};
  }else{
    assert(frontage.type&&frontage.type!=='path','missing public frontage '+l.id);
  }
  const near=nearestOnStreet(frontage,p.x,p.z);
  assert((sin*(near.x-p.x)+cos*(near.z-p.z))/near.dist>.75,'door faces away from its street '+seed+'/'+l.id);
}

function checkTowerTransition(plan,blocks){
  const towerEdges=new Set(plan.blocks.filter(b=>b.highrise).flatMap(b=>b.streetSides));
  const upper=new Set(['midrise','galleryFlats','rowHouses','retail']),lower=new Set(['rowHouses','gablePair']);
  let ringBlocks=0,rearHomes=0;
  for(const [b,lots] of blocks){
    const sides=b.streetSides.flatMap((street,i)=>towerEdges.has(street)?[i]:[]);
    assert.deepEqual(b.towerSides??[],sides,'tower side survey '+plan.seed+'/'+b.id);
    if(!sides.length)continue;
    ringBlocks++;
    assert.equal(b.ward,'town','low-density street shares a tower edge '+plan.seed+'/'+b.id);
    assert(lots.some(l=>l.towerFrontage&&(l.kind==='midrise'||l.kind==='galleryFlats')),'missing first-rank apartments '+b.id);
    for(const l of lots){
      const offsets=sides.map(i=>[l.dz/b.d,l.dx/b.w,-l.dz/b.d,-l.dx/b.w][i]);
      const direct=sides.includes(l.front)&&!l.onLane;
      if(direct||offsets.some(n=>n>.15))assert.equal(l.towerFrontage,true,'unmarked tower-side frontage '+l.id);
      if(!direct&&offsets.every(n=>n<-.15))assert.equal(l.towerFrontage,false,'rear house marked as tower frontage '+l.id);
      assert.equal(typeof l.towerFrontage,'boolean');
      assert((l.towerFrontage?upper:lower).has(l.kind),'incorrect building in tower transition '+plan.seed+'/'+l.id);
      if(!l.towerFrontage)rearHomes++;
    }
  }
  assert(ringBlocks>0&&rearHomes>0,'both ranks of the tower transition must be present');
}

test('residential rows face streets or passages, hold usable plots, and give the village its market and green',()=>{
  const bus=surveyBusStops();let waterfronts=0;
  const seeds=Array.from({length:100},(_,i)=>Math.imul(i,2654435761)>>>0).concat(556986811);
  for(const seed of seeds){
    const plan=surveyModern(seed,bus),homes=plan.lots.filter(l=>residentialDesigns.has(l.kind)&&!gardens.includes(l.kind));
    if(plan.shoreWalk){
      waterfronts++;
      if(seed===556986811)checkShoreWalk(plan,constructionStreets(plan));
    }
    checkStraightSurvey(plan);
    for(const lot of plan.lots.filter(l=>l.fit))checkPlotFrontage(seed,lot);
    const types=new Set(homes.map(l=>l.kind));
    assert.equal(types.size,11);
    for(const kind of types)assert(homes.filter(l=>l.kind===kind).length<homes.length*.25);
    const blocks=Map.groupBy(plan.lots.filter(l=>l.block?.ward),l=>l.block);
    checkTowerTransition(plan,blocks);
    const {village}=plan.metro.neighborhoodCenters,market=plan.lots.find(l=>l.block?.civic==='market');
    assert.equal(Math.abs(village.i-market.block.i)+Math.abs(village.j-market.block.j),1);
    const square=village.streetSides[village.squareSide];
    assert(square.type&&square.type!=='path'&&market.block.streetSides[market.front]===square);
    const squareLots=blocks.get(village);
    for(const kind of ['retail','villageGreen'])assert.equal(squareLots.filter(l=>l.kind===kind&&l.front===village.squareSide&&!l.onLane).length,1);
    assert(squareLots.some(l=>homeStyles.village.includes(l.kind)));
    const density={};
    for(const ward of ['town','villas','village']){
      const rows=[...blocks].filter(([b])=>b.ward===ward);
      const built=rows.flatMap(([,ls])=>ls).filter(l=>!gardens.includes(l.kind));
      density[ward]=built.length/rows.length;
      if(ward!=='town')assert(rows.some(([,ls])=>ls.some(l=>gardens.includes(l.kind))));
    }
    assert(density.town>density.village&&density.town>density.villas,'town frontage density '+seed);
    for(const [b,lots] of blocks){
      assert.equal(b.step,Math.min(...lots.map(l=>plan.stage.get(l.id))));
      assert.equal(Boolean(b.lane),lots.some(l=>l.onLane));
      for(const l of lots){
        assert(l.kind==='retail'||homeStyles[b.ward].includes(l.kind)||gardens.includes(l.kind));
        assert.notEqual(l.name,l.kind);
        assert(Math.abs(l.dx)+l.w/2<=b.w/2&&Math.abs(l.dz)+l.d/2<=b.d/2);
        checkPlotFrontage(seed,l);
        for(const other of lots.filter(o=>o!==l)){
          assert(Math.abs(l.dx-other.dx)>=(l.w+other.w)/2-.001||
            Math.abs(l.dz-other.dz)>=(l.d+other.d)/2-.001);
        }
      }
    }
    for(const [view,ward] of [['village','village'],['villas','villas'],['homes','town']]){
      assert.equal(plan.metro.neighborhoodCenters[view].ward,ward);
      const camera=residentialCamera(plan,plan.metro.neighborhoodCenters[view],view==='village'?market.block:null);
      for(const ratio of [1.15,1.7,2.0]){
        const [x,y,z]=camera.at.map((v,i)=>v+ratio*camera.offset[i]);
        assert(plan.lots.filter(l=>l.block?.highrise).every(l=>y>79||Math.hypot(x-l.plot.x,z-l.plot.z)>11),'lens inside tower '+seed+'/'+view);
      }
    }
  }
  assert(waterfronts>0,'sample exercises public waterfront access');
});

test('a narrow residential court admits one vehicle through its turn and exit',()=>{
  const plan=surveyModern(556986811,surveyBusStops()),sim=streetTraffic(null,plan.blocks.filter(b=>b.field));
  const courts=new Set(sim.cars.map(c=>c.edge.court).filter(Boolean)),turns=new Set();
  for(let tick=0;tick<1200;tick++){
    sim.step(.1,tick*.1);
    const occupied=new Set();
    for(const car of sim.cars){
      for(const court of new Set([car.edge.court,car.turn&&car.next.court].filter(Boolean))){
        assert.equal(court.vehicle,car);assert(!occupied.has(court));occupied.add(court);
      }
      if(car.turn&&car.edge.court&&car.next.to===car.edge.from)turns.add(car);
    }
  }
  assert(courts.size>0&&turns.size>0);
});

test('an unfinished street turns cars on the paved head with forward tangents at both ends',()=>{
  const plan=surveyModern(2),edges=roadNetwork(null,plan.blocks.filter(b=>b.field));
  for(const edge of [edges.find(e=>!e.street&&!e.path&&e.dx===1),edges.find(e=>e.court)]){
    const reverse=edge.to.out.find(e=>e.to===edge.from),{curve,length}=laneTurn(edge,reverse);
    assert.ok(length>5.5);
    for(const [t,leg,d] of [[0,edge,edge.length-3.1],[1,reverse,3.1]]){
      const a=lanePosition(leg,d),b=lanePosition(leg,d+.12),direction=curve.getTangent(t);
      assert.ok((direction.x*(b[0]-a[0])+direction.z*(b[1]-a[1]))/Math.hypot(b[0]-a[0],b[1]-a[1])>.998);
    }
    const head=lanePosition(edge,edge.length,true),apex=curve.getPoint(.5);
    assert.ok(Math.hypot(apex.x-head[0],apex.z-head[1])<1);
  }
});


test('the original formal city keeps its exact seed book and commissioned structures',()=>{
  const versions=[
    [0,'81cec9cd628c4e38614602791c8a047d780cd34acefc571d2296f7c903f93739'],
    [1,'2125040834f449186fce1dd922c1bb60b8ae6da10db2516c1d481ebc3a3ab14e'],
    [4,'a0d78398a91c1f28b1acd40a5e1a4c95db8110a4c451dfa483c09832861fb99b'],
  ];
  for(const [seed,hash] of versions){
    const plan=surveyModern(seed,surveyBusStops(),1);
    assert.equal(createHash('sha256').update(JSON.stringify(plan.lots.map(l=>[l.id,l.name]))).digest('hex'),hash);
    assert.equal(plan.landmarks.length,0);
  }
});

test('city landmark models have distinct physical silhouettes and stay within the surveyed grounds',()=>{
  const profiles=new Set();
  for(const [design,{family}] of Object.entries(landmarkDesigns)){
    const m=new CityMeshes(),bridge=family==='bridge',sports=family==='sports';
    const width=sports?57:23.3,depth=sports?40:17;
    if(bridge)landmarkBridge(m,0,design);
    else cityLandmark(m,{design,worldSite:{x:0,z:0,angle:0,width,depth},curb:[0,25]});
    const bounds=new Box3(),part=new Box3();
    for(const [g,list] of m.batches){
      g.computeBoundingBox();
      for(const [matrix] of list)bounds.union(part.copy(g.boundingBox).applyMatrix4(matrix));
    }
    for(const list of m.surfaces.values())for(const g of list){
      g.computeBoundingBox();bounds.union(g.boundingBox);g.dispose();
    }
    const size=bounds.getSize(new Vector3());
    assert(size.y>(family==='tower'?45:family==='bridge'?14:7),design);
    assert(size.x<=width+.01&&(bridge||size.z<=depth+(sports?5.1:.02)),design+' exceeds its frontage');
    profiles.add([size.x,size.y,size.z].map(v=>v.toFixed(2)).join('/'));
  }
  assert.equal(profiles.size,12);
});

test('a crane hands the same container to the feeder, keeping the cables on the spreader',async()=>{
  const {Group}=await import('three'),{feederRoute,containerService}=await import('./container-service.js');
  const stage=id=>({feeder:7,'crane-0':3,'crane-1':5})[id],route=feederRoute(.31);
  const cranes=containerService(new Group(),stage,route);
  const [gantry,cargo,second]=cranes.targets;
  cranes.update(0,2);assert.ok(!gantry.visible&&!cargo.visible&&!second.visible);
  cranes.update(0,3);assert.ok(gantry.visible&&cargo.visible&&!second.visible);
  const dockX=cargo.position.x;
  cranes.update(1,7);assert.ok(cargo.position.x>dockX&&cargo.position.y>5);
  const [,hook,...lines]=gantry.children;
  for(const c of lines)assert.ok(Math.abs(c.position.y-c.scale.y/2-hook.position.y)<1e-8);
  cranes.update(24,7);assert.equal(cargo.userData.stepAtHit(),7);
  const before=cargo.position.clone();cranes.update(24,7);assert.ok(before.equals(cargo.position));
  cranes.update(34,7);assert.ok(cargo.position.distanceTo(before)>1);
  cranes.update(0,2);assert.ok(!cargo.visible);
});
