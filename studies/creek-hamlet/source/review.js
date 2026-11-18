import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

import {populate} from './residents.js';
import {atmosphere,seasons,weathers} from './atmosphere.js';

const $=id=>document.getElementById(id), catalog=window.hamletCatalog;
const views={
  village:{name:'全村',target:[-.28,.80,-.15],dir:[-7.5,20.5,25],span:91,ratio:2600/1700},
  'old-village':{name:'溪湾村心',target:[-.28,.80,-.15],dir:[-7.5,20.5,25],span:42,ratio:1500/960},
  market:{name:'南岸市集',target:[0,.72,15.85],dir:[-2.1,9.6,12],span:29.5,ratio:1500/960},
  council:{name:'北坡议事区',target:[-1.27,.70,-18.3],dir:[-3.4,10.3,12],span:28,ratio:1500/960},
  craft:{name:'东部工坊',target:[24.87,.65,-6.31],dir:[1.3,10.2,13],span:20,ratio:1500/960},
  pasture:{name:'牧场',target:[-24.35,.52,13.18],dir:[-4.8,8.7,12],span:15,ratio:1500/960},
  woods:{name:'山麓林地',target:[25.97,.58,-17.44],dir:[-5.,9.,11],span:18,ratio:1500/960},
  fishery:{name:'西岸渔场',target:[-12.95,.72,-.16],dir:[-4.2,8.6,13],span:12.5,ratio:1500/960},
  'dye-yard':{name:'东岸染织院',target:[12.30,.82,-3.68],dir:[3.4,9.1,14],span:12.8,ratio:1500/960},
  terraces:{name:'南岸田垄',target:[3.92,.40,7.20],dir:[-4.3,10.9,14],span:19.4,ratio:1500/960},
  gathering:{name:'林间议事地',target:[-.97,.65,-9.58],dir:[-2.4,11.4,5.1],span:9.8,ratio:1500/960},
  workshops:{name:'工坊与居所',target:[-3.08,1.04,-2],dir:[-2.5,5.95,12],span:15.3,ratio:1500/960},
  waterfront:{name:'桥头与码头',target:[1.28,.35,3.27],dir:[-5.9,7.5,14],span:13,ratio:1500/960},
  'kiln-yard':{name:'泥窑院',target:[5.9,1.02,-2.8],dir:[4.1,5.9,12],span:10.6,ratio:1500/960}
};
let tab='village', current='village', id=catalog[0].id, orbit=true, session, loadPromise, token=0, animation=0, focusPoint=false;
const storageKey='milestone.ancientHamlet.complete.v1';
const settings={season:'auto',weather:'auto',speed:'2',climateSpeed:'5',paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
let lifeTime=0,envTime=0,lastFrame=null,dirty=true,inView=true;
try{
  const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
  for(const [k,values] of Object.entries({season:['auto','0','1','2','3'],weather:['auto','0','1','2','3'],speed:['1','2','5'],climateSpeed:['1','5','10']}))if(values.includes(saved[k]))settings[k]=saved[k];
  if(typeof saved.paused==='boolean')settings.paused=saved.paused;
  if(Number.isFinite(saved.lifeTime)&&saved.lifeTime>=0)lifeTime=saved.lifeTime;
  if(Number.isFinite(saved.envTime)&&saved.envTime>=0)envTime=saved.envTime;
}catch{}
function save(){try{localStorage.setItem(storageKey,JSON.stringify({...settings,lifeTime,envTime}));}catch{}}
function live(){return orbit&&tab==='village'&&session?.weather&&session.world.visible;}
function applyWorld(dt,instant=false){
  if(!live())return;
  const lifeDelta=dt*Number(settings.speed);
  lifeTime+=lifeDelta;envTime+=dt*Number(settings.climateSpeed);
  session.life.tick(lifeTime,lifeDelta,session.weather.wet);
  trackActor();
  const info=session.weather.apply(lifeTime,envTime,settings,dt,instant);
  session.sunDirection.copy(session.sun.position);
  const label=seasons[info.season]+' · '+weathers[info.weather]+' · '+String(Math.floor(info.minute/60)).padStart(2,'0')+'∶'+String(info.minute%60).padStart(2,'0');
  if($('clock').textContent!==label)$('clock').textContent=label;
}
const followPoint=new THREE.Vector3(),lastPoint=new THREE.Vector3();
let subject=null,occlusionClock=0;
const blockers=[],faded=new Map(),ghosts=new Map(),ray=new THREE.Raycaster(),rayDir=new THREE.Vector3(),rayPoint=new THREE.Vector3();
function obstructed(target,direction,height){
  rayPoint.copy(target);rayPoint.y+=height;rayDir.copy(direction).normalize();ray.set(rayPoint,rayDir);ray.near=.23;ray.far=28;
  return ray.intersectObjects(blockers,false);
}
function restoreOcclusion(){
  for(const [mesh,material] of faded)mesh.material=material;
  faded.clear();
}
function revealSubject(){
  if(!subject||!live())return;
  const dir=session.camera.position.clone().sub(session.controls.target),base=subject.root.position;
  const high=subject.type==='villager'?1.12:subject.type==='43'?.59:.30;
  const hits=new Set([...obstructed(base,dir,high),...obstructed(base,dir,high*.47)].map(h=>h.object));
  for(const [o,m] of faded)if(!hits.has(o)){o.material=m;faded.delete(o);}
  for(const o of hits)if(!faded.has(o)){
    const original=o.material;
    if(!ghosts.has(original)){
      const m=original.clone();m.onBeforeCompile=original.onBeforeCompile;m.customProgramCacheKey=original.customProgramCacheKey;
      m.transparent=true;m.opacity=.19;m.depthWrite=false;ghosts.set(original,m);
    }
    faded.set(o,original);o.material=ghosts.get(original);
  }
}
function setObserver(){
  subject=null;
  const value=$('follow').value;
  if(!value||!session?.life||!live())return;
  const [kind,idx]=value.split(':');
  subject=session.life.actors.find(a=>a.type===kind&&a.index===Number(idx));
  if(!subject)return;
  const person=kind==='villager',offset=person?.74:kind==='43'?.45:.26;
  lastPoint.copy(subject.root.position);lastPoint.y+=offset;
  const directions=kind==='82'?[[5.4,7,1.8],[-5,6,2],[0,8,-6]]:[[-2.2,4.7,8.5],[4.2,4.8,6],[-5.1,5.7,-3],[1.6,8,-4]];
  let chosen=directions[0],best=Infinity;
  for(const d of directions){
    const hits=obstructed(subject.root.position,new THREE.Vector3(...d),offset);
    if(hits.length<best){best=hits.length;chosen=d;}if(!best)break;
  }
  aim(lastPoint,chosen,person?5.65:4.5,1.52);revealSubject();
}
function trackActor(){
  if(!subject)return;
  followPoint.copy(subject.root.position);
  followPoint.y+=subject.type==='villager'?.74:subject.type==='43'?.45:.26;
  const delta=followPoint.sub(lastPoint);
  session.camera.position.add(delta);session.controls.target.add(delta);lastPoint.add(delta);
  const now=performance.now();if(now-occlusionClock>180){occlusionClock=now;revealSubject();}
}
function clearObserver(){restoreOcclusion();subject=null;$('follow').value='';}
$('follow').onchange=()=>{if($('follow').value){focusPoint=false;setObserver();requestDraw();}else refresh();};
function tick(now){
  animation=0;
  if(!orbit||!session||document.hidden||!inView){lastFrame=null;return;}
  const playing=live()&&!settings.paused;
  const elapsed=lastFrame===null?0:Math.min(.12,(now-lastFrame)/1000);
  if(dirty||lastFrame===null||elapsed>=1/32){
    if(playing)applyWorld(elapsed);
    updateShadowFrame();
    session.renderer.render(session.scene,session.camera);
    lastFrame=now;dirty=false;
  }
  if(playing)animation=requestAnimationFrame(tick);
}
function requestDraw(){dirty=true;if(!orbit||!session||animation||document.hidden||!inView)return;animation=requestAnimationFrame(tick);}
function suspend(){cancelAnimationFrame(animation);animation=0;lastFrame=null;}
document.addEventListener('visibilitychange',()=>{suspend();if(!document.hidden)requestDraw();else save();});
window.addEventListener('pagehide',()=>{suspend();save();});window.addEventListener('pageshow',requestDraw);
new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;suspend();if(inView)requestDraw();}).observe($('stage'));
function studio(){
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false});
  r.setPixelRatio(Math.min(1.6,window.devicePixelRatio));r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.toneMapping=THREE.NeutralToneMapping;
  const scene=new THREE.Scene(),c=new THREE.OrthographicCamera(-1,1,1,-1,.03,140);
  const ctrl=new OrbitControls(c,r.domElement);ctrl.minZoom=.45;ctrl.maxZoom=9;ctrl.maxPolarAngle=Math.PI*.49;ctrl.enablePan=true;ctrl.addEventListener('change',requestDraw);
  $('stage').appendChild(r.domElement);
  const hemi=new THREE.HemisphereLight(0xfff8ed,0xb7b2a3,1.63);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffedcf,2.19);sun.position.set(-10,20,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00035;sun.shadow.normalBias=.017;sun.shadow.camera.near=-70;sun.shadow.camera.far=140;scene.add(sun,sun.target);
  const sky=new THREE.DirectionalLight(0xdceafe,.53);sky.position.set(6,8,-4);scene.add(sky);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.ShadowMaterial({opacity:.18}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  session={sunDirection:new THREE.Vector3(-10,20,12),renderer:r,scene,camera:c,controls:ctrl,sun,hemi,sky,floor,individual:null,world:null,span:42,ratio:1.46};new ResizeObserver(resize).observe($('stage'));
}
function resize(){
  if(!orbit||!session)return;
  const s=session,box=$('stage').getBoundingClientRect(),aspect=box.width/Math.max(box.height,1),h=Math.max(s.span/s.ratio,s.span/aspect)/2;
  Object.assign(s.camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});s.camera.updateProjectionMatrix();s.renderer.setSize(box.width,box.height,false);requestDraw();
}
function aim(center,direction,span,ratio){
  const s=session;s.span=span;s.ratio=ratio;
  const v=new THREE.Vector3(...direction).normalize();s.camera.position.copy(center).addScaledVector(v,46);s.controls.target.copy(center);s.camera.zoom=1;s.controls.update();resize();
}
async function prepare(){
  if(!session)studio();
  if(!loadPromise){
    loadPromise=(async()=>{
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(window.hamletBinary)
        :Uint8Array.from(atob(window.hamletBinary),c=>c.charCodeAt(0));
      const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'');
      session.world=gltf.scene;session.world.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      session.scene.add(session.world);session.world.updateMatrixWorld(true);
      let neutral;session.world.traverse(o=>{if(o.isMesh)neutral=o.material;});session.neutral=neutral;
      session.life=populate(session.world);session.weather=atmosphere(session,session.life);
      const obstructions=new Set(catalog.filter(a=>['居所与聚会','作坊与仓储','公共地标','林木','市集摊位'].includes(a.group)||[7,8,9,15,26,31,34,35,41,58,65,70,75,92,95,99,102].includes(a.id)).map(a=>String(a.id)));
      session.world.traverse(o=>{
        if(!o.isMesh||o.isSkinnedMesh)return;
        const tag=(o.userData.name||o.name).split(/\s|•/)[0];
        if(obstructions.has(tag)||['shelter','granary','pottery'].includes(tag))blockers.push(o);
      });
      window.hamletBinary=null;
      return gltf;
    })().catch(e=>{loadPromise=null;throw e;});
  }
  return loadPromise;
}
function updateShadowFrame(){
  if(!live())return;
  const s=session,focus=s.controls.target;
  s.sun.position.copy(s.sunDirection).add(focus);s.sun.target.position.copy(focus);
  s.sun.target.updateMatrixWorld();
  shadows(Math.min(50,Math.max(5,s.span*.7/s.camera.zoom)));
}
function shadows(limit){
  const c=session.sun.shadow.camera;if(c.right===limit)return;Object.assign(c,{left:-limit,right:limit,bottom:-limit,top:limit});c.updateProjectionMatrix();
}
async function update3D(){
  const seq=++token;suspend();$('stage').dataset.ready='';if(!orbit)return;
  try{
    const g=await prepare();if(seq!==token)return;
    const s=session,item=catalog.find(a=>a.id===id),mesh=await g.parser.getDependency('mesh',item.mesh);
    if(seq!==token)return;
    if(s.individual){s.scene.remove(s.individual);s.individual=null;}
    s.world.visible=tab==='village';s.controls.enableZoom=tab==='asset';lastFrame=null;s.floor.position.y=tab==='village'?-.95:-.003;
    if(tab==='village'){
      applyWorld(0,true);shadows(48);const view=views[current];
      if(focusPoint){
        let match=null;s.world.traverse(o=>{if(!match&&(o.geometry===mesh.geometry||o.userData.sourceGeometry===mesh.geometry))match=o;});
        if(match){
          const bounds=new THREE.Box3().setFromObject(match),c=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
          aim(c,[-3.5,6.2,10],Math.max(5.2,size.length()*2),1.45);
        }else aim(new THREE.Vector3(...view.target),view.dir,view.span,view.ratio);
      }else aim(new THREE.Vector3(...view.target),view.dir,view.span,view.ratio);
    }else{
      s.sun.target.position.set(0,0,0);s.weather.studio();shadows(3.6);const obj=new THREE.Mesh(mesh.geometry,s.neutral);s.individual=obj;s.scene.add(obj);obj.castShadow=true;obj.receiveShadow=true;
      const b=new THREE.Box3().setFromObject(obj),c=b.getCenter(new THREE.Vector3());s.floor.position.y=b.min.y-.003;
      const size=b.getSize(new THREE.Vector3());aim(c,item.dir,Math.max(size.x,size.z,size.y)*1.39,1);
    }
    $('stage').dataset.ready=tab==='village'?current:String(id);
  }catch(err){
    if(seq!==token)return;
    console.error(err);orbit=false;sync();$('hint').textContent='此浏览器无法显示实时 3D，请查看渲染图或打开 Blender 工程。';
  }
}
function buttons(container,items,action){
  for(const it of items){const b=document.createElement('button');b.dataset.value=it.value;
    if(it.src){const im=document.createElement('img');im.src=it.src;im.alt='';im.loading='lazy';im.width=112;im.height=65;b.appendChild(im);}
    const t=document.createElement('span');t.textContent=it.label;b.appendChild(t);b.onclick=()=>action(it.value);container.appendChild(b);}
}
function mark(container,value){for(const b of container.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.value===String(value));}
function sync(){
  const item=catalog.find(a=>a.id===id),v=tab==='village';document.body.dataset.tab=tab;document.body.dataset.mode=orbit?'orbit':'still';
  for(const [button,active] of [['villageTab',v],['assetTab',!v],['still',!orbit],['orbit',orbit]])$(button).setAttribute('aria-pressed',String(active));
  mark($('views'),current);mark($('assets'),id);
  $('name').textContent=v?(focusPoint?'村中位置 · '+item.name:views[current].name):item.name;
  $('hero').src=v?'renders/'+current+'.png':'renders/elements/'+item.code+'.jpg';$('hero').alt=$('name').textContent+'的 Blender 渲染图';
  $('hint').textContent=orbit?(v?'拖动旋转 · 右键拖动平移':'拖动旋转 · 滚轮缩放 · 右键拖动平移'):'';
  $('ref').parentElement.querySelector('h3').hidden=!item.reference;
  $('ref').hidden=!item.reference;$('fullRef').hidden=!item.original;$('native').hidden=!item.native;
  if(item.reference)$('ref').src='references/'+item.code+'.webp';$('ref').alt=item.name+'设计稿';$('fullRef').href=item.original; $('native').href='models/'+item.file+'.blend';$('localGlb').href='models/'+item.file+'.glb';
}
function refresh(){clearObserver();sync();update3D();}
function syncControls(){
  for(const k of ['season','weather','speed','climateSpeed'])$(k).value=settings[k];
  $('pause').textContent=settings.paused?'继续':'暂停';$('pause').setAttribute('aria-pressed',String(settings.paused));
}
for(const k of ['season','weather','speed','climateSpeed'])$(k).onchange=()=>{settings[k]=$(k).value;save();applyWorld(0,true);requestDraw();};
$('pause').onclick=()=>{settings.paused=!settings.paused;lastFrame=null;save();syncControls();requestDraw();};
for(const [key,scale] of [['near',1.28],['far',1/1.28]])$(key).onclick=()=>{
  if(!session)return;session.camera.zoom=THREE.MathUtils.clamp(session.camera.zoom*scale,.45,9);session.camera.updateProjectionMatrix();requestDraw();
};
$('villageTab').onclick=()=>{tab='village';focusPoint=false;refresh();};
$('assetTab').onclick=()=>{tab='asset';focusPoint=false;refresh();};
$('still').onclick=()=>{orbit=false;focusPoint=false;refresh();};
$('orbit').onclick=()=>{orbit=true;refresh();};
$('reset').onclick=()=>{focusPoint=false;refresh();};
$('locate').onclick=()=>{tab='village';focusPoint=true;orbit=true;refresh();};
buttons($('views'),Object.entries(views).map(([value,v])=>({value,label:v.name})),v=>{tab='village';current=v;focusPoint=false;refresh();});
const groups=[...new Set(catalog.map(item=>item.group))];
buttons($('groups'),['全部',...groups].map(value=>({value,label:value})),value=>{
  mark($('groups'),value);
  if(value!=='全部'&&catalog.find(item=>item.id===id).group!==value){
    id=catalog.find(item=>item.group===value).id;focusPoint=false;refresh();
  }
  for(const button of $('assets').children)button.hidden=value!=='全部'&&catalog.find(a=>a.id===Number(button.dataset.value)).group!==value;
});
mark($('groups'),'全部');
buttons($('assets'),catalog.map(a=>({value:a.id,label:a.name,src:'renders/elements/'+a.code+'.jpg'})),v=>{
  id=Number(v);focusPoint=false;refresh();
  if($('stage').getBoundingClientRect().bottom<30)$('stage').scrollIntoView({block:'start'});
});
$('motionMovie').hidden=!window.hamletMovie;
syncControls();refresh();
