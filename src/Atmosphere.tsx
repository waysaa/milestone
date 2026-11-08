import {useProductActive} from './productActivity';
import {solarLighting} from './solarLighting';
import type {VillageRuntime} from './villageRuntime';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {CloudSun,Pause,Play,SunHorizon} from '@phosphor-icons/react';
import {advanceEnvironment,environmentAt,environmentSpeed,TIME_SPEEDS,setHour,setSeason,SEASONS,WEATHER,WEATHER_NAMES,type EnvironmentState,type Weather} from './environment';
import {visualUniforms} from './art';
import {random} from './random';
import type {World} from './world';
import {groundHeight} from './terrain';
export function EnvironmentPanel({state,seed,onSave,clock='panel'}:{state:EnvironmentState;seed:number;onSave:()=>void;clock?:'panel'|'runtime'}){
 const productActive=useProductActive();
 const[open,setOpen]=useState(false),[,refresh]=useState(0),snapshot=environmentAt(state,seed);
 useEffect(()=>{let previous=performance.now(),lastSave=previous;const timer=setInterval(()=>{const now=performance.now();if(clock==='panel')advanceEnvironment(state,(now-previous)/1000,productActive&&!document.hidden);previous=now;if(productActive&&!document.hidden)refresh(n=>n+1);if(now-lastSave>30000){onSave();lastSave=now;}},500);
 const visibility=()=>{previous=performance.now();onSave();};document.addEventListener('visibilitychange',visibility);addEventListener('pagehide',visibility);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visibility);removeEventListener('pagehide',visibility);onSave();};},[state,seed,onSave,clock,productActive]);
 const change=(fn:()=>void)=>{fn();refresh(n=>n+1);onSave();},hour=Math.floor(snapshot.hour),minutes=Math.floor((snapshot.hour-hour)*60/10)*10;
 return <div className="environment-control"><div className="time-controls"><button className="environment-toggle" aria-label="环境与时光" aria-expanded={open} onClick={()=>setOpen(!open)}><CloudSun size={17}/><span>{SEASONS[snapshot.season]} · {WEATHER_NAMES[snapshot.weather]}</span><small>{String(hour).padStart(2,'0')}:{String(minutes).padStart(2,'0')}</small>{!state.running&&<Pause size={12}/>}</button><label className="time-speed-control"><span>流速</span><select aria-label="时间流逝速度" value={environmentSpeed(state)} onChange={e=>change(()=>{state.speed=Number(e.target.value);})}>{TIME_SPEEDS.map(speed=><option key={speed} value={speed}>{speed}×</option>)}</select></label></div>{open&&<section className="environment-panel" aria-label="环境设置"><div className="environment-heading"><SunHorizon size={18}/><div><strong>原野的时光</strong><span>第 {snapshot.year} 年 · {SEASONS[snapshot.season]}季第 {snapshot.dayInSeason} 天</span></div></div><label>一天的时刻<select aria-label="一天的时刻" value={snapshot.hour<5||snapshot.hour>=20?22:snapshot.hour<8?6:snapshot.hour<16?10:18} onChange={e=>change(()=>setHour(state,Number(e.target.value)))}><option value={6}>清晨 · 06:00</option><option value={10}>白昼 · 10:00</option><option value={18}>黄昏 · 18:00</option><option value={22}>夜晚 · 22:00</option></select></label><label>四季<select aria-label="四季" value={snapshot.season} onChange={e=>change(()=>setSeason(state,Number(e.target.value)))}>{SEASONS.map((s,i)=><option key={s} value={i}>{s}季</option>)}</select></label><label>天气<select aria-label="天气" value={state.weatherOverride==='mist'?'cloudy':state.weatherOverride??'auto'} onChange={e=>change(()=>{state.weatherOverride=e.target.value==='auto'?null:e.target.value as Weather;state.running=false;})}><option value="auto">随季节变化</option>{WEATHER.map(w=><option key={w} value={w} disabled={w==='snow'&&snapshot.season!==3}>{WEATHER_NAMES[w]}</option>)}</select></label><button className="time-run" onClick={()=>change(()=>{state.running=!state.running;if(state.running)state.weatherOverride=null;})}>{state.running?<Pause size={15}/>:<Play size={15}/>}<span>{state.running?'暂停时光':'恢复自动流转'}</span></button><p>1× 时 20 分钟一天 · 7 天一季<br/>离开画面时，时光会在这里等你。</p></section>}</div>;
}
export function Environment({world,reducedMotion,runtime}:{world:World;reducedMotion:boolean;runtime:VillageRuntime}){
 const {scene,camera,size,invalidate}=useThree(),sun=useRef<THREE.DirectionalLight>(null),ambient=useRef<THREE.AmbientLight>(null),hemisphere=useRef<THREE.HemisphereLight>(null);
 const color=useMemo(()=>new THREE.Color(),[]),target=useMemo(()=>new THREE.Vector3(),[]);
 useEffect(()=>{scene.fog=null;const timer=setInterval(()=>{if(reducedMotion&&!document.hidden)invalidate();},1000);return()=>{scene.fog=null;clearInterval(timer);};},[scene,reducedMotion,invalidate]);
 useFrame(({clock})=>{
  const s=environmentAt(world.environment,world.seed),solar=solarLighting(s),day=s.daylight,twilight=solar.warmth,cloud=solar.cloud;
  color.set('#596e87').lerp(new THREE.Color('#cbd5bb'),Math.sqrt(day)).lerp(new THREE.Color('#e1bc9e'),twilight*.6).lerp(new THREE.Color('#aabbbb'),cloud*.5);
  scene.background=color;
  visualUniforms.season.value=s.seasonMix;visualUniforms.snow.value=s.season===3?.52+s.snow*.24:0;visualUniforms.wet.value=s.rain;visualUniforms.wind.value=reducedMotion?0:s.wind;visualUniforms.time.value=runtime.simulation.time;
  if(ambient.current){ambient.current.intensity=.38+day*.35+twilight*.24;ambient.current.color.set('#8da9d4').lerp(new THREE.Color('#f2ecd8'),day).lerp(new THREE.Color('#e8c29d'),twilight);}
  if(hemisphere.current){hemisphere.current.intensity=.56+day*.2+twilight*.14;hemisphere.current.color.set('#8fa8d1').lerp(new THREE.Color('#e5eadb'),day).lerp(new THREE.Color('#e3c5a2'),twilight*.7);hemisphere.current.groundColor.set('#7184aa').lerp(new THREE.Color('#a9ad95'),Math.max(day,twilight*.65));}
  if(sun.current){target.copy(camera.position).sub(new THREE.Vector3(55,66,80));const direction=new THREE.Vector3(solar.world.x*72,Math.max(1.2,solar.world.y*72),solar.world.z*72).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);sun.current.position.copy(target).add(direction);sun.current.target.position.copy(target);sun.current.target.updateMatrixWorld();sun.current.intensity=solar.direct*(.55+day*.9);sun.current.color.set('#fff2d6').lerp(new THREE.Color('#ffc28b'),solar.warmth);
   const shadow=sun.current.shadow.camera,span=camera instanceof THREE.OrthographicCamera?size.height/camera.zoom:30,extent=Math.max(22,span*.83);if(shadow.right!==extent){shadow.left=shadow.bottom=-extent;shadow.right=shadow.top=extent;shadow.far=240;shadow.updateProjectionMatrix();}
  }
 });
 return <><ambientLight ref={ambient}/><hemisphereLight ref={hemisphere} args={['#f0f0db','#a9ad95',.8]}/><directionalLight ref={sun} castShadow shadow-mapSize={[2048,2048]} shadow-normalBias={.035} shadow-bias={-.0002} shadow-radius={3}/><Precipitation world={world} reducedMotion={reducedMotion} runtime={runtime}/>{world.elements.filter(e=>['fire','earthOven','shelter','kitchen','kilnHut','charcoalPit','saltHearth'].includes(e.kind)).slice(0,20).map(e=><FireLight key={e.id} element={e} world={world}/>)}</>;
}
function FireLight({element:e,world}:{element:World['elements'][number];world:World}){const light=useRef<THREE.PointLight>(null),bowl=useRef<THREE.MeshStandardMaterial>(null),home=e.kind==='shelter',point=home?e.access:e;useFrame(()=>{const night=solarLighting(environmentAt(world.environment,world.seed)).night;if(light.current)light.current.intensity=.05+night*(home?1.5:3.5);if(bowl.current)bowl.current.emissiveIntensity=night*1.5;});const position=new THREE.Vector3(point.x,groundHeight(point.x,point.z,world.seed)+(home?.2:.65),point.z).applyAxisAngle(new THREE.Vector3(0,1,0),-.16);position.y+=.1;return <><pointLight ref={light} position={position} color="#ffc17b" distance={home?3.8:7} decay={2}/>{home&&<mesh position={position} scale={[.09,.035,.09]}><sphereGeometry args={[1,6,4]}/><meshStandardMaterial ref={bowl} color="#ad7550" emissive="#eeb15b" roughness={1}/></mesh>}</>;}
function Precipitation({world,reducedMotion,runtime}:{world:World;reducedMotion:boolean;runtime:VillageRuntime}){
 const rain=useRef<THREE.LineSegments>(null),snow=useRef<THREE.Points>(null),{camera}=useThree(),count=650;
 const particles=useMemo(()=>{const r=random(world.seed+291),points=Array.from({length:count},()=>({x:(r()-.5)*45,z:(r()-.5)*45,y:r()*18,speed:.8+r()*.4}));return points;},[world.seed]);
 const rainGeo=useMemo(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*6),3));return g;},[]),snowGeo=useMemo(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*3),3));return g;},[]);
 useEffect(()=>()=>{rainGeo.dispose();snowGeo.dispose();},[rainGeo,snowGeo]);
 useFrame(({clock})=>{const env=environmentAt(world.environment,world.seed),center=camera.position.clone().sub(new THREE.Vector3(55,66,80));if(rain.current)rain.current.visible=!reducedMotion&&env.rain>0;if(snow.current)snow.current.visible=!reducedMotion&&env.snow>0;if(reducedMotion||(!env.rain&&!env.snow))return;
  const attr=(env.snow?snowGeo:rainGeo).getAttribute('position'),time=runtime.simulation.time;
  particles.forEach((p,i)=>{const x=center.x+p.x+Math.sin(time*.25+i)* (env.snow?.6:.1),z=center.z+p.z,y=((p.y-time*(env.snow?.6:10)*p.speed)%18+18)%18+.5;if(env.snow)attr.setXYZ(i,x,y,z);else{attr.setXYZ(i*2,x,y,z);attr.setXYZ(i*2+1,x-.05,y-.3,z-.02);}});attr.needsUpdate=true;
 });
 return <><lineSegments ref={rain} geometry={rainGeo} frustumCulled={false}><lineBasicMaterial color="#cad9d9" transparent opacity={.38} depthWrite={false}/></lineSegments><points ref={snow} geometry={snowGeo} frustumCulled={false}><pointsMaterial color="#f6f7ee" size={.055} transparent opacity={.8} depthWrite={false}/></points></>;
}
