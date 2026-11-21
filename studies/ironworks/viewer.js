import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readModelBytes} from '../sail-harbor/model-bytes.js';
import modelURL from './greywick.glb.gz?url';
import {mainEngineX,operate} from './operations.js';
import {atmosphere} from './atmosphere.js';
import {wayside} from './wayside.js';
import {groundSurface} from './ground.js';
import {borough} from './borough.js';
import {guide,makeStudio} from './guide.js';
import {networkMap} from './network-map.js';
import {region,mineralPose} from './region-traffic.js';

const $=id=>document.getElementById(id);
const views=[
  {key:'works',name:'铁厂与车站',note:'灰湾中央站、炼钢厂与交易所大街',at:[-9,7,3],offset:[31,40,85],span:90},
  {key:'borough',name:'全城鸟瞰',note:'西岭煤矿、中央钢厂与东岸动力场沿铁路展开',at:[-6,5,4],offset:[29,70,85],span:151},
  {key:'valley',name:'河谷全域',note:'北坡与南岸住宅、东西两侧的工业区和河口港由公路连通',at:[-9,4,4],offset:[8,104,54],span:437},
  {key:'northhomes',name:'北坡工人新村',note:'通勤巴士在住宅街候客，正反向班次均可前往钢厂',at:[-141,4,-147],offset:[22,17,31],span:48},
  {key:'southhomes',name:'南岸居住区',note:'南岸住宅、诊疗所与河口仓储港之间运行联运班车',at:[-99,4,157],offset:[19,17,29],span:45},
  {key:'outerpit',name:'西岭煤矿货站',note:'矿井、煤斗与装车场位于西部谷地',at:[-288,5,-72],offset:[22,16,34],span:49},
  {key:'outerworks',name:'东原联合工厂',note:'矿石货车经过厂门，车间内锻锤与轧机连续作业',at:[241,4.5,-99],offset:[-32,26,18],span:52},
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
  {key:'yard',name:'钢材装卸线',note:'调车机推送平车，桥式起重机在料场与车厢之间移运钢束',at:[-14,3,9],offset:[11,9,24],span:17},
  {key:'bridge',name:'运河铁桥',note:'两股正线在铆接桁架内越过运河',at:[43,2,20],offset:[17,10,25],span:25},
  {key:'train',name:'跟随货列',note:'蒸汽机车牵引煤车与钢材平车通过厂前正线',at:[0,2.4,19],offset:[11,5.5,21],span:17},
  {key:'terrace',name:'工人街',note:'后坡排屋沿厂后道路布置，工人从石阶进入厂区',at:[-22,4,-46],offset:[14,10,27],span:24},
];
const params=new URLSearchParams(location.search);
if(location.pathname.includes('/creek-hamlet/industrial/')){
  for(const a of document.querySelectorAll('.eras a')) a.href='../index.html?era='+a.dataset.era;
}
try{localStorage.setItem('milestone.townReview.era','industrial');}catch{}

async function start() {
  const canvas=$('scene'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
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
  const camera=new T.PerspectiveCamera(35,1,.22,3000);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.enableZoom=false;controls.screenSpacePanning=false;
  controls.maxPolarAngle=Math.PI*.474;controls.minPolarAngle=.12;controls.target.set(0,5,0);
  controls.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.PAN};
  controls.touches={ONE:T.TOUCH.ROTATE,TWO:T.TOUCH.PAN};
  const environment=atmosphere(scene,renderer);
  const gltf=await new GLTFLoader().parseAsync((await readModelBytes(modelURL)).buffer,'');
  const model=gltf.scene;
  const paints=new Map();
  model.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=true;o.receiveShadow=true;
    groundSurface(o.material);
    paints.set(o.material.name,o.material);
    if(o.material.map)o.material.map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6);
  });
  const run=operate(model,scene);
  const town=borough(model,scene),studio=makeStudio(scene.environment);
  const switches=wayside(scene,town);
  scene.add(model);
  let time=0,paused=false,preset,clockPrevious,lastShadow=-1,selection=null,solo=false,light=0;
  let goal=null,followBearing=null,lastSim=-1,lastLight=-1;
  const at=new T.Vector3(),eye=new T.Vector3(),delta=new T.Vector3(),track=new T.Vector3(),prior=new T.Vector3();
  const [xmin,ymin,xmax,ymax]=region.bounds;
  const panMin=new T.Vector3(xmin,-4,-ymax),panMax=new T.Vector3(xmax,75,-ymin);
  const marker=new T.Mesh(new T.RingGeometry(.72,.86,48),new T.MeshBasicMaterial({color:0xe4af64,side:T.DoubleSide,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);
  function layout() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.clearViewOffset();
    const panel=[$('guide'),$('network')].find(p=>!p.hidden);
    if(panel&&w>850)camera.setViewOffset(w,h,panel.clientWidth*.5,0,w,h);
    camera.updateProjectionMatrix();
  }
  function target(out) {
    if(selection)return solo?out.copy(selection.asset.center):town.worldCenter(selection,out);
    out.fromArray(preset.at);
    if(preset.key==='mineral'){const p=mineralPose(time);out.set(p.x,p.z+1.7,-p.y);}
    if(preset.key==='train')out.x=mainEngineX(time);
    if(preset.key==='motor')town.worldCenter(town.assets.get('bus').locations[0],out);
    if(preset.key==='tram')town.worldCenter(town.assets.get('tram').locations[0],out);
    if(preset.key==='commute')town.worldCenter(town.assets.get('district_bus').locations[0],out);
    return out;
  }
  function roadSubject() {
    if(solo)return null;
    if(selection)return ['regional','motor'].includes(selection.asset.item.service)?selection:null;
    if(preset.key==='motor')return town.assets.get('bus').locations[0];
    if(preset.key==='commute')return town.assets.get('district_bus').locations[0];
    return null;
  }
  function roadDirection(heading,out){
    return out.set(1,.49,.12).applyAxisAngle(T.Object3D.DEFAULT_UP,heading).normalize();
  }
  function framing() {
    target(at);
    const span=selection?Math.max(2.2,selection.asset.size.length()*(solo?.76:1.12)):preset.span;
    let length=span/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
    length*=Math.max(1,(preset.key==='valley'?1.87:1.45)/camera.aspect);
    const car=roadSubject();
    if(car?.pose){
      followBearing=car.pose.angle;roadDirection(followBearing,eye);
    }else eye.fromArray(selection?[.61,.39,1]:preset.offset).normalize();
    eye.multiplyScalar(length).add(at);
  }
  function choose(p,instant=false) {
    preset=p;selection=null;followBearing=null;solo=false;marker.visible=false;$('allViews').value=p.key;
    for(const b of $('views').children)b.setAttribute('aria-pressed',String(b.dataset.key===p.key));
    $('description').textContent=p.note;
    framing();
    if(instant||controls.target.distanceTo(at)>80){camera.position.copy(eye);controls.target.copy(at);goal=null;}
    else goal='preset';
    target(prior);
    controls.update();
  }
  for(const p of views){
    $('allViews').add(new Option(p.name,p.key));
    if(!['works','valley','high','northhomes','outerworks','commute'].includes(p.key))continue;
    const b=document.createElement('button');b.textContent=p.name;b.dataset.key=p.key;
    b.addEventListener('click',()=>choose(p));$('views').append(b);
  }
  const inspected=new Option('当前元素','selection');inspected.disabled=true;inspected.hidden=true;$('allViews').add(inspected);
  $('allViews').onchange=()=>choose(views.find(p=>p.key===$('allViews').value));
  function focus(p,isolated){
    selection=p;followBearing=null;solo=isolated;marker.visible=!isolated;
    inspected.textContent=p.asset.item.name;$('allViews').value=inspected.value;
    if(isolated)studio.put(p.asset);
    const line=region.lines.find(l=>l.key===p.pose?.line);
    const place=line?line.name+(p.pose.reverse?' · 反向':' · 正向'):(p.asset.item.wards?.[p.index]??p.asset.item.ward);
    $('description').textContent=p.asset.item.name+' · '+place;
    target(prior);goal='preset';
    for(const b of $('views').children)b.setAttribute('aria-pressed','false');
    if(isolated||roadSubject()||controls.target.distanceTo(prior)>80){framing();camera.position.copy(eye);controls.target.copy(at);controls.update();goal=null;}
  }
  const stopViews={homes:'northhomes',south:'southhomes',pit:'outerpit',mill:'outerworks',dock:'estuary',power:'power',station:'station',west:'mine',works:'furnace',bridge:'motorpool'};
  const network=networkMap(town,{rail:()=>choose(views.find(v=>v.key==='mineral')),clock:()=>time,visit:stop=>choose(views.find(v=>v.key===stopViews[Object.keys(region.stops).find(k=>region.stops[k]===stop)])??{key:'region-stop',name:stop.name,note:stop.name,
    at:[stop.xy[0],3.6,-stop.xy[1]],offset:[14,16,22],span:34}),
    follow:p=>focus(p,false),changed:open=>{if(open){if(solo)choose(preset,true);$('guide').hidden=true;$('guideToggle').setAttribute('aria-expanded','false');}layout();}});
  const catalog=guide(town,{inspect:p=>focus(p,true),onLocate:p=>focus(p,false),onOpen:()=>{network.setOpen(false);layout();},
    onClose:()=>{layout();if(selection)choose(preset);}});
  let down;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{
    if(solo||!down||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
    const b=canvas.getBoundingClientRect();
    const p=town.pick(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera,model);
    if(p)catalog.open(p);
  });
  function lighting(){
    const mode=$('shift').value;light=mode==='night'?2:mode==='late'?1:0;
    switches(light);
    sun.color.set([0xffe0b7,0xffbf86,0xb5cbf0][light]);sun.intensity=[2.42,2.16,.69][light];
    hemi.intensity=[1.12,.99,.65][light];hemi.color.set([0xd4e3f2,0xdbdfea,0x94adc9][light]);
    scene.fog.color.set([0x9dafb4,0xb89684,0x354759][light]);
    scene.environmentIntensity=[.57,.48,.23][light];
    if(paints.has('lit'))paints.get('lit').emissiveIntensity=[.15,.83,2.0][light];
    if(paints.has('glass')){paints.get('glass').emissive.set([0x000000,0x150e06,0x422b11][light]);}
    sun.position.set(sun.target.position.x-64,light===1?49:95,sun.target.position.z+(light===1?37:12));renderer.shadowMap.needsUpdate=true;
  }
  $('shift').onchange=lighting;lighting();
  controls.addEventListener('start',()=>{goal=null;followBearing=null;});
  function magnify(factor) {
    goal=null;delta.copy(camera.position).sub(controls.target);
    const d=delta.length(),next=T.MathUtils.clamp(d*factor,solo?.48:2.2,Math.max(1300,1280/camera.aspect));
    camera.position.copy(controls.target).addScaledVector(delta,next/d);
    controls.update();
  }
  $('plus').onclick=()=>magnify(.78);$('minus').onclick=()=>magnify(1/.78);
  $('pause').onclick=()=>{
    paused=!paused;
    const label=paused?'继续作业':'暂停作业';
    $('pause').textContent=paused?'▷':'Ⅱ';$('pause').title=label;
    $('pause').setAttribute('aria-label',label);$('pause').setAttribute('aria-pressed',String(paused));
  };
  new ResizeObserver(layout).observe(canvas);
  layout();town.update(0);choose(views.find(p=>p.key===params.get('view'))??views[0],true);
  const requested=[...town.assets.values()].find(a=>String(a.item.id)===params.get('item')||a.item.key===params.get('item'));
  if(requested)catalog.open(requested.locations[0]);
  if(params.get('map')==='1')network.setOpen(true);
  if(params.has('line')||params.get('view')==='mineral')network.route(params.get('line')??'mineral',params.get('dir'));
  document.addEventListener('visibilitychange',()=>{clockPrevious=undefined;});
  function render(now) {
    if(document.hidden)return;
    const dt=clockPrevious===undefined?0:Math.min((now-clockPrevious)/1000,.25);
    clockPrevious=now;if(!paused)time+=dt*Number($('pace').value);
    if(time!==lastSim){run(time);town.update(time);}
    if(time!==lastSim||light!==lastLight)environment(time,light);
    lastSim=time;lastLight=light;
    if(goal) {
      framing();
      const alpha=1-Math.exp(-dt*7.2);
      camera.position.lerp(eye,alpha);controls.target.lerp(at,alpha);
      if(camera.position.distanceToSquared(eye)<.018 && controls.target.distanceToSquared(at)<.018)goal=null;
    }else if(!solo&&(selection||['motor','train','tram','commute','mineral'].includes(preset.key))){
      target(track);delta.copy(track).sub(prior);controls.target.add(delta);camera.position.add(delta);
      const car=roadSubject();
      if(car?.pose&&followBearing!==null){
        const angle=car.pose.angle-followBearing,step=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*8));
        followBearing+=step;delta.copy(camera.position).sub(controls.target).applyAxisAngle(T.Object3D.DEFAULT_UP,step);
        camera.position.copy(controls.target).add(delta);
      }
    }
    target(prior);
    controls.update();
    // Preserve the orbit offset when clamping a pan to the survey boundaries.
    delta.copy(controls.target);
    if(!solo)controls.target.clamp(panMin,panMax);
    camera.position.sub(delta.sub(controls.target));
    if(marker.visible&&selection){marker.position.setFromMatrixPosition(selection.matrix);marker.position.y+=.27;
      marker.scale.setScalar(Math.max(.7,Math.min(8,Math.max(selection.asset.size.x,selection.asset.size.z)*.58)));}
    const sx=Math.round(controls.target.x/6)*6,sz=Math.round(controls.target.z/6)*6;
    const distance=camera.position.distanceTo(controls.target);
    scene.fog.density=T.MathUtils.lerp(.0035,.00041,T.MathUtils.smoothstep(distance,100,570));
    const radius=Math.min(395,Math.max(48,Math.ceil(camera.position.distanceTo(controls.target)*.69/12)*12));
    if(!solo&&(sun.target.position.x!==sx||sun.target.position.z!==sz||sun.shadow.camera.right!==radius)){
      sun.target.position.set(sx,0,sz);sun.position.set(sx-64,light===1?49:95,sz+(light===1?37:12));
      Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,far:radius*2+280});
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
