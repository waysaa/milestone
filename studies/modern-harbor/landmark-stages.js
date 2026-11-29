import * as T from 'three';
import {glazeLandmark} from './elevations.js';

// The Blender export batches all four landmarks by material. Partition its
// triangles at their surveyed sites while keeping the original UVs and normals.
export function landmarkStages(model,scene,plan){
  const groups=new Map();
  let lens;
  model.traverse(source=>{
    if(!source.isMesh)return;
    if(['Tidal glazing','Harbor glazing','Occupied glazing'].includes(source.material.name))glazeLandmark(source);
    else source.material.side=T.DoubleSide;
    if(source.material.name==='Fresnel lens'){lens=source.material;lens.emissive.set('#ffdb8b');}
    const geometry=source.geometry,{position}=geometry.attributes,parts=new Map();
    const indices=geometry.index?.array,n=indices?.length??position.count;
    for(let i=0;i<n;i+=3){
      const a=indices?indices[i]:i,x=position.getX(a),z=position.getZ(a);
      const key=x>180?'lighthouse':x>0?'broadcast':z>62?'concert':'tidal';
      if(!parts.has(key))parts.set(key,[]);
      parts.get(key).push(a,indices?indices[i+1]:i+1,indices?indices[i+2]:i+2);
    }
    for(const [key,index] of parts){
      if(!groups.has(key)){const group=new T.Group();scene.add(group);group.userData.stepAtHit=()=>plan.stage.get(key);groups.set(key,group);}
      const g=new T.BufferGeometry();
      for(const [name,attr] of Object.entries(geometry.attributes))g.setAttribute(name,attr);
      g.setIndex(index);
      // Attributes are shared across four physical sites. Index bounds isolate
      // the actual building when framing its entrance and revealing its floors.
      const bounds=new T.Box3(),point=new T.Vector3();
      for(const i of index)bounds.expandByPoint(point.fromBufferAttribute(position,i));
      g.boundingBox=bounds;g.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      const group=groups.get(key);(group.userData.bounds??=new T.Box3()).union(bounds);
      const mesh=new T.Mesh(g,source.material);mesh.castShadow=mesh.receiveShadow=true;
      groups.get(key).add(mesh);
    }
  });
  return {lens,groups,show(step){for(const [id,group] of groups)group.visible=step>=plan.stage.get(id);}};
}
