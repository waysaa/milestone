import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {readModelBytes} from './model-bytes.js';
import harborUrl from './harbor.glb.gz?url';
import {makeSea,makeSky} from './sea.js';
import {createVoyages} from './voyage.js';

const $=id=>document.getElementById(id);
const settings={
  afternoon:{sun:[-19,27,16],color:0xffe1b0,power:2.55,fill:1.22,sky:0x70afd5,haze:0xd3e3df,cloud:0xffeed9,shallow:0x47b29e,deep:0x075473,glint:1.25},
  gold:{sun:[8,9,-33],color:0xffc27c,power:2.75,fill:1.41,sky:0x77a2c3,haze:0xf4c799,cloud:0xffdcad,shallow:0x459c8c,deep:0x155572,glint:2.3},
  blue:{sun:[-29,10,-24],color:0xe6b49b,power:.66,fill:1.07,sky:0x3c5c87,haze:0xa49cb0,cloud:0xd7bbc5,shallow:0x38797c,deep:0x23445c,glint:.78}
};
const elements=[
  ['航海馆','铜绿穹顶和山墙罗盘是水手认港的标记。临水一侧留出石阶，从栈桥就能望见正门。',[1.4,4,-7.3],15],
  ['坡地民居','住宅沿三层石台地错落展开，陶瓦、蓝灰石板、木百叶和小阳台区分各户。',[-10,6,-11],24],
  ['港边拱廊','面海的商馆用连续石拱遮阳，上层栏廊可俯瞰靠岸船只。',[-16.8,4,-2.6],16],
  ['归航货船','双桅货船半收前帆，甲板上保留货桶和捆包；进入内湾后减速停泊。','Homeward',16],
  ['出海帆船','高桅分层挂帆，船首长斜桅挑起三角帆。离港后经过海岬，驶入外海。','Outbound',17],
  ['石岸栈桥','浅色石砌弧岸连接两座低木桥，桥桩、系缆柱与等船的人给出靠泊尺度。',[-8,1,3.2],20],
  ['海岬灯塔','石塔立在海岬尽头。铜顶下的灯室在蓝调时刻亮起，标出航道入口。',[12,3,-8],15],
  ['潮间浅滩','近岸水下的斑驳颜色和焦散随波纹起伏。离岸越远，水色越深，低角度下倒影越明显。',[4,0,1.2],17],
  ['庭院与居民','树荫下的石阶连接住宅和海岸。码头工人、等船的居民与甲板水手提供人的尺度。',[-8,3,-6.1],16]
];
function makeGlow(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const g=canvas.getContext('2d'),rad=g.createRadialGradient(32,32,0,32,32,32);
  rad.addColorStop(0,'rgba(255,241,177,1)');rad.addColorStop(.18,'rgba(255,200,107,.86)');rad.addColorStop(.5,'rgba(255,162,68,.21)');rad.addColorStop(1,'rgba(255,150,50,0)');
  g.fillStyle=rad;g.fillRect(0,0,64,64);
  return new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
}
async function start(){
  const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.12,600);
  scene.fog=new T.Fog(0xd3e3df,58,178);
  const sky=makeSky(),sea=makeSea();scene.add(sky,sea);
  const fill=new T.HemisphereLight(0xffefda,0x909b8f,1.55),sun=new T.DirectionalLight();
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-40,right:40,top:37,bottom:-37,near:1,far:133});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00019;sun.shadow.normalBias=.035;
  sun.target.position.set(-2,1,-5);scene.add(fill,sun,sun.target);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.enablePan=false;controls.enableZoom=false;
  controls.minPolarAngle=.29;controls.maxPolarAngle=1.48;
  const homeAt=new T.Vector3(2.4,3.55,-4.1),viewDir=new T.Vector3(4,11.8,40).normalize();
  let focused=null,model=null,distance=46,elapsed=0,paused=false,previous=null;
  const bounds=()=>T.MathUtils.clamp(1.72/camera.aspect,1,1.25);
  function reposition(at,dist,dir=viewDir){
    controls.target.copy(at);camera.position.copy(at).addScaledVector(dir,dist);controls.update();
  }
  function home(){
    focused=null;distance=46*bounds();if(camera.aspect<.8)reposition(new T.Vector3(-2.6,2.9,0),distance,new T.Vector3(18,17,36).normalize());
    else reposition(homeAt,distance);
    $('entry').textContent='';$('description').textContent='选择元素，在港湾中查看它的位置与设计。';
    document.querySelectorAll('#choices button').forEach(b=>b.removeAttribute('aria-current'));
  }
  function resize(){
    const w=innerWidth,h=innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=w/h<.8?54:36;camera.updateProjectionMatrix();
    if(!focused)home();
  }
  const lamp=new T.Sprite(makeGlow());
  lamp.position.set(12,5.59,-( -1.8+.093*12+1.35*Math.cos(16*.23)+.029*14**2+1.9));
  lamp.scale.setScalar(2.55);scene.add(lamp);
  const windows=new T.Group();
  const litGlass=new T.MeshBasicMaterial({color:0xffbd6a,transparent:true,opacity:.78});
  for(const [x,y,z] of [[-12.43,3.3,-2.59],[-5.18,5.4,-4.71],[-8.92,7.15,-11.51],[-18.45,5.9,-1.79]]){
    const pane=new T.Mesh(new T.PlaneGeometry(.61,.84),litGlass);
    pane.position.set(x,y,z);
    windows.add(pane);
  }
  for(const [x,y,z] of [[-.18,3.65,-5.05],[-14.8,4.08,-.64]]){
    const lantern=new T.Mesh(new T.OctahedronGeometry(.13),new T.MeshBasicMaterial({color:0xffcf77}));
    lantern.position.set(x,y,z);windows.add(lantern);
    const glow=new T.Sprite(lamp.material);glow.position.copy(lantern.position);glow.scale.setScalar(.94);windows.add(glow);
    const light=new T.PointLight(0xffb760,17,5,2);light.position.copy(lantern.position);windows.add(light);
  }
  scene.add(windows);
  function lighting(){
    const k=settings[$('light').value];
    sun.position.fromArray(k.sun).add(sun.target.position);sun.color.setHex(k.color);sun.intensity=k.power;
    fill.intensity=k.fill;fill.color.setHex($('light').value==='blue'?0xb4cfef:0xfff2df);
    scene.fog.color.setHex(k.haze);scene.background=scene.fog.color;
    const s=sky.material.uniforms,w=sea.material.uniforms;
    s.high.value.setHex(k.sky);s.low.value.setHex(k.haze);s.cloud.value.setHex(k.cloud);
    w.sunDirection.value.fromArray(k.sun).normalize();w.sunColor.value.setHex(k.color);
    w.shallow.value.setHex(k.shallow);w.deep.value.setHex(k.deep);w.glint.value=k.glint;
    lamp.visible=$('light').value==='blue';windows.visible=lamp.visible;
  }
  resize();lighting();
  const bytes=await readModelBytes(harborUrl);
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'');
  model=gltf.scene;
  model.traverse(o=>{if(o.isMesh){o.castShadow=o.name!=='Outer_coast';o.receiveShadow=true;}});
  scene.add(model);
  const voyages=createVoyages(scene,model);
  voyages.forEach(v=>v.update(0));
  const targetFor=(entry)=>{
    const coord=entry[2];
    return Array.isArray(coord)?new T.Vector3(...coord):model.getObjectByName(coord).position.clone().add(new T.Vector3(0,2.35,0));
  };
  function selectEntry(i){
    focused=elements[i];distance=focused[3]*Math.sqrt(bounds());
    reposition(targetFor(focused),distance);
    $('entry').textContent=focused[0];$('description').textContent=focused[1];
    [...$('choices').children].forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));
  }
  elements.forEach(([name],i)=>{
    const button=document.createElement('button');button.textContent=name;
    button.onclick=()=>selectEntry(i);$('choices').append(button);
  });
  $('description').textContent='选择元素，在港湾中查看它的位置与设计。';
  $('home').onclick=home;$('light').onchange=lighting;
  $('play').onclick=()=>{paused=!paused;$('play').textContent=paused?'继续':'暂停';$('play').setAttribute('aria-pressed',String(paused));};
  function zoom(step){
    distance=T.MathUtils.clamp(camera.position.distanceTo(controls.target)*step,7,110);
    const dir=camera.position.clone().sub(controls.target).normalize();
    reposition(controls.target,distance,dir);
  }
  $('near').onclick=()=>zoom(.82);$('far').onclick=()=>zoom(1/.82);
  addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{previous=null});
  renderer.setAnimationLoop(now=>{
    if(document.hidden)return;
    const dt=previous===null?0:Math.min((now-previous)/1000,.15);
    previous=now;if(!paused)elapsed+=dt;
    for(const voyage of voyages)voyage.update(elapsed);
    sea.material.uniforms.time.value=elapsed;
    if(focused&&typeof focused[2]==='string'){
      const delta=targetFor(focused).sub(controls.target);
      camera.position.add(delta);controls.target.add(delta);
    }
    controls.update();renderer.render(scene,camera);
    if(!$('status').hidden)$('status').hidden=true;
  });
}
start().catch(e=>{console.error(e);$('status').textContent='港湾未能打开：'+e.message;});
