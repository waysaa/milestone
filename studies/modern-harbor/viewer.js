import {signatureTowers} from './skyline-district.js';
import {distantSky,distantSkyVertex} from '../creek-hamlet/source/distant-sky.js';
import {addOverviewBuilding,townOverview} from '../creek-hamlet/source/town-overview.js';
import {fireflies} from '../creek-hamlet/source/fireflies.js';
import {shadowFocus} from '../creek-hamlet/source/shadow-focus.js';
import {onObjectPick,connectInspector,inspectObject,inspectSite,clearObject,updateInspector} from '../creek-hamlet/source/object-detail.js';
import {constructionSites,revealBuilt,constructionBounds,constructionDistance} from '../creek-hamlet/source/construction-sites.js';
import {modernSources} from '../era-growth/modern-sources.js';
import {groupNames} from '../era-growth/budgets.js';
import {landmarkDesigns} from './city-landmark-plan.js';
import {cityStops} from '../creek-hamlet/source/growth-stops.js';
import {onBlock} from './borough-streets.js';
import {connectSceneMenu,scenePainted,sceneParked,sceneVisit} from '../creek-hamlet/source/scene-menu.js';
import {connectSceneControls,setReviewDragMode} from '../creek-hamlet/source/scene-controls.js';
import * as T from 'three';
import {outdoorClimate} from '../creek-hamlet/source/outdoor-climate.js';
import {canopyMaterial} from './mesh.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {modelLoader} from '../creek-hamlet/source/model-loader.js';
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
  const mat=new T.ShaderMaterial({uniforms:uniform,vertexShader:distantSkyVertex,fragmentShader:`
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
  scene.add(distantSky(mat));return uniform;
}
// Capture each endpoint once per weather and construction stage. The two maps
// share the same CubeUV layout, so their linear radiance can blend texel by texel.
function cityReflections(renderer,scene,actors,water){
  const shore=new T.Mesh(new T.PlaneGeometry(7000,7000),new T.MeshBasicMaterial({color:'#477c91'}));
  shore.rotation.x=-Math.PI/2;shore.position.y=-1.25;shore.visible=false;scene.add(shore);
  const uniforms={day:{value:null},night:{value:null},amount:{value:0}};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 sampleUV;void main(){sampleUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 sampleUV;uniform sampler2D day,night;uniform float amount;void main(){gl_FragColor=mix(texture2D(day,sampleUV),texture2D(night,sampleUV),amount);}'
  }));
  const camera=new T.Camera();
  let day,night,blend,lastWeather,lastStep,lastAmount;
  return (weather,step,amount,applySun)=>{
    if(weather!==lastWeather||lastStep!==step){
      const generator=new T.PMREMGenerator(renderer);
      const capture=()=>generator.fromScene(scene,.014,.5,4200,{size:128,position:vec(-82,23,36)});
      scene.environment=null;actors.visible=water.visible=false;shore.visible=true;
      try{
        day?.dispose();night?.dispose();
        applySun(12,1,0,0);day=capture();
        applySun(0,-1,1,1);night=capture();
        blend??=day.clone();
        uniforms.day.value=day.texture;uniforms.night.value=night.texture;
        lastWeather=weather;lastStep=step;lastAmount=undefined;
      }finally{
        shore.visible=false;actors.visible=water.visible=true;generator.dispose();
      }
    }
    if(amount!==lastAmount){
      if(amount>0&&amount<1){
        const previous=renderer.getRenderTarget();
        renderer.setRenderTarget(blend);uniforms.amount.value=amount;
        renderer.render(quad,camera);renderer.setRenderTarget(previous);
      }
      scene.environment=amount===0?day.texture:amount===1?night.texture:blend.texture;
      lastAmount=amount;
    }
  };
}
async function start(){
  const canvas=$('city'),renderer=new T.WebGLRenderer({canvas,antialias:true,stencil:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=T.NeutralToneMapping;
  const scene=new T.Scene();scene.fog=new T.Fog('#bed4d3',400,990);
  const camera=new T.PerspectiveCamera(32,1,.8,4800),controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.12;controls.enableZoom=false;
  controls.minPolarAngle=.13;controls.maxPolarAngle=Math.PI*.465;controls.screenSpacePanning=false;
  const light=new T.HemisphereLight('#e2f4ff','#909575',1.5);scene.add(light);
  const sun=new T.DirectionalLight('#ffedce',2.3);sun.target.position.set(22,0,102);scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-740,right:740,top:740,bottom:-740,near:10,far:2600});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.14;sun.shadow.bias=-.00018;
  const query=new URLSearchParams(location.search),rawSeed=query.get('seed'),visit=sceneVisit(rawSeed);
  const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const explicit=/^\d{1,10}$/.test(rawSeed??'')&&Number(rawSeed)<=0xffffffff;
  const seed=explicit?Number(rawSeed):visit?.seed??randomSeed(),plan=surveyModern(seed,surveyBusStops(),Number(query.get('planVersion'))||6),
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
  const skyline=plan.lots.filter(lot=>Object.hasOwn(signatureTowers,lot.design));
  for(const lot of [...plan.landmarks,...skyline])presets['landmark-'+lot.id]={};
  if(plan.landmarks.length)presets.icons={};
  const max=plan.lots.length-1,requested=query.get('view')??visit?.view,initial=query.get('step')??visit?.step;
  const fullView=initial==null&&Object.hasOwn(presets,requested)&&requested!=='founder';
  let progress=visit?.progress??0,step=initial==='full'||fullView?max:/^\d+$/.test(initial??'')?Math.min(max,Number(initial)):0;
  const skyUniform=sky(scene),mats=materials(),city=seededCity(scene,mats,plan,roads);
  const ocean=sea(scene,plan.shores),water=ocean.material.uniforms,actors=new T.Group();scene.add(actors);
  const move=cityLife(actors,roads,plan,city),reflect=cityReflections(renderer,scene,actors,ocean);
  const loader=modelLoader();
  const [{scene:icons},{scene:dog}]=await Promise.all([loader.loadAsync(landmarks),loader.loadAsync(dogUrl)]);
  const landmarksByStage=landmarkStages(icons,scene,plan),lantern=landmarksByStage.lens;
  const landmarkViews=[];
  // A nearby tower can cover a hollow crown or a joined pair even though the
  // selected building fits the frame. Sample both the base and the skyline.
  function skylineBearing(box,front){
    const c=box.getCenter(vec()),size=box.getSize(vec()),ray=new T.Ray();
    const nearby=[...city.iconBounds.values()].filter(b=>b!==box&&b.distanceToPoint(c)<150);
    let best,distance=Infinity;
    for(const turn of [.36,-.36,.7,-.7,0,1.1,-1.1,2.8,-2.8]){
      const yaw=front+turn;
      for(const pitch of [.42,.64,.92]){
        const dir=vec(Math.sin(yaw),pitch,Math.cos(yaw)).normalize();ray.direction.copy(dir);
        let cost=Math.abs(turn-.36)*.18+pitch*.5;
        for(const level of [.18,.48,.82])for(const side of [-.28,0,.28]){
          ray.origin.set(c.x+side*size.x*Math.cos(yaw),box.min.y+size.y*level,c.z-side*size.z*Math.sin(yaw));
          if(nearby.some(b=>ray.intersectsBox(b)))cost+=level>.8?3:1;
        }
        if(cost<distance){distance=cost;best=dir.toArray();}
      }
    }
    return best;
  }
  const cameraLandmarks=plan.version<2?plan.lots.filter(l=>l.id==='wheel'):[...plan.landmarks,...skyline];
  for(const lot of cameraLandmarks){
    const box=landmarksByStage.groups.get(lot.id)?.userData.bounds??city.iconBounds.get(lot.id)??city.bounds.get(plan.stage.get(lot.id));
    if(!box||box.isEmpty())continue;
    const center=box.getCenter(vec()),points=[];
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(vec(x,y,z));
    const yaw=lot.constructionKind==='bridge'?1.18:(lot.worldSite?.angle??lot.plot?.angle??0)+.37;
    const pitch=lot.id==='metro-stadium'?.84:lot.constructionKind==='bridge'?.51:.58;
    const key='landmark-'+lot.id;
    const offset=Object.hasOwn(signatureTowers,lot.design)?skylineBearing(box,lot.plot.angle):[Math.sin(yaw),pitch,Math.cos(yaw)];
    presets[key]={at:center.toArray(),offset,points,box};
    landmarkViews.push([key,lot.name]);
  }
  if(plan.landmarks.length&&landmarkViews.length){
    const cityscape=new T.Box3(),points=[];
    // The civic promenade and bridge share a bay. The stadium has its own
    // district and dedicated camera; including its distant field shrinks the port.
    for(const lot of plan.landmarks.filter(l=>l.id!=='metro-stadium')){
      const view=presets['landmark-'+lot.id];cityscape.union(view.box);points.push(...view.points);
    }
    const center=cityscape.getCenter(vec());
    presets.icons={at:center.toArray(),offset:[.42,.49,1],points};
    landmarkViews.unshift(['icons','城市地标全景']);
  }
  const resident=new T.Mesh(personModel('commuter',2),new T.MeshStandardMaterial({vertexColors:true}));
  const [gateX,gateZ]=city.founderGate;
  resident.position.set(gateX-.45,0,gateZ);dog.position.set(gateX-.68,0,gateZ-1.12);
  resident.castShadow=true;dog.traverse(part=>{if(part.isMesh)part.castShadow=true;});scene.add(resident,dog);
  presets.founder={at:[gateX-.56,.85,gateZ-.56],offset:[-5,4.5,8.5]};
  if(!plan.stage.has('broadcast'))delete presets.tower;
  if(!plan.stage.has('concert'))delete presets.concert;
  const center=plan.metro.centers[0];
  const [coreX,coreZ]=onBlock(center,center.x,center.z);
  presets.center={at:[coreX,31,coreZ],offset:[104,81,143]};
  if(plan.metro.westHub){
    const [wx,wz]=onBlock(plan.metro.westHub,plan.metro.westHub.x,plan.metro.westHub.z);
    presets.westbay={at:[wx,8,wz],offset:[118,96,134]};
  }
  const bounds=plan.family===2?[-720,652,-650,650]:[-630,plan.family===1?690:495,-570,465];
  const [xmin,xmax,zmin,zmax]=bounds;
  const focus=[(xmin+xmax)/2,1,(zmin+zmax)/2];
  const boundary=[[xmin,zmin],[xmax,zmin],[xmax,zmax],[xmin,zmax]];
  const bearing=[.81,1.30,.55][plan.family]+.19*Math.sin(plan.geography.phase);
  presets.overview={at:focus,offset:[Math.cos(bearing),.99,Math.sin(bearing)]};
  const campCenter=vec(gateX,0,gateZ),cityCenter=vec(22,0,102);
  const sunOffset=vec(),previousShadowCenter=vec();
  let physicalStep=step,overviewPoints;
  const overviewAxis=vec(...presets.overview.offset);
  function fitOverview(){
    const frame=townOverview(overviewPoints,overviewAxis,camera.aspect,25,camera.fov);
    frame.center.toArray(focus);
    controls.maxDistance=frame.distance;
  }
  function surveyOverview(visible){
    overviewPoints=[vec(gateX,1,gateZ)];
    for(let i=1;i<=visible;i++){
      const lot=plan.lots[i];
      if(!lot.block&&!lot.site&&!lot.worldSite&&!['station','airport','broadcast','wheel'].includes(lot.id))continue;
      const p=placement(i);
      if(p)addOverviewBuilding(overviewPoints,p.x,p.y,p.z,p.width,p.depth,p.height,p.yaw);
    }
    fitOverview();
    if(framedView==='overview')place('overview',true);
  }
  function drawStage(visible=step){
    if(!overviewPoints||physicalStep!==visible)surveyOverview(visible);
    physicalStep=visible;
    city.show(visible);landmarksByStage.show(visible);move(lifeTime,visible,streetHour,streetOffset);
    const founded=step>=1;resident.position.y=dog.position.y=founded?.40:0;
    renderer.shadowMap.needsUpdate=true;
    if(currentClimate)updateDaylight(currentClimate);
  }
  let streetHour=10.3,streetOffset=0,lifeTime=0,currentClimate;
  let haze=0,foggy=false;
  const gardens=plan.blocks.filter(b=>b.field&&(b.ward==='village'||b.civic==='park')).map(b=>{
    const [x,z]=onBlock(b,b.x+b.w*.24,b.z+b.d*.19);return [x,.24,z];
  });
  const insects=fireflies(actors,gardens,seed);
  const tint=new T.Color(),cloudTint=new T.Color();
  function applySun(hour,altitude,dusk,night){
    const {cloud}=currentClimate;
    city.lightStreets(T.MathUtils.smoothstep(dusk,.5,.8));
    skyUniform.dusk.value=dusk;skyUniform.night.value=night;skyUniform.cloud.value=cloud;
    water.night.value=dusk*.6+night*.4;water.cloud.value=cloud;
    const phase=(hour-6)*Math.PI/12;
    sunOffset.set(-560*Math.cos(phase)+24,95+485*Math.max(0,altitude),380);
    sun.position.copy(sun.target.position).add(sunOffset);
    sun.intensity=(2.05-dusk*1.05-night*.65)*(1-cloud*.76);
    sun.color.set('#fff0db').lerp(tint.setHex(0xffbb82),dusk).lerp(tint.setHex(0xafc8ec),night);
    light.intensity=(1.22-dusk*.42-night*.29)*(1-cloud*.18);
    light.color.set('#ecf8ff').lerp(tint.setHex(0xa9c1e5),dusk);
    scene.fog.color.set('#c2d7d6').lerp(tint.setHex(0xc0a19a),dusk).lerp(tint.setHex(0x46566d),night)
      .lerp(cloudTint.setHex(0xacb8bc).lerp(tint.setHex(0x47505b),night),cloud*.66);
    skyUniform.horizon.value.copy(scene.fog.color);water.horizon.value.copy(scene.fog.color);
    scene.environmentIntensity=(.66-dusk*.24-night*.12)*(1-cloud*.23);renderer.toneMappingExposure=1.04-dusk*.09-night*.08;
    if(lantern)lantern.emissiveIntensity=.12+dusk*2.3;
    airfieldSun(sun);setWindowEvening(dusk*.90);renderer.shadowMap.needsUpdate=true;
  }
  function updateDaylight(sample){
    const {season,weather,hour,altitude,cloud,dusk,night,rainfall,foggy:mist}=sample;
    currentClimate=sample;haze=cloud;foggy=mist;water.wet.value=rainfall;
    const mode=dusk>.65?'dusk':'day';
    if(document.body.dataset.light!==mode)document.body.dataset.light=mode;
    canopyMaterial.color.set(['#fff4da','#e5f1dc','#ffb668','#edbd7a'][season]);
    reflect(weather,physicalStep,(dusk+night)*.5,applySun);
    applySun(hour,altitude,dusk,night);
  }
  const climate=outdoorClimate(actors,null,updateDaylight,visit?.clock,insects);
  let goal=null,framedView=null,tracked=null,prev=0;
  const trackedMatrix=new T.Matrix4(),trackedPosition=vec(),lastPosition=vec();
  let syncMenu=()=>{};
  const openingStages=new Map();
  function viewOpens(key){
    if(['overview','founder','work','milestone'].includes(key))return 0;
    if(openingStages.has(key))return openingStages.get(key);
    const facility={tower:'broadcast',post:'',apron:'runway',airport:'airport',station:'station',transit:'metro',
      port:'quay',marina:'marina-0',cycle:'pier-south',highway:'overpass-east',concert:'concert',commons:commons?.id};
    let opening=Infinity;
    if(key.startsWith('landmark-'))opening=plan.stage.get(key.slice(9))??Infinity;
    else if(key==='icons')opening=Math.min(...plan.landmarks.filter(l=>l.id!=='metro-stadium').map(l=>plan.stage.get(l.id)));
    else if(facility[key])opening=plan.stage.get(facility[key])??Infinity;
    else{
      const [rx,,rz]=presets[key].at;
      const [x,z]=['market','park','culture','post'].includes(key)?surveyed(rx,rz):[rx,rz];
      const radius=['center','neighborhood'].includes(key)?48:key==='homes'?27:23;
      for(const [i,l] of plan.lots.entries()){
        if(!l.block)continue;
        if(key==='villas'&&l.block.ward!=='villas'||['neighborhood','village'].includes(key)&&l.block.ward!=='village')continue;
        const b=l.block,[bx,bz]=l.plot?[l.plot.x,l.plot.z]:b.region==='south'?surveyed(b.x,b.z):[b.x,b.z];
        if((key==='neighborhood'||Math.hypot(bx-x,bz-z)<radius)&&i<opening)opening=i;
      }
    }
    openingStages.set(key,opening);return opening;
  }
  function place(key,instant=false){
    if(viewOpens(key)>physicalStep)key=physicalStep?'overview':'founder';
    framedView=key;tracked=null;controls.minDistance=key==='work'||key==='founder'?4:24;
    const p=presets[key],at=vec(...p.at),eye=vec(...p.offset);
    if(['market','park','culture','post'].includes(key)){
      const [x,z]=surveyed(at.x,at.z);at.x=x;at.z=z;
    }
    if(key==='overview')eye.setLength(controls.maxDistance);
    else if(p.radius)eye.setLength(constructionDistance(p.radius,camera));
    else if(p.points)eye.normalize().setLength(fitDistance(at,eye,p.points)*1.09);
    else if(key==='neighborhood')eye.setLength(fitDistance(at,eye,districtCorners));
    else eye.multiplyScalar(1.15*Math.max(1,Math.min(1.8,.92/camera.aspect)));
    constrainCityTarget(at,eye.length(),controls.maxDistance,boundary,focus);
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
    fitOverview();
    if(framedView==='overview'||framedView==='neighborhood'||presets[framedView]?.points||presets[framedView]?.radius)place(framedView,true);
  }
  function manualView(){
    goal=null;framedView=null;tracked=null;
    syncMenu();
  }
  function zoom(factor){
    delta.subVectors(camera.position,controls.target);
    if(factor>1&&delta.length()*factor>=controls.maxDistance){place('overview',true);return;}
    manualView();
    delta.setLength(T.MathUtils.clamp(delta.length()*factor,controls.minDistance,controls.maxDistance));
    camera.position.copy(controls.target).add(delta);
  }
  controls.addEventListener('start',manualView);
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{prev=0;});
  if(query.get('light')==='dusk')climate.jump(18.55);
  drawStage();resize();place(Object.hasOwn(presets,requested)?requested:step?'overview':'founder',true);
  let drag=climate.state.dragMode,atNear=false,atFar=false;setReviewDragMode(controls,drag);
  const syncBar=climate.sync=connectSceneControls(()=>({drag,paused:climate.state.paused,atNear,atFar,climate:climate.controls()}),{
    drag(mode){drag=mode;climate.set('dragMode',mode);setReviewDragMode(controls,mode);},
    pause:climate.pause,climate:climate.set,switchSeason:climate.switchSeason,jump:climate.jump,
    zoom(closer){zoom(closer?.78:1/.78);}
  });
  const milestones=cityStops(plan);
  const subjectMeshes=actors.children.filter(o=>o.userData.workSteps);
  const streetActors=actors.children.filter(o=>o.userData.personTitle||o.userData.vehicleTitle);
  const movers=[...new Set([...subjectMeshes,...streetActors])];
  const liveParts=[...city.targets,...landmarksByStage.groups.values(),...movers,resident,dog];
  resident.userData.personTitle='先行居民';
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
    const icon=presets['landmark-'+lot.id];
    if(icon?.box){
      const box=icon.box,size=box.getSize(vec()),center=box.getCenter(vec());
      const {angle,width,depth}=lot.worldSite??lot.plot;
      return {x:center.x,y:Math.max(0,box.min.y),z:center.z,yaw:lot.constructionKind==='bridge'?0:angle,
        width:width??size.x,depth:depth??size.z,height:size.y,name:lot.name};
    }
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
    const lot=plan.lots[index],box=presets['landmark-'+lot.id]?.box;
    let high=lot.block?.highrise||landmark?145:Math.max(site.height*1.8,20);
    if(box)high=Math.max(2,box.max.y-floor+.3);
    return revealBuilt([replica],floor,high,()=>{replica.removeFromParent();replica.userData.dispose();});
  },entry=>{
    if(entry.step===1)return {points:[vec(gateX-.45,0,gateZ)]};
  });
  function describeActor(mesh,slot){
    const ids=mesh.userData.actorIds,id=ids?.[slot];
    const subject=ids?{node:mesh,slot:()=>ids.subarray(0,mesh.count).indexOf(id)}:mesh;
    const readActivity=mesh.userData.activity?()=>mesh.userData.activity(id,streetHour):undefined;
    inspectObject({readActivity,note:readActivity?.(),name:mesh.userData.personTitle??mesh.userData.vehicleTitle,kind:mesh.userData.personTitle?'人物':'交通工具',seed},subject);
  }
  const kinds=new Map(modernSources.map(a=>[a.id,groupNames[a.group]]));
  function describe(index,hit,present=inspectObject){
    const lot=plan.lots[index];if(!lot)return;
    const site=sites.get(index);if(site){inspectSite(site,seed);return;}
    const regions={island:'中心城区',south:'南湾',port:'智造港'};
    const voice=/^(harbor-train|express|aircraft)-/.test(lot.id)?'vehicle'
      :/^(yacht-|ferry-|feeder$|islet-ferry$)/.test(lot.id)?'vessel':lot.constructionKind;
    const data={name:lot.name,voice,seed,step:index,area:regions[lot.block?.region??lot.access?.[0]],kind:index===0?'同行动物':({bridge:'通行设施',landmark:'城市地标'}[lot.constructionKind]??kinds.get(lot.kind)??'城镇设施')};
    if(index===0){present(data,dog);return;}
    const family=landmarkDesigns[lot.design]?.family;
    data.note=({sports:'公共体育场馆',culture:'公共文化场馆',tower:'观景塔楼',bridge:'跨水通道'})[family];
    const landmark=landmarksByStage.groups.get(lot.id),actor=vehicle(index);
    const parts=subjectMeshes.flatMap(node=>(node.userData.partsForStep.get(index)??[]).map(id=>({
      node,slot:()=>node.userData.actorIds.subarray(0,node.count).indexOf(id)
    })));
    if(parts.length){
      present(data,parts,
        {nativeFollow:()=>Boolean(tracked&&tracked===actor?.mesh)||framedView==='work'&&workTrack===index});
      return;
    }
    if(landmark){present(data,landmark);return;}
    const owned=city.objects.preview(lot.id);
    if(owned.object.children.length){present(data,owned.object,{dispose:owned.dispose});return;}
    owned.dispose();
    const dedicated=city.targets.find(o=>!o.isMesh&&o.userData.stepAtHit?.(hit??{})===index);
    const assembly=city.assembly(index);
    present(data,dedicated?[dedicated,assembly]:assembly,{dispose:assembly.userData.dispose});
  }
  connectInspector({scene,camera,controls,stopTracking(){workTrack=null;manualView();}},()=>sites.mark(null),(index,present)=>describe(index,null,present),sites);
  let workTrack=null;
  function locateWork(index,inspect=true){
    sites.mark(index);const site=sites.get(index);
    if(!site&&index>step)return;
    if(inspect)describe(index);
    const pos=placement(index);if(!pos)return;
    const lot=plan.lots[index];
    if(!site&&presets['landmark-'+lot.id]?.points){place('landmark-'+lot.id,true);return;}
    const subject=site?null:vehicle(index);
    const bounds=site&&constructionBounds(site);
    const point=bounds?bounds.center:vec(pos.x,pos.y+Math.min(14,pos.height??2)*.55,pos.z);
    if(subject){
      subject.mesh.getMatrixAt(subject.slot,trackedMatrix);point.setFromMatrixPosition(trackedMatrix);
    }
    const span=Math.min(145,Math.max(pos.width??4,pos.depth??4,pos.height??4));
    const a=(pos.yaw??0)+.65,dist=Math.max(24,span*2.1)*Math.max(1,1.2/camera.aspect);
    presets.work={at:point.toArray(),offset:vec(Math.sin(a),.78,Math.cos(a)).setLength(dist).toArray(),radius:bounds?.radius};
    place('work',true);
    if(subject){lastPosition.copy(point);workTrack=index;}
  }
  function pickObject(caster){
    const hit=caster.intersectObjects(liveParts.filter(o=>o.visible),true).find(candidate=>{
      for(let node=candidate.object;node;node=node.parent)if(!node.visible)return false;
      return true;
    });
    if(!hit)return {};
    let obj=hit.object;while(obj&&!obj.userData.stepAtHit)obj=obj.parent;
    return {hit,index:obj?.userData.stepAtHit(hit),obj};
  }
  const rays=new T.Raycaster();let down=null;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  onObjectPick(canvas,e=>{
    if(document.documentElement.hasAttribute('data-immersed')||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const b=canvas.getBoundingClientRect();rays.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
    tracked=null;workTrack=null;
    for(const mesh of movers)mesh.boundingSphere=null;
    const work=sites.hit(rays,liveParts);sites.mark(work);
    if(work!==null){inspectSite(sites.get(work),seed);return;}
    const {hit,index,obj}=pickObject(rays);
    if(index>0||index===0&&obj===dog){describe(index,hit);return;}
    if(hit&&(hit.object.userData.personTitle||hit.object.userData.vehicleTitle)){
      describeActor(hit.object,hit.instanceId);return;
    }
    clearObject();
  });
  syncMenu=connectSceneMenu(()=>({views:[['overview', '全城鸟瞰'], ['founder','先行居民'], ['center', '市中心'], ['westbay', '西湾科教园'], ['tower', '电视塔'], ['neighborhood','住宅区全景'], ['homes', '居民区'], ['village','花园村落'], ['villas','别墅街坊'], ['culture', '博物馆区'], ['market', '商业街'], ['park', '植物园'], ['commons', '社区公园'], ['marina', '游艇港'], ['cycle', '滨水骑行道'], ['post', '邮政钟楼'], ['port', '工业区'], ['airport', '机场'], ['apron', '停机坪'], ['station', '中央车站'], ['highway', '城际高速'], ['transit', '跨海交通'], ['concert', '音乐厅'],...landmarkViews].filter(([key])=>Object.hasOwn(presets,key)).map(([key,label])=>[key,label,viewOpens(key)>physicalStep]),view:framedView,
    build:{seed,step,settledStep:physicalStep,max,milestones,progress,seeds:[[0,'大陆曲岸'],[1,'大陆与近海小岛'],[4,'环海大岛']],land:plan.land,event:step?plan.lots[step].name:'一人一犬',develop:import.meta.env.DEV&&query.get('develop')==='1'}
  }),(action,value)=>{
    if(action==='workState'&&Number(value?.seed)===seed){
      sites.state(value);
      if(value.live){progress=Math.max(0,Math.min(max,value.progress));if(step!==progress)showStage(progress);}
      if(!value.live)workTrack=null;
    }
    if(action==='workLocate'&&sites.live&&Number(value?.seed)===seed)locateWork(value.step,value.inspect);
    if(action==='view'&&Object.hasOwn(presets,value))place(value);
    if(typeof __TOWN_PRODUCTION__ !== 'undefined')return;
    if(action==='step'||action==='stage')showStage(Number(value));
    if(action==='milestone'){
      showStage(Number(value));describe(step);
      const lot=plan.lots[step],block=lot.block;
      const vehicle={'ferry-0':'ferry0','harbor-train-0':'train0_0','aircraft-2':'airliner2'}[lot.id];
      const actor=vehicle&&actors.getObjectByName(vehicle);
      if(presets['landmark-'+lot.id]?.points){
        place('landmark-'+lot.id,true);
      }else if(actor?.count){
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
      showStage(action==='master'?max:progress);place(step?'overview':'founder',true);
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
    tracked=null;step=Math.max(0,Math.min(max,Math.floor(value)));drawStage(sites.visualStep(step));if(framedView&&viewOpens(framedView)>physicalStep)place(step?'overview':'founder',true);syncMenu();
  }
  parent.postMessage({type:'era-location',townName:plan.name,...(explicit?{seed}:{}),step:query.get('step')},location.origin);
  function focusShadows(distance){
    const site=sites.activeSite,sc=sun.shadow.camera;
    const extent=Math.max(16,Math.ceil(distance*.78*Math.max(1,camera.aspect)/4)*4);
    const closeSite=site && extent<440 && site.position.distanceToSquared(controls.target)<extent**2;
    const camp=physicalStep===0;
    const cityExtent=Math.min(820,Math.max(220,extent));
    let width=camp?15:cityExtent,height=camp?15:cityExtent;
    if(closeSite)width=height=extent;
    if(sc.right!==width || sc.top!==height){
      Object.assign(sc,{left:-width,right:width,bottom:-height,top:height});sc.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate=true;
    }
    sun.shadow.normalBias=(camp || closeSite) ? .015 : .06 + (width/760)*.10;
    // Limit the offset to local shadow texel size so buildings and hillside trees stay grounded.
    sun.shadow.bias=closeSite ? -Math.min(.00016,2*width/sun.shadow.mapSize.x/(sc.far-sc.near)) : -.00016;
    previousShadowCenter.copy(sun.target.position);
    if(camp){
      sun.target.position.copy(campCenter);
      sun.position.copy(sun.target.position).add(sunOffset);
    }else if(closeSite){
      shadowFocus(sun,controls.target,sunOffset,site);
    }else{
      const anchor=width>=700?cityCenter:controls.target;
      shadowFocus(sun,anchor,sunOffset);
    }
    if(!previousShadowCenter.equals(sun.target.position))renderer.shadowMap.needsUpdate=true;
  }
  function frame(now){
    if(document.hidden||sceneParked()){prev=0;return;}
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
    const near=T.MathUtils.clamp(distance*.018,.30,12),far=Math.max(2800,distance+2200);
    if(Math.abs(camera.near-near)>.01||Math.abs(camera.far-far)>10){camera.near=near;camera.far=far;camera.updateProjectionMatrix();}
    const visibility=1-haze;
    scene.fog.near=foggy?distance*.39:distance*(.82+.15*visibility)+90+65*visibility-haze*55;
    scene.fog.far=distance+(foggy?155:720+180*visibility-haze*365);
    streetHour=climate.hour;streetOffset=climate.state.offset;lifeTime=elapsed;sites.animate(elapsed,streetHour>=6&&streetHour<19,climate.state.paused?0:dt*Number(climate.state.speed));
    const presented=sites.visualStep(step);if(physicalStep!==presented)drawStage(presented);
    move(elapsed,presented,streetHour,streetOffset);
    const atRest=streetHour<6.5||streetHour>=21;
    resident.visible=!(sites.get(1)?.crew.visible)&&(!atRest||!presented);
    resident.rotation.z=atRest&&!presented?-Math.PI/2:0;
    resident.position.y=presented?.40:atRest?.19:0;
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
    focusShadows(distance);
    city.animate(elapsed,physicalStep);water.time.value=elapsed;updateInspector();renderer.render(scene,camera);
    scenePainted();
    if(!$('status').hidden)$('status').hidden=true;
  }
  renderer.setAnimationLoop(frame);
}
start().catch(e=>{console.error(e);$('status').textContent='场景载入失败。请使用支持 WebGL 2 的浏览器并刷新。';});
