import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import catalog from './catalog.json' with {type:'json'};
import {region,transitLines,regionalFleet,regionPose,mineralPose,mineralPeriod,districtTransfer} from './region-traffic.js';
import {trafficClock} from './traffic.js';
import {motorAt,transportPose} from './services.js';
import {mainPose,mainPeriod,passengerPose,passengerSchedule} from './rail-circuits.js';
import {activeShunter} from './operations.js';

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

test('industrial seeds retain housing scale, survey real factory parcels and run the extended mineral line',async t=>{
  const {surveyIndustry,industrialConstruction}=await import('./industrial-plan.js');
  const {mappedParcel,overlaps}=await import('./factory-estates.js');
  const {default:footprints}=await import('./footprints.json',{with:{type:'json'}});
  const original=new Map(catalog.map(i=>[i.key,i]));
  const daylightSeeds=[0,1,10,21,8,4],families=new Set(),cargoes=new Set(),tracks=new Set(),capacities=[],plantCounts=[];
  const samples=[...daylightSeeds,4294967295,...Array.from({length:93},(_,i)=>Math.imul(i+1,2654435761)>>>0)];
  for(const seed of samples){
    const p=surveyIndustry(seed),{lots,stage}=industrialConstruction(p);
    const seen=[],additions=[];
    const signature=p.rail.points.map(([x,y])=>[Math.round(x),Math.round(y)]).filter((_,i)=>i%15===0);
    tracks.add(JSON.stringify(signature));capacities.push(lots.length);plantCounts.push(p.estates.length+4);
    if(daylightSeeds.includes(seed))families.add(p.family);
    assert.equal(p.connections.length,4,'both terminal pairs need road access '+seed);
    assert.equal(new Set(lots.map(l=>l.id)).size,lots.length);
    assert.equal(lots[0].id,'dog');
    for(const item of p.items){
      assert.ok(footprints[item.key]&&nodes.has('IW_'+item.key),item.key);
      if(item.group==='住宅')assert.deepEqual(item.places,original.get(item.key).places);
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
  assert.equal(fingerprint(surveyIndustry(137)),fingerprint(surveyIndustry(137)));
  t.diagnostic(samples.length+' seeds; '+Math.min(...capacities)+'–'+Math.max(...capacities)+' physical lots; '+Math.min(...plantCounts)+'–'+Math.max(...plantCounts)+' new factory sites');
});

test('opening river basins have distinct bank widths, bends, relief and islands independent of orientation',async()=>{
  const {surveyIndustry}=await import('./industrial-plan.js');
  const {originalChannel}=await import('./river-survey.js');
  const shapes=[],widths=[],islands=[];
  for(const seed of [0,1,10,21,8,4]){
    const plan=surveyIndustry(seed),profile=[];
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
