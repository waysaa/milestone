import {constructionSites,revealBuilt} from '../creek-hamlet/source/construction-sites.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {bindActor} from '../creek-hamlet/source/residents.js';
import {poseWorker} from '../creek-hamlet/source/worker-motion.js';
import {walkingRoute} from './streets.js';
import {constructionLots} from './construction.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import decoderScript from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';
import decoderWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import {polygonsOverlap} from '../../src/footprints.ts';
import {footprint} from './footprint.js';
import {bridgeStrip} from './medieval/survey.js';
import {roadSurface} from './road-surface.js';
import {quayLanding} from './medieval/paving.js';
import {townsPerson,horseDelivery,portService} from './medieval/life.js';
import {ground,stream,bankWidth,bankDistance} from './surface.js';
import {viewAngle,viewElevation} from './medieval/framing.js';
import {settlementClimate} from './environment.js';
import {setReviewDragMode} from '../creek-hamlet/source/scene-controls.js';
import {outerWoodland} from './medieval/countryside.js';
import {landscape} from './landscape.js';
import {villageWork,serves} from './work.js';
import {wildlife} from '../creek-hamlet/source/wildlife.js';
import {voyage,dockIds} from './river-life.js';

function disposePrivate(root){
  root?.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();});root?.removeFromParent();
}
export function settlementScene(canvas,onInspect,era){
  const city=era.id==='medieval',byId=era.assets,cache=new Map(),loader=new GLTFLoader();
  if(city){
    const manager=new T.LoadingManager();
    // The Blender workshop embeds these same two atlases in every standalone GLB.
    // Share the decode and GPU texture across the entire active town.
    const atlases=new Map();
    loader.register(parser=>({name:'RiverTownAtlases',loadTexture(index){
      const def=parser.json.textures[index],name=parser.json.images[def.source]?.name;
      if(!['Material grain baked atlas','Oak, limestone and cloth normal atlas'].includes(name))return null;
      const key=name+JSON.stringify(parser.json.samplers?.[def.sampler]);
      if(!atlases.has(key))atlases.set(key,parser.loadTexture(index).catch(error=>{atlases.delete(key);throw error;}));
      return atlases.get(key);
    }}));
    manager.setURLModifier(url=>url.endsWith('.wasm')?decoderWasm:decoderScript);
    loader.setDRACOLoader(new DRACOLoader(manager).setWorkerLimit(3));
  }
  function model(id){
    if(!cache.has(id)){
      const path=id==='river-freight'?'./models/river-freight.glb':
        city&&id.startsWith('detail-')?'./medieval/models/'+id+'.glb':era.model(byId.get(id));
      const url=new URL(path,document.baseURI);
      cache.set(id,loader.loadAsync(url.href).then(glb=>glb.scene).catch(e=>{cache.delete(id);throw e;}));
    }
    return cache.get(id);
  }
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.01;
  const scene=new T.Scene();scene.background=new T.Color('#efe7d4');
  const camera=new T.OrthographicCamera(-45,45,30,-30,.1,2400),controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.maxPolarAngle=1.33;controls.minZoom=.5;controls.maxZoom=9;controls.enableZoom=false;
  controls.target.set(0,0,0);controls.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.PAN};
  const sky=new T.HemisphereLight('#fff6de','#908453',1.27);scene.add(sky);
  const sun=new T.DirectionalLight('#ffebbe',2.05);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:.5,far:140});sun.shadow.normalBias=.035;sun.shadow.bias=-.00025;
  scene.add(sun,sun.target);
  const fixed=new T.Group(),buildings=new T.Group(),people=new T.Group();scene.add(fixed,buildings,people);
  let plan,terrain,step=-1,version=0,life=0,environment,viewTime=0,work=villageWork(era.work),visibleLots=[],workplaces=[],stalls=[],docks=[],selected;
  const sites=constructionSites(scene,era.id,index=>{
    const lot=constructionLots(plan)[index];if(!lot)return null;
    const asset=byId.get(lot.asset),b=asset.bounds;
    let y=ground(plan.terrain,lot.x,lot.z);
    if(lot.site==='water'||lot.site==='crossing')y=.03;
    if(city&&lot.site==='dock')y=plan.terrain.quayRise-.26;
    return {x:lot.x,y,z:lot.z,yaw:lot.yaw,unit:city?.91:.87,resident:city?null:actors[0]?.constructionSource,
      width:(b[3]-b[0])*lot.scale,depth:lot.span??(b[5]-b[2])*lot.scale,
      height:(b[4]-b[1])*lot.scale,kind:lot.group,name:asset.name};
  },(index,site)=>{
    const object=objects.get(plan.order[index]);if(!object)return false;
    const levels=new T.Box3().setFromObject(object,true);
    return revealBuilt([object],levels.min.y,Math.max(.2,levels.max.y-levels.min.y)+.05);
  });
  let pavement,pavementKey='';
  const objects=new Map(),actors=[],ray=new T.Raycaster(),pointer=new T.Vector2(),matrix=new T.Object3D();
  const focusRing=new T.Mesh(new T.RingGeometry(.955,1,64),new T.MeshBasicMaterial({color:'#f7da80',side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false}));
  focusRing.rotation.x=-Math.PI/2;scene.add(focusRing);focusRing.visible=false;
  const direction=new T.Vector3(-.33,.84,1).normalize(),right=new T.Vector3(direction.z,0,-direction.x).normalize();
  const up=new T.Vector3().crossVectors(direction,right).normalize();
  const sunOffset=new T.Vector3(-32,49,24),cameraRay=new T.Vector3();
  let frameWidth=25,frameHeight=14,aspect=1,whole,far=false;
  let followedTransport;
  const lastTransportPosition=new T.Vector3(),transportDelta=new T.Vector3();
  const notify=()=>canvas.dispatchEvent(new Event('scene-controls'));
  const height=()=>Math.max(frameHeight,frameWidth/aspect);
  const fullHeight=()=>Math.max(whole.height,whole.width/aspect);
  function projectFrame(){
    const h=Math.max(frameHeight,frameWidth/aspect)/2;
    Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});camera.updateProjectionMatrix();
  }
  function measure(points,minWidth=15,skyline=false){
    // Keep the long axis of each valley readable, as in the original oblique village view.
    const rim=plan.island.ring,cx=plan.island.x,cz=plan.island.z;
    let xx=0,zz=0,xz=0;
    for(const p of rim){xx+=(p.x-cx)**2;zz+=(p.z-cz)**2;xz+=(p.x-cx)*(p.z-cz);}
    const angle=skyline?-.163:city?viewAngle:.5*Math.atan2(2*xz,xx-zz)+.22;
    right.set(Math.cos(angle),0,Math.sin(angle));direction.set(-right.z,skyline?.405:viewElevation,right.x).normalize();
    up.crossVectors(direction,right).normalize();
    let left=Infinity,rightEdge=-Infinity,top=-Infinity,bottom=Infinity;
    for(const p of points){
      const v=new T.Vector3(p.x,p.y??ground(plan.terrain,p.x,p.z),p.z),x=v.dot(right),y=v.dot(up);
      left=Math.min(left,x);rightEdge=Math.max(rightEdge,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    const c=new T.Vector3().addScaledVector(right,(left+rightEdge)/2).addScaledVector(up,(top+bottom)/2);
    c.addScaledVector(direction,(.6-c.y)/direction.y);
    return {center:c,direction:direction.clone(),width:Math.max(minWidth,(rightEdge-left)*1.07),height:Math.max(minWidth*.54,(top-bottom)*1.09)};
  }
  function frame(box){
    followedTransport=null;
    controls.target.copy(box.center);camera.position.copy(box.center).addScaledVector(box.direction,city?320:115);
    frameWidth=box.width;frameHeight=box.height;camera.zoom=1;projectFrame();controls.update();
  }
  function fit(points,minWidth=15,skyline=false){
    far=false;frame(measure(points,minWidth,skyline));notify();
  }
  function fullFrame(){
    if(plan.overview)return measure(plan.overview);
    const extent=plan.island.ring.flatMap(p=>[{...p,y:0},{...p,y:ground(plan.terrain,p.x,p.z)+1.3}]);
    const ridge=plan.terrain.plain?.ridge;
    if(city&&ridge){
      const d=ridge.edge+ridge.depth;
      const x=d*ridge.nx-ridge.center*ridge.nz,z=d*ridge.nz+ridge.center*ridge.nx;
      extent.push({x,z,y:ground(plan.terrain,x,z)});
    }
    for(const e of [...plan.elements,...plan.scenery]){
      const b=byId.get(e.asset??e.id)?.bounds;
      if(b)extent.push({...e,y:ground(plan.terrain,e.x,e.z)+b[4]*e.scale});
    }
    return measure(extent);
  }
  controls.addEventListener('start',()=>{followedTransport=null;if(far){far=false;notify();}});
  function opening(){
    if(!city){fit([plan.camp],18);return;}
    const c=plan.camp,bank={x:c.x+1,z:stream(plan.terrain,c.x+1)};
    fit([c,bank],22);
  }
  function overview(){far=true;frame(whole);notify();}
  function comparison(){overview();}
  function zoom(inward){
    if(!whole)return;
    // Six intervals with one absolute far stop for this settlement at every stage.
    const ratio=1.49,full=fullHeight(),level=T.MathUtils.clamp(Math.log(full/height())/Math.log(ratio),0,6);
    const next=T.MathUtils.clamp(inward?Math.floor(level+.001)+1:Math.ceil(level-.001)-1,0,6);
    if(!next){overview();return;}
    far=false;frameWidth=0;frameHeight=full/ratio**next;projectFrame();controls.update();notify();
  }
  function select(e,move=false){
    selected=e;
    if(!e){focusRing.visible=false;onInspect(null);return;}
    const r=Math.max(.64,e.radius??1);focusRing.scale.setScalar(r+.23);focusRing.visible=true;
    const obj=objects.get(e.id),pos=obj&&['animal','transport'].includes(e.group)?obj.position:e;
    focusRing.position.set(pos.x,Math.max(.065,ground(plan.terrain,pos.x,pos.z)+.075),pos.z);
    if(move){followedTransport=null;const offset=camera.position.clone().sub(controls.target);controls.target.copy(focusRing.position);camera.position.copy(controls.target).add(offset);controls.update();}
    onInspect(e);
  }
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);aspect=w/h;projectFrame();notify();
  });resize.observe(canvas);
  const startPointer={};
  canvas.addEventListener('pointerdown',e=>{startPointer.x=e.clientX;startPointer.y=e.clientY;});
  canvas.addEventListener('pointerup',e=>{
    if(e.button!==0||Math.hypot(e.clientX-startPointer.x,e.clientY-startPointer.y)>5)return;
    const b=canvas.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(pointer,camera);
    const workStep=sites.hit(ray);
    if(workStep!==null){sites.select(workStep);return;}
    let hit,roadLot;
    for(const result of ray.intersectObjects([...people.children,...buildings.children],true)){
      hit=result.object;
      if(hit.userData.pickLot){roadLot=hit.userData.pickLot(result);if(roadLot?.site!=='road'&&roadLot)break;roadLot=null;hit=null;continue;}
      while(hit&&!hit.userData.lot&&!hit.userData.inhabitant)hit=hit.parent;
      if(hit)break;
    }
    if(hit?.userData.inhabitant){
      const a=hit.userData.inhabitant;select({id:'resident-'+a.index,asset:a.asset,group:'resident',x:a.root.position.x,z:a.root.position.z,
        activity:a.job.label??(city?'沿街散步':'沿溪散步')});
    }else{
      const lot=roadLot??hit?.userData.lot;
      select(lot);
      if(lot)sites.select(plan.order.indexOf(lot.id));
    }
  });
  function clear(){
    environment?.dispose();environment=null;
    disposePrivate(pavement);pavement=null;pavementKey='';
    disposePrivate(terrain?.root);for(const o of fixed.children)o.dispose?.();fixed.clear();
    for(const o of objects.values())removeLot(o);
    objects.clear();clearResidents();select(null);
  }
  function removeLot(o){
    if(followedTransport===o)followedTransport=null;
    if(o.userData.court){
      for(const prop of [...o.userData.court.children])if(prop.userData.sharedFitting)prop.removeFromParent();
      disposePrivate(o.userData.court);
    }
    if(o.userData.lot.site==='road'){disposePrivate(o);return;}
    o.traverse(m=>m.skeleton?.dispose());o.removeFromParent();
  }
  function clearResidents(){
    for(const a of actors){if(a.parcel.userData.sharedCargo)a.parcel.removeFromParent();else disposePrivate(a.parcel);
      disposePrivate(a.fishingPole);a.body?.skeleton.dispose();a.skin?.dispose();}
    people.clear();actors.length=0;
  }
  function growScenery(loaded){
    let sites=plan.scenery;
    const bridge=city&&plan.elements.find(e=>e.site==='crossing');
    if(bridge?.points){
      const deck=bridgeStrip(bridge),builtAt=plan.order.indexOf(bridge.id);
      sites=sites.map(p=>polygonsOverlap(footprint(byId.get(p.id),p,p.scale,p.yaw),deck,.10)?
        {...p,clearedAt:Math.min(p.clearedAt??Infinity,builtAt)}:p);
    }
    if(plan.terrain.geography)sites=[...sites,...outerWoodland(plan)];
    const groups=Map.groupBy(sites,item=>item.id);
    for(const [id,items] of groups){
      const root=loaded.get(id);root.updateMatrixWorld(true);
      root.traverse(m=>{
          if(!m.isMesh)return;
          const trees=new T.InstancedMesh(m.geometry,m.material,items.length);
          trees.userData.sites=items;trees.userData.local=m.matrixWorld.clone();
          trees.castShadow=!id.startsWith('detail-');trees.receiveShadow=true;fixed.add(trees);
      });
    }
  }
  function revealScenery(at){
    for(const tree of fixed.children){
      let count=0;
      for(const p of tree.userData.sites){
        if(p.clearedAt<=at)continue;
        matrix.position.set(p.x,ground(plan.terrain,p.x,p.z),p.z);matrix.rotation.set(0,p.yaw,0);matrix.scale.setScalar(p.scale);matrix.updateMatrix();
        matrix.matrix.multiply(tree.userData.local);tree.setMatrixAt(count++,matrix.matrix);
      }
      tree.count=count;tree.instanceMatrix.needsUpdate=true;tree.computeBoundingSphere();
    }
  }
  function fitting(e){
    if(e.asset==='01-town-hall')return 'detail-market-line';
    if(e.site==='dock')return 'detail-quay-cargo';
    if(e.group==='home'&&e.copy===1)return 'detail-doorstep';
    return null;
  }
  function addLot(e,source,loaded){
    let o;
    if(e.site==='road')o=new T.Group();
    else{
      o=source.clone(true);o.position.set(e.x,ground(plan.terrain,e.x,e.z),e.z);o.rotation.y=e.yaw;o.scale.setScalar(e.scale);
      if(e.site==='water')o.position.y=-.018;
      if(city&&e.site==='dock')o.position.y=plan.terrain.quayRise-.26;
      if(city&&e.site==='shore'&&[20,28,112].includes(byId.get(e.asset).number))o.position.y=plan.terrain.quayRise-.21;
      if(city&&(e.asset==='09-cart'||byId.get(e.asset).freight))o.userData.cart=horseDelivery(plan,e);
      if(e.site==='water'&&e.group==='transport'){
        o.userData.sail=city?portService(plan,e,byId.get(e.asset)):voyage(plan,{...e,bounds:byId.get(e.asset).bounds});
        if(!city){
          const hold=loaded.get('river-freight').clone(true);
          const deck={cargoCanoe:[0,.16,-.67],reedfloat:[-.54,.28,0],'reed-freighter':[0,.30,-.63],
            'log-raft':[0,.29,-.35],'net-coracle':[-.21,.19,-.16],skinboat:[.32,.12,-.16],'bark-boat':[0,.18,.22]};
          hold.position.set(...deck[e.asset]);hold.visible=false;
          o.add(hold);o.userData.freightHold=hold;
        }
      }
      if(city&&e.site==='crossing'){
        o.position.y=ground(plan.terrain,e.points[0].x,e.points[0].z)-.30;
        o.scale.x=e.span/9.60;
      }else if(e.site==='crossing'){
        // Orient the stones and the diagonal deck along the crossing before stretching its span.
        const bridge=new T.Group();bridge.position.set(e.x,.28,e.z);o.position.set(0,0,0);
        const surveyed=({"steppingStones":[-Math.PI/2,0,0,3.12],wetlandWalk:[-2.191,.341,-.023,2.302]})[e.asset]??[0,0,0,4.68];
        const [yaw,cx,cz,length]=surveyed;o.rotation.y=yaw;o.position.set(-cx,0,-cz);
        bridge.add(o);bridge.scale.z=e.span/length;o=bridge;
      }
      if(e.asset==='dog'){
        const mesh=o.getObjectByProperty('isMesh',true);const dog=bindActor(mesh,'dog');o.userData.dog=dog;
      }else if(city&&e.group==='animal'){
        const legs=[];o.traverse(part=>{if(part.userData.gaitLeg)legs.push(part);});
        const animate=(time,moving)=>legs.forEach(leg=>leg.rotation.z=leg.userData.gaitLeg*(moving?.39:.045)*Math.sin(time*(moving?7.2:1.4)));
        if(e.asset==='burgh-dog')o.userData.followDog=animate;
        else o.userData.life=time=>animate(time,false);
      }else if(e.group==='animal'){
        const number=String(byId.get(e.asset).number),m=o.getObjectByProperty('isMesh',true);
        if(m.geometry.hasAttribute('_part'))o.userData.life=wildlife(m,number)?.tick;
        else if(['43','45','82'].includes(number)){
          const rig=bindActor(m,number);
          o.userData.life=time=>{
            rig.b.head.rotation.x=.23+.26*Math.sin(time*1.3);
            for(const [key,bone] of Object.entries(rig.b))if(/^(paw|leg)/.test(key))bone.rotation.x=.23*Math.sin(time*3+(key.includes('-')?Math.PI:0));
          };
        }else{
          const parts=[];o.traverse(part=>{if(part.isMesh&&/animal-(head|tail|leg)/.test(part.name))parts.push(part);});
          const joints=parts.map(part=>{
            part.geometry.computeBoundingBox();const pivot=part.geometry.boundingBox.getCenter(new T.Vector3());
            const joint=new T.Group();joint.position.copy(pivot);part.parent.add(joint);joint.add(part);part.position.sub(pivot);
            return {joint,name:part.name};
          });
          o.userData.life=time=>{for(const {joint,name} of joints){
            if(name.includes('leg'))joint.rotation.x=.18*Math.sin(time*2.8+Number(name.at(-1))*2.1);
            else joint.rotation.y=.23*Math.sin(time*(name.includes('tail')?2.4:.98));
          }};
        }
      }
      o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true;});
    }
    if(city&&e.asset==='item-087'){
      const apron=quayLanding(plan,e);apron.userData.lot=e;buildings.add(apron);o.userData.court=apron;
    }else if(e.forecourt){
      const yard=new T.Group();buildings.add(yard);o.userData.court=yard;
    }
    const fittingId=plan.terrain.geography&&fitting(e);
    if(fittingId){
      const part=loaded.get(fittingId).clone(true),b=byId.get(e.asset).bounds;
      if(fittingId==='detail-market-line'){
        const [a,b,c,d]=e.forecourt;
        for(const [p,q] of [[a,b],[c,d]]){
          const beam=part.clone(true),x=(p.x+q.x)/2,z=(p.z+q.z)/2;
          beam.position.set(x,ground(plan.terrain,x,z),z);beam.rotation.y=-Math.atan2(q.z-p.z,q.x-p.x);
          beam.userData.sharedFitting=true;beam.scale.x=Math.min(1.55,Math.hypot(q.x-p.x,q.z-p.z)/7.3);o.userData.court.add(beam);
        }
      }else{
        if(fittingId==='detail-quay-cargo')part.position.set(b[0]*.73,.36,b[5]*.78);
        else part.position.set(b[3]*.62,.04,b[5]-.05);
        o.add(part);
      }
    }
    o.userData.lot=e;objects.set(e.id,o);buildings.add(o);
  }
  function inhabit(i,asset,source,basketSource){
    const o=source.clone(true),actor=city?townsPerson(o):bindActor(o.getObjectByProperty('isMesh',true),'villager');
    o.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true;}});
    people.add(o);Object.assign(actor,{index:i,asset,lookAhead:0,yaw:0,job:{task:'rest',pace:.82+.035*(i%5)},speed:0,loadBlend:0,stridePhase:i*.37,distance:0,hold:0,trip:0,here:null,route:null});
    actor.constructionSource=source;
    o.userData.inhabitant=actor;
    const basket=basketSource?basketSource.clone(true):new T.Mesh(new T.CylinderGeometry(.16,.105,.19,10),new T.MeshStandardMaterial({color:'#b68a50'}));
    basket.userData.sharedCargo=Boolean(basketSource);
    basket.position.set(...(city?[.20,.78,.32]:[0,-.16,.035]));(city?o:actor.b.wrist1).add(basket);actor.parcel=basket;basket.visible=false;
    const pole=new T.Group(),rodMat=new T.MeshStandardMaterial({color:'#816547'});
    const rod=new T.Mesh(new T.CylinderGeometry(.012,.025,1.23,6),rodMat);rod.rotation.x=.99;rod.position.set(0,.32,.51);pole.add(rod);
    const line=new T.BufferGeometry().setFromPoints([new T.Vector3(0,.65,1.03),new T.Vector3(0,-.55,1.53)]);
    pole.add(new T.Line(line,new T.LineBasicMaterial({color:'#918e78'})));
    if(city)pole.position.set(.16,.82,.13);(city?o:actor.b.wrist1).add(pole);actor.fishingPole=pole;pole.visible=false;
    actor.root.position.set(plan.camp.x,ground(plan.terrain,plan.camp.x,plan.camp.z),plan.camp.z);actors.push(actor);
  }
  async function show(nextPlan,nextStep){
    const gen=++version,fresh=plan?.seed!==nextPlan.seed||plan?.version!==nextPlan.version||!plan;
    const visible=constructionLots(nextPlan).slice(0,nextStep+1),ids=new Set(visible.filter(e=>e.site!=='road').map(e=>e.asset));
    if(!city&&visible.some(e=>e.group==='transport'&&e.site==='water'))ids.add('river-freight');
    const homes=visible.filter(e=>e.group==='home'),food=visible.filter(e=>city?['grain','fruit','milk','fish','bread'].includes(era.work.recipe(e.asset)?.output):e.group==='garden'||e.asset==='fishingShelter');
    const count=city?Math.max(1,Math.min(48,homes.length*2,food.length*3)):
      Math.max(1,Math.min(38,1+Math.min(homes.length-1,food.length)*2));
    const looks=nextPlan.kit.resident;
    if(city)ids.add('detail-handbasket');
    for(let i=0;i<count;i++)ids.add(looks[i%looks.length]);
    if(fresh)for(const p of nextPlan.scenery)ids.add(p.id);
    if(nextPlan.terrain.geography){
      for(const id of ['detail-poplar','detail-apple','detail-hazel'])ids.add(id);
      for(const e of visible){const id=fitting(e);if(id)ids.add(id);}
    }
    const loaded=new Map(),pending=ids.values();
    async function loadAssets(){
      for(const id of pending){
        if(gen!==version)return;
        loaded.set(id,await model(id));
      }
    }
    await Promise.all(Array.from({length:Math.min(6,ids.size)},loadAssets));
    if(gen!==version)return;
    if(fresh){clear();plan=nextPlan;terrain=landscape(plan);terrain.height=(x,z)=>ground(plan.terrain,x,z);scene.add(terrain.root);growScenery(loaded);
      environment=settlementClimate(scene,plan,terrain,sky,sun,sunOffset,fixed);
      environment.clock.sync=notify;setReviewDragMode(controls,environment.clock.state.dragMode);
      whole=fullFrame();opening();}
    if(!fresh&&nextStep<step){
      for(const o of [...objects.values()])if(o.userData.cart||o.userData.sail){objects.delete(o.userData.lot.id);removeLot(o);}
    }
    if(fresh||nextStep<step){work=villageWork(era.work);clearResidents();select(null);}
    step=nextStep;visibleLots=visible;revealScenery(step);const keys=new Set(visible.map(e=>e.id));
    for(const [id,o] of objects)if(!keys.has(id)){removeLot(o);objects.delete(id);}
    for(const e of visible)if(!objects.has(e.id))addLot(e,loaded.get(e.asset),loaded);
    const surfaces=visible.filter(e=>e.site==='road'||city&&e.site==='crossing'||e.forecourt||e.lane||e.doorPath||e.asset==='item-087');
    surfaces.push(...(plan.pavement??[]).filter(e=>e.stage<=step));
    const surfaceKey=surfaces.map(e=>e.id).join('/');
    if(surfaceKey!==pavementKey){
      disposePrivate(pavement);pavement=roadSurface(plan,surfaces);buildings.add(pavement);pavementKey=surfaceKey;
    }
    environment.lights(visible);terrain.updateLots?.(visible);
    workplaces=visible.filter(e=>!['road','crossing'].includes(e.site)&&e.group!=='animal'&&(e.site!=='water'||e.group==='garden'));
    stalls=visible.filter(e=>e.group==='trade');
    docks=visible.filter(e=>city?e.site==='dock':dockIds.has(e.asset));
    while(actors.length<count){
      const i=actors.length,id=looks[i%looks.length];inhabit(i,id,loaded.get(id),loaded.get('detail-handbasket'));
      const home=homes[i%Math.max(1,homes.length)],post=i%2===1?stalls[(i-1)/2]:null;
      if(i&&home){const a=actors[i];a.here=post??home;const p=a.here.front;a.root.position.set(p.x,walkingGround(p.x,p.z),p.z);}
    }
    const retained=new Set([...ids,...plan.scenery.map(p=>p.id)]);
    for(const [id,source] of cache)if(!retained.has(id)){
      cache.delete(id);source.then(disposePrivate,()=>{});
    }
    canvas.dataset.era=era.id;canvas.dataset.seed=String(plan.seed);canvas.dataset.step=String(step);
    if(fresh&&step>0)comparison();notify();
  }
  function walkingGround(x,z){
    const t=plan.terrain;
    if(city){
      const bridge=objects.get('05-bridge~1')?.userData.lot;
      if(bridge&&Math.abs(x-bridge.x)<1.28&&Math.abs(z-bridge.z)<bridge.span/2){
        const relative=2*Math.abs(z-bridge.z)/bridge.span;
        return t.quayRise+.035+1.57*(1-relative**1.6);
      }
      return ground(t,x,z);
    }
    if(bankDistance(t,x,z)<1){
      const e=constructionLots(plan).slice(0,step+1).find(e=>e.site==='crossing'&&Math.abs(e.x-x)<.85);
      if(e){if(e.asset==='steppingStones')return .43;if(e.asset==='wetlandWalk')return .86;const relative=Math.abs(z-e.z)/(bankWidth(t,x)+.75);return .47+.50*Math.max(0,1-relative*relative);}
    }
    return ground(t,x,z);
  }
  function nextTrip(a){
    const camp={id:'camp',node:plan.campKey,front:plan.camp,...plan.camp};
    const post=a.index%2===1?stalls[(a.index-1)/2]:null;
    let job;
    if(post&&!a.cargo){
      const good=(era.work?.serves??serves)(post.asset).find(g=>work.stock(post)[g]>0);
      const side=.45*Math.max(.8,post.scale);
      const counter={...post,front:{x:post.front.x+Math.cos(post.yaw)*side,z:post.front.z-Math.sin(post.yaw)*side}};
      job={dest:counter,action:'tend',good,motion:'trade',label:good?'招呼顾客':'整理摊位'};
    }else job=workplaces.length?work.next(a,workplaces,camp):null;
    const dest=job?.dest,start=a.here??camp;let points;
    if(!dest){const sx=plan.camp.x+1.7;points=city?[plan.camp,{x:sx,z:plan.camp.z}]:[plan.camp,{x:sx,z:stream(plan.terrain,sx)+plan.terrain.bank*(bankWidth(plan.terrain,sx)+1.1)}];if(a.trip%2)points.reverse();}
    else points=start.id===dest.id?[dest.front]:walkingRoute(plan,start,dest,step);
    a.here=dest;a.trip++;a.route=points;a.leg=1;a.walked=0;
    a.remaining=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.z-points[i].z),0);
    a.job.task=job?.motion==='fish'?'harvest':job?.motion??'rest';
    a.job.label=job?.label??(city?'沿街散步':'沿溪散步');a.dest=dest;a.workOrder=job;
    if(city&&a.cargo){
      const kind=['pottery','cloth','fruit'].includes(a.cargo.good)?a.cargo.good:'sack';
      a.parcel.traverse(o=>{if(o.userData.cargoKind)o.visible=o.userData.cargoKind===kind;});
    }
    a.parcel.visible=Boolean(a.cargo);
  }
  function tickActor(a,dt){
    const body=a.root;
    if(!a.route)nextTrip(a);
    let walk=0;
    if(a.hold>0){a.hold-=dt;if(a.hold<=0){if(a.workOrder)work.finish(a,a.workOrder);nextTrip(a);}}
    else{
      const pace=a.job.pace*(a.cargo ? .77:1);
      const target=Math.min(pace,Math.sqrt(2*1.9*a.remaining));
      a.speed=T.MathUtils.damp(a.speed,target,5.4,dt);
      let amount=dt*a.speed;
      while(a.leg<a.route.length&&amount>0){
        const p=a.route[a.leg-1],q=a.route[a.leg],length=Math.hypot(q.x-p.x,q.z-p.z);
        if(length<.001){a.leg++;continue;}
        const travel=Math.min(amount,length-a.walked);a.walked+=travel;a.distance+=travel;amount-=travel;a.remaining=Math.max(0,a.remaining-travel);walk=Math.min(1,a.speed/a.job.pace);
        a.stridePhase+=travel/(1-.21*a.loadBlend);
        body.position.x=p.x+(q.x-p.x)*a.walked/length;body.position.z=p.z+(q.z-p.z)*a.walked/length;
        a.heading=Math.atan2(q.x-p.x,q.z-p.z);
        if(a.walked>=length-.0001){a.leg++;a.walked=0;}
      }
      if(a.leg>=a.route.length){
        a.speed=0;
        a.hold=2.2;
        if(a.dest)a.heading=a.workOrder?.motion==='fish'?(a.dest.side===1?Math.PI:0):Math.atan2(a.dest.x-body.position.x,a.dest.z-body.position.z);
      }
    }
    const turn=(a.heading??a.yaw)-a.yaw;
    a.lookAhead=Math.atan2(Math.sin(turn),Math.cos(turn));
    a.yaw+=T.MathUtils.clamp(a.lookAhead,-dt*3.7,dt*3.7);
    a.loadBlend=T.MathUtils.damp(a.loadBlend,Number(Boolean(a.cargo)),5.4,dt);
    a.parcel.visible=Boolean(a.cargo);
    body.position.y=walkingGround(body.position.x,body.position.z);body.rotation.y=a.yaw;
    a.fishingPole.visible=!walk&&a.workOrder?.motion==='fish'&&a.hold>0;
    if(city){a.pose(life,walk,a);return;}
    poseWorker(a,life,{distance:a.distance,walk,working:a.hold>0?.82:0,hold:walk?-1:0,local:life,sign:1},walkingGround);
  }
  renderer.setAnimationLoop(ms=>{
    const dt=Math.min(.08,(ms-viewTime)/1000);viewTime=ms;
    if(document.hidden||!plan)return;
    environment.clock.advance(dt);environment.tick();sites.animate(environment.clock.state.time);
    if(actors[0])actors[0].root.visible=!sites.get(1);
    if(!environment.clock.state.paused){
      const elapsed=dt*Number(environment.clock.state.speed);life=environment.clock.state.time;
      terrain.tick(life);for(const a of actors)tickActor(a,elapsed);
      for(const o of objects.values()){
        o.userData.cart?.(o,elapsed,visibleLots,step,work,walkingGround);o.userData.life?.(life+o.id*.29);o.userData.sail?.(o,elapsed,life,docks,work);
      }
      const o=objects.get(plan.order[0]),dog=o?.userData.dog;
      if((dog||o?.userData.followDog)&&actors[0]){
        const target=actors[0].root.position,dx=target.x-o.position.x,dz=target.z-o.position.z,dist=Math.hypot(dx,dz);
        // Stay on the resident's surveyed walk, including paths around homes and the bridge.
        const a=actors[0],p=a.route?.[Math.max(0,a.leg-1)];const moving=dist>1.05;
        if(moving&&p){const gain=Math.min(1,elapsed);o.position.x+=gain*(target.x-o.position.x);o.position.z+=gain*(target.z-o.position.z);o.rotation.y=Math.atan2(dx,dz)+(city?Math.PI/2:0);}
        o.position.y=walkingGround(o.position.x,o.position.z);o.userData.followDog?.(life,moving);
        if(dog){dog.b.tail.rotation.y=.52*Math.sin(life*7);
        for(const s of [-1,1])for(const f of [-1,1])dog.b['paw'+s+','+f].rotation.x=moving?s*f*.50*Math.sin(life*8):0;}
      }
    }
    if(selected){
      const pos=selected.group==='resident'?actors[Number(selected.id.slice(9))]?.root.position:objects.get(selected.id)?.position;
      if(pos&&['animal','resident','transport'].includes(selected.group))focusRing.position.set(pos.x,Math.max(.06,pos.y+.07),pos.z);
    }
    if(followedTransport){
      transportDelta.subVectors(followedTransport.position,lastTransportPosition);
      camera.position.add(transportDelta);controls.target.add(transportDelta);
      lastTransportPosition.copy(followedTransport.position);
    }
    controls.update();
    const center=controls.target,dx=T.MathUtils.clamp(center.x,plan.island.x-whole.width*.64,plan.island.x+whole.width*.64)-center.x;
    const dz=T.MathUtils.clamp(center.z,plan.island.z-whole.width*.52,plan.island.z+whole.width*.52)-center.z;
    const dy=T.MathUtils.clamp(center.y,-1,25)-center.y;
    center.x+=dx;center.z+=dz;center.y+=dy;camera.position.x+=dx;camera.position.z+=dz;camera.position.y+=dy;
    if(plan.terrain.geography){
      cameraRay.copy(camera.position).sub(center).normalize();
      const rise=Math.max(.16,cameraRay.y),halfLens=camera.top/camera.zoom;
      const distance=Math.max(320,(halfLens*Math.sqrt(1-rise*rise)+46)/rise);
      camera.position.copy(center).addScaledVector(cameraRay,distance);
      scene.fog.near=distance+(environment.foggy?-105:53);scene.fog.far=distance+(environment.foggy?135:360);
    }
    sun.target.position.copy(controls.target);sun.position.copy(controls.target).add(sunOffset);
    renderer.render(scene,camera);
  });
  function houseView(house){
    const b=byId.get(house.asset).bounds,span=Math.max(b[3]-b[0],b[5]-b[2])*house.scale;
    const base=ground(plan.terrain,house.x,house.z),height=b[4]*house.scale;
    const center=new T.Vector3(house.x,base+height*.40,house.z);
    // Check rays from both sides of the front door. A tall roof across a
    // narrow lane can fill the foreground even when the house centre is clear.
    const facade=new T.Vector3(Math.sin(house.yaw),0,Math.cos(house.yaw));
    const across=new T.Vector3(facade.z,0,-facade.x);
    const door=center.clone().addScaledVector(facade,b[5]*house.scale*.80);
    const eyes=[-.38,0,.38].flatMap(offset=>[.12,.52].map(level=>{
      const eye=door.clone().addScaledVector(across,span*offset);eye.y=base+level*height;return eye;
    }));
    const obstacles=[];
    for(const lot of [...visibleLots,...plan.scenery]){
      if(lot===house||Math.hypot(lot.x-house.x,lot.z-house.z)>22)continue;
      const bounds=byId.get(lot.asset??lot.id)?.bounds;
      if(!bounds)continue;
      const y=ground(plan.terrain,lot.x,lot.z),s=lot.scale;
      const box=new T.Box3(new T.Vector3(bounds[0]*s,y,bounds[2]*s),new T.Vector3(bounds[3]*s,y+bounds[4]*s,bounds[5]*s));
      const inverse=new T.Matrix4().makeRotationY(-lot.yaw).multiply(new T.Matrix4().makeTranslation(-lot.x,0,-lot.z));
      obstacles.push({box,inverse});
    }
    let best=Infinity,view;
    const sight=new T.Ray(),hit=new T.Vector3();
    for(const pitch of [.80,1.03,1.28])for(const side of [.47,-.47,.78,-.78,0,1.12,-1.12]){
      const angle=house.yaw+side,direction=new T.Vector3(Math.sin(angle),pitch,Math.cos(angle)).normalize();
      let cost=(pitch-.80)*1.4+Math.abs(side-.43)*.22;
      for(const eye of eyes)for(const {box,inverse} of obstacles){
        sight.set(eye,direction).applyMatrix4(inverse);
        if(sight.intersectBox(box,hit))cost+=3;
      }
      if(cost<best){best=cost;view=direction;}
    }
    return {cost:best,center,direction:view,width:Math.max(city?13:10,span*3),height:Math.max(city?7:5.6,height*1.5)};
  }
  function streetView(asset,subject){
    if(asset==='homes'){
      const homes=visibleLots.filter(e=>e.group==='home');
      if(!homes.length)return;
      const regional=city?plan.kit.home.find(id=>byId.get(id).family===8+plan.terrain.reach):
        plan.kit.home.find(id=>['earth-roof','smoke-flap','reed-saddle'].includes(id));
      const candidates=subject?[subject]:homes.filter(e=>e.asset===regional);
      if(!candidates.length)candidates.push(homes[0]);
      const views=candidates.map(houseView).sort((a,b)=>a.cost-b.cost);
      far=false;frame(views[0]);notify();return;
    }
    if(asset==='transport'){
      const carriers=visibleLots.filter(e=>e.group==='transport');
      const waterFleet=city&&[0,3].includes(plan.terrain.reach);
      const specialty=waterFleet?carriers.findLast(e=>e.site==='water'):
        city?carriers.find(e=>byId.get(e.asset).freight):carriers.find(e=>e.asset===plan.kit.transport[1]);
      const lot=subject??specialty??carriers.findLast(e=>{const o=objects.get(e.id);return o?.userData.sail||o?.userData.cart;})??carriers[0];
      const vehicle=lot&&objects.get(lot.id);
      if(!vehicle)return;
      const a=byId.get(lot.asset),span=Math.max(a.bounds[3]-a.bounds[0],a.bounds[5]-a.bounds[2])*lot.scale;
      const center=vehicle.position.clone();center.y+=(a.bounds[4]-a.bounds[1])*lot.scale*.45;
      far=false;frame({center,direction:new T.Vector3(-.38,.9,1).normalize(),width:Math.max(11,span*2.2),height:Math.max(6.5,span*1.15)});
      followedTransport=vehicle;lastTransportPosition.copy(vehicle.position);notify();return;
    }
    if(asset==='skyline'){
      const hall=visibleLots.find(e=>e.asset==='01-town-hall');if(!hall)return;
      const bridge=visibleLots.find(e=>e.site==='crossing')??hall;
      const front=visibleLots.filter(e=>e.group==='home'&&e.side===1).sort((a,b)=>b.z-a.z)[0]??bridge;
      const abbey=visibleLots.find(e=>e.asset==='item-201')??visibleLots.find(e=>e.group==='landmark'&&e!==hall)??hall;
      const y=ground(plan.terrain,abbey.x,abbey.z)+byId.get(abbey.asset).bounds[4]*abbey.scale;
      const centerX=(hall.x+bridge.x)*.5;
      fit([{x:centerX-46,z:hall.z,y:5},{x:centerX+46,z:hall.z,y:5},{...abbey,y:y+2.4},{...front,y:0}],97,true);return;
    }
    const e=subject??(asset==='market'?visibleLots.find(l=>l.group==='trade'):visibleLots.find(lot=>lot.asset===asset));if(!e)return;
    const y=ground(plan.terrain,e.x,e.z),b=byId.get(e.asset).bounds;
    if(subject?.site==='crossing'&&subject.points?.length>1){
      const a=subject.points[0],c=subject.points.at(-1);
      const along=new T.Vector3(c.x-a.x,0,c.z-a.z).normalize();
      const across=new T.Vector3(along.z,0,-along.x).addScaledVector(along,.39);
      across.y=.55;
      const width=Math.max(13,subject.span*1.65);
      far=false;frame({center:new T.Vector3(e.x,y+.75,e.z),direction:across.normalize(),width,height:width*.53});
      notify();return;
    }
    if(subject&&['landmark','trade'].includes(subject.group)){
      const view=houseView(subject);
      far=false;frame(view);notify();return;
    }
    if(asset.startsWith('garden-')){
      // Look across the entrance from an open side, above the neighboring row of roofs.
      const center=new T.Vector3(e.x,y+b[4]*e.scale*.38,e.z);
      let best=Infinity,view;
      for(let i=0;i<12;i++){
        const angle=e.yaw+i*Math.PI/6,nx=Math.sin(angle),nz=Math.cos(angle);
        let score=(1-Math.cos(angle-e.yaw))*.22;
        for(const lot of visibleLots){
          const bounds=byId.get(lot.asset)?.bounds;if(!bounds||lot===e)continue;
          const dx=lot.x-e.x,dz=lot.z-e.z,along=dx*nx+dz*nz;
          if(along<.2||along>20)continue;
          const across=Math.abs(dx*nz-dz*nx),r=lot.radius??1;
          if(across<r+1.8)score+=Math.max(0,bounds[4]*lot.scale-(along-r)*1.1)*(1-across/(r+1.8));
        }
        if(score<best){best=score;view=new T.Vector3(nx,1.1,nz).normalize();}
      }
      far=false;frame({center,direction:view,width:10,height:5.8});notify();return;
    }
    const points=[{x:e.x,z:e.z,y},{x:e.x,z:e.z,y:y+b[4]*e.scale+1.0}];
    if(e.forecourt)points.push(...e.forecourt);
    if(e.asset==='02-gatehouse'){
      const bridge=visibleLots.find(l=>l.site==='crossing');
      if(bridge&&Math.hypot(e.x-bridge.x,e.z-bridge.z)<20)points.push(...bridge.points);
    }
    if(e.points)points.push(...e.points);
    const span=Math.max(b[3]-b[0],b[5]-b[2])*e.scale;
    const width=subject?Math.max(12,span*2.3):asset==='market'?15:asset==='item-087'?34:38;
    fit(points,width);
  }
  function locateWork(index){
    sites.mark(index);const site=sites.get(index),lot=constructionLots(plan)[index];
    if(!lot)return;
    followedTransport=null;
    if(site){
      select(null);
      const center=site.focus();if(site.height<4)center.y+=site.height*.10;
      const width=Math.max(site.unit*5.8,Math.min(9,site.span*1.45));
      const angle=site.root.rotation.y+.65;
      far=false;frame({center,direction:new T.Vector3(Math.sin(angle),.74,Math.cos(angle)).normalize(),width,height:width*.63});
      notify();
    }else if(index<=step){
      streetView(({home:'homes',transport:'transport'})[lot.group]??lot.asset,lot);select(lot);
    }
  }
  return {sites,locateWork,show,overview,comparison,opening,select,streetView,zoom,clockState:()=>environment?.clock.state,
    state(){const clock=environment?.clock;return {live:!!clock,paused:clock?.state.paused,drag:clock?.state.dragMode,
      atFar:far,atNear:!!whole&&height()<=fullHeight()/1.49**6+.001,climate:clock?.controls()};},
    drag(mode){environment.clock.set('dragMode',mode);setReviewDragMode(controls,mode);notify();},
    pause(){environment.clock.pause();notify();},
    climate(field,value){environment.clock.set(field,value);notify();},
    jump(hour){environment.clock.jump(hour);notify();}
  };
}
