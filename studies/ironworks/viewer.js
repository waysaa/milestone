import {addWorksModels} from './works-infill-models.js';
import {addOverviewBuilding,townOverview} from '../creek-hamlet/source/town-overview.js';
import {dressRoof,winterPaint} from '../creek-hamlet/source/winter-surface.js';
import {fireflies} from '../creek-hamlet/source/fireflies.js';
import {shadowFocus} from '../creek-hamlet/source/shadow-focus.js';
import {campTrail,groundFigure} from '../creek-hamlet/source/ground-survey.js';
import {onObjectPick,connectInspector,inspectObject,inspectSite,clearObject,updateInspector} from '../creek-hamlet/source/object-detail.js';
import {constructionSites,revealBuilt,constructionBounds,constructionDistance} from '../creek-hamlet/source/construction-sites.js';
import {connectSceneMenu,scenePainted,sceneParked,sceneVisit} from '../creek-hamlet/source/scene-menu.js';
import {industryStops} from '../creek-hamlet/source/growth-stops.js';
import {connectSceneControls,setReviewDragMode} from '../creek-hamlet/source/scene-controls.js';
import * as T from 'three';
import {outdoorClimate} from '../creek-hamlet/source/outdoor-climate.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {modelLoader} from '../creek-hamlet/source/model-loader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import wasmURL from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import wrapperURL from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import {readModelBytes} from '../sail-harbor/model-bytes.js';
import modelURL from './greywick.glb.gz?url';
import engineURL from './plant-engines.glb.gz?url';
import processURL from './process-works.glb.gz?url';
import regionalURL from './industrial-regions.glb.gz?url';
import {operate} from './operations.js';
import {followCamera} from './follow-camera.js';
import {mainPose} from './rail-circuits.js';
import {atmosphere} from './atmosphere.js';
import {wayside} from './wayside.js';
import {groundSurface} from './ground.js';
import {borough} from './borough.js';
import {guide,makeStudio} from './guide.js';
import {networkMap} from './network-map.js';
import {region} from './region-traffic.js';
import {surveyIndustry,industrialFamily,industrialTopology,industrialConstruction,industrialPlanVersion} from './industrial-plan.js';
import {fitValley,terminalWorks,railBridgeSpans} from './industrial-ground.js';
import dogUrl from '../creek-hamlet/models/dog.glb?url';

const $=id=>document.getElementById(id);
const views=[
  {key:'camp',name:'先行居民',note:'厂址旁的先行工人和看守犬',at:[-7.6,1,4.3],offset:[7,4,10],span:9},
  {key:'works',name:'铁厂与车站',note:'灰湾中央站、炼钢厂与交易所大街',at:[-9,7,3],offset:[31,40,85],span:90},
  {key:'borough',name:'全城鸟瞰',note:'西岭煤矿、中央钢厂与东岸动力场沿铁路展开',at:[-6,5,4],offset:[29,70,85],span:151},
  {key:'valley',name:'河谷全域',note:'北坡与南岸住宅、东西两侧的工业区和河口港由公路连通',at:[-9,4,4],offset:[5,80,99],span:428},
  {key:'northhomes',name:'北坡工人新村',note:'通勤巴士在住宅街候客，正反向班次均可前往钢厂',at:[-111,4,-161],offset:[22,30,42],span:82},
  {key:'southhomes',name:'南岸居住区',note:'南岸住宅、诊疗所与河口仓储港之间运行联运班车',at:[-141,4,170],offset:[12,29,38],span:86},
  {key:'outerpit',name:'西岭煤矿货站',note:'矿井、煤斗与装车场位于西部谷地',at:[-288,5,-72],offset:[22,16,34],span:49},
  {key:'outerworks',name:'东原联合工厂',note:'矿石货车经过厂门，车间内锻锤与轧机连续作业',at:[241,4.5,-99],offset:[-32,26,18],span:52},
  {key:'foundry',name:'东原铸管场',note:'从木模车间沿炉前走到铸管龙门架与成品堆场',at:[226,4,-52],offset:[8,20,37],span:44},
  {key:'estuary',name:'河口仓储港',note:'粮仓、装卸雨棚和通往南岸住宅区的公路桥',at:[75,4,128],offset:[22,20,30],span:49},
  {key:'mineral',name:'跟随跨区矿列',note:'西岭装煤台发车，经中央接收台、北渠铁桥抵达东原厂区',at:[0,8,0],offset:[14,9,-18],span:25},
  {key:'commute',name:'跟随跨区通勤车',note:'北坡工人新村、煤矿和中央钢厂循环通勤',at:[0,3,0],offset:[1,.48,.13],span:11.5},
  {key:'high',name:'商业大街',note:'店铺面向电车线，汽车沿两侧车道行驶',at:[-41,3.8,51],offset:[-24,7,-1.6],span:23},
  {key:'station',name:'中央车站',note:'架空站棚下的通勤客车与站前广场',at:[-22,4.6,34],offset:[11,7.4,11.5],span:21},
  {key:'mine',name:'西岭矿区',note:'双轮井架、筛煤输送栈桥与北岸纺纱厂',at:[-117,6,-15],offset:[24,20,35],span:47},
  {key:'power',name:'东岸动力厂',note:'汽轮机、配电场与运河谷物筒仓',at:[111,4.6,-12],offset:[18,17,37],span:45},
  {key:'motor',name:'跟随公共汽车',note:'公共汽车经由商街、中央站前往东埠',at:[0,2,45],offset:[14,4.2,1.8],span:12},
  {key:'tram',name:'有轨电车',note:'架空线下的双端电车沿大道停站折返',at:[0,2,48],offset:[16,6,2.8],span:14},
  {key:'motorpool',name:'东埠汽车总站',note:'公路桥东侧的客车售票所、修理总库和消防车房',at:[96,3,47],offset:[18,14,24],span:33},
  {key:'rolling',name:'露天轧钢场',note:'倾转炉、锻锤与轧机把钢坯加工成形',at:[25,3,-46],offset:[12,10,20],span:23},
  {key:'south',name:'南街公建',note:'实业学校、互助会堂和工人诊疗所沿市政街排开',at:[-33,3,78],offset:[-18,12,-28],span:38},
  {key:'dock',name:'运河货埠',note:'筒仓、理货所、泊位与拖轮',at:[59,3.2,0],offset:[20,14,27],span:34},
  {key:'furnace',name:'高炉炉前',note:'铸铁槽上方是环形检修台，两座高炉共用后方热风炉组',at:[9,8,-11],offset:[20,12,39],span:29},
  {key:'assembly',name:'机修车间',note:'锯齿顶为车间采光，东侧新跨正在架设屋架',at:[-23,4,-2],offset:[18,10,37],span:27},
  {key:'yard',name:'钢材装卸线',note:'两端调车机交替牵引平车，桥式起重机在料场与车厢之间移运钢束',at:[-14,3,9],offset:[11,9,24],span:17},
  {key:'bridge',name:'运河铁桥',note:'两股正线在铆接桁架内越过运河',at:[43,2,20],offset:[17,10,25],span:25},
  {key:'train',name:'跟随货列',note:'蒸汽机车牵引煤车与钢材平车通过厂前正线',at:[0,2.4,19],offset:[11,5.5,21],span:17},
  {key:'terrace',name:'工人街',note:'后坡排屋沿厂后道路布置，工人从石阶进入厂区',at:[-23,5,-52],offset:[9,42,22],span:37},
];
const params=new URLSearchParams(location.search);
async function start() {
  const canvas=$('scene'),renderer=new T.WebGLRenderer({canvas,antialias:true,stencil:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  const scene=new T.Scene();
  scene.background=new T.Color(0xb3c5ce);scene.fog=new T.FogExp2(0xb0c2cb,.0026);
  const hemi=new T.HemisphereLight(0xd8e8f5,0x918573,1.16);
  scene.add(hemi);
  const sun=new T.DirectionalLight(0xffe2ba,2.46);
  sun.position.set(-61,61,6);sun.target.position.set(-2,0,-5);
  sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
  Object.assign(sun.shadow.camera,{left:-85,right:85,top:75,bottom:-75,near:4,far:1600});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00022;sun.shadow.normalBias=.065;sun.shadow.radius=2;
  scene.add(sun,sun.target);
  const camera=new T.PerspectiveCamera(35,1,.25,3600);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.enableZoom=false;controls.screenSpacePanning=false;
  controls.maxPolarAngle=Math.PI*.474;controls.minPolarAngle=.12;controls.target.set(0,5,0);
  controls.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.PAN};
  controls.touches={ONE:T.TOUCH.ROTATE,TWO:T.TOUCH.PAN};
  const rawSeed=params.get('seed'),visit=sceneVisit(rawSeed);
  const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const seed=/^\d{1,10}$/.test(rawSeed??'')&&Number(rawSeed)<=0xffffffff?Number(rawSeed):visit?.seed??randomSeed();
  const version=Number(params.get('planVersion'))||industrialPlanVersion;
  const plan=surveyIndustry(seed,version),construction=industrialConstruction(plan),{mineralPose}=plan.rail;
  const world=new T.Group(),running=new T.Group(),effects=new T.Group(),stops=new T.Group();
  world.rotation.y=plan.angle;scene.add(world);world.add(running,effects,stops);
  const environment=atmosphere(scene,renderer,world,effects,plan,construction);
  const dracoManager=new T.LoadingManager();
  dracoManager.setURLModifier(url=>url.endsWith('draco_decoder.wasm')?wasmURL:wrapperURL);
  const draco=new DRACOLoader(dracoManager).setWorkerLimit(3);
  const loader=modelLoader().setDRACOLoader(draco);
  const urls=plan.process?[modelURL,engineURL,processURL]:[modelURL,engineURL];
  let model,rest;
  try{
    [model,...rest]=await Promise.all([...urls,...(version>=5?[regionalURL]:[])].map(async url=>
      (await loader.parseAsync((await readModelBytes(url)).buffer,'')).scene));
  }finally{draco.dispose();}
  const regionalKit=version>=5?rest.pop():null;
  const kits=rest;
  const paints=new Map(),worksBuilt={value:0};
  model.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=true;o.receiveShadow=true;
    // The packed solids are double sided. Use their backs for the shadow pass
    // so a roof, masonry facade or station coping cannot shadow its own skin.
    if(['valley','ridge'].includes(o.material.name))o.material.shadowSide=T.FrontSide;
    else if(!['leaf','grass','scrub'].includes(o.material.name))o.material.shadowSide=T.BackSide;
    groundSurface(o.material,worksBuilt,plan.biome??0);
    paints.set(o.material.name,o.material);
    if(o.material.map)o.material.map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6);
  });
  // These UV-mapped engines use materials already loaded for the railway and motor fleet.
  for(const kit of kits){
    kit.traverse(part=>{if(part.isMesh)part.material=paints.get(part.material.name)??part.material;});
    model.add(...kit.children.slice());
  }
  if(regionalKit){
    const maxAniso=Math.min(renderer.capabilities.getMaxAnisotropy(),6);
    const needed=new Set(plan.items.flatMap(i=>i.styles?Object.values(i.styles).map(s=>'IW_'+s.key):[]));
    regionalKit.traverse(part=>{
      if(!part.isMesh)return;
      part.castShadow=true;part.receiveShadow=true;
      part.material.shadowSide=T.BackSide;
      if(part.material.map)part.material.map.anisotropy=maxAniso;
      if(part.material.normalMap)part.material.normalMap.anisotropy=maxAniso;
    });
    for(const child of regionalKit.children.slice()){
      if(!needed.has(child.name))continue;
      child.userData.worksGroup='住宅'; // apply roof-normal winter snow cleanly to all regional buildings & factories
      model.add(child);
    }
  }
  // These three workshops use their facade palette for an exposed pitched roof.
  const workshopRoofs={coal_screen:'oxide',textile_press:'teal',glass_lehr:'brick'};
  if(version>=4)addWorksModels(model,paints,plan.items);
  for(const root of model.children){
    const item=root.name.startsWith('IW_')?plan.items.find(i=>i.key===root.name.slice(3)):null;
    if(['住宅','商铺','城镇'].includes(item?.group??root.userData.worksGroup)){
      root.traverse(o=>{
        if(!o.isMesh||/industrial_(glass|lit)/.test(o.material.name))return;
        o.material=winterPaint(o.material,'roof');
      });
      continue;
    }
    if(item&&(item.service||!['住宅','铁路','工矿','商铺','城镇','水运'].includes(item.group)))continue;
    root.traverse(o=>{
      if(!o.isMesh)return;
      if(['valley','ridge'].includes(o.material.name)){
        o.material=winterPaint(o.material,'land',o.material.name==='valley'?'mix(1.,grass*(1.-works*.8)*(1.-streets*.65),worksBuilt)':'1.0');
        o.material.shadowSide=T.FrontSide;
      }else if((['roof','slate','copper','zinc'].includes(o.material.name)||workshopRoofs[item?.key]===o.material.name)&&
        (item||root.userData.worksGroup||/Machine_hall|Blast_furnaces|Freight_depot/.test(root.name)))o.material=winterPaint(o.material,'roof');
    });
  }
  const regionalLitMats=[];
  model.traverse(o=>{if(o.isMesh&&o.material.name?.includes('industrial_lit')&&!regionalLitMats.includes(o.material))regionalLitMats.push(o.material);});
  const run=operate(model,running,plan.rail,plan);
  const town=borough(model,world,plan,construction),studio=makeStudio(scene.environment);
  const civilWorks=new T.Group();world.add(civilWorks);
  const landscape=fitValley(model,plan,construction),terminals=terminalWorks(civilWorks,plan,construction,paints,model);
  const dog=(await modelLoader().loadAsync(dogUrl)).scene,founder=town.assets.get('mechanic').template.clone(true);
  const firstHome=Math.min(...[...town.assets.values()].filter(a=>a.item.group==='住宅').flatMap(a=>a.locations.map(p=>p.stage)));
  const [dogX,dogY]=plan.camp??plan.map(-7,-4),founderX=dogX-1.25,founderY=dogY-.4;
  dog.position.set(dogX,0,-dogY);founder.position.set(founderX,0,-founderY);
  world.add(model,dog,founder);
  const campGround=[];
  model.getObjectByName('Greywick_valley_and_tree_line').traverse(part=>{
    if(part.isMesh&&part.material.name==='valley')campGround.push(part);
  });
  groundFigure(dog,campGround,0);
  const founderHeight=groundFigure(founder,campGround,0);
  views.find(v=>v.key==='camp').at=[(dogX+founderX)/2,founderHeight+.95,-(dogY+founderY)/2];
  const overviewAxis=new T.Vector3(5,80,99),campPoint=world.localToWorld(founder.position.clone());
  let overviewPoints=[campPoint],overview,atOverview=false;
  function fitOverview(){
    overview=townOverview(overviewPoints,overviewAxis,camera.aspect,20,camera.fov);
  }
  const switches=wayside(stops,town,plan);
  world.updateMatrixWorld(true);
  const preferred=new T.Vector3(),manualDirection=new T.Vector3();
  let chase,chaseRadius=0,manualHeading=false;
  function chasePosition(target,ideal,position,length,dt){
    // The empty valley and every stationary camera need no collision survey.
    chase??=followCamera(town,model,world);
    chase.frameVehicle(target,ideal,position,Math.min(2.25,length*.14),dt);
  }
  for(const [key,site] of [['furnace','blast_furnace'],['assembly','works_hall']]){
    const refit=plan.centralRoles.find(r=>r.site===site),item=plan.items.find(r=>r.key===refit.id.split('/')[0]);
    Object.assign(views.find(v=>v.key===key),{name:item.name,note:item.detail,at:[refit.x,5,-refit.y]});
  }
  if(plan.modules){
    for(const [key,m,span] of [['furnace',plan.modules.furnace,54],['assembly',plan.modules.hall,67]]){
      const {box}=m,[x,y]=m.world(...(key==='furnace'?[10,12]:[-28,5]));
      Object.assign(views.find(v=>v.key===key),{at:[x,key==='furnace'?10:8,-y],span,projected:true,
        offset:[box.s+.26*box.c,.59,box.c-.26*box.s]});
    }
    views.find(v=>v.key==='station').span=42;
    const box=plan.modules.hall.box;
    Object.assign(views.find(v=>v.key==='works'),{at:[box.x,5,-box.y],span:79,projected:true});
  }
  views.find(v=>v.key==='works').name=plan.items.find(item=>item.key===plan.coreHall.split('/')[0]).name+(plan.modules?'厂区':'与中央站');
  views.find(v=>v.key==='works').note=plan.rail.stops[2];
  Object.assign(views.find(v=>v.key==='mineral'),{name:'跟随跨区货列',note:plan.rail.cargoName+'沿厂区专线运往'+plan.rail.stops[2]});
  Object.assign(views.find(v=>v.key==='yard'),{name:'厂前装卸线',note:'桥式起重机在平车和料场之间移运'+plan.rail.cargoName});
  views.find(v=>v.key==='valley').note=plan.name+' · '+plan.yards.map(y=>y.name).join('、');
  for(const [i,rows] of plan.river.islands.entries()){
    const bar=rows[Math.floor(rows.length/2)];
    views.push({key:'bar-'+(i+1),name:'河心洲 '+(i+1),note:plan.river.name,
      at:[bar.x,-1,-bar.y],offset:[18,58,54],span:76});
  }
  for(const [i,y] of plan.yards.entries())views.push({key:'factory-'+(i+1),name:y.name,note:y.name+' · 原料收发线与生产车间',
    at:[y.x,5,-y.y-y.bank*32],offset:[12,28,54],span:77});
  if(plan.process){
    const d=plan.process;
    views.push({key:'process',name:d.name+'全景',note:plan.name,at:[d.center[0],3,-d.center[1]],offset:[.2,.91,1],span:d.span,projected:true});
    views.push({key:'transfer',name:'跟随厂际货运电车',note:plan.rail.cargoName+'随专线在三道工序间交接',at:[0,2,0],offset:[12,7,18],span:17});
  }
  let time=0,preset=views.find(v=>v.key==='valley'),clockPrevious,lastShadow=-1,selection=null,solo=false,light=0;
  let goal=null,followBearing=null,lastSim=-1,lastHour=-1,lastLight=-1,lastCloud=-1;
  const at=new T.Vector3(),eye=new T.Vector3(),delta=new T.Vector3(),track=new T.Vector3(),prior=new T.Vector3();
  for(const [i,y] of plan.estates.entries())views.push({key:'mill-'+(i+1),name:y.name,note:y.name+' · 临街作业场',
    at:[y.center[0],4,-y.center[1]],offset:[15,22,34],span:66});
  const islandStations=plan.river.islands.flatMap(rows=>[rows[0].y,rows.at(-1).y]);
  const [xmin,ymin,xmax,ymax]=[-445,Math.min(-290,...islandStations),421,Math.max(295,...islandStations)];
  const panMin=new T.Vector3(xmin,-4,-ymax),panMax=new T.Vector3(xmax,75,-ymin);
  const marker=new T.Mesh(new T.RingGeometry(.72,.86,48),new T.MeshBasicMaterial({color:0xe4af64,side:T.DoubleSide,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);
  function layout() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.clearViewOffset();
    const panel=[$('guide'),$('network')].find(p=>!p.hidden);
    if(panel&&w>850)camera.setViewOffset(w,h,panel.clientWidth*.5,0,w,h);
    camera.updateProjectionMatrix();fitOverview();
    if(atOverview)choose(preset,true);
  }
  function target(out) {
    if(!selection&&preset.key==='construction')return world.localToWorld(out.fromArray(preset.at));
    if(selection)return solo?out.copy(selection.asset.center):world.localToWorld(town.worldCenter(selection,out));
    if(preset.key==='valley')return out.copy(overview.center);
    if(preset.projected)return world.localToWorld(out.fromArray(preset.at));
    if(preset.key==='transfer')return world.localToWorld(town.worldCenter(town.assets.get('process_motor').locations[0],out));
    if(preset.key==='camp')return world.localToWorld(out.fromArray(preset.at));
    out.fromArray(preset.at);
    if(preset.key==='mineral'){const p=mineralPose(time);out.set(p.x,p.z+1.7,-p.y);}
    else{const [x,y]=plan.map(out.x,-out.z);out.x=x;out.z=-y;}
    if(preset.key==='train'){const p=(plan.trains?.main??mainPose)(time);out.set(p.x,p.z+1.7,-p.y);}
    if(preset.key==='motor')town.worldCenter(town.assets.get('bus').locations[0],out);
    if(preset.key==='tram')town.worldCenter(town.assets.get('tram').locations[0],out);
    if(preset.key==='commute')town.worldCenter(town.assets.get('district_bus').locations[0],out);
    return world.localToWorld(out);
  }
  function roadSubject() {
    if(solo)return null;
    if(selection)return ['regional','motor','tram','passenger','lighter','tug','processMotor','processShipment','processBoat'].includes(selection.asset.item.service)?selection:null;
    if(preset.key==='transfer')return town.assets.get('process_motor').locations[0];
    if(preset.key==='tram')return town.assets.get('tram').locations[0];
    if(preset.key==='motor')return town.assets.get('bus').locations[0];
    if(preset.key==='commute')return town.assets.get('district_bus').locations[0];
    return null;
  }
  function transportBearing(){
    const placed=roadSubject();
    if(placed?.pose)return placed.pose.angle+plan.angle;
    if(selection||solo)return null;
    if(preset.key==='train')return (plan.trains?.main??mainPose)(time).angle+plan.angle;
    if(preset.key==='mineral')return mineralPose(time).angle+plan.angle;
    return null;
  }
  function roadDirection(heading,out){
    if(manualHeading)return out.copy(manualDirection).applyAxisAngle(T.Object3D.DEFAULT_UP,heading);
    const lateral=selection?.asset.item.key==='district_lorry'?1:.66;
    return out.set(.92,.65,lateral).applyAxisAngle(T.Object3D.DEFAULT_UP,heading).normalize();
  }
  function framing() {
    target(at);
    const span=selection?Math.max(2.2,selection.asset.size.length()*(solo?.76:1.12)):preset.span;
    let length=span/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
    length*=Math.max(1,(preset.key==='valley'?2.14:1.45)/camera.aspect);
    if(preset.radius)length=constructionDistance(preset.radius,camera);
    if(!selection&&preset.key==='valley')length=overview.distance;
    const bearing=transportBearing();
    if(bearing!==null){
      followBearing=bearing;chaseRadius=length;
      roadDirection(bearing,preferred).multiplyScalar(length);
      chasePosition(at,preferred,eye,length,0);
    }else{
      eye.fromArray(selection?[.61,.39,1]:preset.offset).normalize();
      if(!solo&&preset.key!=='valley')eye.applyAxisAngle(T.Object3D.DEFAULT_UP,plan.angle);
      eye.multiplyScalar(length).add(at);
    }
  }
  let syncBar=()=>{},syncMenu=()=>{};
  function viewBuilt(p){
    if(!p)return false;
    if(['camp','valley','borough','construction'].includes(p.key)||p.key.startsWith('bar-'))return true;
    const specific={works:plan.coreHall,station:'central_station/0',commute:'district_bus/0',motor:'bus/0',tram:'tram/0',
      mineral:'mineral-bridge',bridge:'rail-bridge',train:'rail-bridge',transfer:plan.process?.motorId,process:plan.process?.works[0],
      yard:'rail-bridge',dock:'works-quay',estuary:'estuary-quay',furnace:plan.centralRoles.find(r=>r.site==='blast_furnace').id,assembly:plan.coreHall};
    const id=specific[p.key];if(id)return construction.stage.get(id)<=presented;
    const district=p.key.startsWith('factory-')?plan.yards[Number(p.key.slice(8))-1]:
      p.key.startsWith('mill-')?plan.estates[Number(p.key.slice(4))-1]:null;
    if(district)return district.parts.some(id=>construction.stage.get(id)<=presented);
    return construction.lots.slice(1,presented+1).some(l=>l.structure&&Math.hypot(l.x-p.at[0],l.y+p.at[2])<p.span*.45);
  }
  function choose(p,instant=false) {
    if(!viewBuilt(p))p=views.find(v=>v.key==='valley');
    atOverview=p.key==='valley';manualTarget=false;preset=p;selection=null;followBearing=null;chase?.reset();manualHeading=false;solo=false;syncBar();marker.visible=false;syncMenu();
    $('description').textContent=p.note;
    framing();
    if(instant||transportBearing()!==null||controls.target.distanceTo(at)>80){camera.position.copy(eye);controls.target.copy(at);goal=null;}
    else goal='preset';
    target(prior);
    controls.update();
  }
  function describe(p,present=inspectObject){
    const item=p.asset.item,line=region.lines.find(l=>l.key===p.pose?.line);
    const subjects=p.parts.map(part=>({
      node:part.node,
      isVisible:()=>p.built&&part.batch.getVisibleAt(part.id),
      readMatrix(out){
        part.batch.updateWorldMatrix(true,false);
        part.batch.getMatrixAt(part.id,out).premultiply(part.batch.matrixWorld);
      }
    }));
    const step=construction.stage.get(item.key+'/'+p.index);
    subjects.push(...terminals.movingParts(step));
    present({name:item.name,seed,step,
      voice:['tug','lighter'].includes(item.service)?'vessel':item.constructionKind,
      area:line?.name??item.wards?.[p.index]??item.ward,kind:item.group,note:p.activity??item.detail,readActivity:p.routine?()=>p.activity:undefined},subjects,{readFrame:out=>out.multiplyMatrices(world.matrixWorld,p.matrix),nativeFollow:()=>selection===p&&!!item.service});
  }
  function focus(p,isolated,instant=false){
    atOverview=false;manualTarget=false;selection=p;followBearing=null;chase?.reset();manualHeading=false;solo=isolated;syncBar();marker.visible=!isolated&&!$('guide').hidden;
    syncMenu();
    if(isolated)studio.put(p.asset);else if($('guide').hidden)describe(p);
    const line=region.lines.find(l=>l.key===p.pose?.line);
    const place=line?line.name+(p.pose.reverse?' · 反向':' · 正向'):(p.asset.item.wards?.[p.index]??p.asset.item.ward);
    $('description').textContent=p.asset.item.name+' · '+place;
    target(prior);goal='preset';
    if(instant||isolated||roadSubject()||controls.target.distanceTo(prior)>80){framing();camera.position.copy(eye);controls.target.copy(at);controls.update();goal=null;}
  }
  const stopViews={homes:'northhomes',south:'southhomes',pit:'outerpit',mill:'outerworks',dock:'estuary',power:'power',station:'station',west:'mine',works:'furnace',bridge:'motorpool'};
  function stopCamera(key){
    const stop=region.stops[key],presetKey=plan.process&&key==='works'?null:stopViews[key];
    return views.find(v=>v.key===presetKey)??{key:'region-stop',name:stop.name,note:stop.name,
      at:[stop.xy[0],3.6,-stop.xy[1]],offset:[14,16,22],span:34};
  }
  const mineralCamera=views.find(v=>v.key==='mineral');
  const network=networkMap(town,{plan,rail:()=>choose(mineralCamera),railReady:()=>viewBuilt(mineralCamera),clock:()=>time,
    visit:key=>choose(stopCamera(key)),canVisit:key=>viewBuilt(stopCamera(key)),
    follow:p=>focus(p,false),changed:open=>{if(open){if(solo)choose(preset,true);$('guide').hidden=true;}layout();}});
  const catalog=guide(town,{inspect:p=>focus(p,true),onLocate:p=>focus(p,false),onOpen:()=>{network.setOpen(false);layout();},
    onClose:()=>{layout();if(selection)choose(preset);}});
  const siteRay=new T.Raycaster();
  function placement(index){
    const lot=construction.lots[index];if(!lot)return null;
    const [key,n]=lot.id.split('/'),asset=town.assets.get(key)?.locations[n]?.asset,item=asset?.item;
    const raw=item?.places[n];
    if(raw){
      const [x,y,height,heading,scale=1]=raw,p=plan.pose({x,y,angle:T.MathUtils.degToRad(heading)});
      const offset=asset.center.clone().multiplyScalar(scale).applyAxisAngle(T.Object3D.DEFAULT_UP,p.angle);
      return {x:p.x+offset.x,y:height+asset.bounds.min.y*scale,z:-p.y+offset.z,yaw:p.angle,
        width:asset.size.x*scale,depth:asset.size.z*scale,height:asset.size.y*scale,name:lot.name};
    }
    if(lot.id==='dog')return {x:dogX,y:.14,z:-dogY,name:lot.name};
    if(lot.worldSite)return {...lot.worldSite,y:.15,width:lot.worldSite.span??8,depth:12,height:6,name:lot.name};
    const [x,y]=plan.map(lot.x,lot.y);
    const bounds=railBridgeSpans[lot.id];
    if(bounds){
      const [left,right,low,high]=bounds,a=plan.map(left,lot.y),b=plan.map(right,lot.y);
      return {x,y:.15,z:-y,width:Math.hypot(a[0]-b[0],a[1]-b[1]),depth:high-low,height:6,name:lot.name};
    }
    return {x,y:.15,z:-y,width:5,depth:14,height:3,name:lot.name};
  }
  const sites=constructionSites(world,'industrial',placement,(index,site)=>{
    const [key,n]=construction.lots[index].id.split('/'),asset=town.assets.get(key);
    if(!asset)return;
    const p=asset.locations[n];
    const replica=p.asset.template.clone(true);
    replica.applyMatrix4(p.matrix);replica.visible=true;world.add(replica);
    const bounds=new T.Box3().setFromObject(replica,true);
    return revealBuilt([replica],bounds.min.y,Math.max(.18,bounds.max.y-bounds.min.y)+.05,()=>replica.removeFromParent());
  },(entry,start)=>{
    if(entry.step===1)return campTrail(world,campGround,start,new T.Vector3(founderX,founderHeight,-founderY));
  });
  function locateWork(index,inspect=true){
    sites.mark(index);const lot=construction.lots[index];if(!lot)return;
    const [key,n]=lot.id.split('/'),p=town.assets.get(key)?.locations[n],site=sites.get(index);
    if(p&&!site&&index<=step){focus(p,false,true);return;}
    if(!site&&index>step)return;
    const pos=placement(index),span=Math.max(pos.width??4,pos.depth??4),bounds=site&&constructionBounds(site);
    const a=(pos.yaw??0)+.65,at=bounds?world.worldToLocal(bounds.center).toArray():[pos.x,pos.y+1,pos.z];
    choose({key:'construction',projected:true,name:lot.name,note:lot.name,at,offset:[Math.sin(a),.64,Math.cos(a)],
      span:Math.max(5,span*1.55),radius:bounds?.radius},true);
    if(inspect){if(site)inspectSite(site,seed);else describeCivil(index);}
  }
  function describeCivil(index,present=inspectObject){
    const lot=construction.lots[index];if(!lot)return;
    if(index===0){present({name:lot.name,seed,step:index,kind:'同行动物'},dog);return;}
    const parts=[],geometries=[];
    for(const parent of [model,civilWorks])parent.traverseVisible(node=>{
      if(node.userData.civilStep===index){parts.push(node);return;}
      const faces=node.userData.civilFaces?.get(index);if(!faces?.length)return;
      const geometry=new T.BufferGeometry();geometry.attributes={...node.geometry.attributes};
      geometry.setIndex(faces);
      const mesh=new T.Mesh(geometry,node.material);mesh.matrixAutoUpdate=false;mesh.matrix.copy(node.matrixWorld);
      parts.push(mesh);geometries.push(geometry);
    });
    present({name:lot.name,seed,step:index,kind:'基础设施'},parts,{dispose:()=>geometries.forEach(g=>g.dispose())});
  }
  let manualTarget=false;
  connectInspector({scene,camera,controls,stopTracking(){
    goal=null;selection=null;followBearing=null;manualTarget=true;marker.visible=false;
  }},()=>{sites.mark(null);marker.visible=false;},(index,present)=>{
    const [key,n]=construction.lots[index].id.split('/'),p=town.assets.get(key)?.locations[n];
    if(p)describe(p,present);else describeCivil(index,present);
  },sites);
  const pickTargets=[...town.targets,dog,founder,model,civilWorks,running];
  function pickObject(caster){
    const hits=caster.intersectObjects(pickTargets,true);
    for(const hit of hits){
      let visible=true;for(let o=hit.object;o;o=o.parent)if(!o.visible){visible=false;break;}
      if(!visible)continue;
      for(let o=hit.object;o;o=o.parent){
        if(o===dog)return {index:0};
        if(o===founder)return {person:o};
      }
      const p=town.ownerOf(hit);if(p)return {p};
      const vehicle=hit.object.userData.vehicles?.[hit.instanceId];if(vehicle)return {vehicle};
      const index=hit.object.userData.civilStep??hit.object.userData.stepAtFace?.(hit.faceIndex);
      if(index>0&&index<=step)return {index};
      break;
    }
    return {};
  }
  let down;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  onObjectPick(canvas,e=>{
    if(document.documentElement.hasAttribute('data-immersed')||solo||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const b=canvas.getBoundingClientRect();
    const point=new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    siteRay.setFromCamera(point,camera);
    selection=null;goal=null;manualTarget=true;marker.visible=false;
    for(const mesh of running.children)if(mesh.isInstancedMesh)mesh.boundingSphere=null;
    const workStep=sites.hit(siteRay,pickTargets);sites.mark(workStep);
    if(workStep!==null){inspectSite(sites.get(workStep),seed);return;}
    const {p,index,person,vehicle}=pickObject(siteRay);
    if(vehicle){inspectObject({name:vehicle.name,kind:'铁路运输',seed},vehicle.parts);return;}
    if(p){describe(p);return;}
    if(person){inspectObject({name:'先行居民',kind:'居民',seed},person);return;}
    if(index!=null){describeCivil(index);return;}
    clearObject();
  });
  const foliage=['leaf','scrub','grass'].map(name=>paints.get(name)).filter(Boolean).map(mat=>[mat,mat.color.clone()]);
  let cloudCover=0,rainfall=0,foggy=false,foliageSeason;
  const tint=new T.Color(),cloudTint=new T.Color();
  const sunOffset=new T.Vector3(),shadowOffset=new T.Vector3(),previousFocus=new T.Vector3();
  const groves=plan.items.find(item=>item.key==='tree').places.map(([x,y,z])=>{
    const [u,v]=plan.map(x,y);return [u,z,-v];
  });
  const insects=fireflies(world,groves,seed);
  const climate=outdoorClimate(scene,null,({hour,altitude,season,cloud,dusk,night,rainfall:rain,foggy:mist})=>{
    cloudCover=cloud;rainfall=rain;foggy=mist;light=dusk+night;switches(light);
    sun.color.set(0xffe0b7).lerp(tint.setHex(0xffae76),dusk).lerp(tint.setHex(0xb5cbf0),night);
    sun.intensity=(2.42-.45*dusk-1.28*night)*(1-cloud*.74);
    hemi.intensity=(1.12-.12*dusk-.35*night)*(1-cloud*.15);
    hemi.color.set(0xd4e3f2).lerp(tint.setHex(0x94adc9),night);
    scene.fog.color.set(0xb0c2cb).lerp(tint.setHex(0xc49c86),dusk).lerp(tint.setHex(0x354759),night)
      .lerp(cloudTint.setHex(0xa3afb4).lerp(tint.setHex(0x404a54),night),cloud*.72);
    scene.environmentIntensity=.62-.10*dusk-.24*night;
    if(paints.has('lit'))paints.get('lit').emissiveIntensity=.15+.72*dusk+1.13*night;
    for(const m of regionalLitMats)m.emissiveIntensity=.04+.85*dusk+1.25*night;
    if(paints.has('glass'))paints.get('glass').emissive.set(0x422b11).multiplyScalar(light*.5);
    if(foliageSeason!==season){
      foliageSeason=season;tint.set(['#fff1cd','#e2f3d8','#f5b276','#eabd85'][season]);
      for(const [mat,base] of foliage)mat.color.copy(base).multiply(tint);
    }
    sunOffset.set(-74*Math.cos((hour-6)*Math.PI/12),29+70*Math.max(0,altitude),35);
    sun.position.copy(sun.target.position).addScaledVector(sunOffset,8.5);renderer.shadowMap.needsUpdate=true;
  },visit?.clock,insects);
  controls.addEventListener('start',()=>{atOverview=false;syncBar();goal=null;followBearing=null;});
  controls.addEventListener('end',()=>{
    const bearing=transportBearing();if(bearing===null)return;
    manualDirection.subVectors(camera.position,controls.target);chaseRadius=manualDirection.length();
    manualDirection.normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,-bearing);
    manualHeading=true;followBearing=bearing;chase?.reset();
  });
  function magnify(factor) {
    goal=null;delta.copy(camera.position).sub(controls.target);
    const d=delta.length();
    if(!solo&&factor>1&&d*factor>=overview.distance){choose(views.find(v=>v.key==='valley'),true);return;}
    atOverview=false;
    const next=T.MathUtils.clamp(d*factor,solo?.48:2.2,solo?1300:overview.distance);
    if(followBearing!==null)chaseRadius=T.MathUtils.clamp(chaseRadius*factor,2.2,overview.distance);
    camera.position.copy(controls.target).addScaledVector(delta,next/d);
    controls.update();
  }
  let drag=climate.state.dragMode;setReviewDragMode(controls,drag);
  syncBar=climate.sync=connectSceneControls(()=>({drag,atFar:atOverview,paused:climate.state.paused,climate:climate.controls(!solo)}),{
    drag(mode){drag=mode;climate.set('dragMode',mode);setReviewDragMode(controls,mode);},
    pause:climate.pause,climate:climate.set,switchSeason:climate.switchSeason,jump:climate.jump,
    zoom(closer){magnify(closer?.78:1/.78);}
  });
  new ResizeObserver(layout).observe(canvas);
  layout();town.update(0);
  let step=0,progress=visit?.progress??0;
  const seeds=plan.process?[[1,'沿河串厂 · 纺织'],[63,'跨河双核 · 纺织'],[45,'扇形编组 · 纺织'],[2,'船闸内港 · 纺织'],[0,'洗煤矿区'],[10,'河谷电业厂'],[21,'玻璃窑场'],[8,'机车制造厂'],[4,'焦化联营厂']]:[[0,'西岭煤谷'],[1,'双湾纺织城'],[10,'冷却塔工业带'],[21,'北岸玻璃城'],[8,'机车制造河谷'],[4,'焦炉联合厂区']];
  const full=construction.lots.length-1,milestones=industryStops(construction,plan);
  let presented=-1;
  function drawConstruction(step){
    if(presented!==step){
      const points=[];
      for(let i=1;i<=step;i++){
        if(!construction.lots[i].structure)continue;
        const p=placement(i);
        addOverviewBuilding(points,p.x,p.y,p.z,p.width??5,p.depth??5,p.height??4,p.yaw);
      }
      overviewPoints=[campPoint,...points.map(p=>world.localToWorld(p))];
      fitOverview();
      if(atOverview)choose(views.find(v=>v.key==='valley'),true);
    }
    presented=step;town.stage(step);landscape(step);terminals(step);
    running.visible=step>=construction.stage.get('rail-bridge');
    worksBuilt.value=step>=construction.stage.get(plan.coreHall)?1:0;
    environment.stage(step);stops.visible=step>=construction.stage.get('busstop/0');
    founder.visible=step<construction.stage.get('mechanic/0');
    if(selection&&!solo&&!selection.built)choose(views.find(v=>v.key==='valley'),true);
    town.update(time,climate.hour,climate.state.offset);lastSim=-1;renderer.shadowMap.needsUpdate=true;
    catalog.refresh();
  }
  function showStage(value){
    step=Math.min(full,Math.max(0,Math.floor(value)));
    drawConstruction(sites.visualStep(step));if(preset&&!viewBuilt(preset))choose(views.find(v=>v.key==='valley'),true);syncMenu();
  }
  function changeSeed(n){
    const url=new URL(location.href);url.searchParams.set('seed',n);
    url.searchParams.set('step',step===progress?'0':step===full?'full':String(step));
    url.searchParams.set('view',preset.key);
    for(const key of ['item','line','map'])url.searchParams.delete(key);
    location.assign(url);
  }
  syncMenu=connectSceneMenu(()=>({
    views:views.map(p=>[p.key,p.name,!viewBuilt(p)]),view:selection?'':preset.key,
    build:{seed,seeds,step,settledStep:presented,milestones,max:full,progress,land:plan.name+' · '+plan.river.name,event:step?construction.lots[step].name:'一人一犬',develop:import.meta.env.DEV&&params.get('develop')==='1'}
  }),(action,value)=>{
    if(action==='workState'&&Number(value?.seed)===seed){
      sites.state(value);
      if(value.live){progress=Math.max(0,Math.min(full,value.progress));if(step!==progress)showStage(progress);}
    }
    if(action==='workLocate'&&sites.live&&Number(value?.seed)===seed)locateWork(value.step,value.inspect);
    if(action==='finale'){
      if(value){sites.settle();if(presented!==step)drawConstruction(step);}
      locateWork(presented,false);
    }
    if(action==='view')choose(views.find(p=>p.key===value));
    if(typeof __TOWN_PRODUCTION__ !== 'undefined')return;
    if(action==='step'||action==='stage')showStage(Number(value));
    if(action==='milestone'){
      network.setOpen(false);if(!$('guide').hidden)catalog.toggle();showStage(Number(value));
      const [key,index]=construction.lots[step].id.split('/');
      const target=town.assets.get(key)?.locations[index];
      if(target)focus(target,false,true);
      else if(key==='dog'){choose(views.find(v=>v.key==='camp'),true);describeCivil(step);}
      else locateWork(step);
    }
    if(action==='master'||action==='resume'){showStage(action==='master'?full:progress);choose(views.find(v=>v.key===(step?'valley':'camp')),true);}
    if(action==='next'&&import.meta.env.DEV&&params.get('develop')==='1'&&progress<full)showStage(++progress);
    if(action==='seed')changeSeed(Number(value));
    if(action==='changeSeed'){let n=randomSeed();while(industrialFamily(n)===plan.family||plan.process&&industrialTopology(n)===plan.process.kind)n=(n+1)>>>0;changeSeed(n);}
  },()=>climate.state);
  const stage=params.get('step')??visit?.step;
  showStage(stage==='full'||stage==null&&['view','item','line','map'].some(k=>params.has(k))?full:/^\d+$/.test(stage??'')?Number(stage):0);
  choose(views.find(p=>p.key===(params.get('view')??visit?.view))??views.find(v=>v.key===(step?'valley':'camp')),true);
  if(parent!==window)parent.postMessage({type:'era-location',townName:plan.name,...(rawSeed!==null?{seed,step:stage}:{})},location.origin);
  const requested=[...town.assets.values()].find(a=>String(a.item.id)===params.get('item')||a.item.key===params.get('item'));
  if(requested?.locations.length)catalog.open(requested.locations[0]);
  if(params.get('map')==='1')network.setOpen(true);
  if(params.has('line')||params.get('view')==='mineral')network.route(params.get('line')??'mineral',params.get('dir'));
  document.addEventListener('visibilitychange',()=>{clockPrevious=undefined;});
  function render(now) {
    if(document.hidden||sceneParked()){clockPrevious=undefined;return;}
    const dt=clockPrevious===undefined?0:Math.min((now-clockPrevious)/1000,.25);
    clockPrevious=now;climate.advance(dt);time=climate.state.time;
    const hour=climate.hour;sites.animate(time,hour>=6&&hour<19,climate.state.paused?0:dt*Number(climate.state.speed));
    const physical=sites.visualStep(step);
    if(physical!==presented){drawConstruction(physical);syncMenu();}
    const resting=hour<6||hour>=20;
    founder.visible=physical<construction.stage.get('mechanic/0')&&!sites.get(1)?.crew.visible&&(!resting||physical<firstHome);
    founder.rotation.z=resting?-Math.PI/2:0;
    founder.position.y=founderHeight+(resting?.20:0);
    if(time!==lastSim){landscape.animate(time);terminals.animate(time,physical);if(running.visible)run(time,physical>=construction.stage.get('mineral-bridge'),physical>=construction.stage.get('passenger/0'));}
    if(time!==lastSim||hour!==lastHour)town.update(time,hour,climate.state.offset);
    if(time!==lastSim||light!==lastLight||lastCloud!==cloudCover)environment(time,light,cloudCover,rainfall,foggy);
    lastSim=time;lastHour=hour;lastLight=light;lastCloud=cloudCover;
    if(goal) {
      framing();
      const alpha=1-Math.exp(-dt*7.2);
      camera.position.lerp(eye,alpha);controls.target.lerp(at,alpha);
      if(camera.position.distanceToSquared(eye)<.018 && controls.target.distanceToSquared(at)<.018)goal=null;
    }else if(!manualTarget&&!solo&&(selection||['motor','train','tram','commute','mineral','transfer'].includes(preset.key))){
      target(track);delta.copy(track).sub(prior);controls.target.add(delta);camera.position.add(delta);
      const bearing=transportBearing();
      if(bearing!==null&&followBearing!==null){
        const turn=bearing-followBearing;
        followBearing+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*8));
        roadDirection(followBearing,preferred).multiplyScalar(chaseRadius);
        chasePosition(controls.target,preferred,camera.position,chaseRadius,dt);
      }
    }
    target(prior);
    controls.update();
    // Preserve the orbit offset when clamping a pan to the survey boundaries.
    delta.copy(controls.target);
    if(!solo)world.localToWorld(world.worldToLocal(controls.target).clamp(panMin,panMax));
    camera.position.sub(delta.sub(controls.target));
    if(marker.visible&&selection){world.localToWorld(marker.position.setFromMatrixPosition(selection.matrix));marker.position.y+=.27;
      marker.scale.setScalar(Math.max(.7,Math.min(8,Math.max(selection.asset.size.x,selection.asset.size.z)*.58)));}
    updateInspector();
    const distance=camera.position.distanceTo(controls.target);
    // Preserve the centimetre offsets between yard paving, sleepers and ground at survey scale.
    const near=T.MathUtils.clamp(distance*.015,.25,22);
    const far=Math.max(2400,distance+1800);
    if(Math.abs(camera.near-near)>.02||Math.abs(camera.far-far)>120){camera.near=near;camera.far=far;camera.updateProjectionMatrix();}
    scene.fog.density=foggy?.89/Math.max(66,distance):
      (1+cloudCover*1.7)*T.MathUtils.lerp(.0022,.00032,T.MathUtils.smoothstep(distance,100,570));
    const radius=Math.min(580,Math.max(48,Math.ceil(camera.position.distanceTo(controls.target)*.74/12)*12));
    if(!solo){
      if(sun.shadow.camera.right!==radius){
        Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:4,far:radius*2+1400});
        sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
      }
      previousFocus.copy(sun.target.position);
      shadowFocus(sun,controls.target,shadowOffset.copy(sunOffset).multiplyScalar(8.5),sites.activeSite);
      if(previousFocus.distanceToSquared(sun.target.position)>1e-9)renderer.shadowMap.needsUpdate=true;
    }
    if(time-lastShadow>.11 || lastShadow===-1){renderer.shadowMap.needsUpdate=true;lastShadow=time;}
    network.draw(now);
    renderer.render(solo?studio.scene:scene,camera);
    scenePainted();
    if(!$('status').hidden)$('status').hidden=true;
  }
  renderer.setAnimationLoop(render);
}
start().catch(error=>{
  console.error(error);
  $('status').textContent='厂区未能打开。'+(error.message||'请检查 WebGL 和模型文件。');
});
