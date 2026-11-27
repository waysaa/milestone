import {constructionSites,revealBuilt} from '../creek-hamlet/source/construction-sites.js';
import {cityStops} from '../creek-hamlet/source/growth-stops.js';
import {onBlock} from './borough-streets.js';
import {connectSceneMenu,sceneVisit} from '../creek-hamlet/source/scene-menu.js';
import {connectSceneControls,setReviewDragMode} from '../creek-hamlet/source/scene-controls.js';
import * as T from 'three';
import {outdoorClimate} from '../creek-hamlet/source/outdoor-climate.js';
import {canopyMaterial} from './mesh.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {vec} from './mesh.js';
import {setWindowEvening} from './elevations.js';
import {airfieldSun} from './airfield.js';
import {materials} from './materials.js';
import {sea} from './bay.js';
import {constrainCityTarget,overviewTarget,residentialCamera} from './camera-bounds.js';
import {streetTraffic,surveyBusStops} from './road-network.js';
import {surveyed,surveyFrame} from './survey.js';
import {cityLife} from './city-life.js';
import {surveyModern,modernFamily} from './modern-plan.js';
import {seededCity} from './modern-construction.js';
import {personModel} from './mobile-models.js';
import {landmarkStages} from './landmark-stages.js';
import dogUrl from '../creek-hamlet/models/dog.glb?url';
import landmarks from './waterfront.glb?url';

const $=id=>document.getElementById(id);
const presets={
  tower:{at:[104.5,41,16],offset:[84,41,148]},
  post:{at:[-65,9.5,168],offset:[-19,23,-49]},
  cycle:{at:[-29,1,146],offset:[-14,13,-24]},
  airport:{at:[328,2,286],offset:[52,44,-83]},
  apron:{at:[313,1.8,299.8],offset:[22,8,2.9]},
  station:{at:[-5,2,387],offset:[35,24,44]},
  marina:{at:[54,1.0,115],offset:[13,16,26]},
  highway:{at:[178,2,397],offset:[26,39,68]},
  overview:{at:overviewTarget,offset:[349,316,114]},
  culture:{at:[1,2,201],offset:[15,52,76]},
  concert:{at:[-65,1,77],offset:[-16,24,24]},
  market:{at:[2,1.5,273],offset:[19,13,16]},
  park:{at:[70,2,268],offset:[-17,32,43]},
  center:{at:[-81,35,32],offset:[73,66,119]},
  homes:{at:[33,5,24],offset:[-22,62,67]},
  port:{at:[257,2,-82],offset:[47,55,82]},
  transit:{at:[158,4,-59],offset:[19,31,60]}
};
function sky(scene){
  const uniform={dusk:{value:0},night:{value:0},cloud:{value:0},horizon:{value:new T.Color()}};
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:uniform,vertexShader:`varying vec3 dir;void main(){dir=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
  varying vec3 dir; uniform float dusk,night,cloud;uniform vec3 horizon;
  void main(){vec3 n=normalize(dir);float h=smoothstep(-.07,.47,n.y);
  vec3 col=mix(mix(vec3(.50,.75,.88),vec3(.085,.36,.65),h),mix(vec3(.65,.47,.40),vec3(.081,.15,.32),h),dusk);
  float sun=pow(max(0.,dot(n,normalize(vec3(-.65,.25,.43)))),18.);
  col=mix(col,vec3(.015,.029,.060),night*.91);col=mix(col,vec3(.29,.34,.37)*(1.-night*.8),cloud*.78);col+=vec3(.18,.13,.061)*sun*(1.-cloud)*(1.-night);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb=mix(linearToOutputTexel(vec4(horizon,1.)).rgb,gl_FragColor.rgb,smoothstep(0.,.15,n.y));
  }`});
  const mesh=new T.Mesh(new T.SphereGeometry(3200,30,18),mat);scene.add(mesh);return uniform;
}
// Capture the actual opposite street, headland and sky from the financial
// district. Keep one current-weather probe per daylight preset.
function cityReflections(renderer,scene,actors,water){
  const probes=new Map(),shore=new T.Mesh(new T.PlaneGeometry(7000,7000),
    new T.MeshBasicMaterial({color:'#477c91'}));
  shore.rotation.x=-Math.PI/2;shore.position.y=-1.25;shore.visible=false;scene.add(shore);
  return (mode,weather,step)=>{
    const previous=probes.get(mode);
    if(!previous||previous.weather!==weather||previous.step!==step){
      const generator=new T.PMREMGenerator(renderer);
      scene.environment=null;actors.visible=water.visible=false;shore.visible=true;
      try{
        const target=generator.fromScene(scene,.014,.5,4200,{size:128,position:vec(-82,23,36)});
        probes.set(mode,{weather,step,target});previous?.target.dispose();
      }finally{
        shore.visible=false;actors.visible=water.visible=true;generator.dispose();
      }
    }
    scene.environment=probes.get(mode).target.texture;
  };
}
async function start(){
  const canvas=$('city'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=T.NeutralToneMapping;
  const scene=new T.Scene();scene.fog=new T.Fog('#bed4d3',400,990);
  const camera=new T.PerspectiveCamera(32,1,.8,4800),controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.12;controls.enableZoom=false;
  controls.minPolarAngle=.13;controls.maxPolarAngle=Math.PI*.465;controls.screenSpacePanning=false;
  const light=new T.HemisphereLight('#e2f4ff','#909575',1.5);scene.add(light);
  const sun=new T.DirectionalLight('#ffedce',2.3);sun.target.position.set(22,0,102);scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-520,right:520,top:440,bottom:-440,near:5,far:1400});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.095;sun.shadow.bias=-.00016;
  const query=new URLSearchParams(location.search),rawSeed=query.get('seed'),visit=sceneVisit(rawSeed);
  const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const explicit=/^\d{1,10}$/.test(rawSeed??'')&&Number(rawSeed)<=0xffffffff;
  const seed=explicit?Number(rawSeed):visit?.seed??randomSeed(),plan=surveyModern(seed,surveyBusStops()),
    roads=streetTraffic(null,plan.blocks.filter(b=>b.region==='borough'));
  for(const [key,b] of Object.entries(plan.metro.neighborhoodCenters)){
    const market=key==='village'?plan.blocks.find(block=>block.civic==='market'):null;
    presets[key]=residentialCamera(plan,b,market);
  }
  const parkDesign=plan.family===1?'waterGarden':'musicLawn';
  const commons=plan.lots.find(l=>l.block?.field&&l.design===parkDesign);
  if(commons)presets.commons=residentialCamera(plan,commons.block,null,Math.PI*.5-commons.plot.angle);
  const districtCorners=plan.blocks.filter(b=>b.ward==='village').flatMap(b=>[0,4,20,24].map(i=>vec(b.field[i][0],2,b.field[i][1])));
  const districtFocus=new T.Box3().setFromPoints(districtCorners).getCenter(vec());
  const core=plan.metro.centers[0],[cx,cz]=onBlock(core,core.x,core.z);
  const districtAxis=vec(districtFocus.x-cx,0,districtFocus.z-cz).normalize();
  districtAxis.y=1.10;districtAxis.normalize();
  presets.neighborhood={at:districtFocus.toArray(),offset:districtAxis.toArray()};
  const max=plan.lots.length-1,requested=query.get('view')??visit?.view,initial=query.get('step')??visit?.step;
  const fullView=initial==null&&Object.hasOwn(presets,requested)&&requested!=='founder';
  let progress=visit?.progress??0,step=initial==='full'||fullView?max:/^\d+$/.test(initial??'')?Math.min(max,Number(initial)):0;
  const skyUniform=sky(scene),mats=materials(),city=seededCity(scene,mats,plan,roads);
  const ocean=sea(scene,plan.shores),water=ocean.material.uniforms,actors=new T.Group();scene.add(actors);
  const move=cityLife(actors,roads,plan,city),reflect=cityReflections(renderer,scene,actors,ocean);
  const loader=new GLTFLoader();
  const [{scene:icons},{scene:dog}]=await Promise.all([loader.loadAsync(landmarks),loader.loadAsync(dogUrl)]);
  const landmarksByStage=landmarkStages(icons,scene,plan),lantern=landmarksByStage.lens;
  const resident=new T.Mesh(personModel('commuter',2),new T.MeshStandardMaterial({vertexColors:true}));
  const [gateX,gateZ]=city.founderGate;
  resident.position.set(gateX-.45,0,gateZ);dog.position.set(gateX-.68,0,gateZ-1.12);
  resident.castShadow=true;scene.add(resident,dog);
  presets.founder={at:[gateX-.45,1,gateZ],offset:[-11,10,20]};
  if(!plan.stage.has('broadcast'))delete presets.tower;
  if(!plan.stage.has('concert'))delete presets.concert;
  const center=plan.metro.centers[0];
  const [coreX,coreZ]=onBlock(center,center.x,center.z);
  presets.center={at:[coreX,31,coreZ],offset:[104,81,143]};
  const bounds=plan.family===2?[-720,652,-650,650]:[-630,plan.family===1?690:495,-570,465];
  const [xmin,xmax,zmin,zmax]=bounds;
  const focus=[(xmin+xmax)/2,1,(zmin+zmax)/2];
  const boundary=[[xmin,zmin],[xmax,zmin],[xmax,zmax],[xmin,zmax]];
  const bearing=[.81,1.30,.55][plan.family]+.19*Math.sin(plan.geography.phase);
  presets.overview={at:focus,offset:[Math.cos(bearing),.99,Math.sin(bearing)]};
  let physicalStep=step;
  function drawStage(visible=step){
    physicalStep=visible;
    city.show(visible);landmarksByStage.show(visible);move(lifeTime,visible);
    const founded=step>=1;resident.position.y=dog.position.y=founded?.40:0;
    renderer.shadowMap.needsUpdate=true;
    if(skyMode!==null)reflect(skyMode,currentWeather,step);
  }
  let lifeTime=0,skyMode=null,currentWeather;
  drawStage();
  let haze=0,foggy=false;
  const climate=outdoorClimate(actors,null,({season,weather,hour,altitude,cloud,dusk,night,rainfall,foggy:mist})=>{
    haze=cloud;foggy=mist;water.wet.value=rainfall;
    document.body.dataset.light=dusk>.65?'dusk':'day';city.lightStreets(dusk>.65);
    skyUniform.dusk.value=dusk;skyUniform.night.value=night;skyUniform.cloud.value=cloud;
    water.night.value=dusk*.6+night*.4;water.cloud.value=cloud;
    const phase=(hour-6)*Math.PI/12;
    sun.position.set(-236*Math.cos(phase)+34,80+210*Math.max(0,altitude),sun.target.position.z+170);
    sun.intensity=(2.05-dusk*1.05-night*.65)*(1-cloud*.76);
    sun.color.set('#fff0db').lerp(new T.Color('#ffbb82'),dusk).lerp(new T.Color('#afc8ec'),night);
    light.intensity=(1.22-dusk*.42-night*.29)*(1-cloud*.18);
    light.color.set('#ecf8ff').lerp(new T.Color('#a9c1e5'),dusk);
    scene.fog.color.set('#c2d7d6').lerp(new T.Color('#c0a19a'),dusk).lerp(new T.Color('#46566d'),night)
      .lerp(new T.Color(night>.5?'#47505b':'#acb8bc'),cloud*.66);
    skyUniform.horizon.value.copy(scene.fog.color);water.horizon.value.copy(scene.fog.color);
    scene.environmentIntensity=(.66-dusk*.24-night*.12)*(1-cloud*.23);renderer.toneMappingExposure=1.04-dusk*.09-night*.08;
    canopyMaterial.color.set(['#fff4da','#e5f1dc','#ffb668','#edbd7a'][season]);
    if(lantern)lantern.emissiveIntensity=.12+dusk*2.3;
    airfieldSun(sun);setWindowEvening(dusk*.90);renderer.shadowMap.needsUpdate=true;skyMode=dusk>.65;currentWeather=weather;reflect(skyMode,currentWeather,step);
  },visit?.clock);
  let goal=null,framedView=null,tracked=null,prev=0;
  const trackedMatrix=new T.Matrix4(),trackedPosition=vec(),lastPosition=vec();
  let syncMenu=()=>{};
  function place(key,instant=false){
    framedView=key;tracked=null;controls.minDistance=key==='work'?4:24;
    const p=presets[key],at=vec(...p.at),eye=vec(...p.offset);
    if(['market','park','culture','post'].includes(key)){
      const [x,z]=surveyed(at.x,at.z);at.x=x;at.z=z;
    }
    if(key==='overview')eye.setLength(controls.maxDistance);
    else if(key==='neighborhood')eye.setLength(fitDistance(at,eye,districtCorners));
    else eye.multiplyScalar(1.15*Math.max(1,Math.min(1.8,.92/camera.aspect)));
    eye.add(at);goal={at,eye};
    if(instant||controls.target.distanceTo(at)>75||camera.position.distanceTo(eye)>110){
      // Clear the previous drag's damping before framing a distant district.
      const damping=controls.enableDamping;controls.enableDamping=false;controls.update();controls.enableDamping=damping;
      controls.target.copy(at);camera.position.copy(eye);controls.update();goal=null;
    }
    syncMenu();
  }
  const delta=vec(),priorTarget=vec();
  controls.minDistance=24;
  function fitDistance(at,axis,points){
    const right=vec(axis.z,0,-axis.x).normalize(),up=axis.clone().cross(right);
    const slope=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    return Math.max(...points.map(p=>{
      const v=p.clone().sub(at);
      return v.dot(axis)+Math.max(Math.abs(v.dot(right))/(slope*camera.aspect*.93),Math.abs(v.dot(up))/(slope*.84));
    }));
  }
  function resize(){
    camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    const at=vec(...focus),axis=vec(...presets.overview.offset).normalize();
    const anchors=plan.blocks.map(b=>b.field?onBlock(b,b.x,b.z):[b.x,b.z]);
    anchors.push([430,345],[-245,430],...plan.geography.islets.map(s=>[s.x,s.z]));
    if(plan.family===2)anchors.push(...plan.shores[0].filter((p,i)=>i%4===0).map(p=>[p.x,p.z]));
    controls.maxDistance=Math.min(3800,fitDistance(at,axis,anchors.map(([x,z])=>vec(x,0,z))));
    if(framedView==='overview'||framedView==='neighborhood')place(framedView,true);
  }
  function manualView(){
    goal=null;framedView=null;tracked=null;
    syncMenu();
  }
  function zoom(factor){
    manualView();delta.subVectors(camera.position,controls.target);
    delta.setLength(T.MathUtils.clamp(delta.length()*factor,controls.minDistance,controls.maxDistance));
    camera.position.copy(controls.target).add(delta);
  }
  controls.addEventListener('start',manualView);
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{prev=0;});
  if(query.get('light')==='dusk')climate.jump(18.55);
  resize();place(Object.hasOwn(presets,requested)?requested:'overview',true);
  let drag=climate.state.dragMode,atNear=false,atFar=false;setReviewDragMode(controls,drag);
  const syncBar=climate.sync=connectSceneControls(()=>({drag,paused:climate.state.paused,atNear,atFar,climate:climate.controls()}),{
    drag(mode){drag=mode;climate.set('dragMode',mode);setReviewDragMode(controls,mode);},
    pause:climate.pause,climate:climate.set,
    zoom(closer){zoom(closer?.78:1/.78);}
  });
  const milestones=cityStops(plan);
  const subjectMeshes=actors.children.filter(o=>o.userData.workSteps);
  const liveParts=[...city.targets,...landmarksByStage.groups.values(),...subjectMeshes,dog];
  dog.userData.stepAtHit=()=>0;
  function vehicle(index){
    for(const mesh of subjectMeshes){
      if(!mesh.count)continue;
      const slot=mesh.userData.workSteps.subarray(0,mesh.count).indexOf(index);
      if(slot>=0)return {mesh,slot};
    }
  }
  function placement(index){
    const lot=plan.lots[index];if(!lot)return null;
    const b=lot.block,p=lot.plot;
    if(b){
      const pos=vec(p?.x??b.x+lot.dx,.42,p?.z??b.z+lot.dz+(b.region==='island'&&b.j===1?4.7:0));
      if(b.region==='south')pos.applyMatrix4(surveyFrame(b.x,b.z));
      const tower=b.highrise||/塔楼|高楼|大厦/.test(lot.name);
      return {x:pos.x,y:pos.y,z:pos.z,yaw:p?.angle??(lot.front??(lot.dx<0?3:1))*Math.PI/2,
        width:p?.width??lot.w??Math.min(15,b.w*.46),depth:p?.depth??lot.d??Math.min(13,b.d*.60),
        height:tower?38:lot.kind==='midrise'?13:6,name:lot.name};
    }
    const point=vec(),bounds=city.bounds.get(index);
    let width=8,depth=7,height=4;
    const landmark=landmarksByStage.groups.get(lot.id);
    if(lot.site){
      const s=lot.site;
      return {x:s.x,y:.44,z:s.z,yaw:s.yaw-Math.PI/2+(s.side>0?Math.PI:0),width:s.width,depth:s.depth,height:6,name:lot.name};
    }
    if(lot.id==='dog')point.copy(dog.position);
    else if(lot.id==='station')point.set(-14,.40,388);
    else if(lot.id==='metro')point.set(-63,.35,-60);
    else if(lot.id==='islet-ferry')point.set(285,-1.2,-60);
    else if(lot.id.startsWith('ferry-'))point.set(lot.id==='ferry-0'?-30:36,-1.22,lot.id==='ferry-0'?118.9:126.8);
    else if(lot.id.startsWith('harbor-train-'))point.set(-99,5.25,-55.8+(lot.id.endsWith('0')?-1.18:1.18));
    else if(lot.id.startsWith('express-'))point.set(-14,.60,390);
    else if(lot.id.startsWith('aircraft-'))point.set(lot.id==='aircraft-2'?313:345,.31,lot.id==='aircraft-2'?299.8:304.8);
    else if(lot.id==='feeder')point.set(295,-1.24,-81);
    else if(bounds||landmark){
      const box=bounds??new T.Box3().setFromObject(landmark,true);
      box.getCenter(point);point.y=box.min.y+.03;
      const size=box.getSize(vec());width=size.x;depth=size.z;height=size.y;
    }else return null;
    return {x:point.x,y:point.y,z:point.z,width,depth,height,name:lot.name};
  }
  const sites=constructionSites(actors,'modern',placement,(index,site)=>{
    const replica=city.assembly(index),landmark=landmarksByStage.groups.get(plan.lots[index].id);
    if(landmark){const shell=landmark.clone(true);shell.visible=true;replica.add(shell);}
    scene.add(replica);
    // Lots are commissioned as one range, even when the same settlement packet
    // also finishes its nearby furnishings. Only the foreground site is replayed.
    const floor=site.root.position.y;
    const lot=plan.lots[index],tower=lot.block?.highrise||landmark;
    const high=tower?145:Math.max(site.height*1.8,20);
    return revealBuilt([replica],floor,high,()=>{replica.removeFromParent();replica.userData.dispose();});
  });
  let workTrack=null;
  function locateWork(index){
    sites.mark(index);const site=sites.get(index);
    if(!site&&index>step)return;
    const pos=placement(index);if(!pos)return;
    const subject=site?null:vehicle(index);
    const point=site?site.focus():vec(pos.x,pos.y+Math.min(14,pos.height??2)*.55,pos.z);
    if(subject){
      subject.mesh.getMatrixAt(subject.slot,trackedMatrix);point.setFromMatrixPosition(trackedMatrix);
    }
    const span=site?.span??Math.min(145,Math.max(pos.width??4,pos.depth??4,pos.height??4));
    const a=(pos.yaw??0)+.65,dist=(site?Math.min(12,Math.max(6,span)):Math.max(24,span*2.1))*Math.max(1,1.2/camera.aspect);
    presets.work={at:point.toArray(),offset:vec(Math.sin(a),.78,Math.cos(a)).setLength(dist).toArray()};
    place('work',true);
    if(subject){lastPosition.copy(point);workTrack=index;}
  }
  const rays=new T.Raycaster();let down=null;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{
    if(!sites.live||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const b=canvas.getBoundingClientRect();rays.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
    const work=sites.hit(rays);if(work!==null){sites.select(work);return;}
    for(const hit of rays.intersectObjects(liveParts.filter(o=>o.visible),true)){
      let obj=hit.object;while(obj&&!obj.userData.stepAtHit)obj=obj.parent;
      const index=obj?.userData.stepAtHit(hit);
      if(index>0||index===0&&obj===dog)sites.select(index);
      break;
    }
  });
  syncMenu=connectSceneMenu(()=>({views:[['overview', '全城鸟瞰'], ['founder','先行居民'], ['center', '市中心'], ['tower', '电视塔'], ['neighborhood','住宅区全景'], ['homes', '居民区'], ['village','花园村落'], ['villas','别墅街坊'], ['culture', '博物馆区'], ['market', '商业街'], ['park', '植物园'], ['commons', '社区公园'], ['marina', '游艇港'], ['cycle', '滨水骑行道'], ['post', '邮政钟楼'], ['port', '工业区'], ['airport', '机场'], ['apron', '停机坪'], ['station', '中央车站'], ['highway', '城际高速'], ['transit', '跨海交通'], ['concert', '音乐厅']].filter(([key])=>Object.hasOwn(presets,key)),view:framedView,
    build:{seed,step,max,milestones,progress,seeds:[[0,'大陆曲岸'],[1,'大陆与近海小岛'],[4,'环海大岛']],land:plan.land,event:step?plan.lots[step].name:'一人一犬',develop:import.meta.env.DEV&&query.get('develop')==='1'}
  }),(action,value)=>{
    if(action==='workState'&&Number(value?.seed)===seed){
      sites.state(value);
      if(value.live){progress=Math.max(0,Math.min(max,value.progress));if(step!==progress)showStage(progress);}
      if(!value.live)workTrack=null;
    }
    if(action==='workLocate'&&sites.live&&Number(value?.seed)===seed)locateWork(value.step);
    if(action==='view'&&Object.hasOwn(presets,value))place(value);
    if(action==='hour')climate.jump(value);
    if(action==='step'||action==='stage')showStage(Number(value));
    if(action==='milestone'){
      showStage(Number(value));
      const lot=plan.lots[step],block=lot.block;
      const vehicle={'ferry-0':'ferry0','harbor-train-0':'train0_0','aircraft-2':'airliner2'}[lot.id];
      const actor=vehicle&&actors.getObjectByName(vehicle);
      if(actor?.count){
        actor.getMatrixAt(0,trackedMatrix);lastPosition.setFromMatrixPosition(trackedMatrix);
        presets.milestone={at:lastPosition.toArray(),offset:lot.id==='aircraft-2'?[33,18,34]:[21,12,22]};
        place('milestone',true);tracked=actor;
      }else if(block?.field){
        const [x,z]=onBlock(block,block.x+lot.dx,block.z+lot.dz);
        presets.milestone=block.highrise?{at:[x,28,z],offset:[43,45,75]}:residentialCamera(plan,block);
        place('milestone',true);
      }else if(step===1||['bridge-south','wheel','tidal'].includes(lot.id)){
        const at=step===1?[block.x+lot.dx,4,block.z+lot.dz]:{
          'bridge-south':[-82,2,120],wheel:[103,10,76],tidal:[-66,14,44]
        }[lot.id];
        presets.milestone={at,offset:step===1?[-20,16,25]:[33,33,57]};
        place('milestone',true);
      }else{
        const view={station:'station',concert:'concert',broadcast:'tower'}[lot.id];
        place(step===0?'founder':view??'overview',true);
      }
    }
    if(action==='master'||action==='resume'){
      showStage(action==='master'?max:progress);place('overview',true);
    }
    if(action==='next'&&import.meta.env.DEV&&query.get('develop')==='1'&&progress<max)showStage(++progress);
    if(action==='seed'||action==='changeSeed'){
      let next=Number(value);
      if(action==='changeSeed'){
        do{next=randomSeed();}while(modernFamily(next)===plan.family);
      }
      if(!Number.isInteger(next)||next<0||next>0xffffffff||next===seed)return;
      const url=new URL(location.href);url.searchParams.set('seed',String(next));
      url.searchParams.set('step',step===progress?'0':step===max?'full':String(step));
      url.searchParams.set('view',framedView&&framedView!=='milestone'?framedView:'overview');
      location.assign(url);
    }
  },()=>climate.state);
  function showStage(value){
    if(!Number.isFinite(value))return;
    tracked=null;step=Math.max(0,Math.min(max,Math.floor(value)));drawStage(sites.visualStep(step));syncMenu();
  }
  parent.postMessage({type:'era-location',townName:plan.name,...(explicit?{seed}:{}),step:query.get('step')},location.origin);
  function frame(now){
    const dt=prev?Math.min(.15,(now-prev)/1000):0;prev=now;
    climate.advance(dt);const elapsed=climate.state.time;
    if(goal){const t=1-Math.exp(-dt*6.1);camera.position.lerp(goal.eye,t);controls.target.lerp(goal.at,t);
      if(camera.position.distanceToSquared(goal.eye)<.001)goal=null;
    }
    controls.update();
    const distance=camera.position.distanceTo(controls.target);
    const nearLimit=distance<=controls.minDistance+.03,farLimit=distance>=controls.maxDistance-.03;
    if(atNear!==nearLimit||atFar!==farLimit){atNear=nearLimit;atFar=farLimit;syncBar();}
    priorTarget.copy(controls.target);
    constrainCityTarget(controls.target,distance,controls.maxDistance,boundary,focus);
    camera.position.add(delta.subVectors(controls.target,priorTarget));
    const near=T.MathUtils.clamp(distance*.018,.30,12);
    if(Math.abs(camera.near-near)>.01){camera.near=near;camera.updateProjectionMatrix();}
    scene.fog.near=foggy?distance*.39:distance*.82+90-haze*55;scene.fog.far=distance+(foggy?155:720-haze*365);
    lifeTime=elapsed;sites.animate(elapsed);
    const presented=sites.visualStep(step);if(physicalStep!==presented)drawStage(presented);
    move(elapsed,presented);resident.visible=!sites.get(1);
    if(framedView!=='work')workTrack=null;
    if(workTrack!==null){
      const actor=vehicle(workTrack);
      if(actor){
        actor.mesh.getMatrixAt(actor.slot,trackedMatrix);trackedPosition.setFromMatrixPosition(trackedMatrix);
        delta.subVectors(trackedPosition,lastPosition);camera.position.add(delta);controls.target.add(delta);lastPosition.copy(trackedPosition);
      }
    }
    if(tracked?.count){
      tracked.getMatrixAt(0,trackedMatrix);trackedPosition.setFromMatrixPosition(trackedMatrix);
      delta.subVectors(trackedPosition,lastPosition);camera.position.add(delta);controls.target.add(delta);
      lastPosition.copy(trackedPosition);
    }
    city.turnWheel(elapsed);water.time.value=elapsed;renderer.render(scene,camera);
    if(!$('status').hidden)$('status').hidden=true;
  }
  renderer.setAnimationLoop(frame);
}
start().catch(e=>{console.error(e);$('status').textContent='场景载入失败。请使用支持 WebGL 2 的浏览器并刷新。';});
