import * as T from 'three';
import {mainPose,passengerPose} from './rail-circuits.js';
import {runDistance} from './timetable.js';

const clamp = T.MathUtils.clamp;
const smooth = t => { const f=clamp(t,0,1); return f*f*(3-2*f); };
const railHeight = .76;
const shuntLength=14.1;

function freightCycle(time,loadHeight=.63) {
  const cycle=Math.floor(time/52), t=time-cycle*52;
  const arrival=runDistance(t,28.55,15,3.6),departure=runDistance(t-34,28.55,15,3.6);
  const x=-34+arrival-departure;
  const fromY=cycle%2 ? -10 : -5, toY=cycle%2 ? -5 : -10;
  const move=smooth((t-22)/6), lift=smooth((t-19)/3)-smooth((t-28)/3);
  const y=T.MathUtils.lerp(fromY,toY,move);
  const baseZ=T.MathUtils.lerp(fromY===-10 ? railHeight+1.16 : .82,toY===-10 ? railHeight+1.16 : .82,move);
  const carrying=t>=19 && t<=31;
  const attached=cycle%2 ? t<19 : t>31;
  const cargoX=attached ? x-7.05 : -12.5;
  return {x, westbound:t>=32, cargoX, y, cargoZ:baseZ+lift*2.12, hookZ:baseZ+loadHeight+lift*2.12+
    (carrying?0:3.6*(t<19?1-smooth((t-16)/3):smooth((t-31)/3)))};
}

// Repeated rolling stock shares draw calls, including every turning wheelset.
function instancedPart(template, count, scene) {
  const records=[];
  template.updateMatrixWorld(true);
  template.traverse(part=>{
    if (!part.isMesh) return;
    const mesh=new T.InstancedMesh(part.geometry,part.material,count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.castShadow=true; mesh.receiveShadow=true; mesh.frustumCulled=false;
    scene.add(mesh);
    records.push({mesh,offset:part.matrixWorld.clone()});
  });
  const matrix=new T.Matrix4();
  const draw=(index, pose)=>{
    for (const {mesh,offset} of records) {
      mesh.setMatrixAt(index,matrix.multiplyMatrices(pose,offset));
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
  draw.own=(slot,owner)=>{
    for(const {mesh} of records){
      (mesh.userData.vehicles??=[])[slot]=owner;
      owner.parts.push({node:mesh,slot});
    }
  };
  return draw;
}

// Fit the same shipment to a rail flatcar, crane sling or road lorry.
export function freightLoad(model,cargo,[width,height,depth]){
  const load=model.getObjectByName('IW_'+cargo).clone(true),holder=new T.Group();
  const bounds=new T.Box3().setFromObject(load,true);
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const fit=Math.min(width/size.x,height/size.y,depth/size.z);
  load.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
  holder.add(load);holder.scale.setScalar(fit);
  if(cargo==='coke'){
    // A steel skip keeps loose coke together during crane transfers.
    const steel=new T.MeshStandardMaterial({color:0x4f5354,metalness:.5,roughness:.7});
    const w=size.x+.14,d=size.z+.14,h=size.y*.55,wall=.065;
    const plate=(x,y,z,width,height,depth)=>{
      const part=new T.Mesh(new T.BoxGeometry(width,height,depth),steel);
      part.position.set(x,y,z);holder.add(part);
    };
    plate(0,wall/2,0,w,wall,d);
    for(const sign of [-1,1]){
      plate(sign*(w-wall)/2,h/2,0,wall,h,d);
      plate(0,h/2,sign*(d-wall)/2,w,h,wall);
    }
  }
  return {holder,height:size.y*fit};
}

export function operate(model,scene,rail,plan) {
  const mainTrain=plan?.trains?.main??mainPose,passengerTrain=plan?.trains?.passenger??passengerPose;
  const {mineralPose,cargo}=rail;
  // The colliery engine, passenger tank and fireless shunters share a track gauge and wheelbase.
  const counts={DriverWheelset:15,CouplingRods:5,CoalWagon:6,PlateWagon:7};
  const engines=['Locomotive',rail.mineralEngine,'SaddleTank','Fireless','Fireless'].map(key=>{
    const slot=counts[key]??0;counts[key]=slot+1;return {key,slot};
  });
  const draw={};
  for (const [key,n] of Object.entries(counts)) {
    const template=model.getObjectByName(key);
    if (!template) throw new Error('缺少模型 '+key);
    draw[key]=instancedPart(template,n,scene);
    template.removeFromParent();
  }
  // The shunting crane and the regional flatcars handle the same stock
  // as the central yard. Normalize the catalog model to the wagon deck.
  model.getObjectByName('SteelBundle').removeFromParent();
  const {holder,height}=freightLoad(model,cargo,[5,1.8,1.88]);
  const drawLoad=instancedPart(holder,7,scene);
  const carrier=new T.Mesh(new T.BoxGeometry(1.45,.48,1.07),new T.MeshStandardMaterial({color:0x987046,metalness:.45,roughness:.58}));
  const rope=new T.Mesh(new T.BoxGeometry(.048,1,.048),new T.MeshStandardMaterial({color:0x363d3f}));
  const hook=new T.Mesh(new T.TorusGeometry(.19,.054,7,14,Math.PI*1.7),new T.MeshStandardMaterial({color:0xb98f50,metalness:.55,roughness:.44}));
  carrier.castShadow=true;scene.add(carrier,rope,hook);
  const dummy=new T.Object3D();
  function pose(x,z,y,spin=0,heading=0) {
    dummy.position.set(x,z,-y);dummy.rotation.set(0,heading,spin,'YXZ');dummy.updateMatrix();
    return dummy.matrix;
  }
  function engine(index,p){
    const c=Math.cos(p.angle),s=Math.sin(p.angle),spin=-p.distance/.76;
    const along=(offset,height,roll=0)=>pose(p.x+offset*c,p.z+height,p.y+offset*s,roll,p.angle);
    const {key,slot}=engines[index];draw[key](slot,along(0,0));
    for(let j=0;j<3;j++)draw.DriverWheelset(index*3+j,along(-.35+(j-1)*1.64,.76,spin));
    draw.CouplingRods(index,along(-.35+.36*Math.cos(spin),.76+.36*Math.sin(spin)));
  }
  const vehicle=name=>({name,parts:[]});
  const fleet=['正线蒸汽货运机车','矿运蒸汽机车','通勤列车蒸汽机车','东端调车机车','西端调车机车'].map(vehicle);
  for(const [index,{key,slot}] of engines.entries()){
    const owner=fleet[index];draw[key].own(slot,owner);
    for(let j=0;j<3;j++)draw.DriverWheelset.own(index*3+j,owner);
    draw.CouplingRods.own(index,owner);
  }
  for(let i=0;i<6;i++)draw.CoalWagon.own(i,vehicle(i<4?'正线运煤车厢':'调车场运煤车厢'));
  for(let i=0;i<7;i++){
    const wagon=vehicle(i<2?'正线平板货车':i===2?'装卸平板车':'矿运平板货车');
    draw.PlateWagon.own(i,wagon);
    if(i!==2)drawLoad.own(i,wagon);
  }
  drawLoad.own(2,vehicle(plan?.rail.cargoName??'铁路货物'));
  const carriage=(p,height=0)=>pose(p.x,p.z+height,p.y,0,p.angle);
  const hidden=new T.Matrix4().makeScale(0,0,0);
  function hideEngine(index){
    const {key,slot}=engines[index];draw[key](slot,hidden);draw.CouplingRods(index,hidden);
    for(let i=0;i<3;i++)draw.DriverWheelset(index*3+i,hidden);
  }
  return (time,mineralReady=true,passengerReady=true)=>{
    const transfer=freightCycle(time+18,height);
    engine(0,mainTrain(time));
    if(passengerReady)engine(2,passengerTrain(time));else hideEngine(2);
    if(mineralReady)engine(1,mineralPose(time));
    else hideEngine(1);
    engine(3,shunter(transfer,false));engine(4,shunter(transfer,true));
    for(let i=0;i<4;i++){
      const behind=7.05+i*5.92;
      draw.CoalWagon(i,carriage(mainTrain(time,behind)));
      const p=mineralReady?mineralPose(time,behind):null;
      draw.PlateWagon(i+3,p?carriage(p):hidden);
      drawLoad(i+3,p?carriage(p,1.16):hidden);
    }
    draw.CoalWagon(4,pose(-31,railHeight,-14.2));
    draw.CoalWagon(5,pose(-37,railHeight,-14.2));
    for(let i=0;i<2;i++) {
      const p=mainTrain(time,7.05+(i+4)*5.92);
      draw.PlateWagon(i,carriage(p));
      drawLoad(i,carriage(p,1.16));
    }
    draw.PlateWagon(2,pose(transfer.x-7.05,railHeight,-10));
    drawLoad(2,pose(transfer.cargoX,transfer.cargoZ,transfer.y));
    carrier.position.set(-12.5,7.86,-transfer.y);
    rope.position.set(-12.5,(7.65+transfer.hookZ)/2,-transfer.y);
    rope.scale.y=7.65-transfer.hookZ;
    hook.position.set(-12.5,transfer.hookZ+.12,-transfer.y);
  };
}

function shunter(transfer,west){
  const x=transfer.x-(west?shuntLength:0);
  return {x,y:-10,z:railHeight,angle:west?Math.PI:0,distance:west?-x:x};
}

// A locomotive at either end keeps the flat wagon under the crane on this blind siding.
export function activeShunter(time){
  const transfer=freightCycle(time+18);
  return shunter(transfer,transfer.westbound);
}
