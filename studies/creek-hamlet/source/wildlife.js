// Retain the sculptor's separate anatomical parts and pivots in one skinned draw call.
import * as T from 'three';
import rigs from './wildlife-rigs.json';
const {sin,cos,PI}=Math;
export function wildlife(mesh,kind){
  const parts=rigs[kind];if(!parts)return null;
  const geo=mesh.geometry.clone(),labels=geo.getAttribute('_part');
  if(!labels)throw new Error('Missing anatomical part labels on '+kind);
  const joints=parts.map(part=>{const b=new T.Bone();b.name=part.name;b.position.fromArray(part.pivot);return b;});
  const idx=new Uint16Array(labels.count*4),weights=new Float32Array(labels.count*4);
  for(let i=0;i<labels.count;i++){idx[i*4]=Math.round(labels.getX(i));weights[i*4]=1;}
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const body=new T.SkinnedMesh(geo,mesh.material);body.add(...joints);body.bind(new T.Skeleton(joints));
  body.castShadow=body.receiveShadow=true;body.geometry.computeBoundingSphere();
  body.boundingSphere=body.geometry.boundingSphere.clone();body.boundingSphere.radius+=.85;
  const root=new T.Group();root.position.copy(mesh.position);root.rotation.copy(mesh.rotation);root.scale.copy(mesh.scale);
  root.name=mesh.name;root.userData.sourceGeometry=mesh.geometry;mesh.parent.add(root);mesh.removeFromParent();root.add(body);
  const b=Object.fromEntries(joints.map(j=>[j.name,j])),start=root.position.clone(),yaw=root.rotation.y;
  const bird=kind==='84'||kind==='85',rabbit=kind==='83',swim=kind==='84',seed=Number(kind)*.87;
  return {root,type:kind,index:0,start,tick(time,gait){
    const p=time*(swim?.32:.27)+seed,wander=.5-.5*cos(p),active=gait?.weight??Math.abs(sin(p)),step=gait?.phase??(time*(rabbit?5.8:bird?3.4:4.7)+seed);
    const distance=gait?0:swim?.85:rabbit?.43:.54;
    root.position.set(start.x+distance*sin(yaw)*wander,start.y+(rabbit?.067*Math.max(0,sin(step))*active:swim?.009*sin(step):.008*active),start.z+distance*cos(yaw)*wander);
    root.rotation.y=gait?yaw:yaw+PI*T.MathUtils.smoothstep(-sin(p),-.32,.32);
    if(b.head){b.head.rotation.x=(bird?.30:.45)*(1-active)*(.5+.5*sin(time*1.9+seed))+.035*sin(step)*active;b.head.rotation.y=.14*sin(time*.73+seed);}
    for(let j=0;j<4;j++)if(b['leg'+j])b['leg'+j].rotation.x=(rabbit?(j<2?1:-1):[1,-1,-1,1][j])*(swim?.36:.40)*active*sin(step);
    if(b.tail){b.tail.rotation.z=.13*sin(time*2.0+seed);b.tail.rotation.y=.11*sin(time*1.45);}
  }};
}
