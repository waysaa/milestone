import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {villageWork} from '../work.js';
import {walkingRoute} from '../streets.js';
import {harborJobs,bindHoist} from './harbor-work.js';
import {harborFrame} from './harbor-view.js';
import {portService} from './life.js';
import {launchRails} from './paving.js';
import {byId,recipe} from './catalog.js';
import {generateMedieval} from './plan.js';
import {ground,stream,bankWidth} from './river.js';

const towns=[137,894,2701,2140813768].map(seed=>generateMedieval(seed));

test('harbor porters fetch, carry and deliver real stock through the completed gates and lanes',()=>{
  for(const p of towns){
    const rows=p.elements,works=rows.filter(e=>e.harborYard),role=k=>works.find(e=>e.harborRole===k);
    const work=villageWork({recipe}),order=harborJobs(rows,recipe);
    work.stock(role('cart')).timber=1;
    for(const index of [2,4]){
      const worker={trip:0,index,here:role('cart')};
      for(let i=0;i<105;i++){
        const job=order(worker,work);if(!job)break;
        if(worker.here.id!==job.dest.id){const route=walkingRoute(p,worker.here,job.dest,299);assert.deepEqual(route.at(-1),job.dest.front);}
        if(job.action==='pick')assert.ok(work.stock(job.dest)[job.good]>0);
        if(job.action==='deliver')assert.equal(worker.cargo.forStall,job.dest.id);
        work.finish(worker,job);worker.here=job.dest;worker.trip++;
      }
    }
    assert.ok(work.stock(role('repair')).repairedHull>0,p.seed+' repaired hull');
    assert.equal(work.stock(role('cart')).timber,0);
    if(role('heavy'))assert.ok(work.stock(role('slip')).grain>0);
    if(role('spar'))assert.ok(work.stock(role('slip')).spars>0);
  }
});

test('lifting cargo raises the Blender sling, shortens the cable and rotates the treadwheel together',()=>{
  const bytes=readFileSync(new URL('models/burgh-port-treadwheel.glb',import.meta.url));
  const {nodes}=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))),root=new T.Group();
  for(const node of nodes){const o=new T.Object3D();o.name=node.name;if(node.translation)o.position.fromArray(node.translation);root.add(o);}
  const lift=bindHoist(root),load=root.getObjectByName('HoistLoad'),wire=root.getObjectByName('HoistCable'),wheel=root.getObjectByName('Treadwheel');
  const base=load.position.y,wireLength=wire.position.y-base;
  lift(.5);assert.ok(load.position.y>base+.9);assert.ok(wheel.rotation.z>1);
  assert.ok(Math.abs(wire.position.y-wireLength*wire.scale.y-load.position.y)<1e-6);
  lift(1);assert.ok(Math.abs(load.position.y-base)<1e-8);assert.equal(wire.scale.y,1);
});

test('a loaded harbor boat reaches the new slip and small craft use the middle stone vault',()=>{
  for(const p of [towns[0],towns[2]]){
    const t=p.terrain,bridge=p.elements.find(e=>e.site==='crossing');
    const boat=p.elements.find(e=>e.asset===(p.seed===137?'burgh-haul-1':'10-barge'));
    const dock=p.elements.find(e=>e.site==='dock'),yard=p.elements.find(e=>e.harborRole==='slip');
    const tip=yard.launchWay.at(-1),slip={...yard,x:tip.x+Math.cos(yard.yaw)*4.4};
    const work=villageWork(),vessel=new T.Group(),tick=portService(p,boat,byId.get(boat.asset));vessel.position.set(boat.x,0,boat.z);
    work.stock(slip).spars=1;
    let loaded=false,passed=false;
    for(let i=0;i<16000&&!work.stock(dock).spars;i++){
      tick(vessel,.28,i*.28,[dock,slip],work);const {x,z}=vessel.position;
      if(vessel.userData.shipyardShipment==='spars')loaded=true;
      if(Math.abs(x-bridge.x)<1.3){passed=true;assert.ok(Math.abs(z-bridge.z)<.10);}
      assert.ok(Math.abs(z-stream(t,x))<bankWidth(t,x));
    }
    assert.ok(loaded);assert.equal(work.stock(slip).spars,0);assert.equal(work.stock(dock).spars,1);
    if((dock.x-bridge.x)*(slip.x-bridge.x)<0)assert.ok(passed);
  }
});

test('the port camera contains complete working models, cradle and submerged rail ends',()=>{
  for(const p of towns){
    const lots=p.elements.filter(e=>e.harborYard),objects=new Map();
    for(const e of lots){
      const b=byId.get(e.asset).bounds,mesh=new T.Mesh(new T.BoxGeometry(b[3]-b[0],b[4]-b[1],b[5]-b[2]));
      mesh.position.set((b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2);
      const o=new T.Group();o.add(mesh);o.rotation.y=e.yaw;o.scale.setScalar(e.scale);o.position.set(e.x,ground(p.terrain,e.x,e.z),e.z);objects.set(e.id,o);
    }
    const slip=lots.find(e=>e.harborRole==='slip'),rails=launchRails(slip);
    const bounds=new T.Box3().setFromObject(rails,true);assert.ok(bounds.min.y<-.12);
    for(const subject of [null,...lots]){
      const view=harborFrame(p.harborWorks,lots,objects,subject),right=new T.Vector3(view.direction.z,0,-view.direction.x).normalize(),up=new T.Vector3().crossVectors(view.direction,right);
      function contained(pt){const delta=pt.clone().sub(view.center);assert.ok(Math.abs(delta.dot(right))<view.width/2);assert.ok(Math.abs(delta.dot(up))<view.height/2);}
      for(const e of subject?[subject]:lots){
        const {min,max}=new T.Box3().setFromObject(objects.get(e.id),true);
        for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])contained(new T.Vector3(x,y,z));
        for(const a of e.launchWay??[])contained(new T.Vector3(a.x,a.y,a.z));
      }
    }
  }
});

test('every navigable river craft is an open small boat with a seated articulated rower',async()=>{
  const {riverBoatman}=await import('../river-crew.js');
  const {townsPerson}=await import('./life.js');
  const glb=(file)=>{
    const bytes=readFileSync(new URL('models/'+file,import.meta.url));
    return JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
  };
  const crew=glb('river-porter.glb'),baker=glb('walking-baker.glb');
  function hierarchy(asset){
    const nodes=asset.nodes.map(n=>{const obj=new T.Group();obj.name=n.name;obj.userData=n.extras??{};return obj;});
    asset.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
    const root=new T.Group();root.add(...nodes.filter(o=>!o.parent));return root;
  }
  for(const a of byId.values()){
    if(a.group!=='transport'||a.site!=='water')continue;
    const b=a.hullBounds??a.bounds;
    assert.ok(b[3]-b[0]<4&&b[5]-b[2]<1.6&&b[4]<1,a.name);
    const hull=new T.Group(),row=riverBoatman(hull,hierarchy(crew),a);
    const arm=hull.getObjectByProperty('name',crew.nodes.find(n=>n.extras?.porterPart==='upperArm').name);
    row(1);const moving=arm.rotation.x;row(0);assert.notEqual(arm.rotation.x,moving);
  }
  const person=hierarchy(baker),worker=townsPerson(person),prop=person.getObjectByName('peel-and-loaf');
  const actor={loadBlend:0,stridePhase:1,index:0,hold:1,dest:{asset:'03-bakery'},workOrder:{motion:'bake'}};
  worker.pose(1,0,actor);assert.ok(prop.visible);
  worker.pose(2,1,actor);assert.equal(prop.visible,false);
  actor.workOrder.motion='trade';
  worker.pose(2,0,actor);assert.equal(prop.visible,false);
});
