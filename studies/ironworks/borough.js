import * as T from 'three';
import {animateJoint} from './joints.js';
import {trafficClock} from './traffic.js';
import {freightLoad} from './operations.js';
import {transportPose} from './services.js';

const DEG=Math.PI/180;
const temp=new T.Matrix4(),local=new T.Matrix4(),result=new T.Matrix4();
const compose=(m,x,y,z,heading)=>m.makeRotationY(heading).setPosition(x,z,-y);

export function borough(model,scene,plan,construction) {
  const byKey=new Map(),batches=new Map(),live=[],owners=new Map();
  // The packed carrier predates live cargo and includes a permanent coal mound.
  const carrier=model.getObjectByName('IW_district_lorry');
  const fixedCargo=[];
  carrier.traverse(part=>{if(part.material?.name==='coal')fixedCargo.push(part);});
  fixedCargo.forEach(part=>part.removeFromParent());
  const roadStock=freightLoad(model,plan.rail.cargo,[2.64,1.18,1.66]).holder;
  model.getObjectByName('IW_steel_consignment').removeFromParent();
  for(const item of plan.items){
    const template=item.key==='steel_consignment'?roadStock:model.getObjectByName('IW_'+item.key);
    if(!template)throw Error('图鉴缺少模型 '+item.key);
    template.removeFromParent();template.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(template,true),center=bounds.getCenter(new T.Vector3());
    const size=bounds.getSize(new T.Vector3());
    const asset={item,template,bounds,center,size,locations:[]};
    byKey.set(item.key,asset);
    for(const [i,[x,y,z,angle,scale=1]] of item.places.entries()){
      const p=plan.pose({x,y,z,angle:angle*DEG});
      const matrix=compose(new T.Matrix4(),p.x,p.y,z,p.angle);
      if(scale!==1)matrix.scale(new T.Vector3(scale,scale,scale));
      const placed={asset,index:i,stage:construction.stage.get(item.key+'/'+i)??0,built:true,matrix,joints:[],parts:[],pose:null};
      asset.locations.push(placed);
      template.traverse(node=>{
        if(!node.isMesh)return;
        let joint=node;
        while(joint!==template&&!joint.userData.joint)joint=joint.parent;
        const mat=node.material;
        let bucket=batches.get(mat);
        if(!bucket){bucket={mat,parts:[],geometry:new Set()};batches.set(mat,bucket);}
        const part={node,placed,kind:joint.userData.joint,offset:node.matrixWorld.clone()};
        if(part.kind){
          part.pivot=joint.matrixWorld.clone();
          part.relative=part.pivot.clone().invert().multiply(node.matrixWorld);
          placed.joints.push(part);
        }
        placed.parts.push(part);bucket.parts.push(part);bucket.geometry.add(node.geometry);
      });
      if(item.service||placed.joints.length)live.push(placed);
    }
  }
  const targets=[];
  for(const {mat,parts,geometry} of batches.values()){
    let vertices=0,indices=0;
    for(const g of geometry){vertices+=g.attributes.position.count;indices+=g.index.count;}
    const batch=new T.BatchedMesh(parts.length,vertices,indices,mat);
    batch.sortObjects=false;batch.frustumCulled=false;
    batch.castShadow=true;batch.receiveShadow=true;scene.add(batch);targets.push(batch);
    const ids=new Map(),slots=[];
    for(const g of geometry)ids.set(g,batch.addGeometry(g));
    for(const p of parts){
      p.batch=batch;p.id=batch.addInstance(ids.get(p.node.geometry));
      batch.setMatrixAt(p.id,temp.multiplyMatrices(p.placed.matrix,p.offset));slots[p.id]=p.placed;
    }
    owners.set(batch,slots);
  }
  const traffic=trafficClock();
  function update(t){
    traffic.advance(t);
    for(const p of live){
      const item=p.asset.item;
      const clock=item.service&&traffic.clockFor(item,p.index,t);
      if(!p.built)continue;
      const routePose=clock?transportPose(item,clock.time,p.index):null;
      const pose=routePose?plan.pose(routePose):null;
      if(pose&&clock.yielding)pose.yielding=true;
      p.pose=pose;
      if(pose)compose(p.matrix,pose.x,pose.y,pose.z,pose.angle);
      for(const part of pose?p.parts:p.joints){
        let partMatrix=part.offset;
        if(part.kind){
          local.multiplyMatrices(part.pivot,animateJoint(part.kind,t,pose,p)).multiply(part.relative);
          partMatrix=local;
        }
        part.batch.setMatrixAt(part.id,result.multiplyMatrices(p.matrix,partMatrix));
        if(pose?.visible!==undefined)part.batch.setVisibleAt(part.id,pose.visible);
      }
    }
  }
  const ray=new T.Raycaster();
  function pick(ndc,camera,context){
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObjects(targets,false)[0];if(!hit)return;
    ray.far=hit.distance-.04;
    const occluded=ray.intersectObject(context,true).length>0;
    ray.far=Infinity;
    if(!occluded)return owners.get(hit.object)?.[hit.batchId];
  }
  function stage(step){
    traffic.dispatchFinal(step>=construction.stage.get('district_lorry/3'));
    for(const asset of byKey.values())for(const p of asset.locations){
      p.built=p.stage<=step;
      for(const part of p.parts)part.batch.setVisibleAt(part.id,p.built&&p.pose?.visible!==false);
    }
  }
  return {assets:byKey,update,pick,stage,worldCenter:(p,out)=>out.copy(p.asset.center).applyMatrix4(p.matrix)};
}

