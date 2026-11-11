import {ART_MATERIAL,Sculpt,visualUniforms} from './art';
import {WoodlandTrees} from './TreeModels';
import {sceneryName} from './sceneInfo';
import {Suspense,memo,useEffect,useLayoutEffect,useMemo,useRef,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {elementRadius,random,type World} from './world';
import {groundHeight,waterDistance,sampleTerrain,themeFor,shoreline,terrainAngle} from './terrain';
import {distanceToSegment,activeLinks,activeSettlements} from './settlement';
export {groundHeight} from './terrain';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const ROUND = new THREE.IcosahedronGeometry(1, 1);
const CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 7);
const CONE = new THREE.ConeGeometry(1, 1, 5);
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.94, flatShading: true }));
  return materials.get(color)!;
}
type V3 = [number, number, number];
export function Part({ color, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0], shape = 'box' }: { color: string; at?: V3; size?: V3; turn?: V3; shape?: 'box' | 'rock' | 'round' | 'cylinder' | 'cone' }) {
  const geo = { box: BOX, rock: ROCK, round: ROUND, cylinder: CYLINDER, cone: CONE }[shape];
  return <mesh position={at} scale={size} rotation={turn} geometry={geo} material={material(color)} castShadow receiveShadow />;
}

// One continuous height field is shared with placement, walking and water rendering.
export function Terrain({seed}:{seed:number}){
 const geometry=useMemo(()=>{const positions:number[]=[],colors:number[]=[],r=random(seed+78),theme=themeFor(seed);const green=new THREE.Color(theme==='wetland'?'#9fb886':theme==='valley'?'#a8bc88':'#afc38b'),shore=new THREE.Color('#b8b18d'),rock=new THREE.Color('#94978b');
 const point=(x:number,z:number)=>new THREE.Vector3(x,groundHeight(x,z,seed),z);
 const tri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3)=>{for(const p of[a,b,c]){const t=sampleTerrain(p.x,p.z,seed),variation=Math.sin(p.x*.23+seed)*Math.cos(p.z*.19)*.027+Math.sin(p.x*.63-p.z*.37)*.009,color=green.clone().multiplyScalar(1+variation).lerp(shore,Math.max(0,1-t.waterDistance/1.25)).lerp(rock,Math.min(.65,Math.max(0,t.height-1.3)/5+t.slope*.2));positions.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b);}};
 for(let z=-256;z<256;z+=2)for(let x=-256;x<256;x+=2){const step=Math.abs(waterDistance(x+1,z+1,seed))<3?.5:2;for(let dz=0;dz<2;dz+=step)for(let dx=0;dx<2;dx+=step){const a=point(x+dx,z+dz),b=point(x+dx+step,z+dz),c=point(x+dx,z+dz+step),d=point(x+dx+step,z+dz+step);tri(a,c,b);tri(b,c,d);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('foliage',new THREE.Float32BufferAttribute(new Array(positions.length/3).fill(0),1));g.computeVertexNormals();return g;},[seed]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);return <mesh geometry={geometry} receiveShadow><primitive object={ART_MATERIAL} attach="material"/></mesh>;
}
export function Stream({seed,reducedMotion}:{seed:number;reducedMotion:boolean}){
 const time=useMemo(()=>({value:0}),[seed]);const material=useMemo(()=>{const m=new THREE.MeshStandardMaterial({color:themeFor(seed)==='wetland'?'#72aaa0':'#79b4a6',roughness:.38,metalness:.03});m.onBeforeCompile=s=>{s.uniforms.uWaterTime=time;s.vertexShader='varying vec3 vWaterPosition;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWaterPosition=position;');s.fragmentShader='uniform float uWaterTime;\nvarying vec3 vWaterPosition;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 native=mat2(${Math.cos(terrainAngle(seed)).toFixed(8)},${Math.sin(terrainAngle(seed)).toFixed(8)},${(-Math.sin(terrainAngle(seed))).toFixed(8)},${Math.cos(terrainAngle(seed)).toFixed(8)})*vec2(vWaterPosition.x,-vWaterPosition.y);
 float cx=sin(native.y*.044+${((seed*.002)%(Math.PI*2)).toFixed(8)})*5.8+sin(native.y*.112+${((seed*.004)%(Math.PI*2)).toFixed(8)})*1.3;
 float branchX=cx+sin((native.y+62.0)/55.0*3.14159265)*${(10+random(seed+88)()*6).toFixed(8)};
 float branchActive=${themeFor(seed)==='valley'?'0.0':'step(-62.0,native.y)*step(native.y,-7.0)'};
 float useBranch=branchActive*step(abs(native.x-branchX),abs(native.x-cx));
 float channel=mix(cx,branchX,useBranch);
 float lakeWater=${themeFor(seed)==='wetland'?'step(3.0,abs(native.x-channel))':'0.0'};
 float speed=mix(mix(.36,.28,useBranch),.07,lakeWater);
 float waves=sin(native.y*9.0-uWaterTime*speed*9.0+sin((native.x-channel)*4.0)*.65);
 float streak=smoothstep(.965,1.0,waves)*smoothstep(.35,.92,sin(native.x*13.0+native.y*1.3))*(.3+.7*pow(sin((native.x-channel)*15.0+native.y*.3),2.0));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.85,.76),streak*.11);`);};return m;},[seed,time]);
 useFrame(()=>{time.value=visualUniforms.time.value;});useEffect(()=>()=>material.dispose(),[material]);
 return <mesh rotation={[-Math.PI/2,0,0]} position={[0,.025,0]} material={material} receiveShadow><planeGeometry args={[512,512]}/></mesh>;
}

export function CampFire({ reducedMotion }: { reducedMotion: boolean }) {
  const flame = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = visualUniforms.time.value;
    if (flame.current) flame.current.scale.set(1 + Math.sin(t * 5) * 0.06, 1 + Math.sin(t * 7) * 0.12, 1);
    smoke.current?.children.forEach((p, i) => { p.position.y = 0.9 + ((t * 0.14 + i * 0.31) % 1.6); p.position.x = Math.sin(t * 0.5 + i) * 0.11 + (p.position.y - 0.9) * 0.16; });
  });
  return <group position={[0, .03, 0]}>
    {Array.from({ length: 9 }, (_, i) => <Part key={i} color={i % 2 ? '#aaa38b' : '#b9b19c'} at={[Math.cos(i / 9 * Math.PI * 2) * 0.35, 0.07, Math.sin(i / 9 * Math.PI * 2) * 0.35]} size={[0.12, 0.1, 0.11]} shape="rock" />)}
    <Part color="#775433" at={[0, 0.09, 0]} size={[0.09, 0.57, 0.09]} shape="cylinder" turn={[1.4, 0, 0.6]} />
    <Part color="#8f673c" at={[0, 0.09, 0]} size={[0.09, 0.54, 0.09]} shape="cylinder" turn={[1.5, 0, -0.6]} />
    <group ref={flame}>
      <mesh position={[0, 0.34, 0]}><coneGeometry args={[0.2, 0.6, 5]} /><meshBasicMaterial color="#eb9845" /></mesh>
      <mesh position={[0.06, 0.27, 0.07]} rotation={[0, 0, -0.2]}><coneGeometry args={[0.13, 0.42, 5]} /><meshBasicMaterial color="#f6c25f" /></mesh>
    </group>
    <group ref={smoke}>{Array.from({ length: 4 }, (_, i) => <mesh key={i} scale={0.08 + i * 0.02} geometry={ROUND}><meshBasicMaterial color="#eee9d8" transparent opacity={0.32 - i * 0.05} depthWrite={false} /></mesh>)}</group>
    <Part color="#9c774b" at={[-0.75, 0.12, 0.4]} size={[0.15, 0.25, 0.15]} shape="cylinder" />
    <Part color="#b18b59" at={[-0.75, 0.25, 0.4]} size={[0.18, 0.035, 0.18]} shape="cylinder" />
  </group>;
}

export function Scenery({world,onSelect}:{world:World;reducedMotion:boolean;onSelect?:(title:string,detail:string,id?:string)=>void}){
 const rocks=useMemo(()=>{const out:{x:number;z:number;scale:number}[]=[];for(let i=0;i<140;i++){const r=random(world.seed+i*317),x=(r()-.5)*170,z=(r()-.5)*170;if(waterDistance(x,z,world.seed)<1||world.elements.some(e=>Math.hypot(e.x-x,e.z-z)<2))continue;out.push({x,z,scale:.08+r()*.18});}return out;},[world.seed]);
 return <><Suspense fallback={null}><WoodlandTrees items={world.scenery} seed={world.seed} onSelect={item=>onSelect?.(sceneryName(item),'初始景观',item.id)}/></Suspense>{rocks.map((p,i)=><Part key={i} color={i%3?'#acb29d':'#bdbeaa'} at={[p.x,groundHeight(p.x,p.z,world.seed)+.025,p.z]} size={[p.scale*1.5,p.scale*.6,p.scale]} shape="rock"/>)}</>;
}

const GRASS_GEOMETRY=(()=>{const b=new Sculpt();for(let i=0;i<6;i++){const a=i*2.4,x=Math.cos(a)*.035,z=Math.sin(a)*.035,h=.13+(i%3)*.035;b.triangle([x-.009,0,z],[x+.009,0,z],[x+Math.cos(a)*.055,h,z+Math.sin(a)*.055],'#ffffff',3);}return b.finish();})();
const GRASS_MATERIAL = ART_MATERIAL;
export function GroundCover({ world }: { world: World }) {
  const seed=world.seed;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const patches = useMemo(() => {
    const rand = random(seed + 991), lots = world.elements, result: { x: number; z: number; angle: number; scale: number }[] = [];
    for (let i = 0; i < 4500; i++) {
      const x = (rand()-.5)*150, z = (rand()-.5)*150;
      if (waterDistance(x,z,seed)<.55 || lots.some(p => Math.hypot(p.x - x, p.z - z) < elementRadius(p)+.2)) continue;
      if(world.paths.some(p=>p.points.slice(1).some((b,i)=>distanceToSegment({x,z},p.points[i],b)<.3)))continue;
      for (let j = 0; j < 3; j++) result.push({ x: x + j * 0.075, z: z + (j % 2) * 0.05, angle: rand() * 6, scale: 0.6 + rand() * 0.6 });
    }
    return result;
  }, [seed,world.elements]);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const transform = new THREE.Object3D();
    const palette = ['#879756', '#95a064', '#b8bb7c'].map(c => new THREE.Color(c));
    patches.forEach((p, i) => {
      transform.position.set(p.x, groundHeight(p.x,p.z,seed)+.018, p.z); transform.rotation.set(0, p.angle, 0.12); transform.scale.setScalar(p.scale); transform.updateMatrix();
      mesh.current!.setMatrixAt(i, transform.matrix); mesh.current!.setColorAt(i, palette[i % palette.length]);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [patches]);
  return <instancedMesh ref={mesh} args={[GRASS_GEOMETRY, GRASS_MATERIAL, patches.length]} receiveShadow />;
}

