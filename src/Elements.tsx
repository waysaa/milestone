import {landmarkGeometry} from './LandmarkModels';
import {scenePointer} from './scenePointer';
import {markerRadius,type SceneTarget} from './sceneLocator';
import {buildingScale} from './structureArt';
import {materialColor,buildingPalette} from './buildingPalette';
import {stallKindForElement} from './marketCatalog';
import type {AnimalState} from './villageRuntime';
import {ART_MATERIAL,visualUniforms} from './art';
import {fieldGeometry} from './FieldModels';
import {propGeometry} from './PropModels';
import {SpecimenTree} from './TreeModels';
import {definition,isField,isAnimal} from './catalog';
import {Animal} from './Animals';
import {Suspense,useEffect,useLayoutEffect,useMemo,useRef,type ReactNode,type RefObject} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CampFire,Part,groundHeight} from './Landscape';
import {ELEMENTS,elementName,random,type WorldElement,type World,capacity} from './world';
type V3=[number,number,number];
const ROCK=new THREE.IcosahedronGeometry(1,0);
const JAR=new THREE.LatheGeometry([new THREE.Vector2(.03,0),new THREE.Vector2(.15,.02),new THREE.Vector2(.23,.18),new THREE.Vector2(.19,.31),new THREE.Vector2(.12,.37),new THREE.Vector2(.12,.4)],9);
const cache=new Map<string,THREE.BufferGeometry>();
function geometryFor(e:WorldElement,seed:number){const key=isField(e.kind)?e.id+'-'+(e.cultivation?.level??0):`${e.kind}-${e.landmark??''}-${e.landmarkDesign??''}-${e.variant%60}-${e.model}`;if(!cache.has(key)){const geometry=landmarkGeometry(e)??(isField(e.kind)?fieldGeometry(e,seed):propGeometry(e));if(['building','home'].includes(definition(e.kind).group)){const colors=geometry.getAttribute('color'),positions=geometry.getAttribute('position');if(colors&&positions){geometry.computeBoundingBox();const h=geometry.boundingBox!.max.y||1;for(let i=0;i<colors.count;i++){const c=materialColor(colors.getX(i)*255,colors.getY(i)*255,colors.getZ(i)*255,1-positions.getY(i)/h,buildingPalette(e));colors.setXYZ(i,c[0]/255,c[1]/255,c[2]/255);}}}cache.set(key,geometry);if(cache.size>1800){for(const[k,g]of cache){if(k!==key){g.dispose();cache.delete(k);}if(cache.size<900)break;}}}return cache.get(key)!;}
export function NewThing({born,reducedMotion,children}:{born:boolean;reducedMotion:boolean;children:ReactNode}){
 const group=useRef<THREE.Group>(null),start=useRef<number|null>(null),active=useRef(false);
 useLayoutEffect(()=>{if(born&&!reducedMotion){start.current=null;active.current=true;group.current?.scale.setScalar(.01);}else if(reducedMotion||!active.current){active.current=false;group.current?.scale.setScalar(1);if(group.current)group.current.position.y=0;}},[born,reducedMotion]);
 useFrame(()=>{if(!active.current||reducedMotion||!group.current)return;const now=visualUniforms.time.value;if(start.current===null)start.current=now;const t=Math.min(1,(now-start.current)/1.15);const ease=1-Math.pow(1-t,3);group.current.scale.setScalar(Math.max(.01,ease+Math.sin(t*Math.PI)*.13));group.current.position.y=Math.sin(t*Math.PI)*.25;if(t===1)active.current=false;});
 return <group ref={group}>{children}</group>;
}
function CookingFire({reducedMotion,cooking}:{reducedMotion:boolean;cooking:boolean}){
 return <group><CampFire reducedMotion={reducedMotion}/>{cooking&&<group>
  <Part color="#806945" at={[-.19,.56,0]} size={[.025,1.18,.025]} turn={[0,0,-.35]} shape="cylinder"/>
  <Part color="#8d734b" at={[.19,.56,0]} size={[.025,1.18,.025]} turn={[0,0,.35]} shape="cylinder"/>
  <Part color="#88724c" at={[0,.56,.19]} size={[.024,1.18,.024]} turn={[.35,0,0]} shape="cylinder"/>
  <Part color="#b7a576" at={[0,.86,0]} size={[.01,.36,.01]} shape="cylinder"/>
  <mesh geometry={JAR} position={[0,.43,0]} scale={.6} castShadow><meshStandardMaterial color="#a67b5c" roughness={1}/></mesh>
 </group>}</group>;
}
export function ElementView({element,seed,recent,reducedMotion,onSelect,world,animalState}:{animalState?:AnimalState;element:WorldElement;world:World;seed:number;recent:string|null;reducedMotion:boolean;onSelect:(title:string,detail:string,id?:string)=>void}){
 const tree=element.kind==='orchard'||element.kind==='willow',animal=isAnimal(element.kind),geometry=useMemo(()=>!animal&&!tree&&element.kind!=='fire'?geometryFor(element,seed):null,[element,seed,animal,tree]);
 const select=()=>onSelect(elementName(element),element.kind==='shelter'?`已入住 ${world.elements.filter(p=>p.homeId===element.id).length} 人 / 可住 ${capacity(element)} 人。${world.settlements.find(s=>s.id===element.settlementId)?.name}的一处家。`:`${definition(element.kind).label} · ${world.settlements.find(s=>s.id===element.settlementId)?.name}。${definition(element.kind).group==='field'?'田埂、作物与小径沿着土地生长。':'居民沿真实的小径来到这里，继续日常生活。'}`,element.id);
 if(stallKindForElement(element.kind))return null;
 if(animal)return <Suspense fallback={null}><Animal state={animalState!} world={world} element={element} recent={recent===element.id} reducedMotion={reducedMotion} onSelect={select}/></Suspense>;
 return <group {...scenePointer} scale={buildingScale(element)} position={[element.x,groundHeight(element.x,element.z,seed)+.028,element.z]} rotation={[0,element.rotation,0]} onClick={e=>{e.stopPropagation();select();}}>
  <NewThing born={recent===element.id} reducedMotion={reducedMotion}>
   {tree?<Suspense fallback={null}><SpecimenTree species={element.kind==='willow'?5:element.variant%3===1?9:8} model={element.model} scale={element.kind==='willow'?1:.75} fruit={element.kind==='orchard'}/></Suspense>:element.kind==='fire'?<CookingFire reducedMotion={reducedMotion} cooking={element.variant%2===0}/>:geometry?<mesh geometry={geometry} material={ART_MATERIAL} castShadow receiveShadow/>:null}
   {!!element.improvement&&<group position={[.36,.02,.28]}>{[0,1,2].map(i=><Part key={i} color={['#dbc5a0','#b9c1a0','#c5a3c4'][(element.improvement!+i)%3]} at={[Math.cos(i*2.1)*.13,.025,Math.sin(i*2.1)*.13]} size={[.07,.04,.07]} shape="round"/>)}</group>}
  </NewThing>
 </group>;
}
export function SpawnBeacon({element,seed,reducedMotion,label,position,persistent=false}:{element:SceneTarget;seed:number;reducedMotion:boolean;label:RefObject<HTMLDivElement|null>;position?:()=>{x:number;z:number;y?:number};persistent?:boolean}){
 const ring=useRef<THREE.Mesh>(null),dust=useRef<THREE.Group>(null),beacon=useRef<THREE.Group>(null),start=useRef<number|null>(null);
 const {camera,size}=useThree();const pos=useMemo(()=>new THREE.Vector3(),[]);
 useFrame(()=>{
  const now=visualUniforms.time.value;if(start.current===null)start.current=now;const t=now-start.current;
  const at=position?.()??element,height=('y'in at?at.y:undefined)??groundHeight(at.x,at.z,seed);
  beacon.current?.position.set(at.x,height+.07,at.z);
  if(ring.current){ring.current.scale.setScalar(reducedMotion||persistent?1:1+Math.sin(t*2.4)*.07);(ring.current.material as THREE.MeshBasicMaterial).opacity=persistent ? .85 : Math.max(.15,.65-t*.07);}
  dust.current?.children.forEach((p,i)=>{const a=i/14*6.28,y=(t*.45+i*.12)%1.4;p.position.set(Math.cos(a)*(.45+y*.2),.1+y,Math.sin(a)*(.45+y*.2));p.scale.setScalar(reducedMotion?0:.025*(1-y/1.4));});
  if(label.current){pos.set(at.x,height+('kind'in element?(element.kind==='orchard'?2.65:element.kind==='person'?1.4:1.1):2.5*element.scale),at.z).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);pos.y+=.1;pos.project(camera);label.current.style.visibility='visible';label.current.style.left=`${(pos.x*.5+.5)*size.width}px`;label.current.style.top=`${(-pos.y*.5+.5)*size.height}px`;}
 });
 return <>
  <group ref={beacon} position={[element.x,groundHeight(element.x,element.z,seed)+.07,element.z]}>
   <mesh ref={ring} rotation={[-Math.PI/2,0,0]}><torusGeometry args={[markerRadius(element)+.16,.016,5,56]}/><meshBasicMaterial color="#e5ce92" transparent depthTest depthWrite={false}/></mesh>
   {!persistent&&<group ref={dust}>{Array.from({length:14},(_,i)=><mesh key={i} geometry={ROCK}><meshBasicMaterial color={i%2?'#f4d88e':'#fff0bc'} transparent opacity={.8}/></mesh>)}</group>}
  </group>
 </>;
}
