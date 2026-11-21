import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import catalog from './catalog.json' with {type:'json'};
import {region,transitLines,regionalFleet,regionPose,mineralPose,mineralPeriod,districtTransfer} from './region-traffic.js';
import {trafficClock} from './traffic.js';
import {motorAt,transportPose} from './services.js';

const binary=gunzipSync(readFileSync(new URL('greywick.glb.gz',import.meta.url)));
const gltf=JSON.parse(binary.subarray(20,20+binary.readUInt32LE(12)));
const nodes=new Map(gltf.nodes.map(n=>[n.name,n]));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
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

test('mine train keeps its four wagons on the same alignment through stops and reversals',()=>{
  assert.ok(region.rail.length>650);
  const calls=new Set();let prev;
  for(let time=0;time<mineralPeriod*2;time+=.22){
    const p=mineralPose(time);if(p.stopped)calls.add(p.from);
    assert.ok(!prev||gap(p,prev)<1.65);prev=p;
    for(let i=0;i<4;i++){
      const back=7.05+i*5.92,w=mineralPose(time,back);
      assert.ok(Math.abs(p.distance-w.distance-back)<.0001&&w.z>6.6);
      assert.ok(gap(p,w)<=back+.001&&gap(p,w)>back*.94);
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
      if(person.visible===false||freight&&person.z>1.269&&Math.abs(person.z-1.27)<.00001){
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
