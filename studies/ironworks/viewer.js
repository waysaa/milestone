import {constructionSites,revealBuilt} from '../creek-hamlet/source/construction-sites.js';
import {connectSceneMenu,sceneVisit} from '../creek-hamlet/source/scene-menu.js';
import {industryStops} from '../creek-hamlet/source/growth-stops.js';
import {connectSceneControls,setReviewDragMode} from '../creek-hamlet/source/scene-controls.js';
import * as T from 'three';
import {outdoorClimate} from '../creek-hamlet/source/outdoor-climate.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readModelBytes} from '../sail-harbor/model-bytes.js';
import modelURL from './greywick.glb.gz?url';
import engineURL from './plant-engines.glb.gz?url';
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
import {surveyIndustry,industrialFamily,industrialConstruction} from './industrial-plan.js';
import {fitValley,terminalWorks,overviewSurvey} from './industrial-ground.js';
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
  const canvas=$('scene'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  const scene=new T.Scene();
  scene.background=new T.Color(0xa9b9bf);scene.fog=new T.FogExp2(0x9dafb4,.0039);
  const hemi=new T.HemisphereLight(0xd4e3f2,0x918373,1.12);
  scene.add(hemi);
  const sun=new T.DirectionalLight(0xffe0b7,2.42);
  sun.position.set(-61,61,6);sun.target.position.set(-2,0,-5);
  sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
  Object.assign(sun.shadow.camera,{left:-85,right:85,top:75,bottom:-75,near:1,far:220});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.035;sun.shadow.radius=2;
  scene.add(sun,sun.target);
  const camera=new T.PerspectiveCamera(35,1,.22,8200);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.enableZoom=false;controls.screenSpacePanning=false;
  controls.maxPolarAngle=Math.PI*.474;controls.minPolarAngle=.12;controls.target.set(0,5,0);
  controls.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.PAN};
  controls.touches={ONE:T.TOUCH.ROTATE,TWO:T.TOUCH.PAN};
  const rawSeed=params.get('seed'),visit=sceneVisit(rawSeed);
  const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const seed=/^\d{1,10}$/.test(rawSeed??'')&&Number(rawSeed)<=0xffffffff?Number(rawSeed):visit?.seed??randomSeed();
  const plan=surveyIndustry(seed),construction=industrialConstruction(plan),{mineralPose}=plan.rail;
  const world=new T.Group(),running=new T.Group(),effects=new T.Group(),stops=new T.Group();
  world.rotation.y=plan.angle;scene.add(world);world.add(running,effects,stops);
  const environment=atmosphere(scene,renderer,world,effects,plan,construction);
  const loader=new GLTFLoader();
  const [model,engines]=await Promise.all([modelURL,engineURL].map(async url=>
    (await loader.parseAsync((await readModelBytes(url)).buffer,'')).scene));
  const paints=new Map(),worksBuilt={value:0};
  model.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=true;o.receiveShadow=true;
    groundSurface(o.material,worksBuilt);
    paints.set(o.material.name,o.material);
    if(o.material.map)o.material.map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6);
  });
  // These UV-mapped engines use materials already loaded for the railway and motor fleet.
  engines.traverse(part=>{if(part.isMesh)part.material=paints.get(part.material.name);});
  model.add(...engines.children.slice());
  const run=operate(model,running,plan.rail);
  const town=borough(model,world,plan,construction),studio=makeStudio(scene.environment);
  const landscape=fitValley(model,plan,construction),terminals=terminalWorks(world,plan,construction,paints);
  const dog=(await new GLTFLoader().loadAsync(dogUrl)).scene,founder=town.assets.get('mechanic').template.clone(true);
  dog.position.set(-7,.14,4);founder.position.set(-8.25,.14,4.4);world.add(dog,founder);
  const measureOverview=overviewSurvey(town,plan);let overview;
  const switches=wayside(stops,town,plan);
  world.add(model);world.updateMatrixWorld(true);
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
  views.find(v=>v.key==='works').name=plan.items.find(item=>item.key===plan.coreHall.split('/')[0]).name+'与中央站';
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
  let time=0,preset,clockPrevious,lastShadow=-1,selection=null,solo=false,light=0;
  let goal=null,followBearing=null,lastSim=-1,lastLight=-1;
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
    camera.updateProjectionMatrix();overview=measureOverview(camera.aspect,camera.fov);
    if(preset?.key==='valley'&&!selection&&clockPrevious===undefined)choose(preset,true);
  }
  function target(out) {
    if(!selection&&preset.key==='construction')return world.localToWorld(out.fromArray(preset.at));
    if(selection)return solo?out.copy(selection.asset.center):world.localToWorld(town.worldCenter(selection,out));
    if(preset.key==='valley')return out.copy(overview.center);
    if(preset.key==='camp')return world.localToWorld(out.fromArray(preset.at));
    out.fromArray(preset.at);
    if(preset.key==='mineral'){const p=mineralPose(time);out.set(p.x,p.z+1.7,-p.y);}
    else{const [x,y]=plan.map(out.x,-out.z);out.x=x;out.z=-y;}
    if(preset.key==='train'){const p=mainPose(time);out.set(p.x,p.z+1.7,-p.y);}
    if(preset.key==='motor')town.worldCenter(town.assets.get('bus').locations[0],out);
    if(preset.key==='tram')town.worldCenter(town.assets.get('tram').locations[0],out);
    if(preset.key==='commute')town.worldCenter(town.assets.get('district_bus').locations[0],out);
    return world.localToWorld(out);
  }
  function roadSubject() {
    if(solo)return null;
    if(selection)return ['regional','motor','tram','passenger','lighter','tug'].includes(selection.asset.item.service)?selection:null;
    if(preset.key==='tram')return town.assets.get('tram').locations[0];
    if(preset.key==='motor')return town.assets.get('bus').locations[0];
    if(preset.key==='commute')return town.assets.get('district_bus').locations[0];
    return null;
  }
  function transportBearing(){
    const placed=roadSubject();
    if(placed?.pose)return placed.pose.angle+plan.angle;
    if(selection||solo)return null;
    if(preset.key==='train')return mainPose(time).angle+plan.angle;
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
  function choose(p,instant=false) {
    preset=p;selection=null;followBearing=null;chase?.reset();manualHeading=false;solo=false;syncBar();marker.visible=false;syncMenu();
    $('description').textContent=p.note;
    framing();
    if(instant||transportBearing()!==null||controls.target.distanceTo(at)>80){camera.position.copy(eye);controls.target.copy(at);goal=null;}
    else goal='preset';
    target(prior);
    controls.update();
  }
  function focus(p,isolated,instant=false){
    selection=p;followBearing=null;chase?.reset();manualHeading=false;solo=isolated;syncBar();marker.visible=!isolated;
    syncMenu();
    if(isolated)studio.put(p.asset);
    const line=region.lines.find(l=>l.key===p.pose?.line);
    const place=line?line.name+(p.pose.reverse?' · 反向':' · 正向'):(p.asset.item.wards?.[p.index]??p.asset.item.ward);
    $('description').textContent=p.asset.item.name+' · '+place;
    target(prior);goal='preset';
    if(instant||isolated||roadSubject()||controls.target.distanceTo(prior)>80){framing();camera.position.copy(eye);controls.target.copy(at);controls.update();goal=null;}
  }
  const stopViews={homes:'northhomes',south:'southhomes',pit:'outerpit',mill:'outerworks',dock:'estuary',power:'power',station:'station',west:'mine',works:'furnace',bridge:'motorpool'};
  const network=networkMap(town,{plan,rail:()=>choose(views.find(v=>v.key==='mineral')),clock:()=>time,visit:stop=>choose(views.find(v=>v.key===stopViews[Object.keys(region.stops).find(k=>region.stops[k]===stop)])??{key:'region-stop',name:stop.name,note:stop.name,
    at:[stop.xy[0],3.6,-stop.xy[1]],offset:[14,16,22],span:34}),
    follow:p=>focus(p,false),changed:open=>{if(open){if(solo)choose(preset,true);$('guide').hidden=true;}layout();}});
  const catalog=guide(town,{inspect:p=>focus(p,true),onLocate:p=>focus(p,false),onOpen:()=>{network.setOpen(false);layout();},
    onClose:()=>{layout();if(selection)choose(preset);}});
  const siteRay=new T.Raycaster();
  function placement(index){
    const lot=construction.lots[index];if(!lot)return null;
    const [key,n]=lot.id.split('/'),asset=town.assets.get(key),item=asset?.item;
    const raw=item?.places[n];
    if(raw){
      const [x,y,height,heading,scale=1]=raw,p=plan.pose({x,y,angle:T.MathUtils.degToRad(heading)});
      const offset=asset.center.clone().multiplyScalar(scale).applyAxisAngle(T.Object3D.DEFAULT_UP,p.angle);
      return {x:p.x+offset.x,y:height+asset.bounds.min.y*scale,z:-p.y+offset.z,yaw:p.angle,
        width:asset.size.x*scale,depth:asset.size.z*scale,height:asset.size.y*scale,name:lot.name};
    }
    if(lot.id==='dog')return {x:-7,y:.14,z:4,name:lot.name};
    const [x,y]=plan.map(lot.x,lot.y);
    return {x,y:.15,z:-y,width:5,depth:14,height:3,name:lot.name};
  }
  const sites=constructionSites(world,'industrial',placement,(index,site)=>{
    const [key,n]=construction.lots[index].id.split('/'),asset=town.assets.get(key);
    if(!asset)return;
    const p=asset.locations[n];
    const replica=asset.template.clone(true);
    replica.applyMatrix4(p.matrix);replica.visible=true;world.add(replica);
    const bounds=new T.Box3().setFromObject(replica,true);
    return revealBuilt([replica],bounds.min.y,Math.max(.18,bounds.max.y-bounds.min.y)+.05,()=>replica.removeFromParent());
  });
  function locateWork(index){
    sites.mark(index);const lot=construction.lots[index];if(!lot)return;
    const [key,n]=lot.id.split('/'),p=town.assets.get(key)?.locations[n],site=sites.get(index);
    if(p&&!site&&index<=step){focus(p,false,true);return;}
    if(!site&&index>step)return;
    const pos=placement(index),span=site?.span??Math.max(pos.width??4,pos.depth??4);
    const a=(pos.yaw??0)+.65,at=site?site.focus().toArray():[pos.x,pos.y+1,pos.z];
    choose({key:'construction',name:lot.name,note:lot.name,at,offset:[Math.sin(a),.64,Math.cos(a)],
      span:site?Math.max(4.8,Math.min(8,span)):Math.max(5,span*1.55)},true);
  }
  let down;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{
    if(solo||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const b=canvas.getBoundingClientRect();
    const point=new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    siteRay.setFromCamera(point,camera);
    const workStep=sites.hit(siteRay);if(workStep!==null){sites.select(workStep);return;}
    const p=town.pick(point,camera,model);
    if(p){
      if(sites.select(construction.stage.get(p.asset.item.key+'/'+p.index)))return;
      catalog.open(p);
    }else if(sites.live){
      for(const hit of siteRay.intersectObject(model,true)){
        if(!hit.object.visible)continue;
        const index=hit.object.userData.stepAtFace?.(hit.faceIndex);
        if(index!==undefined)sites.select(index);
        break;
      }
    }
  });
  const foliage=['leaf','scrub','grass'].map(name=>paints.get(name)).filter(Boolean).map(mat=>[mat,mat.color.clone()]);
  let cloudCover=0,rainfall=0,foggy=false;
  const sunOffset=new T.Vector3();
  const climate=outdoorClimate(scene,null,({hour,altitude,season,cloud,dusk,night,rainfall:rain,foggy:mist})=>{
    cloudCover=cloud;rainfall=rain;foggy=mist;light=dusk+night;switches(light);
    sun.color.set(0xffe0b7).lerp(new T.Color(0xffae76),dusk).lerp(new T.Color(0xb5cbf0),night);
    sun.intensity=(2.42-.45*dusk-1.28*night)*(1-cloud*.74);
    hemi.intensity=(1.12-.12*dusk-.35*night)*(1-cloud*.15);
    hemi.color.set(0xd4e3f2).lerp(new T.Color(0x94adc9),night);
    scene.fog.color.set(0x9dafb4).lerp(new T.Color(0xb89684),dusk).lerp(new T.Color(0x354759),night)
      .lerp(new T.Color(night>.5?0x404a54:0x9da9ae),cloud*.72);
    scene.environmentIntensity=.57-.10*dusk-.24*night;
    if(paints.has('lit'))paints.get('lit').emissiveIntensity=.15+.72*dusk+1.13*night;
    if(paints.has('glass'))paints.get('glass').emissive.set(0x422b11).multiplyScalar(light*.5);
    const tint=new T.Color(['#fff1cd','#e2f3d8','#f5b276','#eabd85'][season]);
    for(const [mat,base] of foliage)mat.color.copy(base).multiply(tint);
    sunOffset.set(-74*Math.cos((hour-6)*Math.PI/12),29+70*Math.max(0,altitude),35);
    sun.position.copy(sun.target.position).addScaledVector(sunOffset,4.6);renderer.shadowMap.needsUpdate=true;
    environment(time,light,cloud,rainfall,foggy);
  },visit?.clock);
  controls.addEventListener('start',()=>{goal=null;followBearing=null;});
  controls.addEventListener('end',()=>{
    const bearing=transportBearing();if(bearing===null)return;
    manualDirection.subVectors(camera.position,controls.target);chaseRadius=manualDirection.length();
    manualDirection.normalize().applyAxisAngle(T.Object3D.DEFAULT_UP,-bearing);
    manualHeading=true;followBearing=bearing;chase?.reset();
  });
  function magnify(factor) {
    goal=null;delta.copy(camera.position).sub(controls.target);
    const d=delta.length(),next=T.MathUtils.clamp(d*factor,solo?.48:2.2,Math.max(1300,1280/camera.aspect));
    if(followBearing!==null)chaseRadius=T.MathUtils.clamp(chaseRadius*factor,2.2,Math.max(1300,1280/camera.aspect));
    camera.position.copy(controls.target).addScaledVector(delta,next/d);
    controls.update();
  }
  let drag=climate.state.dragMode;setReviewDragMode(controls,drag);
  syncBar=climate.sync=connectSceneControls(()=>({drag,paused:climate.state.paused,climate:climate.controls(!solo)}),{
    drag(mode){drag=mode;climate.set('dragMode',mode);setReviewDragMode(controls,mode);},
    pause:climate.pause,climate:climate.set,
    zoom(closer){magnify(closer?.78:1/.78);}
  });
  new ResizeObserver(layout).observe(canvas);
  layout();town.update(0);choose(views.find(p=>p.key===(params.get('view')??visit?.view))??views.find(v=>v.key==='valley'),true);
  let step=0,progress=visit?.progress??0;
  const seeds=[[0,'西岭煤谷'],[1,'双湾纺织城'],[10,'冷却塔工业带'],[21,'北岸玻璃城'],[8,'机车制造河谷'],[4,'焦炉联合厂区']];
  const full=construction.lots.length-1,milestones=industryStops(construction,plan);
  let presented=-1;
  function drawConstruction(step){
    presented=step;town.stage(step);landscape(step);terminals(step);
    running.visible=step>=construction.stage.get('rail-bridge');
    worksBuilt.value=step>=construction.stage.get(plan.coreHall)?1:0;
    environment.stage(step);stops.visible=step>=construction.stage.get('busstop/0');
    founder.visible=step<construction.stage.get('mechanic/0');
    if(selection&&!solo&&!selection.built)choose(views.find(v=>v.key==='valley'),true);
    town.update(time);lastSim=-1;renderer.shadowMap.needsUpdate=true;
    catalog.refresh();
  }
  function showStage(value){
    step=Math.min(full,Math.max(0,Math.floor(value)));
    drawConstruction(sites.visualStep(step));syncMenu();
  }
  function changeSeed(n){
    const url=new URL(location.href);url.searchParams.set('seed',n);
    url.searchParams.set('step',step===progress?'0':step===full?'full':String(step));
    url.searchParams.set('view',preset.key);
    for(const key of ['item','line','map'])url.searchParams.delete(key);
    location.assign(url);
  }
  syncMenu=connectSceneMenu(()=>({
    views:views.map(p=>[p.key,p.name]),view:selection?'':preset.key,time:!solo,
    actions:[['network','河谷线路图'],['guide','城镇图鉴']],
    build:{seed,seeds,step,milestones,max:full,progress,land:plan.name+' · '+plan.river.name,event:step?construction.lots[step].name:'一人一犬',develop:import.meta.env.DEV&&params.get('develop')==='1'}
  }),(action,value)=>{
    if(action==='workState'&&Number(value?.seed)===seed){
      sites.state(value);
      if(value.live){progress=Math.max(0,Math.min(full,value.progress));if(step!==progress)showStage(progress);}
    }
    if(action==='workLocate'&&sites.live&&Number(value?.seed)===seed)locateWork(value.step);
    if(action==='view')choose(views.find(p=>p.key===value));
    if(action==='hour')climate.jump(value);
    if(action==='network')network.setOpen($('network').hidden);
    if(action==='guide')catalog.toggle();
    if(action==='step'||action==='stage')showStage(Number(value));
    if(action==='milestone'){
      network.setOpen(false);if(!$('guide').hidden)catalog.toggle();showStage(Number(value));
      const [key,index]=construction.lots[step].id.split('/');
      const target=town.assets.get(key)?.locations[index];
      if(target)focus(target,false,true);
      else{
        const view={dog:'camp','rail-bridge':'train','estuary-quay':'estuary','mineral-bridge':'mineral'}[key]??'valley';
        choose(views.find(v=>v.key===view),true);
      }
    }
    if(action==='master'||action==='resume'){showStage(action==='master'?full:progress);choose(views.find(v=>v.key==='valley'),true);}
    if(action==='next'&&import.meta.env.DEV&&params.get('develop')==='1'&&progress<full)showStage(++progress);
    if(action==='seed')changeSeed(Number(value));
    if(action==='changeSeed'){let n=randomSeed();while(industrialFamily(n)===plan.family)n=(n+1)>>>0;changeSeed(n);}
  },()=>climate.state);
  const stage=params.get('step')??visit?.step;
  showStage(stage==='full'||stage==null&&['view','item','line','map'].some(k=>params.has(k))?full:/^\d+$/.test(stage??'')?Number(stage):0);
  if(parent!==window)parent.postMessage({type:'era-location',townName:plan.name,...(rawSeed!==null?{seed,step:stage}:{})},location.origin);
  const requested=[...town.assets.values()].find(a=>String(a.item.id)===params.get('item')||a.item.key===params.get('item'));
  if(requested?.locations.length)catalog.open(requested.locations[0]);
  if(params.get('map')==='1')network.setOpen(true);
  if(params.has('line')||params.get('view')==='mineral')network.route(params.get('line')??'mineral',params.get('dir'));
  document.addEventListener('visibilitychange',()=>{clockPrevious=undefined;});
  function render(now) {
    if(document.hidden)return;
    const dt=clockPrevious===undefined?0:Math.min((now-clockPrevious)/1000,.25);
    clockPrevious=now;climate.advance(dt);time=climate.state.time;sites.animate(time);
    const physical=sites.visualStep(step);if(physical!==presented)drawConstruction(physical);
    founder.visible=physical<construction.stage.get('mechanic/0')&&!sites.get(1);
    if(time!==lastSim){if(running.visible)run(time,physical>=construction.stage.get('mineral-bridge'),physical>=construction.stage.get('passenger/0'));town.update(time);}
    if(time!==lastSim||light!==lastLight)environment(time,light,cloudCover,rainfall,foggy);
    lastSim=time;lastLight=light;
    if(goal) {
      framing();
      const alpha=1-Math.exp(-dt*7.2);
      camera.position.lerp(eye,alpha);controls.target.lerp(at,alpha);
      if(camera.position.distanceToSquared(eye)<.018 && controls.target.distanceToSquared(at)<.018)goal=null;
    }else if(!solo&&(selection||['motor','train','tram','commute','mineral'].includes(preset.key))){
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
    const sx=Math.round(controls.target.x/6)*6,sz=Math.round(controls.target.z/6)*6;
    const distance=camera.position.distanceTo(controls.target);
    // Preserve the centimetre offsets between yard paving, sleepers and ground at survey scale.
    const near=T.MathUtils.clamp(distance*.012,.11,18);
    if(Math.abs(camera.near-near)>.012){camera.near=near;camera.updateProjectionMatrix();}
    scene.fog.density=foggy?.89/Math.max(66,distance):
      (1+cloudCover*1.7)*T.MathUtils.lerp(.0035,.00041,T.MathUtils.smoothstep(distance,100,570));
    const radius=Math.min(395,Math.max(48,Math.ceil(camera.position.distanceTo(controls.target)*.69/12)*12));
    if(!solo&&(sun.target.position.x!==sx||sun.target.position.z!==sz||sun.shadow.camera.right!==radius)){
      sun.target.position.set(sx,0,sz);sun.position.copy(sun.target.position).addScaledVector(sunOffset,4.6);
      Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,far:radius*2+690});
      sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
    }
    if(time-lastShadow>.11 || lastShadow===-1){renderer.shadowMap.needsUpdate=true;lastShadow=time;}
    network.draw(now);
    renderer.render(solo?studio.scene:scene,camera);
    if(!$('status').hidden)$('status').hidden=true;
  }
  renderer.setAnimationLoop(render);
}
start().catch(error=>{
  console.error(error);
  $('status').textContent='厂区未能打开。'+(error.message||'请检查 WebGL 和模型文件。');
});
