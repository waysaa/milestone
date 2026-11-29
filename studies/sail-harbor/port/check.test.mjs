import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3,Group} from 'three';
import {mainlandSurface,placeMainlandTrees,waterfrontGround} from './coastal-terrain.js';
import {streetProjection,placePortModel} from './seed-shore.js';
import {islandRadius} from './coastal-geography.js';
import {voyage,crewedFleet} from './sea-traffic.js';
import {surveyHarbor,harborConstruction,nextHarborSeed} from './harbor-plan.js';

const read=name=>readFileSync(new URL(name,import.meta.url));
const {items,wards}=JSON.parse(read('catalog.json'));
const glb=gunzipSync(read('port.glb.gz'));
const document=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
test('the 200 distinct catalog types resolve to independently placed textured meshes',()=>{
  assert.equal(glb.toString('ascii',0,4),'glTF');
  assert.equal(glb.readUInt32LE(8),glb.length);
  assert.equal(items.length,200);
  assert.equal(new Set(items.map(r=>r.name)).size,200);
  assert.equal(document.nodes.filter(n=>n.name.startsWith('port_')).length,200);
  assert.ok(document.images.length);
  const meshes=new Set();
  for(const [i,r] of items.entries()){
    assert.equal(r.id,i+1);
    const node=document.nodes.find(n=>n.name==='port_'+String(r.id).padStart(3,'0'));
    assert.ok(node,r.name);
    assert.ok(r.position.every((p,k)=>Math.abs((node.translation??[0,0,0])[k]-p)<.001),r.name);
    assert.ok(r.size.every(n=>n>0),r.name);
    const mesh=document.meshes[node.mesh];
    for(const p of mesh.primitives){
      assert.ok(p.extensions.KHR_draco_mesh_compression,r.name);
      for(const attr of ['POSITION','COLOR_0','TEXCOORD_0'])assert.ok(Number.isInteger(p.attributes[attr]),r.name);
    }
    meshes.add(node.mesh);
  }
  assert.equal(meshes.size,200);
});
test('street figures and deck crew face the way their exported models actually move',()=>{
  const models=new Group(),hull=new Mesh(new BufferGeometry(),new MeshBasicMaterial());
  for(const r of items.filter(r=>r.clothes)){
    const name='port_'+String(r.id).padStart(3,'0'),node=document.nodes.find(n=>n.name===name);
    const mesh=new Mesh(new BufferGeometry(),new MeshBasicMaterial());mesh.name=name;
    mesh.quaternion.fromArray(node.rotation??[0,0,0,1]);placePortModel(mesh,r);models.add(mesh);
    for(const walker of [mesh,mesh.clone(false)])for(const yaw of [-2.8,-1.2,0,.6,2.6]){
      walker.rotation.y=yaw;
      assert.ok(walker.getWorldDirection(new Vector3()).dot(new Vector3(Math.sin(yaw),0,Math.cos(yaw)))>.9999,name);
    }
  }
  const ship=items.find(r=>r.hull&&!r.route&&r.length>=14&&r.crew.length>=3);
  hull.geometry.setIndex([0,1,2]);hull.geometry.setAttribute('_pose',new Float32BufferAttribute([0,0,0],1));
  placePortModel(hull,ship);
  const crew=crewedFleet(ship,hull,new Group(),models);
  const sailor=hull.children[2],last=new Vector3(),nose=new Vector3();
  let steps=0,turns=0,previousDirection=0;
  for(let i=0;i<800;i++){
    const t=i*.06;hull.rotation.y=t*.7;hull.rotation.z=.06*Math.sin(t);
    crew.tick(t,13);
    const dx=sailor.position.x-last.x;last.copy(sailor.position);
    if(i===0||Math.abs(dx)<.0001)continue;
    const direction=Math.sign(dx);
    if(previousDirection&&direction!==previousDirection)turns++;
    previousDirection=direction;
    const point=sailor.localToWorld(nose.set(0,0,1));
    hull.worldToLocal(point).sub(sailor.position).normalize();
    assert.ok(direction*nose.x>.95,'face along the deck with each moving step');steps++;
  }
  assert.ok(turns>=4&&steps>500);
});

test('the register balances ships, buildings, people and street uses across six districts',()=>{
  const groups=Object.fromEntries(Object.entries(Object.groupBy(items,r=>r.group)).map(([k,rows])=>[k,rows.length]));
  assert.deepEqual(groups,{'战船':9,'货船':12,'客船':9,'作业船':10,'建筑':60,'人物':24,'街具':36,'物产与植被':24,'港工':16});
  for(const [i,ward] of wards.entries()){
    const present=items.filter(r=>r.ward===i);
    assert.ok(ward[0]&&ward[1]);
    assert.equal(present.filter(r=>r.plan).length,10);
    assert.equal(present.filter(r=>r.clothes).length,4);
    assert.ok(present.some(r=>r.group==='港工'));
    assert.ok(new Set(present.filter(r=>r.plan).map(r=>r.plan)).size>=6);
  }
  assert.equal(new Set(items.filter(r=>r.hull).map(r=>r.hull)).size,13);
});
function footprint(leg,time,length,beam){
  const p=new Vector3(),dir=new Vector3();leg.sample(time,p,dir);
  const side=new Vector3(-dir.z,0,dir.x);
  return {p,dir,side,L:length*.57+.30,B:beam*.55+.30};
}
function overlap(a,b){
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
  if(dx*dx+dz*dz>(a.L+b.L+a.B+b.B)**2)return false;
  return [a.dir,a.side,b.dir,b.side].every(axis=>Math.abs(axis.x*dx+axis.z*dz)<
    Math.abs(axis.dot(a.dir))*a.L+Math.abs(axis.dot(a.side))*a.B+
    Math.abs(axis.dot(b.dir))*b.L+Math.abs(axis.dot(b.side))*b.B);
}
function houseFootprint(house){
  const angle=house.heading*Math.PI/180,dir=new Vector3(Math.cos(angle),0,-Math.sin(angle));
  return {p:new Vector3(...house.position),dir,side:new Vector3(-dir.z,0,dir.x),
    L:house.size[0]/2+.32,B:house.size[2]/2+.32};
}
for(const seed of [null,137,2,0]){
const source=JSON.parse(read('catalog.json'));
const {items,wards}=seed===null?source:surveyHarbor(source,seed);
const label=seed===null?'Authored':('Seed '+seed);
test(label+' all seven scheduled services clear the anchored fleet',()=>{
  const fleet=items.filter(r=>r.hull),moving=fleet.filter(r=>r.route);
  assert.equal(moving.length,18);
  assert.equal(new Set(moving.map(r=>r.service)).size,7);
  for(const r of moving){
    const trip=voyage(r);
    if(seed!==null){
      assert.ok(r.dwell>=(r.berthWard==null?18:25),r.name+' leaves the anchorage too early');
      const a=new Vector3(),b=new Vector3(),direction=new Vector3();
      for(const [leg,start,end] of [[trip.out,0,2],[trip.back,trip.back.duration-2,trip.back.duration]]){
        leg.sample(start,a,direction);leg.sample(end,b,direction);
        assert.ok(a.distanceTo(b)<r.length*.20,r.name+' surges alongside the berth');
      }
    }
    for(const {curve} of [trip.out,trip.back])for(let k=0;k<640;k++){
      const p=curve.getPointAt(k/640);
      for(const other of fleet.filter(v=>!v.route)){
        assert.ok(Math.hypot(p.x-other.position[0],p.z-other.position[2])>(r.length+other.length)*.53,
          r.name+' / '+other.name);
      }
    }
  }
});

test(label+' independent channels clear each other and convoy members remain spaced during stops',async()=>{
  const groups=Object.values(Object.groupBy(items.filter(r=>r.route),r=>r.service)),sweeps=[];
  for(const rows of groups){
    const first=items[rows[0].service-1],{out,back,period}=voyage(first);
    const length=Math.max(...rows.map(r=>r.length)),beam=Math.max(...rows.map(r=>r.beam));
    const hulls=[out,back].flatMap(leg=>Array.from({length:420},(_,k)=>footprint(leg,leg.duration*k/419,length,beam)));
    for(const [id,other] of sweeps)for(const a of hulls)assert.ok(!other.some(b=>overlap(a,b)),
      'crossing services '+first.service+' / '+id+' near '+[a.p.x,a.p.z].map(Math.round));
    sweeps.push([first.service,hulls]);
    assert.ok(out.curve.getPointAt(1).z>550&&back.curve.getPointAt(0).z>550);
    assert.ok(out.curve.getPointAt(0).distanceTo(back.curve.getPointAt(1))<.01);
    assert.ok(hulls[0].dir.dot(hulls.at(-1).dir)>.98);
    const trips=rows.map(voyage);
    for(let time=0;time<period;time+=.2){
      const current=trips.flatMap((trip,i)=>{
        const state=trip.state(time);
        if(state.phase==='away')return [];
        const p=new Vector3(),dir=new Vector3(),r=rows[i];state.leg.sample(state.t,p,dir);
        return [{p,dir,side:new Vector3(-dir.z,0,dir.x),L:r.length*.57+.30,B:r.beam*.55+.30}];
      });
      for(let i=0;i<current.length;i++)for(let j=0;j<i;j++)assert.ok(!overlap(current[i],current[j]),'same service '+first.service);
    }
    const trip=voyage(first),depart=first.departure*period;
    assert.equal(trip.state(first.dwell+out.duration+first.away/2-depart).phase,'away');
    assert.equal(trip.state(first.dwell+out.duration+first.away+1-depart).phase,'back');
  }
});
test(label+' loaded hulls clear the coast and the working faces of all three quays',()=>{
  function block(i,width,depth,center){
    const [,,x,y,angle]=wards[i],a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    return {p:new Vector3(x-center*s,0,-y-center*c),dir:new Vector3(c,0,-s),side:new Vector3(s,0,c),L:width/2,B:depth/2};
  }
  const shore=wards.map((_,i)=>block(i,35.8,8,4));
  for(const [ward,fit,width,depth] of [[1,'pier',26,6],[2,'signals',32,7.75],[3,'float',23,5.65]]){
    const terminal=items.find(r=>r.fit===fit);
    assert.ok(terminal.size[0]>=width-.01&&terminal.size[2]>=depth-.01);
    shore.push(block(ward,width,depth,.13-depth/2));
  }
  for(const r of items.filter(r=>r.route)){
    const {out,back}=voyage(r);
    for(const leg of [out,back])for(let k=0;k<=500;k++){
      const hull=footprint(leg,leg.duration*k/500,r.length,r.beam);
      assert.ok(!shore.some(q=>overlap(q,hull)),r.name+' touches the shore');
    }
  }
});
}
test('articulated figures and crews survive the compressed export; mainland meets all six ward backs',async()=>{
  const lib=readFileSync(new URL(import.meta.resolve('three/addons/libs/draco/gltf/draco_decoder.js')),'utf8');
  const factory=runInNewContext(lib+';DracoDecoderModule',{console,setTimeout,clearTimeout});
  const draco=await factory(),decoder=new draco.Decoder();
  const binaryOffset=28+glb.readUInt32LE(12);
  for(const r of items.filter(r=>r.hull||r.clothes)){
    const mesh=document.meshes.find(m=>m.name==='port_'+String(r.id).padStart(3,'0'));
    const attr=document.accessors[mesh.primitives[0].attributes._POSE];
    assert.equal(attr.type,'SCALAR',r.name);
    const compressed=mesh.primitives[0].extensions.KHR_draco_mesh_compression;
    const v=document.bufferViews[compressed.bufferView],decoded=new draco.Mesh();
    const status=decoder.DecodeArrayToMesh(glb.subarray(binaryOffset+v.byteOffset,binaryOffset+v.byteOffset+v.byteLength),v.byteLength,decoded);
    assert.ok(status.ok(),r.name);
    const channel=decoder.GetAttributeByUniqueId(decoded,compressed.attributes._POSE),values=new draco.DracoFloat32Array();
    decoder.GetAttributeFloatForAllPoints(decoded,channel,values);
    const groups=new Set();for(let i=0;i<values.size();i++)groups.add(Math.round(values.GetValue(i)));
    assert.deepEqual([...groups].sort((a,b)=>a-b),r.clothes?[0,1,2,3,4,5]:[0,...r.crew.map((_,i)=>20+i)],r.name);
    draco.destroy(values);draco.destroy(decoded);
  }
  draco.destroy(decoder);
  const ground=document.meshes.find(m=>m.name==='Mainland');
  const bounds=document.accessors[ground.primitives[0].attributes.POSITION];
  assert.ok(bounds.min[2]<-900&&bounds.min[0]<-900&&bounds.max[0]>900);
  assert.ok(!document.nodes.some(n=>n.name==='Outer_islets'));
});
test('the harbor shares the thirty-day seasons, daily weather and time previews',async()=>{
  const {portCalendar,jumpTo}=await import('./climate.js');
  const state={env:0,offset:0,weather:'auto',season:'auto'};
  assert.equal(portCalendar(state).hour,10.3);state.env=30*700;
  assert.equal(portCalendar(state).season,1);assert.equal(portCalendar(state).weather,0);
  jumpTo(state,18);assert.ok(Math.abs(portCalendar(state).hour-18)<.00001);
  state.season='3';state.weather='6';state.env+=700;
  assert.equal(portCalendar(state).season,3);assert.equal(portCalendar(state).weather,6);
  assert.ok(Math.abs(portCalendar(state).hour-18)<.00001);
});

test('the quay handcart and passenger make a continuous round trip between ship and street',async()=>{
  const {berthService}=await import('./berth.js');
  const {Group,Mesh,BoxGeometry,MeshStandardMaterial}=await import('three');
  for(const row of items.filter(r=>[11,13,25].includes(r.id))){
    const ship=new Group(),world=new Group(),model=new Group();
    for(const r of items.filter(r=>r.clothes||r.fit==='cart')){
      const mesh=new Mesh(new BoxGeometry(1,1,1),new MeshStandardMaterial());mesh.name='port_'+String(r.id).padStart(3,'0');model.add(mesh);
    }
    const [,,x,y,angle]=wards[row.berthWard],a=angle*Math.PI/180;
    const place=(_w,u,v,h)=>new Vector3(x+u*Math.cos(a)-v*Math.sin(a),h,-y-u*Math.sin(a)-v*Math.cos(a));
    const grid={path:(a,b)=>[place(row.ward,...a,1.493),place(row.ward,...b,1.493)]};
    const {out:{curve},period}=voyage(row);
    const update=berthService(row,ship,world,model,curve,period,grid,place,items);
    const subject=world.children[0],porter=world.children.find(o=>o.name==='port_104'),previous=new Vector3();
    const lastPorter=new Vector3(),forward=new Vector3(),delta=new Vector3();
    ship.position.copy(curve.getPointAt(0));ship.rotation.y=row.berthHeading*Math.PI/180;
    update(0,row.dwell,0);const deck=subject.position.clone();previous.copy(deck);if(porter)lastPorter.copy(porter.position);
    let furthest=0;
    for(let t=.05;t<period;t+=.05){
      update(t,row.dwell,0);assert.ok(subject.position.distanceTo(previous)<.25,row.name+' jumped');
      if(porter){
        delta.subVectors(porter.position,lastPorter);lastPorter.copy(porter.position);delta.y=0;
        assert.ok(delta.length()<.25,'porter stays on foot through bends and reversals');
        if(delta.length()>.0001)assert.ok(porter.getWorldDirection(forward).dot(delta.normalize())>.95);
      }
      furthest=Math.max(furthest,subject.position.distanceTo(deck));previous.copy(subject.position);
    }
    assert.ok(furthest>8,row.name+' reached its street');
    update(0,row.dwell,1);assert.ok(subject.position.distanceTo(previous)<.04,row.name+' missed the return gangway');
    update(4,row.dwell,1);assert.ok(subject.position.distanceTo(deck)<.01,row.name+' boarded again');
  }
});

test('both carriages stop at opposite counters and clear the upper-street frontages through each turn',async()=>{
  const {coachAt}=await import('./carriages.js');
  const stops=[coachAt(25),coachAt(53)];
  assert.ok(stops.every(p=>p.stopped&&p.moving===0));
  assert.ok(stops[0].u*stops[1].u<0&&Math.abs(stops[0].u-stops[1].u)>25);
  const range=[18.02,23.98];
  for(const ward of [1,2]){
    const [,,ox,oy,yaw]=wards[ward],a=yaw*Math.PI/180;
    const buildings=items.filter(r=>r.ward===ward&&!r.hull&&!r.clothes).map(r=>{
      const mesh=document.meshes.find(m=>m.name==='port_'+String(r.id).padStart(3,'0'));
      const bounds=document.accessors[mesh.primitives[0].attributes.POSITION];
      const turn=r.heading*Math.PI/180;
      return {r,bounds,c:Math.cos(turn),s:Math.sin(turn)};
    });
    for(let time=0;time<56;time+=.08){
      const p=coachAt(time);
      assert.ok(Math.abs(Math.hypot(p.du,p.dv)-1)<1e-8);
      for(let along=-1.9;along<=2.26;along+=.16)for(const side of [-.68,0,.68]){
        const u=p.u+along*p.du-side*p.dv,v=p.v+along*p.dv+side*p.du;
        assert.ok(v>=range[0]&&v<=range[1],'wheels or shafts off the paved road');
        const x=ox+u*Math.cos(a)-v*Math.sin(a),z=-oy-u*Math.sin(a)-v*Math.cos(a);
        for(const {r,bounds,c,s} of buildings){
          const dx=x-r.position[0],dz=z-r.position[2],xx=dx*c-dz*s,zz=dx*s+dz*c;
          assert.ok(xx<bounds.min[0]||xx>bounds.max[0]||zz<bounds.min[2]||zz>bounds.max[2],r.name);
        }
      }
    }
  }
});

test('the triangulated waterfront has one ground surface at the seams between wards',async()=>{
  const lib=readFileSync(new URL(import.meta.resolve('three/addons/libs/draco/gltf/draco_decoder.js')),'utf8');
  const draco=await runInNewContext(lib+';DracoDecoderModule',{console,setTimeout,clearTimeout})();
  const geometry=new draco.Mesh(),decoder=new draco.Decoder();
  const pos=new draco.DracoFloat32Array(),indices=new draco.DracoInt32Array();
  try{
    const primitive=document.meshes.find(m=>m.name==='Shore').primitives[0];
    const ext=primitive.extensions.KHR_draco_mesh_compression,view=document.bufferViews[ext.bufferView];
    const start=28+glb.readUInt32LE(12)+view.byteOffset;
    assert.ok(decoder.DecodeArrayToMesh(glb.subarray(start,start+view.byteLength),view.byteLength,geometry).ok());
    decoder.GetAttributeFloatForAllPoints(geometry,decoder.GetAttributeByUniqueId(geometry,ext.attributes.POSITION),pos);
    const patches=[];
    for(let i=0;i<geometry.num_faces();i++){
      decoder.GetFaceFromMesh(geometry,i,indices);
      const pts=[0,1,2].map(j=>{
        const offset=3*indices.GetValue(j);
        return [pos.GetValue(offset),pos.GetValue(offset+1),pos.GetValue(offset+2)];
      });
      if(pts.every(p=>Math.abs(p[1]-1.4)<.01))patches.push(pts);
    }
    assert.ok(patches.length>=12);
    function covers(tri,x,z){
      const sides=tri.map(([ax,,az],i)=>{
        const [bx,,bz]=tri[(i+1)%3];
        return (bx-ax)*(z-az)-(bz-az)*(x-ax);
      });
      return sides.every(n=>n>.001)||sides.every(n=>n<-.001);
    }
    // Furthest and closest samples straddle each formerly bow-tied connector.
    for(let i=0;i<5;i++){
      const [,,ax,ay]=wards[i],[,,bx,by]=wards[i+1];
      const midX=(ax+bx)/2,midZ=-(ay+by)/2;
      for(let x=midX-12.13;x<midX+12;x+=.42)for(let z=midZ-17.21;z<midZ+10;z+=.42){
        assert.ok(patches.filter(p=>covers(p,x,z)).length<=1,'coincident shoreline near '+[x,z].join(','));
      }
    }
  } finally{
    for(const object of [indices,pos,geometry,decoder])draco.destroy(object);
  }
});

test('the shipped paving has a single upward surface through seeded bends and ward joints',async()=>{
  const lib=readFileSync(new URL(import.meta.resolve('three/addons/libs/draco/gltf/draco_decoder.js')),'utf8');
  const draco=await runInNewContext(lib+';DracoDecoderModule',{console,setTimeout,clearTimeout})();
  const decoder=new draco.Decoder(),positions=new draco.DracoFloat32Array(),indices=new draco.DracoInt32Array(),walks=[];
  try{
    for(let w=0;w<6;w++){
      const ext=document.meshes.find(m=>m.name==='walk_'+w).primitives[0].extensions.KHR_draco_mesh_compression;
      const view=document.bufferViews[ext.bufferView],start=28+glb.readUInt32LE(12)+view.byteOffset;
      const mesh=new draco.Mesh();
      try{
        assert.ok(decoder.DecodeArrayToMesh(glb.subarray(start,start+view.byteLength),view.byteLength,mesh).ok());
        decoder.GetAttributeFloatForAllPoints(mesh,decoder.GetAttributeByUniqueId(mesh,ext.attributes.POSITION),positions);
        const points=Array.from({length:mesh.num_points()},(_,j)=>[positions.GetValue(3*j),positions.GetValue(3*j+2)]);
        const faces=Array.from({length:mesh.num_faces()},(_,j)=>{
          decoder.GetFaceFromMesh(mesh,j,indices);return [0,1,2].map(k=>indices.GetValue(k));
        });
        walks.push({points,faces});
      }finally{draco.destroy(mesh);}
    }
  }finally{for(const o of [positions,indices,decoder])draco.destroy(o);}
  function side([ax,az],[bx,bz],x,z){return (bz-az)*(x-ax)-(bx-ax)*(z-az);}
  for(const seed of [0,2,137,187]){
    const survey=surveyHarbor({items,wards},seed),cells=new Map(),samples=[];
    for(const [w,walk] of walks.entries()){
      const project=streetProjection(survey,w);
      const transformed=walk.points.map(([x,z])=>{
        const [u,v]=survey.oldLocal(w,x,z);
        return v<9.75?project(u,v):null;
      });
      let i=0;
      for(const face of walk.faces){
        const tri=face.map(k=>transformed[k]);if(tri.some(p=>p===null))continue;
        const [a,b,c]=tri;
        assert.ok(side(a,b,...c)>1e-7,'folded paving in '+seed+'/'+w+' '+JSON.stringify({tri,uv:face.map(k=>survey.oldLocal(w,...walk.points[k])),area:side(a,b,...c)}));
        const xs=tri.map(p=>Math.floor(p[0]/2)),zs=tri.map(p=>Math.floor(p[1]/2));
        for(let x=Math.min(...xs);x<=Math.max(...xs);x++)for(let z=Math.min(...zs);z<=Math.max(...zs);z++){
          const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(tri);
        }
        if(i++%11===0)samples.push(a.map((n,k)=>n*.453+b[k]*.239+c[k]*.308));
      }
    }
    for(const [x,z] of samples){
      const faces=cells.get(Math.floor(x/2)+','+Math.floor(z/2));
      const covering=faces.filter(([a,b,c])=>side(a,b,x,z)>0&&side(b,c,x,z)>0&&side(c,a,x,z)>0);
      assert.equal(covering.length,1,'overlapping paving in seed '+seed+' at '+[x,z]);
    }
  }
});

test('harbor construction follows maritime stations and exposes only independent physical objects',()=>{
  const layouts=new Set(),counts=new Set(),stores=new Set();
  for(let seed=0;seed<100;seed++){
    const data=surveyHarbor({items,wards},seed),lots=harborConstruction(data,seed);
    assert.deepEqual(lots,harborConstruction(data,seed));layouts.add(data.name);counts.add(lots.length);
    assert.deepEqual(lots[0].members,[0]);assert.equal(lots[1].members[0],195);assert.equal(lots[2].members[0],25);
    const all=lots.flatMap(x=>x.members);assert.equal(all.length,new Set(all).size);
    for(const category of [r=>r.hull,r=>r.plan]){
      const copies=new Map();
      for(const r of data.items.filter(category)){
        const model=r.appearance??r.id;copies.set(model,1+(copies.get(model)??0));
      }
      assert.ok([...copies.values()].every(n=>n<=2),'a trade must leave room for local designs');
    }
    assert.equal(new Set(data.upperStreet.map(r=>r.tradeModel)).size,14);
    const merchant=data.terminals.docks[0];
    const depot=merchant.rows.find(r=>['timberHall','clothLoft','victualVault'].includes(r.dockModel));
    assert.ok(depot);stores.add(depot.dockModel);
    assert.equal(merchant.freight,{timberHall:'spars',clothLoft:'bales',victualVault:'casks'}[depot.dockModel]);
    assert.ok(merchant.rows.some(r=>r.dockModel==='quayDerrick'));
    assert.ok(merchant.rows.some(r=>r.dockModel==='cargoCrane'));
    const built=new Set(all),fronts=data.items.filter(r=>r.plan&&built.has(r.id)).map(houseFootprint);
    for(let ward=0;ward<6;ward++){
      const back=data.upperStreet.filter(r=>r.ward===ward);
      assert.equal(back.length,3);
      for(const house of back){
        const lot=lots.find(l=>l.members.includes(house.id));
        assert.deepEqual(lot.members,[house.id]);
        assert.ok(house.frontage[1]>27&&house.frontage[1]<29);
        const box=houseFootprint(house);
        assert.ok(fronts.every(p=>!overlap(p,box)),seed+' '+house.name);
        fronts.push(box);
      }
    }
    assert.equal(all.filter(id=>id>=1&&id<=40).length,40);
    assert.ok(lots.find(x=>x.members.includes(191)).members.includes(192));
    assert.ok(lots.find(x=>x.members.includes(191)).members.includes(193));
    assert.ok(all.every(id=>id<101||id>124));
    const stages=new Map(lots.flatMap((l,stage)=>l.members.map(id=>[id,stage])));
    for(const r of data.upperStreet){
      assert.ok(r.tradeModel&&!r.plan&&document.nodes.some(n=>n.name==='Trade_'+r.tradeModel));
    }
    assert.equal(data.terminals.docks.length,2);
    const repair=data.terminals.workyard;
    if(repair){
      for(const ship of repair.berths){
        assert.equal(ship.group,'作业船');
        assert.ok(stages.get(ship.mooring.pier)<stages.get(ship.id));
      }
      for(const r of repair.rows)assert.ok(built.has(r.id));
    }
    for(const dock of data.terminals.docks){
      assert.equal(dock.berths.length,4);
      for(const pier of dock.arms)assert.ok(stages.get(dock.apron.id)<stages.get(pier.id));
      for(const ship of dock.berths){
        assert.equal(ship.group,dock.naval?'战船':'货船');
        assert.ok(stages.get(ship.mooring.pier)<stages.get(ship.id));
        assert.ok(dock.arms.some(r=>r.id===ship.mooring.pier));
        const [u,v]=dock.local(ship.position[0],ship.position[2]);
        for(const along of [-.52,0,.52])for(const across of [-.51,.51]){
          const [x,z]=dock.at(u+ship.size[2]*across,v+ship.size[0]*along);
          assert.ok(z>data.terminals.coast(x),'dry berth at '+seed+'/'+ship.name);
        }
      }
      for(const r of dock.rows)assert.ok(built.has(r.id));
    }
  }
  assert.equal(layouts.size,3);assert.equal(stores.size,3);assert.ok(counts.size>1);
});

test('quays, capes and both river mouths meet tangentially while working berths stay straight',()=>{
  function checkJoin(a,b){
    const p=a(1),q=b(0),l=a(.9998),r=b(.0002);
    assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6);
    const dx=p[0]-l[0],dz=p[1]-l[1],ex=r[0]-q[0],ez=r[1]-q[1];
    assert.ok((dx*ex+dz*ez)/(Math.hypot(dx,dz)*Math.hypot(ex,ez))>.998);
  }
  for(const seed of [0,2,9,10,19,137,0xffffffff]){
    const s=surveyHarbor({wards,items},seed),{front,returns,river,outside}=s.shore;
    for(const [i,face] of front.entries()){
      const p=face.point(.5),w=s.wards[i];
      assert.ok(Math.hypot(p[0]-w[2],p[1]+w[3])<1e-6);
      if(i&&!(s.geography.family===2&&i===s.geography.joint+1))checkJoin(front[i-1].point,face.point);
      if(returns[i*2]){
        checkJoin(t=>(i===0?outside[0]:river[1])(10*(1-t)),returns[i*2].point);
        checkJoin(returns[i*2].point,face.point);
      }
      if(returns[i*2+1]){
        checkJoin(face.point,returns[i*2+1].point);
        checkJoin(returns[i*2+1].point,t=>(i===5?outside[1]:river[0])(10*t));
      }
    }
  }
});

test('seeds change the mouth, offshore shoals and inland relief before construction',()=>{
  const variants=new Set(),mouths=new Set();
  for(const seed of [0,2,3,4,9,12,19,137]){
    const s=surveyHarbor({wards,items},seed),g=s.geography;
    assert.deepEqual(s.islands,surveyHarbor({wards,items},seed).islands);
    const next=nextHarborSeed(g.family,seed);
    assert.notEqual(surveyHarbor({wards,items},next).geography.family,g.family);
    variants.add(s.name);
    if(g.family===0){assert.ok(s.islands.length>=3);assert.ok(s.islands.every(i=>i.kind==='spit'));}
    if(g.family===1){
      const rises=[42,58,74,90].flatMap(d=>Array.from({length:180},(_,n)=>g.relief(n-90,-g.rearHeight(n-90)-d)));
      // A one-metre step should not alternate between a cliff and a tread
      // across the grassy shoulder visible behind the opening beach.
      for(let x=-95;x<=95;x+=3)for(let d=12;d<94;d+=2){
        const z=-g.rearHeight(x)-d;
        assert.ok(Math.abs(g.relief(x,z+1)+g.relief(x,z-1)-2*g.relief(x,z))<.24,'abrupt ridge section '+seed);
      }
      assert.ok(Math.max(...rises)>19);assert.ok(s.islands.some(i=>i.kind==='skerry'));
    }
    if(g.family===2){
      mouths.add(g.joint);
      const banks=[],main=new Mesh(mainlandSurface(s,banks),new MeshBasicMaterial({side:DoubleSide})),quay=waterfrontGround(s,banks);
      const probe=new Raycaster(),down=new Vector3(0,-1,0);
      for(const depth of [3,12,25,48,68,95]){
        const z=g.mouth[1]-depth,x=g.riverX(z),a=s.map(x,z,-1),b=s.map(x,z,1);
        assert.ok(b[0]-a[0]>5);
        probe.set(new Vector3((a[0]+b[0])/2,100,(a[1]+b[1])/2),down);
        assert.equal(probe.intersectObjects([main,quay],false).length,0,'land covers the river '+seed+'/'+depth);
      }
      assert.ok(banks.length>10);
      for(const mesh of [main,quay]){mesh.geometry.dispose();mesh.material.dispose();}
    }
  }
  assert.equal(variants.size,3);assert.equal(mouths.size,3);
});

test('loaded hulls and anchored ships keep clear of the new dry land',()=>{
  for(const seed of [0,1,2,3,4,5,7,8,9,10,12,14,19,137]){
    const s=surveyHarbor({wards,items},seed);
    for(const ship of s.items.filter(r=>r.hull)){
      if(!ship.route){
        for(const i of s.islands)assert.ok(islandRadius(i,ship.position[0],ship.position[2],ship.length*.48)>1,'anchored '+ship.id+'/'+seed);
        continue;
      }
      const trip=voyage(ship);
      for(const leg of [trip.out,trip.back])for(let k=0;k<=210;k++){
        const hull=footprint(leg,k/210*leg.duration,ship.length,ship.beam);
        if(hull.p.z>152)continue;
        for(const i of s.islands)for(const u of [-1,0,1])for(const v of [-1,0,1]){
          const x=hull.p.x+u*hull.L*hull.dir.x+v*hull.B*hull.side.x;
          const z=hull.p.z+u*hull.L*hull.dir.z+v*hull.B*hull.side.z;
          assert.ok(islandRadius(i,x,z)>1,'dry land on route '+ship.id+'/'+seed);
        }
      }
    }
  }
});

test('opening beaches rise inland and the five street links belong to adjoining built terraces',async()=>{
  const bounds=name=>{const m=document.meshes.find(m=>m.name===name);return document.accessors[m.primitives[0].attributes.POSITION];};
  assert.ok(bounds('Mainland_groves').min[1]>.9,'old end walls leaked into the fixed trees');
  assert.ok(bounds('Shore').max[1]<1.41,'raised street geometry leaked into the base');
  const {openQuays}=await import('./seed-shore.js');
  for(const seed of [137,2,0]){
    const data=surveyHarbor({wards,items},seed),ground=waterfrontGround(data,[]);
    const sections=[{piece:ground,band:'ground'}];
    for(let i=0;i<5;i++){
      assert.ok(bounds('Shore_link_'+i).max[1]>2);
      if(data.geography.family!==2||i!==data.geography.joint)sections.push({piece:{},ward:i,band:'link'});
    }
    function height(ward,depth){
      const [,,x,y,deg]=data.wards[ward],a=deg*Math.PI/180;
      const ray=new Raycaster(new Vector3(x-depth*Math.sin(a),10,-y-depth*Math.cos(a)),new Vector3(0,-1,0));
      return ray.intersectObject(ground)[0].point.y;
    }
    openQuays(sections,new Set([0]),data);
    const natural=height(3,1);
    assert.ok(natural<.65&&height(3,7)>1.39);
    assert.ok(sections.slice(1).every(s=>!s.piece.visible));
    openQuays(sections,new Set([...data.items,...data.upperStreet].map(r=>r.id)),data);
    assert.ok(height(3,1)>1.39&&sections.slice(1).every(s=>s.piece.visible));
    openQuays(sections,new Set([0]),data);
    assert.ok(Math.abs(height(3,1)-natural)<1e-6);
    ground.geometry.dispose();ground.material.dispose();
  }
});

test('mainland trees retain their complete silhouettes and the estuary clears whole trees',()=>{
  const mesh=document.meshes.find(m=>m.name==='Mainland_groves');
  const attrs=mesh.primitives[0].extensions.KHR_draco_mesh_compression.attributes;
  assert.ok('_ROOTX' in attrs&&'_ROOTZ' in attrs);
  for(const seed of [137,2,0]){
    const data=surveyHarbor({wards,items},seed),z=-55,x=data.geography.riverX(z);
    const geometry=new BufferGeometry(),values=[],roots=[];
    const dry=x+230;
    for(const root of [x,dry]){
      roots.push(root,root,root);values.push(root,2,z,root-.65,5,z+.3,root+.8,5.1,z-.25);
    }
    const position=new Float32BufferAttribute(values,3);
    geometry.setAttribute('position',position);
    geometry.setAttribute('_rootx',new Float32BufferAttribute(roots,1));
    geometry.setAttribute('_rootz',new Float32BufferAttribute(roots.map(()=>z),1));
    geometry.setIndex([0,1,2,3,4,5]);placeMainlandTrees(geometry,data);
    assert.deepEqual([...geometry.index.array],data.geography.family===2?[3,4,5]:[0,1,2,3,4,5]);
    for(const i of [0,3])for(let j=i+1;j<=i+2;j++)for(let axis=0;axis<3;axis++){
      assert.ok(Math.abs((position.array[j*3+axis]-position.array[i*3+axis])-(values[j*3+axis]-values[i*3+axis]))<1e-4);
    }
    geometry.dispose();
  }
});

test('seeded cape slopes and ward backs have upward-facing dry ground',()=>{
  for(const seed of [2,9,137,1126910102,2619515000]){
    const data=surveyHarbor({wards,items},seed);
    const quay=waterfrontGround(data,[]),main=mainlandSurface(data,[]);
    for(const geo of [quay.geometry,main]){
      const p=geo.attributes.position,ix=geo.index.array;
      for(let i=0;i<ix.length;i+=3){
        const a=ix[i],b=ix[i+1],c=ix[i+2];
        if(Math.abs(p.getX(a))>450||Math.abs(p.getZ(a))>350||Math.max(p.getY(a),p.getY(b),p.getY(c))<=0)continue;
        const area=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));
        assert.ok(area>=-.001,'folded ground at '+seed+' / '+i);
      }
      geo.dispose();
    }
    quay.material.dispose();
  }
});

test('the earlier formal plan retains its original construction order, addresses and flagship',async()=>{
  const {createHash}=await import('node:crypto');
  const legacy=[
    [0,'b31c7234b544b3d07258061343111cbd471d0c52e23c7593d95f3dea2fe4a4dc'],
    [137,'fce55fb614df65ba98688e2592dd7747c3e56909c1e08e05ff79dae0069ede58'],
    [894,'b206889e114a7bae00db3be5767ea4ce0459afd4d5b82d723398a02b9c9f4125'],
  ];
  for(const [seed,fingerprint] of legacy){
    const port=surveyHarbor({items,wards},seed,1),lots=harborConstruction(port,seed);
    assert.equal(createHash('sha256').update(JSON.stringify(lots)).digest('hex'),fingerprint);
    assert.equal(port.terminals.waterfronts,undefined);
  }
});

test('one hundred ports survey four working waterfronts, occupied berths and closed freight chains',()=>{
  const pool=new Set(),primaries=new Set();
  for(let i=0;i<100;i++){
    const seed=(i*2654435761)>>>0,port=surveyHarbor({items,wards},seed);
    const lots=harborConstruction(port,seed),terminals=port.terminals;
    const steps=new Map(lots.flatMap((lot,step)=>lot.members.map(id=>[id,step])));
    const all=terminals.waterfronts.flatMap(front=>front.stations);
    assert.ok(lots.length>=380&&lots.length<=420);
    assert.equal(lots.at(-1).members[0],1);
    assert.equal(steps.size,lots.reduce((n,l)=>n+l.members.length,0));
    assert.equal(all.length,16);
    const primary=terminals.waterfronts.find(f=>f.primary);primaries.add(primary.key);
    assert.equal(primary.stations.length,6);
    assert.equal(primary.key,{spars:'shipyard',bales:'exchange',casks:'fleet'}[terminals.docks[0].freight]);
    assert.deepEqual(terminals.waterfronts.map(f=>f.stations.length).sort(),[3,3,4,6]);
    assert.ok(primary.stations.filter(s=>s.craft.length>13).length>=3);
    assert.ok(all.filter(s=>s.branch>0).length>=8);
    assert.ok(Math.max(...all.map(s=>s.branch))>=2);
    const city=[...port.items.filter(r=>r.plan||r.mooring),...terminals.buildings];
    const span=axis=>Math.max(...city.map(r=>r.position[axis]))-Math.min(...city.map(r=>r.position[axis]));
    assert.ok(span(0)/span(2)<2.65,'the working port fills the depth of both coves '+seed);
    const depths=all.map(s=>s.coastalRoot.local(...s.at(0,0))[1]+s.coastalRoot.reach);
    assert.ok(depths.some(d=>d<24)&&depths.some(d=>d>=24&&d<62)&&depths.some(d=>d>=62),'inner, middle and outer docks '+seed);
    for(const front of terminals.waterfronts){
      const models=new Set(front.stations.flatMap(s=>s.rows.map(r=>r.frontModel)));
      assert.ok(models.size>=8);
      for(const key of models)pool.add(key);
    }
    for(const s of all){
      assert.ok(s.main.landward);
      if(!s.parent)assert.ok(s.landRows.length>=4);
      for(const r of s.rows){
        const step=steps.get(r.id),lot=lots[step];
        assert.ok(r.requires.every(id=>steps.get(id)<step),r.name);
        assert.equal(lot.name,r.name);assert.equal(lot.constructionKind,r.constructionKind);
        assert.deepEqual([lot.x,lot.z],[r.position[0],r.position[2]]);
        assert.ok(r.size?.every(d=>Number.isFinite(d)&&d>0),r.frontModel);
        assert.ok(!['home','residential'].includes(r.constructionKind));
      }
      const hull=s.craft,[u,v]=s.local(hull.position[0],hull.position[2]);
      for(const longitudinal of [-.50,0,.52])for(const lateral of [-.5,.5]){
        const [x,z]=s.at(u+hull.length*longitudinal,v+hull.beam*lateral);
        assert.ok(z>terminals.coast(x),hull.name);
        assert.ok(port.islands.every(island=>islandRadius(island,x,z,0)>1),hull.name);
      }
    }
  }
  assert.equal(primaries.size,3);assert.ok(pool.size>=90);
});

test('waterfront approaches have one exposed surface along the boards and through each bend',async()=>{
  const {waterfrontModel}=await import('./waterfront-models.js');
  const access=[[-5.8,-4.8],[-5.8,-15],[7.5,-24],[7.5,-34]];
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  for(const frontModel of ['slipQuay','supplyQuay','exchangeQuay','fleetQuay']){
    const mesh=waterfrontModel({frontModel,access});
    for(let k=1;k<access.length;k++){
      const [x,z]=access[k-1],[u,v]=access[k],len=Math.hypot(u-x,v-z);
      for(const f of [.013,.14,.43,.77,.985])for(const side of [-.35,.19]){
        ray.set(new Vector3(x+(u-x)*f+side*(v-z)/len,5,z+(v-z)*f-side*(u-x)/len),down);
        const hits=ray.intersectObject(mesh,false);
        assert.ok(hits.length&&hits[0].point.y>1.2,`${frontModel} gap in span ${k}`);
        if(hits.length>1)assert.ok(hits[0].distance+.012<hits[1].distance,`${frontModel} competing deck faces in span ${k}`);
      }
    }
    mesh.geometry.dispose();
  }
});

test('merchant and naval approach bends and apron thresholds have one wearing surface',async()=>{
  const {dockModel}=await import('./dock-models.js');
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  let onApron=0,onTrestle=0;
  for(const seed of [9,0,4,137,894]){
    for(const dock of surveyHarbor({items,wards},seed).terminals.docks){
      const mesh=dockModel(dock.apron,dock);
      for(let i=1;i<dock.access.length;i++){
        const [x,z]=dock.access[i-1],[u,v]=dock.access[i],length=Math.hypot(u-x,v-z);
        if(length<.00001)continue;
        for(const t of [.017,.24,.53,.78,.981])for(const side of [-.39,.16]){
          const px=x+(u-x)*t+side*(v-z)/length,pz=z+(v-z)*t-side*(u-x)/length;
          const inside=Math.abs(px)<14&&pz> -3.5&&pz<8;
          ray.set(new Vector3(px,1.49,pz),down);
          const hits=ray.intersectObject(mesh,false).filter(h=>h.point.y>1.4);
          const label=seed+' '+dock.apron.name+' at '+px+', '+pz;
          if(inside){
            onApron++;
            assert.ok(hits.length<=1&&hits.every(h=>Math.abs(h.point.y-1.42)<.001),label);
          }else{
            onTrestle++;
            assert.equal(hits.length,1,label);
            assert.ok(hits[0].face.normal.y>.99&&Math.abs(hits[0].point.y-1.45)<.001,label);
          }
        }
      }
      mesh.geometry.dispose();
    }
  }
  assert.ok(onApron>50&&onTrestle>50);
});

test('port geometry fits the measured footprint; a commissioned lighter carries the quay cargo',async()=>{
  const {waterfrontModel,waterfrontHandling}=await import('./waterfront-models.js');
  const {groupFinishedBerths}=await import('./waterfront-estates.js');
  const {Group}=await import('three');
  const sizes=JSON.parse(read('waterfront-sizes.json'));
  for(const [frontModel,expected] of Object.entries(sizes)){
    const deck=expected.length===6,row={frontModel,...(deck?{access:[]}:{})};
    const {boundingBox}=waterfrontModel(row).geometry;
    const dimensions=deck?[...boundingBox.min.toArray(),...boundingBox.max.toArray()]:row.size;
    assert.ok(dimensions.every((v,i)=>Math.abs(v-expected[i])<.001),frontModel);
  }
  for(const seed of [0,894,9]){
    const port=surveyHarbor({items,wards},seed),all=port.terminals.waterfronts.flatMap(f=>f.stations);
    const model=new Group(),meshes=new Map();
    for(const s of all)for(const r of s.rows){
      const expected=[...r.size],mesh=waterfrontModel(r);
      mesh.position.fromArray(r.position);mesh.rotation.y=r.heading*Math.PI/180;meshes.set(r.id,mesh);
      mesh.userData.id=r.id;model.add(mesh);
      assert.ok(r.size.every((v,i)=>Math.abs(v-expected[i])<.035),r.name+' '+expected+' / '+r.size);
      assert.ok(mesh.geometry.attributes.color&&mesh.geometry.attributes.normal);
    }
    const site=all.find(s=>s.craft.length<12),boat=meshes.get(site.craft.id);
    const crane=meshes.get(site.crane.id),handle=waterfrontHandling(site,meshes);
    const [sling,cable]=crane.children,visible=new Set(site.rows.map(r=>r.id));
    handle(0,new Set([site.deck.id]));assert.ok(!sling.visible&&!cable.visible);
    const interval=39,offset=site.index*.113;
    const tick=cycle=>handle((cycle-offset+3)*interval,visible);
    tick(.145);const hold=sling.position.clone(),moored=boat.position.clone();assert.ok(sling.visible&&cable.visible);
    tick(.50);assert.ok(sling.position.z<hold.z-4.5,'cargo crosses the gunwale');assert.ok(Math.abs(sling.position.y-.05)<.05);
    tick(.25);assert.ok(sling.position.y>hold.y+1.1,'load clears the deck');
    tick(.998);assert.ok(boat.position.distanceTo(moored)>2,'laden tender warps clear');assert.ok(!cable.visible);
    const batch=groupFinishedBerths(model,port.terminals,meshes),before=model.children.length;
    batch(visible,()=>false);
    assert.equal(model.children.length,before+1);
    assert.ok(meshes.get(site.main.id).layers.isEnabled(1)&&boat.layers.isEnabled(0)&&crane.layers.isEnabled(0));
    batch(visible,id=>id===site.main.id);
    assert.ok(meshes.get(site.main.id).layers.isEnabled(0)&&!model.children.at(-1).visible);
  }
});

test('the inland transfer streets meet the actual terrain, open with their depots, and carry a loaded cart',async()=>{
  const {Group}=await import('three');
  const {dressWaterfrontLand}=await import('./waterfront-land.js');
  const {estateHaulage}=await import('./waterfront-estates.js');
  const {waterfrontModel}=await import('./waterfront-models.js');
  for(const seed of [0,894,9]){
    const port=surveyHarbor({items,wards},seed),legacy=surveyHarbor({items,wards},seed,1);
    const stations=port.terminals.waterfronts.flatMap(f=>f.stations);
    const coastDepth=port.shore.outside.map((edge,i)=>Math.max(...Array.from({length:145},(_,t)=>legacy.shore.outside[i](t)[1]-edge(t)[1])));
    assert.ok(Math.min(...coastDepth)>40&&Math.max(...coastDepth)>70);
    const model=new Group(),main=new Mesh(mainlandSurface(port,[]));
    main.name='Mainland';model.add(main,waterfrontGround(port,[]));
    const land=dressWaterfrontLand(model,port),paving=model.children.filter(p=>p.userData.groundPaving);
    assert.ok(paving.length>25);
    land.update(new Set([0]));assert.ok(paving.every(p=>!p.visible));
    const built=new Set(stations.flatMap(s=>s.rows.map(r=>r.id)));
    land.update(built);assert.ok(paving.every(p=>p.visible));
    const central=port.terminals.estates[1];
    assert.ok(Math.abs(central.parcels[0].position[0])<85);
    for(const e of port.terminals.estates){
      assert.ok(Math.hypot(e.road.at(-1)[0]-e.road[0][0],e.road.at(-1)[1]-e.road[0][1])>32);
      for(const r of e.parcels){
        const [x,,z]=r.position;
        assert.ok(model.getObjectByName(r.name+'基座').visible&&Number.isFinite(land.height(x,z)));
      }
      const cart=waterfrontModel(e.cart);
      const tick=estateHaulage(e,new Map([[e.cart.id,cart]]),land.height,waterfrontModel);
      const places=new Set(),states=new Set();
      for(let t=0;t<100;t+=2){
        tick(t,built);places.add(Math.round(cart.position.z));states.add(cart.children[0].visible);
        assert.ok(Number.isFinite(cart.position.y));
      }
      assert.ok(places.size>8&&states.size===2);
    }
    land.update(new Set());assert.ok(paving.every(p=>!p.visible));
    for(const part of model.children)part.geometry?.dispose();
  }
});

test('moving port tools keep their footing, share the town clock and leave other copies at rest',async()=>{
  const {waterfrontModel}=await import('./waterfront-models.js'),{harborMotion}=await import('./harbor-motion.js');
  const a=waterfrontModel({frontModel:'chainCapstan'}),b=waterfrontModel({frontModel:'chainCapstan'});
  const source=b.geometry.attributes.position.array.slice(),move=harborMotion(a,7);
  move(4,true);const before=a.geometry.attributes.position.array.slice();move(4,true);
  assert.deepEqual(a.geometry.attributes.position.array,before);
  move(5,true);assert.notDeepEqual(a.geometry.attributes.position.array,before);
  const first=b.geometry.userData.joints[0].start*3;
  assert.deepEqual(a.geometry.attributes.position.array.slice(0,first),source.slice(0,first));
  assert.deepEqual(b.geometry.attributes.position.array,source);
});
