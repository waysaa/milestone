// Run after exporting the valley and process GLBs. Include satellite roofs and chimneys.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Box3,Matrix4,Quaternion,Vector3} from 'three';

const limits={};
for(const file of ['greywick.glb.gz','process-works.glb.gz']){
  const bytes=gunzipSync(readFileSync(new URL(file,import.meta.url)));
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  function measure(index,parent,box){
    const node=gltf.nodes[index],matrix=new Matrix4();
    if(node.matrix)matrix.fromArray(node.matrix);
    else matrix.compose(new Vector3(...(node.translation??[0,0,0])),new Quaternion(...(node.rotation??[0,0,0,1])),new Vector3(...(node.scale??[1,1,1])));
    matrix.premultiply(parent);
    for(const primitive of gltf.meshes[node.mesh]?.primitives??[]){
      const {min,max}=gltf.accessors[primitive.attributes.POSITION];
      box.union(new Box3(new Vector3(...min),new Vector3(...max)).applyMatrix4(matrix));
    }
    for(const child of node.children??[])measure(child,matrix,box);
  }
  for(const index of gltf.scenes[gltf.scene].nodes){
    const name=gltf.nodes[index].name;if(!name.startsWith('IW_'))continue;
    const box=new Box3();measure(index,new Matrix4(),box);
    limits[name.slice(3)]=[Math.floor(box.min.y*100)/100,Math.ceil(box.max.y*100)/100];
  }
}
writeFileSync(new URL('vertical-bounds.json',import.meta.url),JSON.stringify(limits,null,0)+'\n');
