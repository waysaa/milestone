import {dressRoof,winterPaint,setWinter} from '../../creek-hamlet/source/winter-surface.js';
import {rainField,snowField} from '../../creek-hamlet/source/rain-field.js';
import {rainIntensity,snowIntensity} from '../../creek-hamlet/source/calendar.js';
import {seasonTransition} from '../../creek-hamlet/source/season-transition.js';
import * as T from 'three';
import {readClock as read,saveClock as save,clockCalendar as portCalendar,clockLabel} from '../../creek-hamlet/source/simulation-clock.js';
export {jumpTo,clockCalendar as portCalendar} from '../../creek-hamlet/source/simulation-clock.js';
const storage=null;
export const readClock=initial=>read(storage,initial);
export const saveClock=state=>save(storage,state);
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
export function portClimate({world,model,sky,sea,scene,sun,fill,direction,items,insects}){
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
  const tidal=model.getObjectByName('Tidal_foreground');
  tidal.material.onBeforeCompile=greenMat.onBeforeCompile;
  for(const name of ['Mainland','Tidal_foreground']){
    const mesh=model.getObjectByName(name);mesh.material=winterPaint(mesh.material,'land','smoothstep(.3,1.35,snowPosition.y)');
    if(name==='Mainland')mesh.material.shadowSide=T.FrontSide;
  }
  const roofedFittings=['watchPost','chainstore','timberHall','clothLoft','victualVault','customs','provisioning'];
  for(const r of items)if(r.plan||r.portStyle||['building','home'].includes(r.constructionKind)||roofedFittings.includes(r.dockModel)||r.id===185){
    dressRoof(model.getObjectByName('port_'+String(r.id).padStart(3,'0')));
  }
  const rain=rainField(world,-1),snow=snowField(world,-1);
  const buildings=items.filter(r=>r.plan);
  const lamps=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xffc16a,transparent:true,depthWrite:false}),buildings.length);
  const dummy=new T.Object3D();
  buildings.forEach((r,i)=>{
    const obj=model.getObjectByName('port_'+String(r.id).padStart(3,'0'));
    const beacon=r.plan==='beacon',box=obj.geometry.boundingBox;
    dummy.position.set(0,beacon?15.72:1.62,beacon?0:Math.min(box.max.z,2.12)+.14);
    dummy.position.applyMatrix4(obj.matrixWorld);dummy.scale.setScalar(beacon?.39:.105);dummy.updateMatrix();lamps.setMatrixAt(i,dummy.matrix);
  });world.add(lamps);
  const tint=new T.Color(),gray=new T.Color(0x8b9ba6),nightGray=new T.Color(0x47536a),temp=new T.Color();
  const seasons=seasonTransition();
  const lighting=(state,studio)=>{
    const info=seasons.sample(portCalendar(state),!studio),{hour,season,weather}=info;
    lighting.season=season;
    setWinter(studio?-1:season);
    const right=keyframes.findIndex(k=>k[0]>hour),a=keyframes[right-1],b=keyframes[right];
    const mix=(hour-a[0])/(b[0]-a[0]),cloud=[0,.32,.55,.78,.76,.42,.72][weather];
    const night=1-T.MathUtils.smoothstep(Math.sin((hour-6)*Math.PI/12),-.45,.20);
    temp.copy(gray).lerp(nightGray,night);
    const paint=(dest,i)=>dest.copy(a[i]).lerp(b[i],mix).lerp(temp,cloud);
    direction.set(-Math.cos((hour-6)*Math.PI/12),.18+.91*Math.max(0,Math.sin((hour-6)*Math.PI/12)),.49).normalize();
    const s=sky.material.uniforms,w=sea.material.uniforms;
    paint(s.high.value,1);paint(s.low.value,2);s.cloud.value.copy(s.low.value).lerp(tint.setHex(0xffebca),.45*(1-cloud)*(1-night));
    w.wet.value=rainIntensity(weather);
    paint(w.deep.value,3);paint(w.shallow.value,4);paint(sun.color,5);
    w.sunDirection.value.copy(direction);w.sunColor.value.copy(sun.color);w.glint.value=1.2*(1-cloud);
    lighting.foggy=weather===4;
    scene.fog.color.copy(s.low.value);scene.background.copy(s.low.value);scene.fog.near=weather===4?9:118;scene.fog.far=weather===4?126:396-cloud*159;
    sun.intensity=T.MathUtils.lerp(a[6],b[6],mix)*(1-.84*cloud);
    fill.intensity=T.MathUtils.lerp(a[7],b[7],mix);fill.color.setHex(0xfff3df).lerp(temp,.67*night+.20*cloud);
    spring.value=season===0?1:0;autumn.value=season===2?1:season===3?.35:0;
    lamps.material.opacity=T.MathUtils.smoothstep(night,.15,.45);lamps.visible=lamps.material.opacity>0;
    const snowfall=studio?0:snowIntensity(weather);
    rain(state.time,studio?0:w.wet.value);snow(state.time,snowfall);insects(state.time,hour,studio?1:Math.max(w.wet.value,snowfall));
    if(studio){scene.background.setHex(0xe4ded0);sun.intensity=2.2;sun.color.setHex(0xffe7c5);fill.intensity=1.65;fill.color.setHex(0xfff3df);direction.set(-.45,.75,.52).normalize();}
    return clockLabel(info);
  };
  lighting.previewSeason=seasons.previewSeason;
  lighting.cancelSeasonPreview=seasons.cancelPreview;
  const lampMatrices=lamps.instanceMatrix.array.slice();
  lighting.setBuildings=visible=>{
    let n=0;buildings.forEach((r,i)=>{
      if(visible.has(r.id))lamps.instanceMatrix.array.set(lampMatrices.subarray(i*16,i*16+16),n++*16);
    });
    lamps.count=n;lamps.instanceMatrix.needsUpdate=true;
  };
  return lighting;
}
