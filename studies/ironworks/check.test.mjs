import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import catalog from './catalog.json' with {type:'json'};
import {region,transitLines,regionalFleet,regionPose,mineralPose,mineralPeriod,districtTransfer} from './region-traffic.js';
import {trafficClock} from './traffic.js';
import {motorAt,motorKeys,transportPose} from './services.js';
import {mainPose,mainPeriod,passengerPose,passengerSchedule} from './rail-circuits.js';
import {activeShunter} from './operations.js';
import {surveyIndustry} from './industrial-plan.js';

const binary=gunzipSync(readFileSync(new URL('greywick.glb.gz',import.meta.url)));
const gltf=JSON.parse(binary.subarray(20,20+binary.readUInt32LE(12)));
const nodes=new Map(gltf.nodes.map(n=>[n.name,n]));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('moving cameras keep clear of built facades and newly revealed station roofs',async()=>{
  const T=await import('three'),{followCamera}=await import('./follow-camera.js');
  const world=new T.Group(),model=new T.Group();world.add(model);
  const bounds=new T.Box3(new T.Vector3(-4,0,-.75),new T.Vector3(4,10,.75));
  const placed={built:true,matrix:new T.Matrix4().makeTranslation(0,0,6)};
  const asset={item:{group:'厂房'},size:bounds.getSize(new T.Vector3()),bounds,locations:[placed]};
  const roof=new T.Mesh(new T.BoxGeometry(8,1,8));roof.position.set(0,3,6);model.add(roof);
  roof.geometry.setDrawRange(0,0);world.updateMatrixWorld(true);
  const camera=followCamera({assets:new Map([['wall',asset]])},model,world);
  const wallBox=bounds.clone().applyMatrix4(placed.matrix),roofBox=new T.Box3().setFromObject(roof);
  const target=new T.Vector3(),eye=new T.Vector3(),preferred=new T.Vector3(0,4,12);
  function sightClear(blocker){
    const direction=eye.clone().sub(target),distance=direction.length();
    const hit=new T.Ray(target,direction.normalize()).intersectBox(blocker,new T.Vector3());
    return !hit||hit.distanceTo(target)>=distance;
  }
  for(const x of [-2,-1,0,1,2]){
    target.set(x,1.3,0);camera.frameVehicle(target,preferred,eye,.8,.1);
    assert.ok(sightClear(wallBox));
  }
  placed.built=false;camera.reset();camera.frameVehicle(target,preferred,eye,.8,0);
  assert.ok(eye.distanceTo(target.clone().add(preferred))<1e-6);
  roof.geometry.setDrawRange(0,Infinity);camera.frameVehicle(target,preferred,eye,.8,.1);
  assert.ok(sightClear(roofBox));
});

function bounds(model){
  const parts=gltf.meshes[nodes.get('IW_'+model.key).mesh].primitives.map(p=>gltf.accessors[p.attributes.POSITION]);
  return [Math.min(...parts.map(p=>p.min[0])),Math.min(...parts.map(p=>-p.max[2])),Math.max(...parts.map(p=>p.max[0])),Math.max(...parts.map(p=>-p.min[2]))];
}

test('industrial catalogue resolves to authored UV, AO and model data in the packed scene',()=>{
  assert.equal(binary.toString('ascii',0,4),'glTF');assert.equal(binary.readUInt32LE(8),binary.length);
  assert.ok(catalog.length>=200);assert.equal(new Set(catalog.map(i=>i.key)).size,catalog.length);
  assert.equal(new Set(catalog.map(i=>i.name)).size,catalog.length);
  assert.deepEqual(catalog.map(i=>i.id),catalog.map((_,i)=>i+1));
  for(const item of catalog){
    assert.equal(nodes.get('IW_'+item.key)?.extras?.industrialAsset,item.key);
    assert.ok(item.places.length&&item.places.every(p=>p.length>=4&&p.every(Number.isFinite)));
  }
  const catalogueMeshes=new Set();
  function visit(node){
    if(node.mesh!==undefined)catalogueMeshes.add(gltf.meshes[node.mesh]);
    for(const id of node.children??[])visit(gltf.nodes[id]);
  }
  for(const item of catalog)visit(nodes.get('IW_'+item.key));
  for(const mesh of catalogueMeshes)for(const p of mesh.primitives){
    for(const attr of ['POSITION','NORMAL','TEXCOORD_0','COLOR_0'])assert.ok(attr in p.attributes,mesh.name+' '+attr);
  }
  const joints=new Set(gltf.nodes.map(n=>n.extras?.joint));
  for(const key of ['tyre','railwheel','flywheel','billet','ram','tilt','hoist','doorL','doorR','stack','leftLeg'])assert.ok(joints.has(key),key);
  assert.ok(catalog.filter(i=>i.group==='汽车').length>=13);
});

test('both directions reach every advertised district on continuous, dry roads or surveyed bridges',()=>{
  assert.ok(region.bounds[2]-region.bounds[0]>700&&region.bounds[3]-region.bounds[1]>400);
  const buildings=catalog.filter(i=>['住宅','城镇','商铺','工矿','生活设施'].includes(i.group)&&
    !['tree','coal_conveyor','coal_bunker','coal_scale'].includes(i.key)).flatMap(item=>{
      const box=bounds(item);
      return item.places.map(([x,y,z,angle,scale=1])=>({x,y,box,c:Math.cos(angle*Math.PI/180),s:Math.sin(angle*Math.PI/180),scale,key:item.key}));
    });
  for(const [key,directions] of transitLines){
    assert.equal(directions.length,2);
    for(const service of directions){
      const names=service.path.stops.map(s=>s.node);
      assert.deepEqual(new Set(names),new Set(service.line.stops));
      for(const leg of service.segments){
        const start=service.sample(leg.start+.01,0),end=service.sample(leg.start+service.line.dwell-.01,0);
        assert.ok(start.stopped&&end.stopped&&gap(start,end)<.001);
        assert.ok(gap(start,service.sample(leg.start-.01,0))<.003);
        assert.equal(start.from,leg.stop.node);
      }
      let prev;
      for(let s=0;s<service.path.length;s+=.67){
        const p=service.path.at(s);
        assert.ok(!prev||gap(p,prev)<.70);prev=p;
        const t=Math.min(1,Math.max(0,(p.y-32)/102)),channel=48+43*t*t*(3-2*t);
        if(Math.abs(p.x-channel)<9.7)assert.ok([-152,-48,80].some(y=>Math.abs(p.y-y)<4.6),key+' crosses water outside a road bridge');
        const c=Math.cos(p.angle),sn=Math.sin(p.angle);
        const hull=[[0,0],[-3.12,-1.05],[-3.12,1.05],[3.12,-1.05],[3.12,1.05]].map(([u,v])=>[p.x+u*c-v*sn,p.y+u*sn+v*c]);
        for(const b of buildings){
          if(Math.abs(p.x-b.x)>24||Math.abs(p.y-b.y)>24)continue;
          for(const [px,py] of hull){
            const x=((px-b.x)*b.c+(py-b.y)*b.s)/b.scale,y=(-(px-b.x)*b.s+(py-b.y)*b.c)/b.scale;
            assert.ok(x<=b.box[0]-.15||x>=b.box[2]+.15||y<=b.box[1]-.15||y>=b.box[3]+.15,key+' enters '+b.key);
          }
        }
      }
      const start=service.path.at(0),end=service.path.at(service.path.length-.01);
      assert.ok(gap(start,end)<.02);
    }
  }
});

test('mine train calls at the three surveyed platforms and returns through both loops',()=>{
  assert.ok(region.rail.length>650);
  const calls=new Set();let prev;
  for(let time=0;time<mineralPeriod*2;time+=.22){
    const p=mineralPose(time);if(p.stopped)calls.add(p.from);
    assert.ok(!prev||gap(p,prev)<1.65);prev=p;
    let preceding=p;
    for(let i=0;i<4;i++){
      const back=7.05+i*5.92,w=mineralPose(time,back);
      assert.ok(Math.abs(p.distance-w.distance-back)<.0001&&w.z>6.6);
      const coupling=i===0?7.05:5.92;
      assert.ok(gap(preceding,w)<=coupling+.001&&gap(preceding,w)>coupling*.95);
      preceding=w;
    }
  }
  assert.deepEqual([...calls].sort(),['mill','pit','works']);
  assert.ok(gap(mineralPose(-.01),mineralPose(.01))<.01);
});

test('a worker and steel consignment stay with their assigned vehicles through both handoffs',()=>{
  for(const freight of [false,true])for(const [index,[line,dir]] of regionalFleet[freight?'district_lorry':'district_bus'].entries()){
    if(!freight&&line!=='commute')continue;
    const service=transitLines.get(line)[dir],key=freight?'district_lorry':'district_bus',stops=new Set();
    let aboard=0,platform=0;
    for(let t=0;t<3*service.period;t+=.17){
      const person=districtTransfer(freight,t,index),vehicle=regionPose(key,t,index);
      if(person.visible===false||freight&&Math.abs(person.z-1.185)<.00001){
        assert.ok(gap(person,vehicle)<3.1);aboard++;
      }
      if(person.visible&&Math.abs(person.z-.18)<.001){
        platform++;
        for(const stop of service.path.stops)if(gap(person,stop.pose)<9)stops.add(stop.node);
      }
    }
    assert.deepEqual([...stops].sort(),freight?['dock','mill']:['homes','works']);
    assert.ok(aboard>50&&platform>50);
  }
});

test('road traffic keeps advancing after junction waits and passenger clocks follow drivers',()=>{
  const traffic=trafficClock();let yielding=false;
  for(let t=0;t<=750;t+=.5){
    traffic.advance(t);
    for(const [asset,list] of Object.entries(regionalFleet))list.forEach((_,i)=>{
      const driver=traffic.vehicle(asset,i,t);yielding||=driver.yielding;
      const item={service:asset==='district_lorry'?'districtFreight':'districtRide'};
      assert.deepEqual(traffic.clockFor(item,i,t),driver);
      if(t===750)assert.ok(driver.time>490,asset+' completes multiple circuits');
    });
    assert.deepEqual(traffic.clockFor({service:'postclerk'},1,t),traffic.vehicle('mail_van',0,t));
  }
  assert.ok(yielding);
});

test('surveyed services cruise at measured speed and do not jump at stops or circuit seams',()=>{
  const dt=.08;
  for(const [seed,version] of [[1,1],[2,3],[45,3],[63,3],[2979798718,3]]){
    const plan=surveyIndustry(seed,version),water=plan.waterAndTram;
    const lines=[
      ['freight',plan.trains.main,plan.trains.mainPeriod,4.1,false],
      ['passenger',plan.trains.passenger,plan.trains.schedule.duration,5.65,true],
      ['mineral',plan.rail.mineralPose,plan.rail.period,7.4,true],
      ['tram',water.tram,water.tramSchedule.duration,4.35,true],
      ['lighter',t=>water.lighter(t,0),water.lighterSchedule.duration,1.75,true],
      ['tug',water.tug,water.tugPeriod,1.65,false],
    ];
    if(plan.process)lines.push(['factory rail',plan.process.service,plan.process.period,4.2,true],
      ['factory boat',plan.process.barge.at,plan.process.barge.period,1.75,true]);
    for(const [name,pose,period,speed,hasStop] of lines){
      let previous=pose(0),stopped=0,cruising=0;
      for(let t=dt;t<=period+2*dt;t+=dt){
        const p=pose(t),rate=gap(p,previous)/dt;
        assert.ok(rate<=speed+1e-3,seed+' '+name+' speed '+rate);
        stopped+=rate<.01;cruising+=rate>speed*.995;previous=p;
      }
      assert.ok(cruising>20&&Boolean(stopped)===hasStop,seed+' '+name);
    }
    const traffic=trafficClock(undefined,plan.transit);
    traffic.openPortRoad(true);traffic.dispatchFinal(true);traffic.advance(750);
    const fleet=[...motorKeys.map(key=>[key,0]),...Object.entries(regionalFleet).flatMap(([key,list])=>list.map((_,i)=>[key,i]))];
    for(const [key,i] of fleet)assert.ok(traffic.vehicle(key,i,750).time>490,seed+' '+key+' '+i+' moves through its junctions');
  }
});

test('postal clerks and passengers face their footsteps both going to and leaving each vehicle',()=>{
  const items=[{service:'postclerk',index:0},{service:'postclerk',index:1},
    ...['marketwife','commuter','rail_traveller'].map(key=>({service:'ride',key,index:0})),
    {service:'districtRide',index:0},{service:'districtRide',index:1}];
  for(const item of items){
    let directions=new Set(),steps=0;
    for(let t=0;t<1300;t+=.19){
      const p=transportPose(item,t,item.index);
      if(!p.stride||p.visible===false)continue;
      const next=transportPose(item,t+.001,item.index);
      const dx=next.x-p.x,dy=next.y-p.y,d=Math.hypot(dx,dy);
      if(d<1e-7||next.visible===false)continue;
      assert.ok((dx*Math.cos(p.angle)+dy*Math.sin(p.angle))/d>.99,item.key??item.service);
      directions.add(Math.sign(dy||dx));steps++;
    }
    assert.ok(steps>10);assert.equal(directions.size,2);
  }
});

test('mail van opens only when stopped and low barges clear the estuary bridge',()=>{
  let opened=false,sailed=false;
  for(let t=0;t<360;t+=.26){
    const van=motorAt('mail_van',t);
    if(van.door>.7){assert.ok(van.stopped);opened=true;}
    for(let i=0;i<2;i++){
      const boat=transportPose({service:'lighter'},t,i);
      assert.ok(boat.y< -90&&boat.y> -183);
      if(Math.abs(boat.y+152)<3){
        sailed=true;assert.ok(Math.abs(boat.x-48)>3&&boat.z+1.53<-.5);
      }
    }
  }
  assert.ok(opened&&sailed);
});

test('the leading cab faces each direction of travel and coaches stay connected around end loops',()=>{
  for(const [pose,period,back] of [[mainPose,mainPeriod,7.05],[mineralPose,mineralPeriod,7.05],[passengerPose,passengerSchedule.duration,8.45]]){
    let east=false,west=false;
    for(let t=0;t<period;t+=.17){
      const p=pose(t),next=pose(t+.04),dx=next.x-p.x,dy=next.y-p.y,d=Math.hypot(dx,dy);
      assert.ok(d<.31);
      if(d<.001)continue;
      east||=dx>.1;west||=dx<-.1;
      assert.ok(dx*Math.cos(p.angle)+dy*Math.sin(p.angle)>.99*d);
      const car=pose(t,back);
      assert.ok(gap(p,car)>back*.94);
      assert.ok((p.x-car.x)*Math.cos(p.angle)+(p.y-car.y)*Math.sin(p.angle)>0);
    }
    assert.ok(east&&west);
  }
  for(let t=0;t<104;t+=.13){
    const a=activeShunter(t),b=activeShunter(t+.04);
    if(a.angle===b.angle)assert.ok((b.x-a.x)*Math.cos(a.angle)>=-1e-7);
  }
});

test('new homes and foundry equipment fit their parcels beside the established buildings',()=>{
  const additions=new Set(['weaver_lofts','garden_villas','stair_flats','timber_bungalows','pattern_shop',
    'cupola','pipe_gantry','pipe_stillage','pipe_moulds','fettling_wheel']);
  const seen=[];
  for(const item of catalog.filter(item=>['住宅','工矿','商铺','城镇'].includes(item.group)&&!item.service)){
    const [left,bottom,right,top]=bounds(item);
    for(const [x,y,,angle,scale=1] of item.places){
      const c=Math.cos(angle*Math.PI/180)*scale,s=Math.sin(angle*Math.PI/180)*scale;
      const corners=[[left,bottom],[right,bottom],[left,top],[right,top]].map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]);
      const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
      const b={key:item.key,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
      for(const a of seen){
        if(!additions.has(a.key)&&!additions.has(b.key))continue;
        assert.ok(b.x0>=a.x1||a.x0>=b.x1||b.y0>=a.y1||a.y0>=b.y1,a.key+' overlaps '+b.key);
      }
      seen.push(b);
    }
  }
  assert.ok([...additions].every(key=>seen.some(b=>b.key===key)));
});

test('the final freight waits at the mill and ships its own load when the last lorry opens',()=>{
  const clock=trafficClock();
  clock.dispatchFinal(false);clock.advance(48);
  const ready=clock.vehicle('district_lorry',3,48).time;
  const waiting=districtTransfer(true,ready,3),lorry=regionPose('district_lorry',ready,3);
  assert.ok(waiting.visible&&waiting.z<.2&&gap(waiting,lorry)<6);
  clock.advance(75);
  assert.equal(clock.vehicle('district_lorry',3,75).time,ready);
  clock.dispatchFinal(true);clock.advance(85);
  const active=clock.vehicle('district_lorry',3,85).time;
  const loaded=districtTransfer(true,active,3),moving=regionPose('district_lorry',active,3);
  assert.ok(loaded.visible&&loaded.z>1.18&&gap(loaded,moving)<1.4);
  assert.ok(gap(moving,lorry)>2);
  clock.dispatchFinal(false);
  assert.equal(clock.vehicle('district_lorry',3,85).time,ready);
});

test('the plant engine bodies share the railway atlas, coupler spacing and animated chassis',()=>{
  const packed=gunzipSync(readFileSync(new URL('plant-engines.glb.gz',import.meta.url)));
  const stock=JSON.parse(packed.subarray(20,20+packed.readUInt32LE(12)));
  assert.deepEqual(new Set(stock.nodes.map(n=>n.name)),new Set(['SaddleTank','Fireless']));
  assert.ok(stock.materials.every(m=>gltf.materials.some(p=>p.name===m.name)));
  assert.ok(!stock.images?.length);
  for(const mesh of stock.meshes){
    assert.ok(mesh.primitives.every(p=>p.attributes.TEXCOORD_0!==undefined&&p.attributes.COLOR_0!==undefined));
    const bounds=mesh.primitives.map(p=>stock.accessors[p.attributes.POSITION]);
    assert.ok(Math.min(...bounds.map(b=>b.min[0]))>=-4.1&&Math.max(...bounds.map(b=>b.max[0]))<=4.1);
    assert.ok(Math.max(...bounds.map(b=>b.max[1]))<4.2);
  }
});

test('archived v1 industrial seeds retain housing scale, survey real factory parcels and run the extended mineral line',async t=>{
  const {surveyIndustry,industrialConstruction}=await import('./industrial-plan.js');
  const {mappedParcel,overlaps}=await import('./factory-estates.js');
  const {default:footprints}=await import('./footprints.json',{with:{type:'json'}});
  const original=new Map(catalog.map(i=>[i.key,i]));
  const daylightSeeds=[0,1,10,21,8,4],families=new Set(),cargoes=new Set(),tracks=new Set(),capacities=[],plantCounts=[];
  const samples=[...daylightSeeds,4294967295,...Array.from({length:93},(_,i)=>Math.imul(i+1,2654435761)>>>0)];
  for(const seed of samples){
    const p=surveyIndustry(seed,1),{lots,stage}=industrialConstruction(p);
    const seen=[],additions=[];
    const signature=p.rail.points.map(([x,y])=>[Math.round(x),Math.round(y)]).filter((_,i)=>i%15===0);
    tracks.add(JSON.stringify(signature));capacities.push(lots.length);plantCounts.push(p.estates.length+4);
    if(daylightSeeds.includes(seed))families.add(p.family);
    assert.equal(p.connections.length,4,'both terminal pairs need road access '+seed);
    assert.equal(new Set(lots.map(l=>l.id)).size,lots.length);
    assert.equal(lots[0].id,'dog');
    for(const item of p.items){
      assert.ok(footprints[item.key]&&nodes.has('IW_'+item.key),item.key);
      if(item.group==='住宅')item.places.forEach((place,i)=>{
        const previous=original.get(item.key).places[i];
        assert.deepEqual(p.originalPlots.get(item.key+'/'+i)??place.slice(0,2),previous.slice(0,2));
        assert.deepEqual(place.slice(2),previous.slice(2));
      });
      if(item.service||item.key==='tree')continue;
      item.places.forEach((pose,i)=>{
        const b=mappedParcel(item.key,pose,p.pose);b.key=item.key;
        (i<(p.surveyedCounts[item.key]??0)?seen:additions).push(b);
      });
    }
    assert.equal(lots.at(-1).id,'district_lorry/3');
    assert.equal(lots.at(-2).id,'steel_consignment/3');
    assert.ok(lots.at(-2).name.includes(p.rail.cargoName));
    const furnaces=p.items.find(item=>item.key==='blast_furnace');
    assert.deepEqual(furnaces.places.slice(0,2),original.get('blast_furnace').places);
    assert.equal(new Set(p.centralRoles.filter(r=>['works_hall','blast_furnace','cotton_mill'].includes(r.site)).map(r=>r.id.split('/')[0])).size,3);
    for(const [facility,service] of [['rail-bridge','passenger/0'],['road_bridge/0','bus/0'],['tram_island/0','tram/0'],
      ['works-quay','tug/0'],['estuary-quay','river_lighter/0'],['mail_van/0','mailbags/0'],['district_lorry/0','steel_consignment/0']]){
      assert.ok(stage.get(service)>stage.get(facility),service+' before '+facility);
    }
    assert.ok(stage.get('tug/0')<lots.length*.2&&stage.get('bus/0')<lots.length*.45&&stage.get('tram/0')<lots.length*.65);
    assert.ok(stage.has(p.coreHall));
    assert.equal(p.items.find(item=>item.key===p.rail.cargo).name,p.rail.cargoName);
    assert.ok(nodes.has('IW_'+p.rail.cargo));
    assert.ok(p.centralRoles.some(r=>r.site==='ore'&&r.id.split('/')[0]===p.rail.cargo));
    cargoes.add(p.rail.cargo);
    for(const site of ['works_hall','blast_furnace','ore','drop_hammer']){
      assert.ok(p.centralRoles.some(r=>r.site===site&&stage.has(r.id)));
    }
    for(const b of additions){
      assert.ok(!seen.some(a=>overlaps(a,b,.20)),seed+' '+b.key+' needs an open parcel');seen.push(b);
    }
    for(const y of p.yards){
      assert.ok(y.parts.length>=5);
      assert.ok(y.parts.some(id=>!original.has(id.split('/')[0])),'missing main factory at '+y.name);
      assert.ok(y.parts.every(id=>stage.has(id)));
    }
    for(const path of [...p.rail.extensions,...p.rail.turns,...region.edges.map(e=>e.points.map(q=>p.map(...q)))]){
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
        if(!d)continue;
        const corridor={x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,w:d/2,h:a.length===3?2:3.55,c:dx/d,s:dy/d};
        assert.ok(!additions.some(b=>overlaps(b,corridor,.18)),seed+' factory crosses transport corridor');
      }
    }
    const calls=new Set();
    for(let time=0;time<p.rail.period;time+=.71){
      const train=p.rail.mineralPose(time),next=p.rail.mineralPose(time+.025);
      if(train.stopped){calls.add(train.from);continue;}
      const dx=next.x-train.x,dy=next.y-train.y,dist=Math.hypot(dx,dy);
      assert.ok(dist<.188);
      if(dist>.001)assert.ok(dx*Math.cos(train.angle)+dy*Math.sin(train.angle)>.986*dist,'train heading '+seed);
    }
    assert.deepEqual(calls,new Set(p.rail.stops));
  }
  assert.equal(families.size,6);assert.equal(tracks.size,samples.length);
  assert.deepEqual(cargoes,new Set(['sacks','bales','transformer','glasscase','beams','coke']));
  const fingerprint=p=>JSON.stringify([p.items,p.rail.points,p.connections,industrialConstruction(p).lots]);
  assert.equal(fingerprint(surveyIndustry(137,1)),fingerprint(surveyIndustry(137,1)));
  t.diagnostic(samples.length+' seeds; '+Math.min(...capacities)+'–'+Math.max(...capacities)+' physical lots; '+Math.min(...plantCounts)+'–'+Math.max(...plantCounts)+' new factory sites');
});

test('opening river basins have distinct bank widths, bends, relief and islands independent of orientation',async()=>{
  const {surveyIndustry}=await import('./industrial-plan.js');
  const {originalChannel}=await import('./river-survey.js');
  const shapes=[],widths=[],islands=[];
  for(const seed of [0,1,10,21,8,4]){
    const plan=surveyIndustry(seed,1),profile=[];
    for(let y=-450;y<=450;y+=10){
      const axis=originalChannel(y);
      const a=plan.map(axis-9.7,y),b=plan.map(axis+9.7,y);
      profile.push([a[0],b[0]]);
      assert.ok(b[0]-a[0]>15);
      if(y===0)assert.ok(Math.abs(b[0]-a[0]-19.4)<1e-5);
    }
    shapes.push(profile);widths.push(Math.max(...profile.map(([a,b])=>b-a)));
    islands.push(plan.river.islands.length);
    for(const bar of plan.river.islands)for(const r of bar){
      assert.ok(Math.abs(r.x-originalChannel(r.y))+r.radius<9.7);
      assert.ok(Math.abs(r.y)>100);
    }
    assert.ok(plan.river.relief(10,8)===0&&plan.river.relief(-250,315)>5);
  }
  for(const [i,profile] of shapes.entries())for(const other of shapes.slice(i+1)){
    const changed=profile.filter(([a,b],j)=>Math.max(Math.abs(a-other[j][0]),Math.abs(b-other[j][1]))>25);
    assert.ok(changed.length>=15,'recognizably different banks in survey space');
  }
  assert.ok(Math.min(...widths)<50&&Math.max(...widths)>180);
  assert.deepEqual(islands,[0,0,1,0,0,2]);
});

test('yard shifts use articulated residents with opposing arms and legs and a flexing knee',async()=>{
  const {surveyIndustry:industrialPlan}=await import('./industrial-plan.js');
  const {animateJoint}=await import('./joints.js');
  const plan=industrialPlan(10),residents=plan.items.filter(r=>r.workRoutes);
  assert.equal(residents.reduce((n,r)=>n+Object.keys(r.workRoutes).length,0),16);
  for(const citizen of residents){
    const root=nodes.get('IW_'+citizen.key);
    const joints=new Set(root.children.map(id=>gltf.nodes[id].extras?.joint));
    for(const side of ['left','right'])for(const joint of ['Arm','Forearm','Leg','Shin','Boot'])assert.ok(joints.has(side+joint));
    const index=Number(Object.keys(citizen.workRoutes)[0]);
    const poses=Array.from({length:80},(_,k)=>transportPose(citizen,k*.13,index));
    const p=poses.find(p=>p.stride>.55&&Math.cos(p.phase)>.5);
    assert.ok(p);
    const angle=(kind,q)=>Math.atan2(...[1,0].map(i=>animateJoint(kind,0,q).elements[i]));
    assert.ok(angle('leftLeg',p)>0&&angle('leftArm',p)<0);
    assert.ok(angle('leftShin',p)<angle('leftLeg',p)-.27);
    const still=poses.find(p=>p.weight===0);
    if(still)assert.equal(angle('rightShin',still),0);
  }
});

test('v2 production lines change the city plan, commission actual transfers and keep v1 reproducible',async t=>{
  const {industrialConstruction,surveyIndustry}=await import('./industrial-plan.js');
  const kit=gunzipSync(readFileSync(new URL('process-works.glb.gz',import.meta.url)));
  const manifest=JSON.parse(kit.subarray(20,20+kit.readUInt32LE(12)));
  const models=new Set(manifest.nodes.map(n=>n.name));
  for(const mesh of manifest.meshes)for(const p of mesh.primitives)
    for(const attr of ['POSITION','NORMAL','TEXCOORD_0','COLOR_0'])assert.ok(attr in p.attributes,mesh.name+' '+attr);
  const mixes=new Set(),designs=new Set(),citySizes=[],layouts=new Set(),stationSites=new Set(),plantSites=new Set();
  const examples=[1,63,45,2],seeds=Array.from({length:100},(_,i)=>Math.imul(i,2654435761)>>>0);
  for(const seed of new Set([...seeds,...examples,4294967295])){
    const p=surveyIndustry(seed),d=p.process,{lots,stage}=industrialConstruction(p);
    mixes.add(p.family+'/'+d.kind);citySizes.push(lots.length);
    assert.equal(d.works.length,6);
    for(const id of d.works){
      const key=id.split('/')[0];designs.add(key);assert.ok(models.has('IW_'+key),key);
      const step=stage.get(id);assert.equal(lots[step].constructionKind,'building');assert.ok(lots[step].milestone);
    }
    assert.equal(lots[1].id,p.coreHall);
    assert.equal(lots[0].worldSite.x,p.camp[0]);
    assert.deepEqual(lots.slice(-2).map(v=>v.id),['steel_consignment/3','district_lorry/3']);
    assert.ok(stage.get(d.motorId)>stage.get(d.cargoId));
    const first=d.stops.a.stock,waiting=d.freight(48,false);
    assert.ok(Math.hypot(waiting.x-first[0],waiting.y-first[1])<.001);
    for(const {platform,gantry,anchor} of Object.values(d.stops)){
      assert.ok(stage.get(platform)<stage.get(d.motorId));
      if(gantry)assert.ok(stage.get(gantry)<stage.get(d.cargoId));
      assert.ok(Number.isFinite(anchor[0]));
    }
    assert.ok(stage.get(d.boatId)>stage.get(d.waterfront.at(-1).id));
    if(d.kind===1)assert.ok(d.bridge.length>5&&stage.get('process-bridge')<stage.get(d.motorId));
    if(d.kind===3)assert.ok(d.barge.lock.gates.length===2&&stage.get('process-lock')<stage.get(d.boatId));
    const stops=new Set();let loaded=0,delivered=0,last;
    for(let s=0;s<d.period;s+=.28){
      const train=d.service(s),cargo=d.freight(s,true);
      if(train.stopped)stops.add(train.from);
      if(last)assert.ok(Math.hypot(train.x-last.x,train.y-last.y)<1.19);
      if(!train.stopped&&Math.abs(cargo.z-train.z-1.22)<.001){assert.ok(gap(train,cargo)<.0001);loaded++;}
      else if(!train.stopped&&Math.hypot(cargo.x-d.stops.c.stock[0],cargo.y-d.stops.c.stock[1])<.01)delivered++;
      last=train;
    }
    assert.deepEqual(stops,new Set(['a','b','c']));assert.ok(loaded>12&&delivered>12);
    if(examples.includes(seed)){
      assert.equal(p.family,1);
      const hubs=d.edges.map(edge=>edge.a+edge.b).join('/')+'|'+d.sidings.length+'|'+d.waterfront.length;
      layouts.add(hubs);plantSites.add(Object.values(p.modules).map(m=>Math.round(m.box.x/20)+','+Math.round(m.box.y/20)).join('/'));
      stationSites.add(p.map(-21,-35.5).map(Math.round).join('/'));
      for(const node of ['main','passenger']){
        for(const time of [5,20,48]){
          const lead=p.trains[node](time),car=p.trains[node](time,5);
          const gap=Math.hypot(lead.x-car.x,lead.y-car.y);
          assert.ok(gap>4.4&&gap<=5.002,'coach spacing '+seed+' '+node+' '+gap);
        }
      }
    }
  }
  assert.equal(mixes.size,24);assert.equal(designs.size,18);assert.equal(layouts.size,4);
  assert.equal(stationSites.size,4);assert.equal(plantSites.size,4);
  const v1=surveyIndustry(137,1);
  assert.equal(v1.process,undefined);assert.equal(industrialConstruction(v1).lots.length,593);
  assert.deepEqual(v1.items.find(item=>item.key==='blast_furnace').places.slice(0,2),catalog.find(item=>item.key==='blast_furnace').places);
  const fingerprint=()=>{const p=surveyIndustry(63);return JSON.stringify([p.modules.hall.box,p.process.nodes,p.process.works,industrialConstruction(p).lots]);};
  assert.equal(fingerprint(),fingerprint());
  t.diagnostic(citySizes.length+' seeds, '+Math.min(...citySizes)+'–'+Math.max(...citySizes)+' lots, 24 industry/layout combinations, 18 production models.');
});

test('compressed valley transitions leave a single upward carriageway and traffic runs in finished metres',async()=>{
  const {surveyIndustry,industrialConstruction}=await import('./industrial-plan.js');
  const {boroughPaving,pavedFaces}=await import('./borough-streets.js');
  for(const version of [1,2,3]){
    const plan=surveyIndustry(2979798718,version),construction=industrialConstruction(plan);
    for(const [step,points] of pavedFaces(boroughPaving(plan,construction))){
      assert.ok(step>=0&&step<construction.lots.length);
      for(let i=0;i<points.length;i+=9){
        const area=(points[i+5]-points[i+2])*(points[i+6]-points[i])-(points[i+3]-points[i])*(points[i+8]-points[i+2]);
        assert.ok(area>0);
      }
    }
    for(const directions of plan.transit.values())for(const service of directions){
      const seg=service.segments.find(s=>s.move>12);
      const t=seg.start+service.line.dwell+seg.move*.5;
      const a=service.sample(t,0),b=service.sample(t+.04,0);
      assert.ok(Math.abs(gap(a,b)/.04-service.line.speed)<.22);
    }
  }
});

test('overlapping terrain folds keep one interpolated ground sheet',async()=>{
  const T=await import('three'),{unfoldGround}=await import('./terrain-folds.js');
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,2,0,0,0,0,-2,0,0,0,0,0,-2,2,0,0,0,0,0,2,0,0,0,0,-2],3));
  g.setAttribute('valleySurvey',new T.Float32BufferAttribute([0,0,2,0,0,2,0,0,2,0,0,2,0,0,2,0,0,2],2));
  g.setIndex([0,1,2,3,4,5,6,7,8]);unfoldGround(g,new T.Matrix4());
  assert.deepEqual([...g.index.array],[0,1,2]);
});

test('authored flat paving keeps its upper finish and a bank is cut around the surveyed carriageway',async()=>{
  const T=await import('three'),{trimPaving,trimRailBank}=await import('./terrain-folds.js');
  const {pavingCoverage}=await import('../creek-hamlet/source/paved-strip.js');
  const mesh=(triangles)=>{
    const g=new T.BufferGeometry(),vertices=triangles.flat(2);
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
    g.computeVertexNormals();
    return g;
  };
  const triangle=y=>[[0,y,0],[0,y,2],[2,y,0]],matrix=new T.Matrix4();
  const yard=mesh([triangle(.065),triangle(.069)]);
  trimPaving(yard,matrix);
  assert.deepEqual([...yard.index.array],[3,4,5]);

  const bank=mesh([[[0,0,0],[0,3,2],[2,0,0]]]);
  const road=pavingCoverage();
  road([[.35,0,-1],[.65,0,-1],[.65,0,3],[.35,0,3]]);
  const origins=trimRailBank(bank,matrix,road),pos=bank.attributes.position;
  assert.ok(origins.length>1&&origins.every(i=>i===0));
  for(let i=0;i<bank.index.count;i+=3){
    const xs=[0,1,2].map(j=>pos.getX(bank.index.getX(i+j)));
    assert.ok(Math.max(...xs)<.35001||Math.min(...xs)>.64999);
  }
  yard.dispose();bank.dispose();
});

test('the worker terrace coping and the freight depot chimney keep their cross sections on a sheared seed',async()=>{
  const {surveyIndustry}=await import('./industrial-plan.js'),{backlotSurvey}=await import('./industrial-ground.js');
  for(const seed of [1,63,45,2,2979798718]){
    const {map}=surveyIndustry(seed),yard=backlotSurvey('Works_service_yard',map),terrace=backlotSurvey('Works_paving_and_terrace',map);
    const depot=backlotSurvey('Freight_depot',map);
    const metres=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    assert.ok(Math.abs(metres(depot(-94,34),depot(-94,36))-2)<1e-8);
    for(const x of [-61,-34,-16,11]){
      assert.ok(Math.abs(metres(yard(x,37.03),yard(x,37.67))-.64)<1e-8);
      assert.ok(Math.abs(metres(yard(x,37.35),terrace(x,39))-1.65)<1e-8);
    }
  }
});

test('the shipped headframe, textile machines and dock cable retain their working pivots',async()=>{
  const {animateJoint}=await import('./joints.js');
  function motions(key){
    const root=nodes.get('IW_'+key);
    const result=[];
    function collect(node){
      if(node.extras?.joint)result.push(node.extras.joint);
      for(const i of node.children??[])collect(gltf.nodes[i]);
    }
    collect(root);return result;
  }
  for(const [asset,parts] of Object.entries({mine_head:['headSheave','returnSheave'],beam_engine:['beamPiston','walkingBeam','crankRod'],loom:['shuttle'],winder:['bobbin'],steam_quay_crane:['craneSlew','hoist','dockCable'],spinning_block:['flywheel'],cooling_tower:['roofFan'],skip_lift:['skipCar']})){
    const available=motions(asset);
    for(const kind of parts){
      assert.ok(available.includes(kind),asset+' '+kind);
      const atRest=animateJoint(kind,0).clone();assert.ok(!atRest.equals(animateJoint(kind,1)));
    }
  }
  for(let t=0;t<20;t+=.4){
    const cable=animateJoint('dockCable',t).elements[5],lift=animateJoint('hoist',t).elements[13];
    assert.ok(Math.abs(11.72-3.76*cable-(7.96+lift))<1e-6);
  }
});

test('borough motor rounds turn through different districts and measure distance on the finished streets',async()=>{
  const {surveyIndustry}=await import('./industrial-plan.js');
  for(const seed of [0,2,137,894,2979798718,4294967295]){
    const plan=surveyIndustry(seed,3),loops=new Set();
    assert.ok(plan.localRoads.some(r=>r.points),'a worker street connects to a through road');
    for(const [key,service] of plan.transit.motors){
      loops.add(service.line.via.join('/'));
      const {path}=service;assert.ok(path.length>125,key);
      let low=Infinity,high=-Infinity;
      for(const p of path.points){low=Math.min(low,p.y);high=Math.max(high,p.y);}
      assert.ok(high-low>15,key+' is not a short straight shuttle');
      for(const seg of service.segments){
        const t=seg.start+service.line.dwell+seg.move/2;
        const a=service.sample(t,0),b=service.sample(t+.02,0);
        assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<=service.line.speed*.02001);
      }
    }
    assert.ok(loops.size>=5);
  }
});
