import * as T from 'three';
import data from './catalog.json';
import {trafficClock} from './traffic.js';
import {transportPose} from './services.js';

const DEG=Math.PI/180;
const temp=new T.Matrix4(),local=new T.Matrix4(),result=new T.Matrix4(),rot=new T.Matrix4();
const compose=(m,x,y,z,heading)=>m.makeRotationY(heading).setPosition(x,z,-y);

function animateJoint(kind,time,pose,placed){
  switch(kind){
    case 'tyre':
    case 'railwheel':return rot.makeRotationZ(pose?.wheel??0);
    case 'flywheel':return rot.makeRotationZ(-time*1.9);
    case 'ram':return rot.makeTranslation(0,.29+.38*Math.cos(time*3.6),0);
    case 'billet':return rot.makeTranslation(1.70*Math.sin(time*.64),0,0);
    case 'tilt':return rot.makeRotationX(.14+.55*(1-Math.cos(time*.155))*.5);
    case 'stack':return rot.makeRotationZ((pose?.fold??0)*1.34);
    case 'doorL':return rot.makeRotationY((pose?.door??0)*1.55);
    case 'doorR':return rot.makeRotationY(-(pose?.door??0)*1.55);
    case 'leftLeg':case 'rightArm':return rot.makeRotationZ((pose?.stride??0)*.44);
    case 'rightLeg':case 'leftArm':return rot.makeRotationZ(-(pose?.stride??0)*.44);
    case 'hoist':return rot.makeTranslation(0,(1-Math.cos(time*.37))*2.65,0);
    default:return rot.identity();
  }
}

export function borough(model,scene) {
  const byKey=new Map(),batches=new Map(),live=[],owners=new Map();
  for(const item of data){
    const template=model.getObjectByName('IW_'+item.key);
    if(!template)throw Error('图鉴缺少模型 '+item.key);
    template.removeFromParent();template.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(template,true),center=bounds.getCenter(new T.Vector3());
    const size=bounds.getSize(new T.Vector3());
    const asset={item,template,center,size,locations:[]};
    byKey.set(item.key,asset);
    for(const [i,[x,y,z,angle,scale=1]] of item.places.entries()){
      const matrix=compose(new T.Matrix4(),x,y,z,angle*DEG);
      if(scale!==1)matrix.scale(new T.Vector3(scale,scale,scale));
      const placed={asset,index:i,matrix,joints:[],parts:[],pose:null};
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
      const pose=clock?transportPose(item,clock.time,p.index):null;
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
  return {assets:byKey,update,pick,worldCenter:(p,out)=>out.copy(p.asset.center).applyMatrix4(p.matrix)};
}

