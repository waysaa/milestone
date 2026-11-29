import * as T from 'three';
import {CityMeshes} from './mesh.js';

// Preserve the actual object's geometry when many lots share one material batch.
export function lotMeshes(){
  const packets=[],owners=new WeakMap(),parts=new Map();
  function packet(bucket,id){
    const m=new CityMeshes();packets.push({bucket,id,m});return m;
  }
  function collect(){
    for(const {bucket,id,m} of packets){
      for(const [from,to] of [[m.batches,bucket.batches],[m.surfaces,bucket.surfaces]])for(const [key,items] of from){
        if(!to.has(key))to.set(key,[]);
        for(const item of items){owners.set(item,id);to.get(key).push(item);}
      }
    }
    packets.length=0;
  }
  function bind(mesh,chunk){
    let start=0;
    for(const item of chunk){
      const id=owners.get(item),count=mesh.isInstancedMesh?1:item.attributes.position.count;
      if(id){
        if(!parts.has(id))parts.set(id,[]);
        parts.get(id).push({mesh,start,count});
      }
      start+=count;
    }
  }
  function preview(id){
    const object=new T.Group(),geometry=[],tint=new T.Color();
    for(const {mesh,start,count} of parts.get(id)??[]){
      let replica;
      if(mesh.isInstancedMesh){
        replica=new T.InstancedMesh(mesh.geometry,mesh.material,1);
        mesh.getMatrixAt(start,replica.matrix);replica.matrixAutoUpdate=false;
        if(mesh.instanceColor){mesh.getColorAt(start,tint);replica.setColorAt(0,tint);}
        geometry.push(replica);
      }else{
        const src=mesh.geometry,geo=new T.BufferGeometry();
        for(const [key,a] of Object.entries(src.attributes)){
          geo.setAttribute(key,new T.BufferAttribute(a.array.slice(start*a.itemSize,(start+count)*a.itemSize),a.itemSize,a.normalized));
        }
        if(src.index){
          const indices=[];for(const i of src.index.array)if(i>=start&&i<start+count)indices.push(i-start);
          geo.setIndex(indices);
        }
        replica=new T.Mesh(geo,mesh.material);geometry.push(geo);
      }
      object.add(replica);
    }
    return {object,dispose:()=>geometry.forEach(g=>g.dispose())};
  }
  return {packet,collect,bind,ownerOf:item=>owners.get(item),preview};
}
