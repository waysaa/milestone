import {constructionSites,revealBuilt} from '../../creek-hamlet/source/construction-sites.js';
import {connectSceneMenu,sceneVisit} from '../../creek-hamlet/source/scene-menu.js';
import {harborStops} from '../../creek-hamlet/source/growth-stops.js';
import {climateControls} from '../../creek-hamlet/source/simulation-clock.js';
import {connectSceneControls,setReviewDragMode} from '../../creek-hamlet/source/scene-controls.js';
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
import source from './catalog.json';
import {surveyHarbor,harborConstruction,nextHarborSeed} from './harbor-plan.js';
import {sampleShore} from './shoreline.js';
import {dockModel,workingHoist} from './dock-models.js';
import {dressShore,openQuays,fitShipyard} from './seed-shore.js';
import dogUrl from '../../creek-hamlet/models/dog.glb?url';
import '../../creek-hamlet/source/clear-preview-seeds.js';
const params=new URLSearchParams(location.search);
const rawSeed=params.get('seed'),visit=sceneVisit(rawSeed);
const seed=rawSeed!==null&&/^\d{1,10}$/.test(rawSeed)&&Number(rawSeed)<=0xffffffff?Number(rawSeed):visit?.seed??crypto.getRandomValues(new Uint32Array(1))[0];
const data=surveyHarbor(source,seed),lots=harborConstruction(data,seed);
const seeds=[[0,'河口桅木港'],[894,'岩峡布匹港'],[9,'沙洲补给港'],[2,'沙洲桅木港'],[4,'岩峡补给港']];
const milestones=harborStops(lots,data.terminals);
const planned=new Set(lots.flatMap(lot=>lot.members));

import {mountPortCatalog} from './catalog-view.js';
import {carriageService} from './carriages.js';
import carriageUrl from '../../creek-hamlet/medieval/models/09-cart.glb?url';
import modelUrl from './port.glb.gz?url';


const $=id=>document.getElementById(id);
const items=[...data.items,...data.upperStreet,...data.terminals.buildings];
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const fmt=n=>String(n).padStart(3,'0');
const wardPoint=(index,u,v,height)=>{
  const [,,x,y,deg]=data.wards[index],a=T.MathUtils.degToRad(deg);
  return vec(x+u*Math.cos(a)-v*Math.sin(a),height,-y-u*Math.sin(a)-v*Math.cos(a));
};
const planNames={arcade:'临街石拱廊',beacon:'石砌收分塔与灯室',cellar:'低檐酒窖',chapel:'山墙礼拜室与侧塔',chimney:'高烟囱工场',court:'三面围合的内院',dome:'铜绿穹顶与高窗',flat:'平顶女儿墙',gable:'面街山墙',gate:'双塔拱门',hall:'有柱门廊的大厅',kiln:'圆腹砖窑',loggia:'上下两层敞廊',shed:'开敞木构作业棚',stepped:'阶梯形砖山墙',timber:'外露斜撑木骨架',tower:'侧楼与瞭望塔',warehouse:'高山墙与吊货门'};
const hullNames={galleon:'高艉楼',race:'修长低艉',galley:'狭长桨座',carrack:'饱满高舷',cutter:'尖首窄身',barge:'宽底浅舷',xebec:'细长上翘船首',fluyt:'腰宽舷收',hoy:'宽腹浅底',junk:'宽艉平底',dhow:'尖首斜艏',gondola:'两端上翘',caravel:'轻巧尖首'};
function description(r){
  if(r.detail)return r.detail;
  if(r.hull)return `船身长 ${r.length} 米，宽 ${r.beam} 米。采用${hullNames[r.hull]}船体，${r.masts?r.masts+' 桅'+r.rig:'以桨行船'}，甲板设有${r.fit}。`;
  if(r.plan)return planNames[r.plan]+'。临街入口连接'+data.wards[r.ward][1]+'。';
  if(r.clothes)return '身穿'+r.clothes+'，携带'+r.tool+'。';
  return data.wards[r.ward][0]+' · '+data.wards[r.ward][1];
}
function coastShader(){
  const paths=data.shore.front.map(s=>sampleShore(s,2));
  for(const span of data.shore.returns)if(span)paths.push(sampleShore(span,2));
  for(const branch of data.shore.outside)paths.push(Array.from({length:65},(_,i)=>branch(i*4)));
  for(const branch of data.shore.river)if(branch)paths.push(Array.from({length:81},(_,i)=>branch(i*3)));
  const size=1024,extent=256,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='black';ctx.fillRect(0,0,size,size);
  ctx.setTransform(size/(2*extent),0,0,size/(2*extent),size/2,size/2);
  ctx.lineCap=ctx.lineJoin='round';
  for(let band=25;band>=.5;band-=.5){
    const shade=Math.round(255*(1-band/25));
    ctx.strokeStyle='rgb('+shade+','+shade+','+shade+')';ctx.lineWidth=2*band;
    ctx.beginPath();
    for(const path of paths){ctx.moveTo(...path[0]);for(const p of path.slice(1))ctx.lineTo(...p);}
    ctx.stroke();
  }
  const texture=new T.CanvasTexture(canvas);texture.flipY=false;
  const gl=n=>n.toFixed(4),pair=(a,b)=>`vec2(${gl(a)},${gl(b)})`;
  let code='vec2 chart=p/512.+.5;float dist=25.*(1.-texture2D(portChart,chart).r);';
  for(const i of data.islands){
    code+=`{vec2 off=p-${pair(i.x,i.z)};vec2 q=vec2(dot(off,${pair(i.c,i.s)}),dot(off,${pair(-i.s,i.c)}))/${pair(i.rx,i.rz)};float u=clamp(q.x,-.999,.999),oval=sqrt(1.-u*u);
       float bend=${i.kind==='skerry'?`.045*sin(5.*u+${gl(i.phase)})`:`${gl(Math.sin(i.phase)>0?1:-1)}*(.15+.21*u+.105*sin(3.8*u+${gl(i.phase)}))`};
       float width=${i.kind==='skerry'?`.85+.046*sin(8.*u+${gl(i.phase)})`:`.66-.26*u+.055*cos(6.*u+${gl(i.phase)})`};
       vec2 gap=max(vec2(abs(q.x)-1.,abs(q.y-oval*oval*bend)-oval*width),vec2(0.));
       dist=min(dist,length(gap*${pair(i.rx,i.rz)})*.72);}`;
  }
  return {code,texture};
}
async function start(){
  const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),world=new T.Group(),studio=new T.Group();
  scene.add(world,studio);studio.visible=false;
  const chart=coastShader(),sky=makeSky(),sea=makeSea(chart.code,1800);
  sea.material.uniforms.portChart={value:chart.texture};
  sea.material.fragmentShader='uniform sampler2D portChart;\n'+sea.material.fragmentShader;world.add(sky,sea);
  scene.background=new T.Color(0xd9e6dd);scene.fog=new T.Fog(0xd9e6dd,118,396);
  const fill=new T.HemisphereLight(0xfff3df,0x9c987f,1.6),sun=new T.DirectionalLight();
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00018;sun.shadow.normalBias=.034;
  scene.add(fill,sun,sun.target);
  const camera=new T.PerspectiveCamera(35,1,.30,655);
  const controls=new OrbitControls(camera,$('view'));controls.enableDamping=true;controls.enableZoom=false;
  controls.maxPolarAngle=Math.PI*.48;controls.minPolarAngle=.085;controls.enablePan=true;
  const direction=vec(-.45,.78,.52).normalize(),size=vec(),center=vec(),clock=readClock(visit?.clock);
  let step=0,progress=visit?.progress??0,visible=new Set(),districtUse,overviewDistance=320;
  let model,selected,solo,focus,locationKey='inner',previous,climate,orbit=true;
  let stillFrame;
  function redrawStill(){
    if(climate && !orbit && stillFrame===undefined)stillFrame=requestAnimationFrame(now=>{
      stillFrame=undefined;
      if(!orbit)renderFrame(now);
    });
  }
  const rays=new T.Raycaster(),byId=new Map(),motions=[],boats=[];
  const localCenters=new Map();
  const geometry=new Map(),paint=new Map(),lightX=vec(),lightY=vec();
  let climateText='',syncBar,syncMenu=()=>{};
  function light(){
    const text=climate?.(clock,Boolean(solo))||'';
    if(climateText!==text){climateText=text;syncBar?.();}
  }
  function syncCameraTools(){
    controls.enableZoom=Boolean(solo);
    controls.minDistance=solo?1.15:0;
    controls.maxDistance=solo?320:Infinity;
  }
  function settings(){
    syncBar?.();
  }
  settings();
  function aim(at,dir,dist){
    controls.target.copy(at);camera.position.copy(at).addScaledVector(dir.normalize(),dist);
    controls.update();previous=undefined;redrawStill();
  }
  function fromWorld(){
    if(solo){studio.remove(solo);solo=null;}
    studio.visible=false;world.visible=true;controls.screenSpacePanning=false;light();focus=null;
  }
  const viewpoints=[
    ['camp','先行居民'],
    ['inner','领航台与内港'],['post','驿车大道'],['garden','领航员公园'],['beacon','岬角灯塔'],['signal-court','山脊信旗院'],['seaward','港口望海'],['all','港城全景'],...data.wards.map(([name],i)=>[String(i),name]),['outer','外海锚地'],['naval','舰队泊地'],['merchant','西岬商港'],...(data.terminals.workyard?[['repair','帆索修缮埠']]:[])
  ];
  function landPoint(x,y,z){const [u,v]=data.map(x,z);return vec(u,y+data.geography.relief(x,z),v);}
  function view(key){
    if(/^trade-[0-5]$/.test(key))key=['0','merchant','2','3',data.terminals.workyard?'repair':'4','naval'][Number(key.slice(6))];
    if(!viewpoints.some(p=>p[0]===key))key='inner';
    locationKey=key;fromWorld();syncCameraTools();
    const narrow=camera.aspect<1.15;
    if(key==='camp')aim(wardPoint(3,1.2,6.4,2.0),vec(.45,.52,1),narrow?15:11);
    else if(key==='inner')aim(vec(-8,4,-17),vec(.37,.67,1),narrow?99:77);
    else if(key==='post')aim(wardPoint(2,0,21,5.1),vec(.92,.72,-.46),narrow?38:31);
    else if(key==='garden')aim(landPoint(17,3.15,-47),vec(.34,.87,.91),narrow?43:33);
    else if(key==='signal-court')aim(landPoint(-43,6,-47),vec(.58,.67,1),narrow?48:36);
    else if(key==='beacon')aim(wardPoint(5,-12.4,6.4,9.3),vec(.91,.57,.67),narrow?59:48);
    else if(key==='seaward')aim(vec(-8,3.0,38),vec(.61,.29,-1),narrow?75:61);
    else if(key==='all'){
      // Frame the working water and both cape terminals at any stage. A ship
      // out on passage never pulls the overview away from the harbor.
      const objects=[...data.items.filter(r=>r.plan||r.mooring),...data.terminals.buildings];
      const points=objects.map(r=>vec(...r.position));
      const patrol=data.items[1].route[0];points.push(vec(patrol[0],4,patrol[1]+8));
      for(const d of data.terminals.docks){
        for(const u of [-17,17])for(const v of [2,9+d.armLength]){
          const [x,z]=d.at(u,v);points.push(vec(x,8,z));
        }
      }
      const bounds=new T.Box3().setFromPoints(points),at=bounds.getCenter(vec());
      const dir=vec(.055,.79,1).normalize(),right=vec(dir.z,0,-dir.x).normalize(),up=dir.clone().cross(right);
      const tan=Math.tan(T.MathUtils.degToRad(camera.fov*.5));
      let distance=108;
      for(const point of points){
        const p=point.clone().sub(at);
        distance=Math.max(distance,dir.dot(p)+Math.max((Math.abs(up.dot(p))+9)/tan,(Math.abs(right.dot(p))+8)/(camera.aspect*tan)));
      }
      overviewDistance=distance;aim(at,dir,distance);
    }
    else if(key==='repair'){
      const [x,z]=data.terminals.workyard.at(0,5);aim(vec(x,1.8,z),vec(.23,.8,1),narrow?49:38);
    }
    else if(key==='naval'||key==='merchant'){
      const d=data.terminals.docks[key==='naval'?1:0],[x,z]=d.at(0,14);
      const [px,pz]=d.at(key==='naval'?16:-18,43);
      aim(vec(x,2.5,z),vec(px-x,25,pz-z),narrow?85:74);
    }
    else if(key==='outer')aim(vec(32,3,82),vec(.52,.44,1),narrow?86:65);
    else{
      const i=Number(key),p=wardPoint(i,0,6,2.25),dir=wardPoint(i,5,-21,11).sub(p);
      aim(p,dir,narrow?52:41);
    }
    syncMenu();
  }
  function sizeCanvas(){
    const w=$('stage').clientWidth,h=$('stage').clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();redrawStill();
  }
  function setBook(on){
    document.body.dataset.tab=on?'asset':'village';
    syncMenu();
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
    selected=r;fromWorld();$('activity').textContent='';
    const object=instance??byId.get(r.id);let subject=object;
    const offshore=!isolated&&r.route&&(!object.visible||object.position.z>120);
    if(isolated){
      solo=byId.get(r.id).clone(false);solo.visible=true;solo.geometry=geometry.get(r.id);solo.material=paint.get(r.id);solo.scale.setScalar(1);solo.position.set(0,0,0);solo.rotation.set(0,0,0);
      studio.add(solo);studio.visible=true;world.visible=false;controls.screenSpacePanning=true;subject=solo;light();
    }else {
      focus=object;

    }
    syncCameraTools();
    const extent=Math.max(...r.size),at=isolated?getCenter(r,subject):trackingPoint(r,subject);
    const tradeFront={timberHall:[-.48,.26,1],clothLoft:[-.29,.32,1],victualVault:[.23,.23,1]}[r.dockModel];
    const storefront=!isolated&&tradeFront;
    const dir=storefront?vec(...tradeFront):r.hull?vec(.50,.48,1):vec(.56,.50,1);
    if(!isolated)dir.applyAxisAngle(T.Object3D.DEFAULT_UP,object.rotation.y);
    if(storefront){
      // Aim into the open bays at eye level, including the quay at the foot of the goods.
      at.addScaledVector(vec(0,0,1).applyAxisAngle(T.Object3D.DEFAULT_UP,object.rotation.y),r.size[2]*.23);
      at.y-=r.size[1]*.07;
    }
    const distance=Math.max(2.7,extent*(storefront?1.85:r.hull?1.36:2.04)*Math.max(1,1.26/camera.aspect));
    if(offshore)aim(at,vec(.94,.63,.19),Math.max(46,distance*1.45));
    else aim(at,dir,distance);
    const modelId=r.id;
    const terminal=r.mooring?.terminal??r.terminal;
    const address=terminal==null?data.wards[r.ward][1]:data.terminals.basins[terminal].name;
    $('meta').textContent=fmt(modelId)+' / '+r.group+' · '+address;
    const available=planned.has(r.clothes?byId.get(r.id).userData.workplace:r.id);
    $('locate').disabled=!available;$('locate').textContent=available?'在港中查看':'本港未采用';
    $('detail').textContent=description(r);$('isolate').hidden=isolated;
    for(const b of $('list').children)if(b.dataset.id)b.setAttribute('aria-pressed',String(+b.dataset.id===modelId));
    syncMenu();
  }
  sizeCanvas();light();view('inner');
  const bytes=await readModelBytes(modelUrl);
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>url.endsWith('draco_decoder.wasm')?wasmURL:wrapperURL);
  const decoder=new DRACOLoader(manager).setWorkerLimit(3);
  let carriage,dog;
  try{
    const loader=new GLTFLoader().setDRACOLoader(decoder);
    const [port,cart,companion]=await Promise.all([loader.parseAsync(bytes.buffer,''),fetch(carriageUrl).then(async response=>{
      if(!response.ok)throw Error('驿车模型读取失败 '+response.status);
      return loader.parseAsync(await response.arrayBuffer(),'');
    }),loader.loadAsync(dogUrl)]);
    model=port.scene;carriage=cart.scene;dog=companion.scene;
  }
  finally{decoder.dispose();}
  world.add(model,dog);
  const quaySections=dressShore(model,data,seed);
  const templates=new Map(items.filter(r=>r.appearance).map(r=>[r.appearance,model.getObjectByName('port_'+fmt(r.appearance)).geometry]));
  for(const r of items){
    let mesh;
    if(r.dockModel){
      mesh=dockModel(r,data.terminals.basins[r.terminal]);mesh.name='port_'+fmt(r.id);model.add(mesh);
    }else if(r.sourceId||r.tradeModel){
      const template=model.getObjectByName(r.tradeModel?'Trade_'+r.tradeModel:'port_'+fmt(r.sourceId));
      mesh=template.clone(false);
      mesh.name='port_'+fmt(r.id);model.add(mesh);
    }else mesh=model.getObjectByName('port_'+fmt(r.id));
    if(r.appearance)mesh.geometry=templates.get(r.appearance);
    mesh.position.fromArray(r.position);mesh.rotation.y=T.MathUtils.degToRad(r.heading);
  }
  for(const o of [...model.children])if(o.name.startsWith('Trade_'))o.removeFromParent();
  fitShipyard(model.getObjectByName('port_193'),model.getObjectByName('port_191'));
  const camp=wardPoint(3,1.6,6.4,1.4);dog.position.copy(camp);dog.rotation.y=.72;
  const founder=model.getObjectByName('port_114').clone(false);founder.position.copy(camp);founder.position.x-=1.1;world.add(founder);
  // Broad, single-sided ground receivers have no above-ground silhouette.
  // Casting their own front face produced crawling dark stripes at grazing light.
  model.traverse(o=>{if(o.isMesh){
    o.castShadow=!o.name.startsWith('walk_')&&!['Tidal_foreground','Mainland','Inland_fields'].includes(o.name);o.receiveShadow=true;
  }});
  const masonry=model.getObjectByName('port_041').material.clone();masonry.shadowSide=T.BackSide;
  for(const r of items.filter(r=>r.plan))model.getObjectByName('port_'+fmt(r.id)).material=masonry;
  carriage.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  for(const [name,ward,base,offset] of [['Post',2,3.892,8],['Factor',1,2.792,33]]){
    const line=carriageService(carriage.clone(true),model.getObjectByName(name+'_coach'),ward,base,offset,wardPoint);
    world.add(line.coach);line.move(clock.time);motions.push(t=>{line.coach.visible=districtUse?.[ward]?.rear&&visible.has(ward===2?69:55);if(line.coach.visible)line.move(t);});
  }
  model.updateMatrixWorld(true);
  for(const r of items){
    const obj=model.getObjectByName('port_'+fmt(r.id));
    if(!obj)throw Error('缺少模型 '+fmt(r.id));
    obj.userData.id=r.id;obj.geometry.computeBoundingBox();localCenters.set(r.id,obj.geometry.boundingBox.getCenter(vec()));byId.set(r.id,obj);
    if(r.tradeModel||r.sourceId)r.size=obj.geometry.boundingBox.getSize(vec()).toArray();
    geometry.set(r.id,obj.geometry);paint.set(r.id,obj.material);
  }
  const paving=new T.MeshStandardMaterial({color:0xb9a78d,roughness:1});
  for(const r of data.upperStreet){
    const obj=byId.get(r.id),door=obj.geometry.boundingBox.max.z;
    const depth=r.frontage[1]-23.94-door;
    if(depth<=0)continue;
    const doorstep=new T.Mesh(new T.BoxGeometry(1.38,.065,depth+.23),paving);
    doorstep.position.set(0,-.012,door+depth/2);doorstep.receiveShadow=true;obj.add(doorstep);
  }
  for(const r of data.terminals.buildings.filter(r=>['cargoCrane','quayDerrick'].includes(r.dockModel))){
    const merchant=data.terminals.docks[0],outer=r.heading===merchant.heading;
    const obj=byId.get(r.id),swing=workingHoist(obj,outer,merchant.freight),ship=merchant.berths[outer?3:0];
    motions.push(t=>{if(obj.visible)swing(t,visible.has(ship.id));});
  }
  const {bodies,grids}=portResidents(model,world,data);
  for(const r of items.filter(r=>r.hull)){
    const obj=byId.get(r.id),service=new T.Group();world.add(service);
    const crew=crewedFleet(r,obj,service,model,grids[r.berthWard??r.ward],wardPoint,items,grids);
    motions.push(t=>{
      service.visible=visible.has(r.id);
      if(service.visible)crew.tick(t);else obj.visible=false;
    });boats.push([r,obj]);
  }
  climate=portClimate({world,model,sky,sea,scene,sun,fill,direction,items});
  const memberSteps=new Map(lots.flatMap((lot,index)=>lot.members.map(id=>[id,index])));
  function placement(index){
    const id=lots[index]?.members[0],r=items[id-1];if(!r)return null;
    const mesh=byId.get(id),size=mesh.geometry.boundingBox.getSize(vec()),center=mesh.geometry.boundingBox.getCenter(vec());
    const yaw=T.MathUtils.degToRad(r.heading);
    center.applyAxisAngle(T.Object3D.DEFAULT_UP,yaw);
    const [x,z]=r.route?.[0]??[r.position[0],r.position[2]];
    const bottom=r.position[1]+mesh.geometry.boundingBox.min.y;
    // The bottom of a pier mesh includes its submerged piles. Float the
    // working deck at the waterline, where the carpenter can stand on it.
    const waterWork=r.hull||r.fit==='float'||['navalPier','cargoPier','workPontoon'].includes(r.dockModel);
    const deckY=waterWork?Math.max(sea.position.y+.16,r.hull?0:bottom):bottom;
    return {x:x+center.x,y:deckY,z:z+center.z,
      yaw,unit:.86,width:size.x,depth:size.z,height:size.y,name:lots[index].name};
  }
  const sites=constructionSites(world,'sailing',placement,(index,site)=>{
    const parts=lots[index].members.map(id=>byId.get(id)).filter(Boolean);
    const r=items[lots[index].members[0]-1];
    // A vessel is fitted at its berth and then released into its travel schedule.
    const floor=r.hull?-.2:site.root.position.y;
    return revealBuilt(parts,floor,Math.max(.55,r.size[1],site.height)*1.15);
  });
  function locateWork(index){
    sites.mark(index);const lot=lots[index];if(!lot)return;
    const site=sites.get(index);
    if(!site&&index>step)return;
    setBook(false);fromWorld();syncCameraTools();
    if(site){
      const p=site.focus();
      const dir=vec(.44,.71,1).applyAxisAngle(T.Object3D.DEFAULT_UP,site.root.rotation.y);
      aim(p,dir,Math.max(4.8,Math.min(9,site.span*1.35))*Math.max(1,1.22/camera.aspect));
    }else if(index===0)view('camp');
    else inspect(items[lot.members[0]-1],false);
  }
  function updateStage(value){
    step=Math.max(0,Math.min(lots.length-1,Math.floor(value)));
    visible=new Set(lots.slice(0,step+1).flatMap(l=>l.members));
    for(const r of items)byId.get(r.id).visible=visible.has(r.id);
    districtUse=openQuays(quaySections,visible,data);
    for(const body of bodies)body(clock.time,0,visible);
    founder.visible=!visible.has(72);
    for(const id of ['Pilots_garden','Signal_court']){
      model.getObjectByName(id).visible=visible.has(({Pilots_garden:61,Signal_court:92})[id]);
    }
    climate.setBuildings?.(visible);
    for(const move of motions)move(clock.time);
    if(focus&&!focus.visible)view('all');
    redrawStill();syncMenu();
  }
  function chooseSeed(n){
    const url=new URL(location.href);url.searchParams.set('seed',n);
    const stage=step===progress?'0':step===lots.length-1?'full':String(step);
    url.searchParams.set('step',stage);url.searchParams.set('view',locationKey||'all');
    url.searchParams.delete('item');
    location.assign(url);
  }
  const selectable=[...model.children,...world.children.filter(o=>o.userData.id)];
  mountPortCatalog({data,renderer,geometry,materials:paint,
    getSelected:()=>selected,onSelect:r=>inspect(r,true)});
  $('locate').onclick=()=>{
    const instance=focus;
    const facility=selected.clothes?byId.get(selected.id).userData.workplace:selected.id;
    if(!visible.has(facility))updateStage(lots.length-1);
    setBook(false);setMode(true);inspect(selected,false,instance);
  };
  $('isolate').onclick=()=>inspect(selected,true);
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
    }catch(e){$('detail').textContent='导出失败：'+e.message;}
    finally{$('download').disabled=false;}
  };
  function setHour(hour){jumpTo(clock,hour);light();saveClock(clock);}
  setReviewDragMode(controls,clock.dragMode);
  function setMode(live){
    orbit=live;controls.enabled=live;previous=undefined;
    document.body.dataset.mode=live?'orbit':'still';syncCameraTools();
    syncMenu();
    renderer.setAnimationLoop(live?renderFrame:null);
    redrawStill();syncBar();
  }
  function zoom(k){
    const d=camera.position.clone().sub(controls.target);
    aim(controls.target,d.clone(),T.MathUtils.clamp(d.length()*k,1.15,Math.max(320,overviewDistance)));
  }
  syncBar=connectSceneControls(()=>({drag:clock.dragMode,paused:clock.paused,live:orbit,climate:climateControls(clock,climateText,orbit&&!solo)}),{
    climate(field,value){clock[field]=value;light();saveClock(clock);},
    drag(mode){clock.dragMode=mode;setReviewDragMode(controls,mode);syncCameraTools();saveClock(clock);},
    pause(){clock.paused=!clock.paused;saveClock(clock);},
    zoom(closer){zoom(closer?1/1.28:1.28);}
  });
  const followers=items.filter(r=>r.route||r.clothes);
  syncMenu=connectSceneMenu(()=>({
    views:viewpoints,view:focus||solo?'':locationKey,time:orbit&&!solo,
    actions:[['book',document.body.dataset.tab==='asset'?'返回港城':'模型图鉴'],['mode',orbit?'静帧查看':'动态 3D'],['reset','重置视角']],
    follow:{choices:[['','自由视角'],...followers.filter(r=>r.hull?visible.has(r.id):byId.get(r.id).visible).map(r=>[String(r.id),r.name])],value:String(focus?.userData.id??'')},
    build:{seed,seeds,step,milestones,max:lots.length-1,progress,land:data.name,event:step?lots[step].name:'一人一犬',develop:import.meta.env.DEV&&params.get('develop')==='1'}
  }),(action,value)=>{
    if(action==='workState'&&Number(value?.seed)===seed){
      sites.state(value);
      if(value.live){progress=Math.max(0,Math.min(lots.length-1,value.progress));if(step!==progress)updateStage(progress);}
      redrawStill();
    }
    if(action==='workLocate'&&sites.live&&Number(value?.seed)===seed)locateWork(value.step);
    if(action==='view'){setBook(false);view(value);}
    if(action==='hour')setHour(value);
    if(action==='book'){if(document.body.dataset.tab==='asset'){setBook(false);view(locationKey);}else{setBook(true);inspect(selected??items[0],true);}}
    if(action==='mode')setMode(!orbit);
    if(action==='reset'){if(selected&&(focus||solo))inspect(selected,Boolean(solo),focus);else view(locationKey);}
    if(action==='follow'){setBook(false);if(value)inspect(items[Number(value)-1],false);else view(locationKey);}
    if(action==='step'||action==='stage')updateStage(Number(value));
    if(action==='milestone'){
      setBook(false);updateStage(Number(value));
      if(step===0)view('camp');
      else inspect(items[lots[step].members[0]-1],false);
    }
    if(action==='master'||action==='resume'){setBook(false);updateStage(action==='master'?lots.length-1:progress);view('all');}
    if(action==='next'&&import.meta.env.DEV&&params.get('develop')==='1'&&progress<lots.length-1)updateStage(++progress);
    if(action==='seed')chooseSeed(Number(value));
    if(action==='changeSeed')chooseSeed(nextHarborSeed(data.geography.family,crypto.getRandomValues(new Uint32Array(1))[0]));
  },()=>clock);
  let down;
  $('view').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  $('view').addEventListener('pointerup',e=>{
    if(!orbit||!down||e.button!==0||solo||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const rect=$('view').getBoundingClientRect();
    rays.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
    const workStep=sites.hit(rays);if(workStep!==null){sites.select(workStep);return;}
    const hit=rays.intersectObjects(selectable,false).find(h=>h.object.visible),id=hit?.object.userData.id;
    if(id&&sites.select(memberSteps.get(id)))return;
    if(id){setBook(true);inspect(items[id-1],false,hit.object);}
  });
  if(parent!==window&&window.name==='town-era-scene'){
    parent.postMessage({type:'era-location',townName:data.name,...(rawSeed!==null?{seed,step:params.get('step')}:{})},location.origin);
  }
  const at=params.get('step')??visit?.step,requestedView=params.get('view')||params.get('camera')||visit?.view;
  updateStage(at==='full'||at==null&&(requestedView||params.has('item'))?lots.length-1:/^\d+$/.test(at??'')?Number(at):0);
  const requested=Number(params.get('item'));
  if(requested>=1&&requested<=items.length&&Number.isInteger(requested)){setBook(true);inspect(items[requested-1],true);}
  else view(requestedView||'all');
  new ResizeObserver(sizeCanvas).observe($('stage'));
  document.addEventListener('visibilitychange',()=>{previous=undefined;saveClock(clock);});
  addEventListener('pagehide',()=>saveClock(clock));
  let lastSave=0;
  let lastPos=vec(),tracked;
  function renderFrame(now){
    if(document.hidden)return;
    const dt=!orbit||previous===undefined?0:Math.min(.50,(now-previous)/1000);previous=now;
    const lifeDt=clock.paused||solo?0:dt*Number(clock.speed);
    clock.time+=lifeDt;if(!clock.paused&&!solo)clock.env+=dt*Number(clock.climateSpeed);
    const time=clock.time;
    if(now-lastSave>4000){saveClock(clock);lastSave=now;}
    if(!solo){
      sites.animate(time);founder.visible=!visible.has(72)&&!sites.get(1);
      for(const move of motions)move(time);
      for(const animate of bodies)animate(time,lifeDt,visible);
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
    if(focus?.userData.activity)$('activity').textContent=(selected.mooring?data.terminals.basins[selected.mooring.terminal].name:data.wards[selected.berthWard??selected.ward][0])+' · '+focus.userData.activity;
    const near=T.MathUtils.clamp(camera.position.distanceTo(controls.target)*.012,.09,1.8);
    if(Math.abs(camera.near-near)>.015){camera.near=near;camera.updateProjectionMatrix();}
    const d=camera.position.distanceTo(controls.target),extent=T.MathUtils.clamp(Math.ceil(d*.74/2)*2,6,136);
    const aerialDistance=Math.max(0,d-125);
    const foggy=climate.foggy;
    scene.fog.near+=aerialDistance*(foggy?.49:.98);scene.fog.far+=aerialDistance;
    const far=Math.max(655,d+380);
    if(Math.abs(camera.far-far)>1){camera.far=far;camera.updateProjectionMatrix();}
    const sc=sun.shadow.camera;
    if(Math.abs(sc.right-extent)>.05){Object.assign(sc,{left:-extent,right:extent,top:extent,bottom:-extent,near:Math.max(1,160-extent-35),far:160+extent+35});sc.updateProjectionMatrix();}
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
  }
  setMode(true);
}
start().catch(e=>{console.error(e);$('status').hidden=false;$('status').firstElementChild.textContent='港湾未能打开：'+e.message;});
