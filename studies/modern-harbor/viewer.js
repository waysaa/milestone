import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CityMeshes,vec} from './mesh.js';
import {materials} from './materials.js';
import {coast,sea,promenadeWheel} from './bay.js';
import {neighborhoods,industry} from './districts.js';
import {infrastructure,traffic} from './transit.js';
import landmarks from './waterfront.glb?url';

const $=id=>document.getElementById(id);
const presets={
  overview:{at:[15,1,3],offset:[78,258,258]},
  center:{at:[-81,35,32],offset:[73,66,119]},
  homes:{at:[33,5,24],offset:[-22,62,67]},
  port:{at:[228,3,-74],offset:[44,42,58]},
  transit:{at:[158,4,-59],offset:[19,31,60]}
};
function sky(scene){
  const uniform={dusk:{value:0}};
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:uniform,vertexShader:`varying vec3 dir;void main(){dir=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  varying vec3 dir; uniform float dusk;
  void main(){vec3 n=normalize(dir);float h=smoothstep(-.07,.47,n.y);
  vec3 col=mix(mix(vec3(.50,.75,.88),vec3(.085,.36,.65),h),mix(vec3(.65,.47,.40),vec3(.081,.15,.32),h),dusk);
  float sun=pow(max(0.,dot(n,normalize(vec3(-.65,.25,.43)))),18.);
  col+=vec3(.18,.13,.061)*sun;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
  const mesh=new T.Mesh(new T.SphereGeometry(3200,30,18),mat);scene.add(mesh);return uniform;
}
function environment(renderer){
  // An offscreen sky gradient and bright horizontal strips give glass its coastal reflections.
  const c=document.createElement('canvas');c.width=384;c.height=192;const g=c.getContext('2d');
  const v=g.createLinearGradient(0,0,0,192);for(const [a,b] of [[0,'#94bcd4'],[.40,'#cce5ef'],[.52,'#e9ece0'],[.55,'#78959a'],[.78,'#a4aba0'],[1,'#6a8276']])v.addColorStop(a,b);
  g.fillStyle=v;g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff3d5';g.fillRect(62,44,59,41);
  const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;
  const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(t);pmrem.dispose();t.dispose();return target.texture;
}
async function start(){
  const canvas=$('city'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=T.NeutralToneMapping;
  const scene=new T.Scene();scene.environment=environment(renderer);scene.fog=new T.FogExp2('#bed4d3',.00132);
  const camera=new T.PerspectiveCamera(37,1,.6,4800),controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.12;controls.enableZoom=false;
  controls.minPolarAngle=.13;controls.maxPolarAngle=Math.PI*.465;controls.screenSpacePanning=false;
  const light=new T.HemisphereLight('#e2f4ff','#909575',1.5);scene.add(light);
  const sun=new T.DirectionalLight('#ffedce',2.3);sun.target.position.set(22,0,-20);scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-290,right:290,top:200,bottom:-200,near:5,far:1100});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.095;sun.shadow.bias=-.00016;
  const skyUniform=sky(scene),mesh=new CityMeshes(),mats=materials();
  coast(mesh);neighborhoods(mesh,mats);industry(mesh,mats);infrastructure(mesh);const turnWheel=promenadeWheel(mesh,scene);mesh.finish(scene);
  const water=sea(scene),move=traffic(scene);
  const {scene:icons}=await new GLTFLoader().loadAsync(landmarks);
  icons.traverse(obj=>{if(!obj.isMesh)return;
    if(obj.material.name==='Tidal glazing')obj.material=mats.glass[0].clone();
    obj.material.side=T.DoubleSide;obj.castShadow=obj.receiveShadow=true;
    if(obj.material.map && !mats.lights.includes(obj.material))mats.lights.push(obj.material);
  });scene.add(icons);
  function lighting(){
    const dusk=$('light').value==='dusk';document.body.dataset.light=dusk?'dusk':'day';
    skyUniform.dusk.value=water.night.value=dusk?1:0;
    sun.position.set(dusk?-274:-130,dusk?83:266,dusk?70:142);sun.intensity=dusk?.91:2.02;
    sun.color.set(dusk?'#ffbe89':'#fff0db');light.intensity=dusk?.85:1.38;light.color.set(dusk?'#acc8fc':'#ecf8ff');
    scene.fog.color.set(dusk?'#a899a2':'#c2d7d6');scene.environmentIntensity=dusk?.24:.36;scene.fog.density=dusk?.00118:.00033;renderer.toneMappingExposure=dusk?.91:1.04;
    mats.lights.forEach(mat=>mat.emissiveIntensity=dusk?.80:0);renderer.shadowMap.needsUpdate=true;
  }
  let goal=null,paused=false,elapsed=0,prev=0;
  function place(key,instant=false){
    const p=presets[key],at=vec(...p.at),eye=vec(...p.offset);
    const aspect=canvas.clientWidth/canvas.clientHeight;
    eye.multiplyScalar(key==='overview'?Math.max(1,1.46/aspect):Math.max(1,Math.min(1.8,.92/aspect)));
    eye.add(at);goal={at,eye};
    if(instant){controls.target.copy(at);camera.position.copy(eye);goal=null;}
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===key)));
  }
  function resize(){camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);}
  function zoom(factor){goal=null;const delta=camera.position.clone().sub(controls.target);delta.setLength(T.MathUtils.clamp(delta.length()*factor,24,Math.max(760,590/camera.aspect)));camera.position.copy(controls.target).add(delta);controls.update();}
  controls.addEventListener('start',()=>{goal=null;});
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>place(b.dataset.view)));
  $('plus').onclick=()=>zoom(.78);$('minus').onclick=()=>zoom(1/.78);
  $('pause').onclick=()=>{paused=!paused;const btn=$('pause');btn.textContent=paused?'▷':'Ⅱ';btn.title=paused?'继续交通':'暂停交通';btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-pressed',String(paused));};
  $('light').onchange=lighting;
  $('era').onchange=e=>{if(e.target.value!=='modern'){const root=location.pathname.includes('/modern-harbor/')?'../creek-hamlet/index.html':'../index.html';location.href=root+'?era='+e.target.value;}};
  try{localStorage.setItem('milestone.townReview.era','modern');}catch{}
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{prev=0;});
  const query=new URLSearchParams(location.search);if(query.get('light')==='dusk')$('light').value='dusk';
  const requested=query.get('view');resize();place(Object.hasOwn(presets,requested)?requested:'overview',true);lighting();
  function frame(now){
    const dt=prev?Math.min(.15,(now-prev)/1000):0;prev=now;
    if(!paused)elapsed+=dt;
    if(goal){const t=1-Math.exp(-dt*6.1);camera.position.lerp(goal.eye,t);controls.target.lerp(goal.at,t);
      if(camera.position.distanceToSquared(goal.eye)<.001)goal=null;
    }
    controls.update();move(elapsed);turnWheel(elapsed);water.time.value=elapsed;renderer.render(scene,camera);
    if(!$('status').hidden)$('status').hidden=true;
  }
  renderer.setAnimationLoop(frame);
}
start().catch(e=>{console.error(e);$('status').textContent='场景载入失败。请使用支持 WebGL 2 的浏览器并刷新。';});
