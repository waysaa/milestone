import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import wasmURL from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import wrapperURL from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import {readModelBytes} from '../model-bytes.js';
import {makeSea,makeSky} from '../sea.js';
import {portResidents} from './street-life.js';
import {crewedFleet} from './sea-traffic.js';
import {readClock,saveClock,jumpTo,portCalendar,portClimate} from './climate.js';
import data from './catalog.json';
import modelUrl from './port.glb.gz?url';

const $=id=>document.getElementById(id);
const items=data.items;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const fmt=n=>String(n).padStart(3,'0');
const wardPoint=(index,u,v,height)=>{
  const [,,x,y,deg]=data.wards[index],a=T.MathUtils.degToRad(deg);
  return vec(x+u*Math.cos(a)-v*Math.sin(a),height,-y-u*Math.sin(a)-v*Math.cos(a));
};
const presetText=['龙骨放样、修船与制绳','衡量货物、报关与入栈','领航、制图与报时','客渡、投宿与驿递','染布、织帆与手工制造','巡港、瞭望与航标'];
const planNames={arcade:'临街石拱廊',beacon:'石砌收分塔与灯室',cellar:'低檐酒窖',chapel:'山墙礼拜室与侧塔',chimney:'高烟囱工场',court:'三面围合的内院',dome:'铜绿穹顶与高窗',flat:'平顶女儿墙',gable:'面街山墙',gate:'双塔拱门',hall:'有柱门廊的大厅',kiln:'圆腹砖窑',loggia:'上下两层敞廊',shed:'开敞木构作业棚',stepped:'阶梯形砖山墙',timber:'外露斜撑木骨架',tower:'侧楼与瞭望塔',warehouse:'高山墙与吊货门'};
const hullNames={galleon:'高艉楼',race:'修长低艉',galley:'狭长桨座',carrack:'饱满高舷',cutter:'尖首窄身',barge:'宽底浅舷',xebec:'细长上翘船首',fluyt:'腰宽舷收',hoy:'宽腹浅底',junk:'宽艉平底',dhow:'尖首斜艏',gondola:'两端上翘',caravel:'轻巧尖首'};
function description(r){
  if(r.hull)return `船身长 ${r.length} 米，宽 ${r.beam} 米。采用${hullNames[r.hull]}船体，${r.masts?r.masts+' 桅'+r.rig:'以桨行船'}，甲板设有${r.fit}。`;
  if(r.plan)return planNames[r.plan]+'。临街入口连接'+data.wards[r.ward][1]+'。';
  if(r.clothes)return '身穿'+r.clothes+'，携带'+r.tool+'。';
  return data.wards[r.ward][0]+' · '+data.wards[r.ward][1];
}
const params=new URLSearchParams(location.search);
if(location.pathname.includes('/sail-harbor/port/')){
  for(const a of document.querySelectorAll('[data-era]'))a.href='../../creek-hamlet/index.html?era='+a.dataset.era;
}
try{localStorage.setItem('milestone.townReview.era','sailing')}catch{}
function coastShader(){
  const pts=data.wards.flatMap((_,i)=>[-18,18].map(u=>wardPoint(i,u,0,0)));
  let code='float dist=500.;';
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],d=pts[i].clone().sub(a);
    code+=`{vec2 off=p-vec2(${a.x.toFixed(4)},${a.z.toFixed(4)}),axis=vec2(${d.x.toFixed(4)},${d.z.toFixed(4)});dist=min(dist,length(off-axis*clamp(dot(off,axis)/dot(axis,axis),0.,1.)));}`;
  }
  return code;
}
async function start(){
  const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),world=new T.Group(),studio=new T.Group();
  scene.add(world,studio);studio.visible=false;
  const sky=makeSky(),sea=makeSea(coastShader(),1800);world.add(sky,sea);
  scene.background=new T.Color(0xd9e6dd);scene.fog=new T.Fog(0xd9e6dd,118,396);
  const fill=new T.HemisphereLight(0xfff3df,0x9c987f,1.6),sun=new T.DirectionalLight();
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;sun.shadow.normalBias=.028;
  scene.add(fill,sun,sun.target);
  const camera=new T.PerspectiveCamera(35,1,.30,655);
  const controls=new OrbitControls(camera,$('view'));controls.enableDamping=true;controls.enableZoom=false;
  controls.maxPolarAngle=Math.PI*.48;controls.minPolarAngle=.085;controls.enablePan=true;
  const direction=vec(-.45,.78,.52).normalize(),size=vec(),center=vec(),clock=readClock();
  let model,selected,solo,focus,locationKey='inner',previous,climate,book=false;
  const rays=new T.Raycaster(),byId=new Map(),motions=[],boats=[];
  const localCenters=new Map();
  const geometry=new Map(),paint=new Map(),lightX=vec(),lightY=vec();
  function light(){climate?.(clock,controls.target,Boolean(solo),camera);}
  function settings(){
    for(const k of ['season','weather','speed','climateSpeed'])$(k).value=clock[k];
    $('pause').textContent=clock.paused?'继续':'暂停';$('pause').setAttribute('aria-pressed',String(clock.paused));
  }
  settings();
  function aim(at,dir,dist){
    controls.target.copy(at);camera.position.copy(at).addScaledVector(dir.normalize(),dist);
    controls.update();previous=undefined;
  }
  function fromWorld(){
    if(solo){studio.remove(solo);solo=null;}
    studio.visible=false;world.visible=true;controls.screenSpacePanning=false;light();focus=null;
  }
  const viewpoints=[
    ['inner','内港航道'],['seaward','港口望海'],['all','港城全景'],...data.wards.map(([name],i)=>[String(i),name]),['outer','外海锚地']
  ];
  function view(key){
    if(!viewpoints.some(p=>p[0]===key))key='inner';
    locationKey=key;fromWorld();
    const narrow=camera.aspect<1.15;
    if(key==='inner')aim(vec(-5,4.4,9),vec(.32,.35,1),narrow?78:57);
    else if(key==='seaward')aim(vec(-8,3.0,38),vec(.61,.29,-1),narrow?75:61);
    else if(key==='all')aim(vec(0,1,16),vec(.13,.98,1),Math.max(152,284/camera.aspect));
    else if(key==='outer')aim(vec(32,3,82),vec(.52,.44,1),narrow?86:65);
    else{
      const i=Number(key),p=wardPoint(i,0,6,2.25),dir=wardPoint(i,5,-21,11).sub(p);
      aim(p,dir,narrow?52:41);
    }
    const name=viewpoints.find(v=>v[0]===key)[1];$('title').textContent=name;
    $('subtitle').textContent=Number.isInteger(Number(key))?data.wards[Number(key)][1]:'';
    $('caption').textContent=Number.isInteger(Number(key))?presetText[Number(key)]:'晴帆港 · '+name;
    for(const b of $('locations').children)b.setAttribute('aria-pressed',String(b.dataset.key===key));
  }
  function sizeCanvas(){
    const w=$('stage').clientWidth,h=$('stage').clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function setBook(on){
    book=on;document.body.dataset.book=String(on);$('catalog').hidden=!on;
    $('town').setAttribute('aria-pressed',String(!on));$('book').setAttribute('aria-pressed',String(on));
    sizeCanvas();
  }
  const getCenter=(r,obj)=>{obj.updateWorldMatrix(true,false);return obj.localToWorld(center.copy(localCenters.get(r.id)));};
  function trackingPoint(r,object){
    const p=getCenter(r,object);
    if(r.route){
      // Hold the camera at the harbour mouth while the vessel sails beyond it.
      const weight=T.MathUtils.smoothstep(p.z,65,120);
      p.x=T.MathUtils.lerp(p.x,object.userData.harborMouth,weight);
      p.z=T.MathUtils.lerp(p.z,95,weight);
      p.y=T.MathUtils.lerp(p.y,r.size[1]*.45,weight);
    }
    return p;
  }
  function inspect(r,isolated,instance){
    selected=r;fromWorld();
    const object=instance??byId.get(r.id);let subject=object;
    const offshore=!isolated&&r.route&&(!object.visible||object.position.z>120);
    if(isolated){
      solo=byId.get(r.id).clone(false);solo.visible=true;solo.geometry=geometry.get(r.id);solo.material=paint.get(r.id);solo.scale.setScalar(1);solo.position.set(0,0,0);solo.rotation.set(0,0,0);
      studio.add(solo);studio.visible=true;world.visible=false;controls.screenSpacePanning=true;subject=solo;light();
    }else focus=object;
    const extent=Math.max(...r.size),at=isolated?getCenter(r,subject):trackingPoint(r,subject);
    const dir=r.hull?vec(.50,.48,1):vec(.56,.50,1);
    if(!isolated)dir.applyAxisAngle(T.Object3D.DEFAULT_UP,object.rotation.y);
    const distance=Math.max(2.7,extent*(r.hull?1.36:2.04)*Math.max(1,1.26/camera.aspect));
    if(offshore)aim(at,vec(.94,.63,.19),Math.max(46,distance*1.45));
    else aim(at,dir,distance);
    $('title').textContent=r.name;$('subtitle').textContent=isolated?'单件检视':data.wards[r.ward][0];
    $('caption').textContent=description(r);$('meta').textContent=fmt(r.id)+' / '+r.group+' · '+data.wards[r.ward][1];
    $('assetName').textContent=r.name;$('detail').textContent=description(r);$('entry').hidden=false;
    $('isolate').setAttribute('aria-pressed',String(isolated));$('locate').setAttribute('aria-pressed',String(!isolated));
    for(const b of $('list').children)if(b.dataset.id)b.setAttribute('aria-pressed',String(+b.dataset.id===r.id));
    for(const b of $('locations').children)b.setAttribute('aria-pressed','false');
  }
  function filter(){
    const group=$('group').value,q=$('search').value.trim().toLowerCase();
    const filtered=items.filter(r=>(!group||r.group===group)&&[r.name,fmt(r.id),r.group,...data.wards[r.ward].slice(0,2),r.rig,r.fit,r.tool,r.clothes].filter(Boolean).some(v=>String(v).toLowerCase().includes(q)));
    $('list').replaceChildren();$('count').textContent=filtered.length+' 类';
    for(const r of filtered){
      const b=document.createElement('button'),num=document.createElement('small'),kind=document.createElement('em');
      num.textContent=fmt(r.id);kind.textContent=r.group;b.dataset.id=r.id;b.append(num,r.name,kind);
      b.setAttribute('aria-pressed',String(selected===r));b.onclick=()=>inspect(r,true);$('list').append(b);
    }
    if(!filtered.length){const p=document.createElement('p');p.className='empty';p.textContent='没有匹配的元素';$('list').append(p);}
  }
  for(const [key,name] of viewpoints){
    const b=document.createElement('button');b.textContent=name;b.dataset.key=key;b.onclick=()=>view(key);$('locations').append(b);
  }
  for(const name of new Set(items.map(r=>r.group)))$('group').add(new Option(name,name));
  $('group').onchange=filter;$('search').oninput=filter;
  sizeCanvas();light();view('inner');filter();
  const bytes=await readModelBytes(modelUrl);
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>url.endsWith('draco_decoder.wasm')?wasmURL:wrapperURL);
  const decoder=new DRACOLoader(manager).setWorkerLimit(3);
  try{model=(await new GLTFLoader().setDRACOLoader(decoder).parseAsync(bytes.buffer,'')).scene;}
  finally{decoder.dispose();}
  world.add(model);
  model.traverse(o=>{if(o.isMesh){o.castShadow=o.name!=='Outer_islets';o.receiveShadow=true;}});
  model.updateMatrixWorld(true);
  for(const r of items){
    const obj=model.getObjectByName('port_'+fmt(r.id));
    if(!obj)throw Error('缺少模型 '+fmt(r.id));
    obj.userData.id=r.id;obj.geometry.computeBoundingBox();localCenters.set(r.id,obj.geometry.boundingBox.getCenter(vec()));byId.set(r.id,obj);
    geometry.set(r.id,obj.geometry);paint.set(r.id,obj.material);
  }
  const {bodies,grids}=portResidents(model,world,data);
  for(const r of items.filter(r=>r.hull)){
    const obj=byId.get(r.id),crew=crewedFleet(r,obj,world,model,grids[r.berthWard??r.ward],wardPoint,items);
    crew.tick(clock.time);motions.push(crew.tick);boats.push([r,obj]);
  }
  climate=portClimate({world,model,sky,sea,scene,sun,fill,direction,items});
  const selectable=[...model.children,...world.children.filter(o=>o.userData.id)];
  $('book').onclick=()=>setBook(true);$('town').onclick=()=>{setBook(false);view(locationKey);};
  $('locate').onclick=()=>selected&&inspect(selected,false);$('isolate').onclick=()=>selected&&inspect(selected,true);
  $('download').onclick=async()=>{
    if(!selected)return;
    const r=selected,asset=byId.get(r.id).clone(false);
    asset.visible=true;asset.geometry=geometry.get(r.id);asset.material=paint.get(r.id);asset.position.set(0,0,0);asset.rotation.set(0,0,0);
    $('download').disabled=true;
    try{
      const bytes=await new GLTFExporter().parseAsync(asset,{binary:true});
      const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
      const a=document.createElement('a');a.href=url;a.download=fmt(r.id)+'-'+r.name+'.glb';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){$('caption').textContent='导出失败：'+e.message;}
    finally{$('download').disabled=false;}
  };
  for(const k of ['season','weather','speed','climateSpeed'])$(k).onchange=()=>{clock[k]=$(k).value;light();saveClock(clock);};
  function setHour(hour){jumpTo(clock,hour);$('customClock').hidden=true;$('light').value='';light();saveClock(clock);}
  $('light').onchange=()=>{
    if($('light').value==='custom'){
      const minutes=Math.floor(portCalendar(clock).hour*60);
      $('chosenTime').value=[Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
      $('customClock').hidden=false;$('chosenTime').focus();return;
    }
    $('customClock').hidden=true;
    const hour={dawn:6,day:13,gold:18,blue:19.5,night:23}[$('light').value];if(hour!==undefined)setHour(hour);
  };
  $('applyTime').onclick=()=>{if($('chosenTime').reportValidity())setHour($('chosenTime').valueAsNumber/3600000);};
  $('chosenTime').onkeydown=e=>{if(e.key==='Enter')$('applyTime').click();};
  $('drag').onchange=()=>{const pan=$('drag').value==='pan';controls.mouseButtons.LEFT=pan?T.MOUSE.PAN:T.MOUSE.ROTATE;controls.touches.ONE=pan?T.TOUCH.PAN:T.TOUCH.ROTATE;};
  $('pause').onclick=()=>{clock.paused=!clock.paused;settings();saveClock(clock);};
  function zoom(k){
    const d=camera.position.clone().sub(controls.target);
    aim(controls.target,d.clone(),T.MathUtils.clamp(d.length()*k,1.15,320));
  }
  $('near').onclick=()=>zoom(.80);$('far').onclick=()=>zoom(1.25);
  $('reset').onclick=()=>{if(selected&&(focus||solo))inspect(selected,Boolean(solo));else view(locationKey);};
  let down;
  $('view').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  $('view').addEventListener('pointerup',e=>{
    if(!down||e.button!==0||solo||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const rect=$('view').getBoundingClientRect();
    rays.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
    const hit=rays.intersectObjects(selectable,false).find(h=>h.object.visible),id=hit?.object.userData.id;
    if(id){setBook(true);inspect(items[id-1],false,hit.object);}
  });
  const requested=Number(params.get('item'));
  if(requested>=1&&requested<=items.length&&Number.isInteger(requested)){setBook(true);inspect(items[requested-1],true);}
  else view(params.get('view')||'inner');
  new ResizeObserver(sizeCanvas).observe($('stage'));
  document.addEventListener('visibilitychange',()=>{previous=undefined;saveClock(clock);});
  addEventListener('pagehide',()=>saveClock(clock));
  let lastSave=0;
  let lastPos=vec(),tracked;
  renderer.setAnimationLoop(now=>{
    if(document.hidden)return;
    const dt=previous===undefined?0:Math.min(.50,(now-previous)/1000);previous=now;
    const lifeDt=clock.paused||solo?0:dt*Number(clock.speed);
    clock.time+=lifeDt;if(!clock.paused&&!solo)clock.env+=dt*Number(clock.climateSpeed);
    const time=clock.time;
    if(now-lastSave>4000){saveClock(clock);lastSave=now;}
    if(!solo){
      for(const move of motions)move(time);
      for(const animate of bodies)animate(time,lifeDt);
      for(const [r,obj] of boats){
        obj.position.y=.048+.044*Math.sin(time*.74+r.id);
        obj.rotation.x=.014*Math.sin(time*.59+r.id);obj.rotation.z=.009*Math.cos(time*.75+r.id);
      }
      sea.material.uniforms.time.value=time;
    }
    if(focus){
      const p=trackingPoint(selected,focus);
      if(tracked===focus){size.copy(p).sub(lastPos);controls.target.add(size);camera.position.add(size);}
      lastPos.copy(p);
    }
    tracked=focus;controls.update();
    if(!solo&&!focus){
      size.copy(controls.target);controls.target.x=T.MathUtils.clamp(size.x,-210,210);controls.target.z=T.MathUtils.clamp(size.z,-185,175);
      camera.position.sub(size.sub(controls.target));
    }
    light();
    if(focus?.userData.activity)$('subtitle').textContent=data.wards[selected.berthWard??selected.ward][0]+' · '+focus.userData.activity;
    const near=T.MathUtils.clamp(camera.position.distanceTo(controls.target)*.012,.09,1.8);
    if(Math.abs(camera.near-near)>.015){camera.near=near;camera.updateProjectionMatrix();}
    const d=camera.position.distanceTo(controls.target),extent=T.MathUtils.clamp(d*.85,5,135);
    const sc=sun.shadow.camera;
    if(Math.abs(sc.right-extent)>.05){Object.assign(sc,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:360});sc.updateProjectionMatrix();}
    // Snap the shadow camera to texels in light space as the viewer follows a ship or walks past a wall.
    lightX.crossVectors(T.Object3D.DEFAULT_UP,direction).normalize();lightY.crossVectors(direction,lightX);
    const texel=2*extent/sun.shadow.mapSize.x;
    sun.target.position.copy(controls.target);
    for(const axis of [lightX,lightY]){
      const projected=controls.target.dot(axis);
      sun.target.position.addScaledVector(axis,Math.round(projected/texel)*texel-projected);
    }
    sun.position.copy(sun.target.position).addScaledVector(direction,160);
    renderer.render(scene,camera);$('status').hidden=true;
  });
}
start().catch(e=>{console.error(e);$('status').hidden=false;$('status').firstElementChild.textContent='港湾未能打开：'+e.message;});
