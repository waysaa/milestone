import * as T from 'three';
import {calendar,seasons,weathers} from '../../creek-hamlet/source/calendar.js';

const storage='milestone.sailingPort.clock.v1';
export function readClock(){
  const state={time:0,env:0,offset:0,dragMode:'rotate',season:'auto',weather:'auto',speed:'2',climateSpeed:'5',paused:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false};
  try{
    const saved=JSON.parse(localStorage.getItem(storage)||'{}');
    for(const key of ['time','env','offset'])if(Number.isFinite(saved[key])&&saved[key]>=0)state[key]=saved[key];
    for(const [key,values] of Object.entries({dragMode:['rotate','pan'],season:['auto','0','1','2','3'],weather:['auto','0','1','2','3'],speed:['1','2','5'],climateSpeed:['1','5','10']}))if(values.includes(saved[key]))state[key]=saved[key];
    if(typeof saved.paused==='boolean')state.paused=saved.paused;
  }catch{}
  return state;
}
export function saveClock(state){try{localStorage.setItem(storage,JSON.stringify(state));}catch{}}
export function jumpTo(state,hour){state.offset=T.MathUtils.euclideanModulo(hour-10.3-state.env*24/700,24);}
export function portCalendar(state){
  const info=calendar(state.env,state,10.3+state.offset);
  const starting=(10.3+state.offset)%24;
  info.day=Math.floor((starting+state.env*24/700)/24)+1;
  return info;
}
const keyframes=[
  [0,0x35466b,0x535e78,0x314762,0x334e62,0xa7b8de,.28,.74],
  [5,0x606b91,0x9394aa,0x405e79,0x567975,0xd2b2aa,.46,.91],
  [6,0x96acbf,0xf0c79d,0x37687e,0x729c8a,0xffb55c,2.30,1.48],
  [8,0x84b8d3,0xe5e0c5,0x276c83,0x5fa991,0xffdcaa,2.45,1.64],
  [13,0x7fbbd9,0xd9e6dd,0x146884,0x55af9d,0xffe3b4,2.55,1.72],
  [17,0x91b5cc,0xe9d8b1,0x226a7e,0x69aa94,0xffcf8a,2.45,1.60],
  [18,0x91a9c0,0xedc29c,0x345f79,0x789e87,0xffb265,2.35,1.48],
  [19.5,0x536991,0x9b97ae,0x314e70,0x4d787b,0xe7b4aa,.80,1.05],
  [21,0x35466b,0x535e78,0x314762,0x334e62,0xa7b8de,.28,.74],
  [24,0x35466b,0x535e78,0x314762,0x334e62,0xa7b8de,.28,.74]
].map(([h,...v])=>[h,...v.map((n,i)=>i<5?new T.Color(n):n)]);
export function portClimate({world,model,sky,sea,scene,sun,fill,direction,items}){
  const spring={value:1},autumn={value:0},greenMat=model.getObjectByName('Mainland').material.clone();
  greenMat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{portSpring:spring,portAutumn:autumn});
    s.vertexShader='uniform float portSpring,portAutumn;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      float leaves=smoothstep(.9,1.05,color.g/max(color.r,.001))*smoothstep(1.17,1.55,color.g/max(color.b,.001));
      float v=dot(color.rgb,vec3(.24,.63,.13));
      vec3 warm=vec3(v*(1.72+.2*sin(position.x)),v*.83,v*.32);
      vColor.rgb=mix(vColor.rgb,mix(vColor.rgb*vec3(.91,1.10,.90),warm,portAutumn),leaves);
      vColor.rgb+=leaves*portSpring*vec3(.018,.028,.008);`);
  };
  for(const o of model.children)if(/^(Mainland|Inland_|quay_|Shore|port_17[3-6]|port_18[1-4])/.test(o.name))o.material=greenMat;
  const dropCount=6500,coords=new Float32Array(dropCount*6),tips=new Float32Array(dropCount*2);
  let seed=4839;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<dropCount;i++){
    const x=random()*2-1,z=random()*2-1,y=random()*29;
    coords.set([x,y,z,x,y,z],i*6);tips[i*2+1]=1;
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(coords,3));g.setAttribute('tip',new T.BufferAttribute(tips,1));
  const rainMat=new T.ShaderMaterial({uniforms:{clock:{value:0},base:{value:new T.Vector3()},span:{value:45}},transparent:true,depthWrite:false,
    vertexShader:`uniform float clock,span;uniform vec3 base;attribute float tip;
    void main(){float h=mod(position.y-clock*10.,29.);vec3 p=vec3(position.x*span+h*.11,h,position.z*span)+base+tip*vec3(.05,.48,-.025);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:'void main(){gl_FragColor=vec4(.70,.77,.84,.34);}'});
  const rain=new T.LineSegments(g,rainMat);rain.frustumCulled=false;world.add(rain);
  const lamps=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xffc16a}),60);
  const dummy=new T.Object3D();
  items.filter(r=>r.plan).forEach((r,i)=>{
    const obj=model.getObjectByName('port_'+String(r.id).padStart(3,'0'));
    const beacon=r.plan==='beacon',box=obj.geometry.boundingBox;
    dummy.position.set(0,beacon?15.72:1.62,beacon?0:Math.min(box.max.z,2.12)+.14);
    dummy.position.applyMatrix4(obj.matrixWorld);dummy.scale.setScalar(beacon?.39:.105);dummy.updateMatrix();lamps.setMatrixAt(i,dummy.matrix);
  });world.add(lamps);
  const tint=new T.Color(),gray=new T.Color(0x8b9ba6),nightGray=new T.Color(0x47536a),temp=new T.Color();
  return (state,target,studio,camera)=>{
    const {hour,season,weather,day}=portCalendar(state);
    const min=Math.floor(hour*60);
    const clock='第 '+day+' 天 · '+seasons[season]+' · '+weathers[weather]+' · '+String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
    const out=document.getElementById('clock');if(out.textContent!==clock)out.textContent=clock;
    const right=keyframes.findIndex(k=>k[0]>hour),a=keyframes[right-1],b=keyframes[right];
    const mix=T.MathUtils.smoothstep(hour,a[0],b[0]),cloud=[0,.32,.55,.78][weather];
    const night=1-T.MathUtils.smoothstep(Math.sin((hour-6)*Math.PI/12),-.45,.20);
    temp.copy(gray).lerp(nightGray,night);
    const paint=(dest,i)=>dest.copy(a[i]).lerp(b[i],mix).lerp(temp,cloud);
    direction.set(-Math.cos((hour-6)*Math.PI/12),.18+.91*Math.max(0,Math.sin((hour-6)*Math.PI/12)),.49).normalize();
    const s=sky.material.uniforms,w=sea.material.uniforms;
    paint(s.high.value,1);paint(s.low.value,2);s.cloud.value.copy(s.low.value).lerp(tint.setHex(0xffebca),.45*(1-cloud)*(1-night));
    paint(w.deep.value,3);paint(w.shallow.value,4);paint(sun.color,5);
    w.sunDirection.value.copy(direction);w.sunColor.value.copy(sun.color);w.glint.value=1.2*(1-cloud);
    scene.fog.color.copy(s.low.value);scene.background.copy(s.low.value);scene.fog.far=396-cloud*159;
    sun.intensity=T.MathUtils.lerp(a[6],b[6],mix)*(1-.84*cloud);
    fill.intensity=T.MathUtils.lerp(a[7],b[7],mix);fill.color.setHex(0xfff3df).lerp(temp,.67*night+.20*cloud);
    spring.value=season===0?1:0;autumn.value=season>=2?1:0;lamps.visible=night>.3;
    rain.visible=weather>=2;
    const span=T.MathUtils.clamp(camera.position.distanceTo(target)*Math.max(1,camera.aspect*.76),10,190);
    rainMat.uniforms.span.value=span;
    g.setDrawRange(0,2*Math.ceil(dropCount*(weather===3?1:.31)*Math.min(1,span/92)));rainMat.uniforms.clock.value=state.time;
    rainMat.uniforms.base.value.set(target.x,Math.max(-.5,target.y-2.4),target.z);
    if(studio){scene.background.setHex(0xe4ded0);sun.intensity=2.2;sun.color.setHex(0xffe7c5);fill.intensity=1.65;fill.color.setHex(0xfff3df);direction.set(-.45,.75,.52).normalize();}
  };
}
