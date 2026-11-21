import * as T from 'three';
import {mineralPose} from './region-traffic.js';
import {commuterX} from './services.js';

const clamp = T.MathUtils.clamp;
const smooth = t => { const f=clamp(t,0,1); return f*f*(3-2*f); };
const railHeight = .76;
export const mainEngineX = t => 102*Math.sin(t*.036+.08);

function freightCycle(time) {
  const cycle=Math.floor(time/52), t=time-cycle*52;
  const arrival=smooth(t/15), departure=smooth((t-34)/15);
  const x=-44+38.55*(arrival-departure);
  const fromY=cycle%2 ? -10 : -5, toY=cycle%2 ? -5 : -10;
  const move=smooth((t-22)/6), lift=smooth((t-19)/3)-smooth((t-28)/3);
  const y=T.MathUtils.lerp(fromY,toY,move);
  const baseZ=T.MathUtils.lerp(fromY===-10 ? 2.01 : .82,toY===-10 ? 2.01 : .82,move);
  const carrying=t>=19 && t<=31;
  const attached=cycle%2 ? t<19 : t>31;
  const cargoX=attached ? x-7.05 : -12.5;
  return {x, cargoX, y, cargoZ:baseZ+lift*2.12, hookZ:baseZ+.63+lift*2.12+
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
  return (index, pose)=>{
    for (const {mesh,offset} of records) {
      mesh.setMatrixAt(index,matrix.multiplyMatrices(pose,offset));
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

export function operate(model,scene) {
  const counts={Locomotive:4,DriverWheelset:12,CouplingRods:4,CoalWagon:10,PlateWagon:3,SteelBundle:3,YardWorker:16};
  const draw={};
  for (const [key,n] of Object.entries(counts)) {
    const template=model.getObjectByName(key);
    if (!template) throw new Error('缺少模型 '+key);
    draw[key]=instancedPart(template,n,scene);
    template.removeFromParent();
  }
  const carrier=new T.Mesh(new T.BoxGeometry(1.45,.48,1.07),new T.MeshStandardMaterial({color:0x987046,metalness:.45,roughness:.58}));
  const rope=new T.Mesh(new T.BoxGeometry(.048,1,.048),new T.MeshStandardMaterial({color:0x363d3f}));
  const hook=new T.Mesh(new T.TorusGeometry(.19,.054,7,14,Math.PI*1.7),new T.MeshStandardMaterial({color:0xb98f50,metalness:.55,roughness:.44}));
  carrier.castShadow=true;scene.add(carrier,rope,hook);
  const dummy=new T.Object3D();
  function pose(x,z,y,spin=0,heading=0) {
    dummy.position.set(x,z,-y);dummy.rotation.set(0,heading,spin,'YXZ');dummy.updateMatrix();
    return dummy.matrix;
  }
  const paths=[
    [-40,-3.4,-18,-3.4],[-8,-4,-2,-4],[28,-5,29,10],[28,17,25,18],
    [-53,32.5,-35,32.5],[-8,42.5,4,42.5],[-20,43,-31,43],[-3,1,1,1],
    [30,3,32,-1],[-30,-3.5,-36,-3.5],[20,32,12,32],[-16,53,-29,53],
    [65,7,70,7],[-60,0,-65,-2],[-12,31,0,31],[17,1,22,1],
  ];
  return time=>{
    const main=mainEngineX(time), transfer=freightCycle(time+18);
    const engines=[[main,-19],[transfer.x,-10],[commuterX(time),-23]];
    engines.forEach(([x,y],i)=>{
      draw.Locomotive(i,pose(x,railHeight,y));
      const angle=-x/.76;
      for(let j=0;j<3;j++) draw.DriverWheelset(i*3+j,pose(x-.35+(j-1)*1.64,railHeight+.76,y,angle));
      draw.CouplingRods(i,pose(x-.35+.36*Math.cos(angle),railHeight+.76+.36*Math.sin(angle),y));
    });
    const loco=mineralPose(time),spin=-loco.distance/.76,c=Math.cos(loco.angle),s=Math.sin(loco.angle);
    function along(dx,dz,turn=0){
      return pose(loco.x+c*dx,loco.z+dz,loco.y+s*dx,turn,loco.angle);
    }
    draw.Locomotive(3,along(0,0));
    for(let i=0;i<3;i++)draw.DriverWheelset(9+i,along(-.35+(i-1)*1.64,.76,spin));
    draw.CouplingRods(3,along(-.35+.36*Math.cos(spin),.76+.36*Math.sin(spin)));
    for(let i=0;i<4;i++){
      const w=mineralPose(time,7.05+i*5.92);
      draw.CoalWagon(6+i,pose(w.x,w.z,w.y,0,w.angle));
    }
    for(let i=0;i<4;i++) draw.CoalWagon(i,pose(main-7.05-i*5.92,railHeight,-19));
    draw.CoalWagon(4,pose(-31,railHeight,-14.2));
    draw.CoalWagon(5,pose(-37,railHeight,-14.2));
    for(let i=0;i<2;i++) {
      const x=main-7.05-(i+4)*5.92;
      draw.PlateWagon(i,pose(x,railHeight,-19));
      draw.SteelBundle(i,pose(x,2.01,-19));
    }
    draw.PlateWagon(2,pose(transfer.x-7.05,railHeight,-10));
    draw.SteelBundle(2,pose(transfer.cargoX,transfer.cargoZ,transfer.y));
    carrier.position.set(-12.5,7.86,-transfer.y);
    rope.position.set(-12.5,(7.65+transfer.hookZ)/2,-transfer.y);
    rope.scale.y=7.65-transfer.hookZ;
    hook.position.set(-12.5,transfer.hookZ+.12,-transfer.y);
    paths.forEach(([a,b,c,d],i)=>{
      const t=time*.052+i*.91, f=(1-Math.cos(t))/2;
      const x=T.MathUtils.lerp(a,c,f),y=T.MathUtils.lerp(b,d,f);
      const z=(y>39 && y<60 && x<16?2.54:.17)+.026*Math.abs(Math.sin(time*4.2+i));
      draw.YardWorker(i,pose(x,z,y,0,Math.atan2(c-a,-(d-b))+(Math.sin(t)<0?Math.PI:0)));
    });
  };
}

export function shuntStackX(time) { return freightCycle(time+18).x+2.62; }
