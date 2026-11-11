import {TownIcon} from './TownIcons';
import {TownSpeedControl} from './TownSpeedControl';
import {useProductActive} from './productActivity';
import {solarLighting} from './solarLighting';
import {precipitationProfile} from './weatherVisuals';
import type {VillageRuntime} from './villageRuntime';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {CloudSun,Pause,Play,SunHorizon,Sun,Cloud,CloudRain,CaretDown} from '@phosphor-icons/react';
import {advanceEnvironment,environmentAt,environmentSpeed,lifeSpeed,separateTimeSpeeds,TIME_SPEEDS,setHour,setSeason,normalizeWeather,SEASONS,WEATHER,WEATHER_NAMES,type EnvironmentState,type Weather} from './environment';
import {visualUniforms} from './art';
import {random} from './random';
import type {World} from './world';
import {groundHeight} from './terrain';
export {EnvironmentPanel} from './EnvironmentPanel';
export function Environment({world,reducedMotion,runtime}:{world:World;reducedMotion:boolean;runtime:VillageRuntime}){
 const {scene,camera,size,invalidate}=useThree(),sun=useRef<THREE.DirectionalLight>(null),ambient=useRef<THREE.AmbientLight>(null),hemisphere=useRef<THREE.HemisphereLight>(null);
 const color=useMemo(()=>new THREE.Color(),[]),target=useMemo(()=>new THREE.Vector3(),[]);
 useEffect(()=>{scene.fog=null;const timer=setInterval(()=>{if(reducedMotion&&!document.hidden)invalidate();},1000);return()=>{scene.fog=null;clearInterval(timer);};},[scene,reducedMotion,invalidate]);
 useFrame(({clock})=>{
  const s=environmentAt(world.environment,world.seed),solar=solarLighting(s),day=s.daylight,twilight=solar.golden,cloud=solar.cloud;
  color.set('#596e87').lerp(new THREE.Color('#cbd5bb'),Math.sqrt(day)).lerp(new THREE.Color('#e8c17c'),twilight*.72).lerp(new THREE.Color('#aabbbb'),cloud*.5);
  scene.background=color;
  visualUniforms.season.value=s.visualSeasonMix;visualUniforms.wet.value=s.rain;visualUniforms.wind.value=reducedMotion?0:s.wind;visualUniforms.time.value=runtime.animationTime;
  if(ambient.current){ambient.current.intensity=.38+day*.35+twilight*.42;ambient.current.color.set('#8da9d4').lerp(new THREE.Color('#f2ecd8'),day).lerp(new THREE.Color('#f3d08a'),twilight*.85);}
  if(hemisphere.current){hemisphere.current.intensity=.56+day*.2+twilight*.28;hemisphere.current.color.set('#8fa8d1').lerp(new THREE.Color('#e5eadb'),day).lerp(new THREE.Color('#f4d494'),twilight*.85);hemisphere.current.groundColor.set('#7184aa').lerp(new THREE.Color('#a9ad95'),day).lerp(new THREE.Color('#b9a779'),twilight*.65);}
  if(sun.current){target.copy(camera.position).sub(new THREE.Vector3(55,66,80));const direction=new THREE.Vector3(solar.world.x*72,Math.max(8,solar.world.y*72),solar.world.z*72).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);sun.current.position.copy(target).add(direction);sun.current.target.position.copy(target);sun.current.target.updateMatrixWorld();sun.current.intensity=solar.direct*(.55+day*.9+twilight*.25);sun.current.color.set(solar.sunColor);
   const shadow=sun.current.shadow.camera,span=camera instanceof THREE.OrthographicCamera?size.height/camera.zoom:30,extent=Math.max(22,span*.83);if(shadow.right!==extent){shadow.left=shadow.bottom=-extent;shadow.right=shadow.top=extent;shadow.far=240;shadow.updateProjectionMatrix();}
  }
 });
 return <><ambientLight ref={ambient}/><hemisphereLight ref={hemisphere} args={['#f0f0db','#a9ad95',.8]}/><directionalLight ref={sun} castShadow shadow-mapSize={[2048,2048]} shadow-normalBias={.035} shadow-bias={-.0002} shadow-radius={3}/><Precipitation world={world} reducedMotion={reducedMotion} runtime={runtime}/>{world.elements.filter(e=>['fire','earthOven','shelter','kitchen','kilnHut','charcoalPit','saltHearth'].includes(e.kind)).slice(0,20).map(e=><FireLight key={e.id} element={e} world={world}/>)}</>;
}
function FireLight({element:e,world}:{element:World['elements'][number];world:World}){const light=useRef<THREE.PointLight>(null),bowl=useRef<THREE.MeshStandardMaterial>(null),home=e.kind==='shelter',point=home?e.access:e;useFrame(()=>{const night=solarLighting(environmentAt(world.environment,world.seed)).night;if(light.current)light.current.intensity=.05+night*(home?1.5:3.5);if(bowl.current)bowl.current.emissiveIntensity=night*1.5;});const position=new THREE.Vector3(point.x,groundHeight(point.x,point.z,world.seed)+(home?.2:.65),point.z).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);position.y+=.1;return <><pointLight ref={light} position={position} color="#ffc17b" distance={home?3.8:7} decay={2}/>{home&&<mesh position={position} scale={[.09,.035,.09]}><sphereGeometry args={[1,6,4]}/><meshStandardMaterial ref={bowl} color="#ad7550" emissive="#eeb15b" roughness={1}/></mesh>}</>;}
function Precipitation({world,reducedMotion,runtime}:{world:World;reducedMotion:boolean;runtime:VillageRuntime}){
 const rain=useRef<THREE.LineSegments>(null),{camera}=useThree(),count=1600;
 const particles=useMemo(()=>{const r=random(world.seed+291);return Array.from({length:count},()=>({x:(r()-.5)*45,z:(r()-.5)*45,y:r()*18,speed:.8+r()*.4}));},[world.seed]);
 const rainGeo=useMemo(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*6),3));return g;},[]);
 useEffect(()=>()=>rainGeo.dispose(),[rainGeo]);
 useFrame(()=>{const env=environmentAt(world.environment,world.seed);if(rain.current)rain.current.visible=!reducedMotion&&env.rain>0;if(reducedMotion||!env.rain)return;
  const center=camera.position.clone().sub(new THREE.Vector3(55,66,80)),attr=rainGeo.getAttribute('position'),time=runtime.animationTime,profile=precipitationProfile(env.rain);
  rainGeo.setDrawRange(0,Math.round(count*profile.density/1050)*2);
  particles.forEach((p,i)=>{const x=center.x+p.x+Math.sin(time*.25+i)*.1,z=center.z+p.z,y=((p.y-time*profile.speed/22*p.speed)%18+18)%18+.5;attr.setXYZ(i*2,x,y,z);attr.setXYZ(i*2+1,x-env.wind*.14,y-.12-profile.length*.018,z-.02);});attr.needsUpdate=true;
 });
 return <lineSegments ref={rain} geometry={rainGeo} frustumCulled={false}><lineBasicMaterial color="#cad9d9" transparent opacity={.38} depthWrite={false}/></lineSegments>;
}
