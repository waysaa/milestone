import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Vector3} from 'three';
import {voyage} from './sea-traffic.js';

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
test('all seven scheduled services clear the anchored fleet',()=>{
  const fleet=items.filter(r=>r.hull),moving=fleet.filter(r=>r.route);
  assert.equal(moving.length,18);
  assert.equal(new Set(moving.map(r=>r.service)).size,7);
  for(const r of moving){
    const trip=voyage(r);
    for(const {curve} of [trip.out,trip.back])for(let k=0;k<640;k++){
      const p=curve.getPointAt(k/640);
      for(const other of fleet.filter(v=>!v.route)){
        assert.ok(Math.hypot(p.x-other.position[0],p.z-other.position[2])>(r.length+other.length)*.53,
          r.name+' / '+other.name);
      }
    }
  }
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
test('independent channels clear each other and convoy members remain spaced during stops',async()=>{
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
test('loaded hulls clear the coast and the working faces of all three quays',()=>{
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
test('day rollover, automatic seasons and weather, and a manual time jump use the medieval cadence',async()=>{
  const {portCalendar,jumpTo}=await import('./climate.js');
  const state={env:0,offset:0,weather:'auto',season:'auto'};
  assert.equal(portCalendar(state).hour,10.3);state.env=370;
  assert.equal(portCalendar(state).season,1);assert.equal(portCalendar(state).weather,2);
  jumpTo(state,18);assert.ok(Math.abs(portCalendar(state).hour-18)<.00001);
  state.season='3';state.weather='0';state.env+=700;
  assert.equal(portCalendar(state).season,3);assert.equal(portCalendar(state).weather,0);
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
    const subject=world.children[0],previous=new Vector3();
    ship.position.copy(curve.getPointAt(0));ship.rotation.y=row.berthHeading*Math.PI/180;
    update(0,row.dwell,0);const deck=subject.position.clone();previous.copy(deck);
    let furthest=0;
    for(let t=.05;t<period;t+=.05){
      update(t,row.dwell,0);assert.ok(subject.position.distanceTo(previous)<.25,row.name+' jumped');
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
