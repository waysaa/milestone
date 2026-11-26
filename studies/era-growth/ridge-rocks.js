import * as T from 'three';
import {hash,random} from '../../src/random.ts';
import {insideIsland} from './streets.js';
import {ground} from './surface.js';

export function addRidgeRocks(root,plan){
  const t=plan.terrain,ridge=t.plain?.ridge;
  if(!ridge)return;
  const city=plan.era==='medieval',level=t.quayRise??.43,r=random(hash(plan.seed+':ridge-stone'));
  const rocks=[],size=city?2.8:.88,yaw=Math.atan2(-ridge.nx,-ridge.nz);
  for(let i=0;i<8;i++){
    const cluster=ridge.center+(r()*2.1-.65)*ridge.width;
    const slope=.67+r()*.44;
    for(let j=0;j<5;j++){
      const u=cluster+(j-2)*size*1.6,d=ridge.edge+ridge.depth*slope+(r()-.5)*size*2.2;
      const x=d*ridge.nx-u*ridge.nz,z=d*ridge.nz+u*ridge.nx,h=ground(t,x,z);
      const w=size*(1.1+r()*1.55),height=size*(.55+r()*1.1);
      if(h-level<ridge.height*.36||!city&&!insideIsland(plan.island,x,z,w))continue;
      if(plan.exits?.some(path=>path.some(p=>Math.hypot(p.x-x,p.z-z)<w+2)))continue;
      rocks.push({x,z,h,w,height,yaw:yaw+(r()-.5)*.44,tilt:(r()-.5)*.34,tone:r()});
    }
  }
  if(!rocks.length)return;
  const mesh=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshStandardMaterial({roughness:1,flatShading:true}),rocks.length);
  const o=new T.Object3D(),color=new T.Color(),granite=new T.Color('#96988a'),lichen=new T.Color('#a8aa88');
  for(const [i,p] of rocks.entries()){
    o.position.set(p.x,p.h-p.height*.38,p.z);o.scale.set(p.w,p.height,p.w*.58);
    o.rotation.set(p.tilt,p.yaw,.16);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
    mesh.setColorAt(i,color.copy(granite).lerp(lichen,p.tone));
  }
  mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);
}
