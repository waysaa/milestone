import * as T from 'three';
const {abs}=Math;
const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// Authored coordinates are measured on the rest meshes in metres, facing local +Z.
function skeletonFor(type){
  const joints=[],byName={};
  function joint(name,x,y,z,parent='root'){
    const bone=new T.Bone();bone.name=name;const pivot=V(x,y,z);
    bone.position.copy(pivot);
    if(joints.length){const p=byName[parent];bone.position.sub(p.pivot);p.bone.add(bone);}
    const j={bone,pivot,index:joints.length};byName[name]=j;joints.push(j);
  }
  joint('root',0,0,0);
  if(type==='villager'){
    joint('pelvis',0,.587,0);joint('torso',0,.89,0,'pelvis');joint('head',0,1.28,0,'torso');
    for(const side of [-1,1]){
      joint('arm'+side,side*.158,1.17,0,'torso');joint('elbow'+side,side*.215,.914,0,'arm'+side);
      joint('wrist'+side,side*.228,.718,.018,'elbow'+side);
      joint('leg'+side,side*.093,.587,0,'pelvis');joint('knee'+side,side*.093,.347,0,'leg'+side);joint('ankle'+side,side*.093,.100,0,'knee'+side);
    }
  }else{
    const sheep=type==='43',dog=type==='dog',bird=type==='45';
    const neck=sheep?[0,.53,.234]:dog?[0,.39,.13]:bird?[0,.29,.071]:[0,.256,.102];
    joint('head',...neck);
    if(dog)joint('tail',0,.34,-.167);
    for(const side of [-1,1]){
      if(sheep||dog){
        for(const front of [-1,1])joint('paw'+side+','+front,side*(sheep?.178:.073),sheep?.34:.253,front*(sheep?.28:.12));
      }else{
        joint('leg'+side,side*(bird?.075:.088),bird?.18:.13,0);
        joint('wing'+side,side*(bird?.089:.118),bird?.30:.268,-.02);
      }
    }
  }
  return {joints,byName};
}
function weights(type,x,y,z,region){
  const side=x<0?-1:1;
  if(type==='villager'){
    if(region===5)return ['torso','head',1];
    if(region===1||region===2){
      const side=region===1?-1:1;
      if(y<.77)return ['wrist'+side,'elbow'+side,smooth(y,.685,.765)];
      if(y>1.14)return ['arm'+side,'torso',smooth(y,1.16,1.265)*(1-smooth(abs(x),.14,.20))];
      return ['elbow'+side,'arm'+side,smooth(y,.84,.98)];
    }
    if(region===3||region===4){
      const side=region===3?-1:1;
      if(y<.155)return ['ankle'+side,'knee'+side,smooth(y,.08,.155)];
      if(y>.46)return ['leg'+side,'pelvis',smooth(y,.49,.65)];
      return ['knee'+side,'leg'+side,smooth(y,.285,.394)];
    }
    if(y<.68)return ['pelvis','leg'+side,.16*(1-smooth(y,.52,.68))*smooth(abs(x),.03,.16)];
    return ['pelvis','torso',smooth(y,.79,.997)];
  }
  if(type==='dog'||type==='43'){
    const dog=type==='dog';
    if(dog&&z<-.11&&y>.36)return ['root','tail',smooth(y,.36,.47)*smooth(-z,.11,.18)];
    const head=smooth(z,dog?.065:.14,dog?.19:.37)*smooth(y,dog?.35:.31,dog?.52:.55);
    if(head>.001)return ['root','head',head];
    const leg=1-smooth(y,dog?.19:.27,dog?.32:.43);
    return ['root','paw'+side+','+(z>0?1:-1),leg];
  }
  const hen=type==='45';
  const head=smooth(y,hen?.27:.24,hen?.40:.39)*smooth(z,hen?.038:.045,hen?.104:.13);
  if(head>.001)return ['root','head',head];
  if(y<(hen?.20:.14))return ['leg'+side,'root',smooth(y,hen?.115:.079,hen?.20:.14)];
  return ['root','wing'+side,smooth(abs(x),hen?.075:.095,hen?.12:.155)*smooth(-z,-.10,-.01)];
}
const rigGeometry=new WeakMap();
const residentPaint=new WeakMap();
function opaqueResidentPaint(source){
  if(!residentPaint.has(source)){
    const material=source.clone();
    material.side=T.FrontSide;material.shadowSide=T.BackSide;
    residentPaint.set(source,material);
    source.addEventListener('dispose',()=>{material.dispose();residentPaint.delete(source);});
  }
  return residentPaint.get(source);
}
export function bindActor(mesh,type){
  const {joints,byName}=skeletonFor(type);
  let geometry=rigGeometry.get(mesh.geometry);
  if(!geometry){
    geometry=mesh.geometry.clone();const p=geometry.attributes.position,region=geometry.getAttribute('_region');
    if(type==='villager'&&!region)throw Error('Missing authored resident body regions');
    const indices=new Uint16Array(p.count*4),w=new Float32Array(p.count*4);
    for(let i=0;i<p.count;i++){
      const part=region?Math.round(region.getX(i)):-1;
      const [a,b,t]=weights(type,p.getX(i),p.getY(i),p.getZ(i),part);
      indices[i*4]=byName[a].index;indices[i*4+1]=byName[b].index;w[i*4]=1-t;w[i*4+1]=t;
      if(type==='villager'&&part>0){
        // The torso, sleeves and legs are separate closed voxel shells on
        // the same grid. Separate their coincident faces before posing them.
        const inset=part*.0015,x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        p.setXYZ(i,x+inset,y+inset*smooth(y,.12,.52),z-inset);
      }
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));rigGeometry.set(mesh.geometry,geometry);
    const source=mesh.geometry;source.addEventListener('dispose',()=>{geometry.dispose();rigGeometry.delete(source);});
  }
  const material=type==='villager'?opaqueResidentPaint(mesh.material):mesh.material;
  const body=new T.SkinnedMesh(geometry,material);body.add(joints[0].bone);body.bind(new T.Skeleton(joints.map(j=>j.bone)));body.castShadow=body.receiveShadow=true;body.geometry.computeBoundingSphere();
  body.boundingSphere=body.geometry.boundingSphere.clone();body.boundingSphere.radius+=.85;
  const root=new T.Group();root.position.copy(mesh.position);root.quaternion.copy(mesh.quaternion);root.scale.copy(mesh.scale);root.name=mesh.name;root.userData.sourceGeometry=mesh.geometry;
  mesh.parent.add(root);mesh.removeFromParent();root.add(body);
  return {root,body,b:Object.fromEntries(joints.map(j=>[j.bone.name,j.bone])),start:root.position.clone(),yaw:root.rotation.y,type};
}
