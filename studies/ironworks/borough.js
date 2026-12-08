import * as T from 'three';
import {buildingPlanting} from '../creek-hamlet/source/building-planting.js';
import {buildingLawn} from '../creek-hamlet/source/building-lawn.js';
import {animateJoint} from './joints.js';
import {trafficClock} from './traffic.js';
import {freightLoad} from './operations.js';
import {dailyRoutine,returnProgress,streetCommute} from '../creek-hamlet/source/daily-routine.js';
import {transportPose,walkingService} from './services.js';

const DEG=Math.PI/180;
const temp=new T.Matrix4(),local=new T.Matrix4(),result=new T.Matrix4();
const compose=(m,x,y,z,heading)=>m.makeRotationY(heading).setPosition(x,z,-y);

const industrialNonBuildings=new Set([
  'coal_conveyor','skip_lift','mine_head','boiler_stack','mill_stack','chemical_chimney',
  'cooling_tower','gasholder','switchyard','pipe_gantry','pipe_stillage','pipe_moulds',
  'fettling_wheel','coal_bunker','coal_scale','coke_ovens','blast_furnace','glass_cone',
  'gas_retort','cupola','limekiln','converter','drop_hammer','blooming','planer','lathe',
  'loom','winder','press','drill','boiler','filter','clarifier','scrubber','hopper',
  'beam_engine','dynamo','alternator','compressor','transformer','canal_pump','ingots',
  'beams','coke','ore','bales','sacks','tar','sand','process_hoist','process_platform',
  'process_quay','coalchute','rail_crane','slag_ladle','winch'
]);

function catalogAsset(item,template){
  template.removeFromParent();
  // A catalogue copy can already carry the source building’s frontage.
  for(const node of [...template.children])if(node.userData.frontage||node.userData.residentialGround)node.removeFromParent();
  template.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(template,true);
  if(['住宅','商铺','城镇','工矿'].includes(item.group)&&!item.service&&!industrialNonBuildings.has(item.key)){
    const key=item.key+(item.styleKey??'');
    const seed=[...key].reduce((value,c)=>Math.imul(value,31)+c.charCodeAt(0),0);
    const dimensions=[...bounds.min.toArray(),...bounds.max.toArray()];
    const role=item.group==='住宅'?'residential':item.group==='商铺'?'commercial':item.group==='城镇'?'civic':'workshop';
    const planting=buildingPlanting('industrial',dimensions,seed,{role});
    const lawn=buildingLawn('industrial',dimensions,seed,{role});
    if(planting||lawn){
      const model=new T.Group();model.add(template);
      if(planting)model.add(planting);
      if(lawn)model.add(lawn);
      template=model;template.updateMatrixWorld(true);
    }
  }
  return {item,template,bounds,center:bounds.getCenter(new T.Vector3()),size:bounds.getSize(new T.Vector3()),locations:[]};
}

function fitStyle(model,style,base,cache){
  const cacheKey=base.item.key+':'+style.key;
  if(cache.has(cacheKey))return cache.get(cacheKey);
  const source=model.getObjectByName('IW_'+style.key);
  const template=source.clone(true);
  const bounds=new T.Box3().setFromObject(template,true),size=bounds.getSize(new T.Vector3());
  const scale=Math.min(1.12,base.size.x/size.x,base.size.z/size.z,(base.size.y*1.38)/size.y);
  const center=bounds.getCenter(new T.Vector3()).multiplyScalar(scale);
  template.scale.setScalar(scale);
  template.position.set(base.center.x-center.x,base.bounds.min.y-bounds.min.y*scale,base.center.z-center.z);
  const fitted=catalogAsset({...base.item,name:style.name,detail:style.name,styleKey:style.key},template);
  cache.set(cacheKey,fitted);
  return fitted;
}

export function borough(model,scene,plan,construction) {
  const byKey=new Map(),batches=new Map(),live=[],owners=new Map(),styleCache=new Map();
  // The packed carrier predates live cargo and includes a permanent coal mound.
  const carrier=model.getObjectByName('IW_district_lorry');
  const fixedCargo=[];
  carrier.traverse(part=>{if(part.material?.name==='coal')fixedCargo.push(part);});
  fixedCargo.forEach(part=>part.removeFromParent());
  const roadStock=freightLoad(model,plan.rail.cargo,[2.64,1.18,1.66]).holder;
  const processStock=plan.process?freightLoad(model,plan.rail.cargo,[2.76,1.12,1.65]).holder:null;
  model.getObjectByName('IW_steel_consignment').removeFromParent();
  for(const item of plan.items){
    const template=item.template?byKey.get(item.template).template.clone(true):item.key==='steel_consignment'?roadStock:item.key==='process_shipment'?processStock:
      model.getObjectByName('IW_'+item.key);
    if(!template)throw Error('图鉴缺少模型 '+item.key);
    const asset=catalogAsset(item,template);
    byKey.set(item.key,asset);
    for(const [i,[x,y,z,angle,scale=1]] of item.places.entries()){
      const p=plan.pose({x,y,z,angle:angle*DEG});
      const matrix=compose(new T.Matrix4(),p.x,p.y,z,p.angle);
      if(scale!==1)matrix.scale(new T.Vector3(scale,scale,scale));
      const style=item.styles?.[i],appearance=style?fitStyle(model,style,asset,styleCache):asset;
      const placed={asset:appearance,index:i,stage:construction.stage.get(item.key+'/'+i)??0,built:true,matrix,joints:[],parts:[],pose:null};
      if(item.group==='人物'){
        const duty=['stoker','winder_man'].includes(item.key)?'nightWatch':item.key==='pupil'?'student':
          item.key==='marketwife'?'trader':item.key==='rail_traveller'?'passenger':'resident';
        placed.routine=dailyRoutine('industrial',plan.seed+'/'+item.key+'/'+i,duty);
        placed.nightShift=duty==='nightWatch';
        if(item.service==='walk'){
          const {period,offset}=walkingService(item,i);
          placed.commute=streetCommute(period);placed.walkOffset=offset;
        }
      }
      asset.locations.push(placed);
      if(style)appearance.locations.push(placed);
      appearance.template.traverse(node=>{
        if(!node.isMesh)return;
        const joints=[];
        for(let parent=node;parent;parent=parent.parent)if(parent.userData.joint)joints.unshift(parent);
        const mat=node.material;
        let bucket=batches.get(mat);
        if(!bucket){bucket={mat,parts:[],geometry:new Set()};batches.set(mat,bucket);}
        const part={node,placed,kind:joints.at(-1)?.userData.joint,offset:node.matrixWorld.clone()};
        if(part.kind){
          let previous=new T.Matrix4();
          part.chain=joints.map(joint=>{
            const basis=previous.clone().invert().multiply(joint.matrixWorld);
            previous=joint.matrixWorld;
            return {basis,kind:joint.userData.joint};
          });
          part.relative=previous.clone().invert().multiply(node.matrixWorld);
          placed.joints.push(part);
        }
        placed.parts.push(part);bucket.parts.push(part);bucket.geometry.add(node.geometry);
      });
      if(placed.routine||item.service||placed.joints.length)live.push(placed);
    }
  }
  const targets=[];
  for(const {mat,parts,geometry} of batches.values()){
    let vertices=0,indices=0;
    for(const g of geometry){vertices+=g.attributes.position.count;indices+=g.index.count;}
    const batch=new T.BatchedMesh(parts.length,vertices,indices,mat);
    batch.sortObjects=false;batch.frustumCulled=false;
    batch.castShadow=mat.name!=='residential-lawn';batch.receiveShadow=true;scene.add(batch);targets.push(batch);
    const ids=new Map(),slots=[];
    for(const g of geometry)ids.set(g,batch.addGeometry(g));
    for(const p of parts){
      p.batch=batch;p.id=batch.addInstance(ids.get(p.node.geometry));
      batch.setMatrixAt(p.id,temp.multiplyMatrices(p.placed.matrix,p.offset));slots[p.id]=p.placed;
    }
    owners.set(batch,slots);
  }
  const traffic=trafficClock((key,i)=>byKey.get(key)?.locations[i]?.built,plan.transit);let processReady=false;

  let previousOffset;
  function update(t,hour=12,clockOffset=0){
    const clockJump=previousOffset!==clockOffset;previousOffset=clockOffset;
    traffic.advance(t);
    for(const p of live){
      const item=p.asset.item;
      if(!p.built)continue;
      const localFreight=['processMotor','processShipment','processBoat'].includes(item.service);
      const clock=item.service&&!localFreight&&traffic.clockFor(item,p.index,t);
      let serviceTime=clock?.time;
      if(p.routine){
        const progress=returnProgress(p.routine,hour);
        let offDuty=progress<0;
        if(p.commute){
          const routeTime=p.commute(serviceTime+p.walkOffset,progress,clockJump);
          offDuty=routeTime===null;
          if(!offDuty)serviceTime=routeTime-p.walkOffset;
        }
        p.activity=offDuty?'在住处休息':progress!==0?'收工返回住处':p.nightShift?'正在厂区值夜班':item.detail;
        if(p.offDuty!==offDuty){
          p.offDuty=offDuty;
          for(const part of p.parts)part.batch.setVisibleAt(part.id,!offDuty);
        }
        if(offDuty){p.pose=null;continue;}
      }
      const routePose=clock?transportPose(item,serviceTime,p.index,plan.transit,plan.waterAndTram,plan.trains):null;
      const pose=item.service==='processBoat'?plan.process.barge.at(t):localFreight?(item.service==='processMotor'?plan.process.service(t):plan.process.freight(t,processReady)):
        routePose&&item.service==='walk'?plan.pose(routePose):routePose;
      if(pose&&clock?.yielding)pose.yielding=true;
      if(p.routine&&pose&&p.pose&&pose.visible!==false&&p.pose.visible!==false){
        const dx=pose.x-p.pose.x,dy=pose.y-p.pose.y;
        if(dx*dx+dy*dy>1e-10)pose.angle=Math.atan2(dy,dx);
      }
      p.pose=pose;
      if(pose)compose(p.matrix,pose.x,pose.y,pose.z,pose.angle);
      for(const part of pose?p.parts:p.joints){
        let partMatrix=part.offset;
        if(part.kind){
          local.identity();
          for(const joint of part.chain)local.multiply(joint.basis).multiply(animateJoint(joint.kind,t,pose));
          local.multiply(part.relative);
          partMatrix=local;
        }
        part.batch.setMatrixAt(part.id,result.multiplyMatrices(p.matrix,partMatrix));
        if(pose?.visible!==undefined)part.batch.setVisibleAt(part.id,pose.visible);
      }
    }
  }
  function stage(step){
    processReady=Boolean(plan.process&&step>=construction.stage.get(plan.process.motorId));
    traffic.openPortRoad(step>=construction.stage.get('estuary-bridge'));
    traffic.dispatchFinal(step>=construction.stage.get('district_lorry/3'));
    for(const asset of byKey.values())for(const p of asset.locations){
      p.built=p.stage<=step;
      for(const part of p.parts)part.batch.setVisibleAt(part.id,p.built&&!p.offDuty&&p.pose?.visible!==false);
    }
  }
  return {assets:byKey,update,targets,ownerOf:hit=>owners.get(hit.object)?.[hit.batchId],stage,worldCenter:(p,out)=>out.copy(p.asset.center).applyMatrix4(p.matrix)};
}

