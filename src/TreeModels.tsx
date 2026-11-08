import {useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ART_MATERIAL,visualUniforms,Sculpt} from './art.ts';
import {groundHeight} from './terrain.ts';
import type {SceneryItem} from './woodland.ts';
const files=['tree_oak','tree_detailed','tree_fat','tree_plateau','tree_default','tree_small','tree_thin','tree_tall','tree_simple','tree_pineTallA_detailed','tree_pineTallB_detailed','tree_pineTallC_detailed','tree_pineRoundA','tree_pineRoundB','tree_pineRoundC'];
const families=[[0,1,2],[3,4,1],[6,7,8],[1,0,4],[2,5,4],[4,1,3],[9,10,11],[12,13,14],[5,4,0],[7,6,1]];
const leafColors=['#85a95c','#95b06a','#a0b77b','#92ac60','#7fa575','#91b17a','#719672','#779b73','#98b369','#a3b16b'];
type TreeArt={bark:THREE.BufferGeometry;leaves:THREE.BufferGeometry;winter?:THREE.BufferGeometry};
let sharedArt:TreeArt[]|undefined;
export function useTreeArt(){
 const models=useLoader(GLTFLoader,files.map(f=>`/models/woodland/${f}.glb`));
 return useMemo(()=>sharedArt??(sharedArt=families.flatMap((family,species)=>family.map((file,model)=>{
  const source=models[file].scene;source.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(source),height=bounds.max.y-bounds.min.y,unit=2.65/height,parts:{bark:THREE.BufferGeometry[];leaves:THREE.BufferGeometry[]}={bark:[],leaves:[]};
  source.traverse(obj=>{if(!(obj instanceof THREE.Mesh))return;const material=obj.material as THREE.MeshStandardMaterial,isLeaf=/leaf|green|fall|pine/i.test(material.name),g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();g.applyMatrix4(obj.matrixWorld);g.deleteAttribute('uv');
   const p=g.getAttribute('position'),colors:number[]=[],foliage:number[]=[],color=new THREE.Color(isLeaf?leafColors[species]:species===2?'#d0cdb7':'#99836b');
   for(let i=0;i<p.count;i++){
    let x=(p.getX(i)-(bounds.max.x+bounds.min.x)/2)*unit,y=(p.getY(i)-bounds.min.y)*unit,z=(p.getZ(i)-(bounds.max.z+bounds.min.z)/2)*unit;
    if(species===1){x*=1.15;z*=1.12;y*=.8;}
    if(species===2){x*=.72;z*=.72;y*=1.13;}
    if(species===4){x*=.77;z*=.77;y*=.9;}
    if(species===5&&isLeaf){const spread=Math.hypot(x,z);x*=1.13;z*=1.1;y=1.65+(y-1.8)*1.25-spread*.28;}
    if(species===5&&!isLeaf)y*=.92;
    if(species===7){x*=.83;z*=.83;}
    if(species===8){x*=.82;z*=.82;y*=.75;}
    if(species===9){x*=.8;z*=.8;y*=.86;}
    // Offset upper masses and branch directions independently; each model retains authored topology.
    x+=(model-1)*.11*Math.max(0,y-.4);z+=Math.sin(y*2.8+model)*.035;
    p.setXYZ(i,x,y,z);const shade=.96+(Math.floor(y*11)%3)*.025;colors.push(color.r*shade,color.g*shade,color.b*shade);foliage.push(isLeaf?(species===6||species===7?2:1):0);
   }
   g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('foliage',new THREE.Float32BufferAttribute(foliage,1));g.computeVertexNormals();parts[isLeaf?'leaves':'bark'].push(g);
  });
  let winter:THREE.BufferGeometry|undefined;
  if(species!==6&&species!==7){const b=new Sculpt(),height=2.65*[1,.8,1.13,1,.9,.94,1,1,.75,.86][species],radius=[.7,.92,.48,.7,.55,.9,1,1,.58,.52][species];b.beam([0,height*.3,0],[.025,height*.87,.04],.043,'#99836b');for(let j=0;j<5+model;j++){const a=j/(5+model)*Math.PI*2+model*.7,y=height*(.42+(j%3)*.065),end:[number,number,number]=[Math.cos(a)*radius,height*(.72+(j%2)*.07),Math.sin(a)*radius];b.beam([0,y,0],end,.028,'#99836b');for(const side of[-1,1])b.beam(end,[end[0]+Math.cos(a+side*.55)*radius*.22,height*(.86+(j%2)*.04),end[2]+Math.sin(a+side*.55)*radius*.22],.012,'#a18c73');}winter=b.finish();}
  const result={bark:mergeGeometries(parts.bark)!,leaves:mergeGeometries(parts.leaves)!,winter};Object.values(parts).flat().forEach(g=>g.dispose());return result;
 }))),[models]);
}
function TreeBatch({items,art,seed,deciduous}:{items:SceneryItem[];art:TreeArt;seed:number;deciduous:boolean}){
 const trunk=useRef<THREE.InstancedMesh>(null),leaves=useRef<THREE.InstancedMesh>(null),winter=useRef<THREE.InstancedMesh>(null),dummy=useMemo(()=>new THREE.Object3D(),[]);
 const matrices=useMemo(()=>items.map(t=>{dummy.position.set(t.x,groundHeight(t.x,t.z,seed)+.02,t.z);dummy.rotation.set(0,t.rotation,0);dummy.scale.setScalar(t.scale);dummy.updateMatrix();return dummy.matrix.clone();}),[items,seed]);
 useLayoutEffect(()=>{if(!trunk.current||!leaves.current)return;matrices.forEach((m,i)=>{trunk.current!.setMatrixAt(i,m);leaves.current!.setMatrixAt(i,m);winter.current?.setMatrixAt(i,m);});trunk.current.instanceMatrix.needsUpdate=true;leaves.current.instanceMatrix.needsUpdate=true;trunk.current.computeBoundingSphere();leaves.current.computeBoundingSphere();if(winter.current){winter.current.instanceMatrix.needsUpdate=true;winter.current.computeBoundingSphere();}},[matrices]);
 useFrame(()=>{if(leaves.current)leaves.current.visible=!deciduous||visualUniforms.season.value<2.94;if(winter.current)winter.current.visible=visualUniforms.season.value>=2.94;});
 return <><instancedMesh ref={trunk} args={[art.bark,ART_MATERIAL,items.length]} castShadow receiveShadow/><instancedMesh ref={leaves} args={[art.leaves,ART_MATERIAL,items.length]} castShadow receiveShadow/>{art.winter&&<instancedMesh ref={winter} args={[art.winter,ART_MATERIAL,items.length]} castShadow receiveShadow/>}</>;
}
export function WoodlandTrees({items,seed}:{items:SceneryItem[];seed:number}){const art=useTreeArt(),groups=useMemo(()=>Array.from({length:30},(_,i)=>items.filter(t=>t.species*3+t.model===i)),[items]);return <>{groups.map((items,i)=>items.length>0&&<TreeBatch key={i} items={items} art={art[i]} seed={seed} deciduous={Math.floor(i/3)!==6&&Math.floor(i/3)!==7}/>)}</>;}
export function SpecimenTree({species,model=0,scale=1,fruit=false}:{species:number;model?:number;scale?:number;fruit?:boolean}){
 const art=useTreeArt()[species*3+model],leaf=useRef<THREE.Mesh>(null),winter=useRef<THREE.Mesh>(null),fruitGroup=useRef<THREE.Group>(null),lastSeason=useRef(-1);
 useFrame(()=>{const season=visualUniforms.season.value;if(leaf.current)leaf.current.visible=season<2.94;if(winter.current)winter.current.visible=season>=2.94;if(fruitGroup.current){fruitGroup.current.visible=season<3;if(Math.floor(season)!==lastSeason.current){lastSeason.current=Math.floor(season);fruitGroup.current.children.forEach(o=>{o.scale.setScalar(season<1?.55:1);if(o instanceof THREE.Mesh)(o.material as THREE.MeshStandardMaterial).color.set(season<1?'#e2d2bf':species===9?'#b8ac73':'#bc8c6b');});}}});
 return <group scale={scale}><mesh geometry={art.bark} material={ART_MATERIAL} castShadow receiveShadow/><mesh ref={leaf} geometry={art.leaves} material={ART_MATERIAL} castShadow receiveShadow/>{art.winter&&<mesh ref={winter} geometry={art.winter} material={ART_MATERIAL} castShadow receiveShadow/>}{fruit&&<group ref={fruitGroup}>{Array.from({length:9},(_,i)=>{const a=i*2.4,y=1.25+(i%3)*.13;return <mesh key={i} position={[Math.cos(a)*.38,y,Math.sin(a)*.38]} castShadow><icosahedronGeometry args={[.055,1]}/><meshStandardMaterial color={species===9?'#b8ac73':'#bc8c6b'} roughness={1}/></mesh>;})}</group>}</group>;
}
