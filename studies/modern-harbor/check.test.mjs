import assert from 'node:assert/strict';
import test from 'node:test';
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
import {Mesh,Raycaster,Vector3} from 'three';
import {vehicleModel,bikeModel} from './mobile-models.js';
import {roadNetwork} from './road-network.js';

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
import {constrainCityTarget,overviewTarget} from './camera-bounds.js';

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

import {towerNames} from './metropolitan-districts.js';
import {modernFamily,surveyModern} from './modern-plan.js';
import {constructionStreets} from './construction-streets.js';

test('modern seeds reserve dry parcels and open the road to each facility within its own construction step',()=>{
  const busStops=streetTraffic().busStops,counts=[],families=new Set(),towerKits=new Set(),foundTowers=new Set();
  for(let i=0;i<100;i++){
    const seed=Math.imul(i,2654435761)>>>0,plan=surveyModern(seed,busStops),roads=constructionStreets(plan);
    counts.push(plan.lots.length);families.add(modernFamily(seed));
    assert.equal(plan.lots.length,plan.stage.size);
    assert.deepEqual(plan.lots.slice(0,2).map(l=>l.kind??l.id),['dog','mewsHouse']);
    assert(!plan.lots.some(l=>/道路|公路|步道|街道|高速/.test(l.name)));
    assert(plan.blocks.some(b=>b.region==='island'&&b.i===plan.district[0]&&b.j===plan.district[1]));
    assert(plan.lots.length>=760&&plan.lots.length<=840);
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
        const xy=surveyed(block.x+dx*block.w,block.z+dz*block.d);
        assert(inside(...xy,plan.shores[0]),'wet parcel '+seed+'/'+block.id);
      }
    }
    for(const path of [railway,highway])for(const [x,z] of path.points.filter((_,i)=>i%16===0)){
      if(Math.abs(x)<=plan.routeLimit)assert(inside(x,z,plan.shores[0]),'offshore route '+seed+'/'+[x,z]);
    }
    for(const {pier,points} of plan.passages){
      assert(plan.stage.get(pier)<plan.stage.get('islet-ferry'));
      for(let i=1;i<points.length;i++){
        const [ax,az]=points[i-1],[bx,bz]=points[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/5);
        for(let k=0;k<=n;k++){
          const x=ax+(bx-ax)*k/n,z=az+(bz-az)*k/n;
          assert(!plan.shores.some(s=>inside(x,z,s)),'dry ferry route '+seed+'/'+[x,z]);
        }
      }
    }
    for(const edge of roadNetwork(null,plan.blocks.filter(b=>b.region==='borough'))){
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
});
