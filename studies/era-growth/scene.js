import {merchantPost} from './market-post.js';
import {buildingPlanting} from '../creek-hamlet/source/building-planting.js';
import {buildingLawn} from '../creek-hamlet/source/building-lawn.js';
import {hash,shuffled} from '../../src/random.ts';
import {dressRoof} from '../creek-hamlet/source/winter-surface.js';
import {shadowFocus} from '../creek-hamlet/source/shadow-focus.js';
import {connectInspector,inspectSite,updateInspector} from '../creek-hamlet/source/object-detail.js';
import {constructionSites,revealBuilt,constructionBounds} from '../creek-hamlet/source/construction-sites.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {modelLoader} from '../creek-hamlet/source/model-loader.js';
import {bindActor} from '../creek-hamlet/source/residents.js';
import {poseWorker} from '../creek-hamlet/source/worker-motion.js';
import {dailyRoutine,returnProgress,homeWalk,walkingYaw} from '../creek-hamlet/source/daily-routine.js';
import {walkingRoute,reroute,streetLane} from './streets.js';
import {constructionLots} from './construction.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import decoderScript from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';
import decoderWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import {polygonsOverlap,polygonDistance} from '../../src/footprints.ts';
import {footprint} from './footprint.js';
import {bridgeStrip} from './medieval/survey.js';
import {roadSurface} from './road-surface.js';
import {quayLanding,launchRails} from './medieval/paving.js';
import {harborJobs,bindHoist} from './medieval/harbor-work.js';
import {harborFrame} from './medieval/harbor-view.js';
import {townsPerson,horseDelivery,portService} from './medieval/life.js';
import {ground,stream,bankWidth,bankDistance} from './surface.js';
import {addOverviewBuilding,townOverview} from '../creek-hamlet/source/town-overview.js';
import {viewAngle,viewElevation} from './medieval/framing.js';
import {settlementClimate} from './environment.js';
import {setReviewDragMode} from '../creek-hamlet/source/scene-controls.js';
import {scenePainted,sceneParked} from '../creek-hamlet/source/scene-menu.js';
import {outerWoodland} from './medieval/countryside.js';
import {groundSurvey} from '../creek-hamlet/source/ground-survey.js';
import {landscape,ancientOuterGroves} from './landscape.js';
import {villageWork,serves} from './work.js';
import {pasture} from './pasture.js';
import {wildlife} from '../creek-hamlet/source/wildlife.js';
import {scaleResident,seatRower,craftTools,riverBoatman} from './river-crew.js';
import {ancientSeats} from './river-motion.js';
import {dockDepth,dockIds,launchZ,voyage} from './river-life.js';

function disposePrivate(root){
  root?.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();});root?.removeFromParent();
}
export function settlementScene(canvas,onInspect,era){
  const city=era.id==='medieval',byId=era.assets,cache=new Map(),loader=modelLoader();
  {
    const manager=new T.LoadingManager();
    // Both Ancient and Medieval Blender kits embed shared grain & normal atlases in each GLB.
    // Share the decode and GPU texture across the entire active settlement for peak FPS & low VRAM.
    const atlases=new Map();
    const sharedNames=new Set([
      'Material grain baked atlas','Oak, limestone and cloth normal atlas',
      'ancient_grain_atlas','ancient_normal_atlas',
      'medieval_grain_atlas','medieval_normal_atlas',
    ]);
    loader.register(parser=>({name:'SharedCraftAtlases',loadTexture(index){
      const def=parser.json.textures[index],name=parser.json.images[def.source]?.name;
      if(!sharedNames.has(name))return null;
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
      cache.set(id,loader.loadAsync(url.href).then(glb=>{
        if(!city&&id==='fire'){
          // The GLB packs its orange flame, stone ring, logs and pot into one vertex palette.
          glb.scene.traverse(part=>{
            if(!part.isMesh)return;
            part.material.onBeforeCompile=shader=>{
              shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
                '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.78,.84,vColor.r) * (1.-smoothstep(.05,.08,vColor.b)) * 1.8;');
            };
          });
        }
        return glb.scene;
      }).catch(e=>{cache.delete(id);throw e;}));
    }
    return cache.get(id);
  }
  const renderer=new T.WebGLRenderer({canvas,antialias:true,stencil:true,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.01;
  const scene=new T.Scene();scene.background=new T.Color('#efe7d4');
  const camera=new T.OrthographicCamera(-45,45,30,-30,.1,2400),controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.maxPolarAngle=1.33;controls.minZoom=.5;controls.maxZoom=9;controls.enableZoom=false;
  controls.target.set(0,0,0);controls.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.PAN};
  const sky=new T.HemisphereLight('#fff6de','#908453',1.27);scene.add(sky);
  const sun=new T.DirectionalLight('#ffebbe',2.05);sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
  Object.assign(sun.shadow.camera,{left:-95,right:95,top:95,bottom:-95,near:2,far:380});sun.shadow.normalBias=.055;sun.shadow.bias=-.00028;
  scene.add(sun,sun.target);
  const fixed=new T.Group(),buildings=new T.Group(),people=new T.Group();scene.add(fixed,buildings,people);
  let plan,terrain,step=-1,version=0,life=0,environment,previousClockOffset,viewTime=0,work=villageWork(era.work),visibleLots=[],workplaces=[],stalls=[],docks=[];
  const sites=constructionSites(scene,era.id,index=>{
    const lot=constructionLots(plan)[index];if(!lot)return null;
    const asset=byId.get(lot.asset),b=asset.hullBounds??asset.bounds;
    let y=ground(plan.terrain,lot.x,lot.z);
    if(lot.site==='water'||lot.site==='crossing')y=.03;
    if(city&&lot.site==='dock')y=plan.terrain.quayRise-.26;
    let x=lot.x,z=lot.z,depth=lot.span??(b[5]-b[2])*lot.scale;
    if(lot.launchWay?.length){
      const tip=lot.launchWay.at(-1),end=Math.hypot(tip.x-x,tip.z-z),back=b[2]*lot.scale;
      depth=end-back;x+=Math.sin(lot.yaw)*(end+back)/2;z+=Math.cos(lot.yaw)*(end+back)/2;
    }
    return {x,y,z,yaw:lot.yaw,unit:city?.91:.87,resident:city?null:actors[0]?.constructionSource,
      width:(b[3]-b[0])*lot.scale,depth,
      height:(b[4]-b[1])*lot.scale,kind:lot.group,name:asset.name};
  },(index,site)=>{
    const object=objects.get(plan.order[index]);if(!object)return false;
    const levels=new T.Box3().setFromObject(object,true);
    return revealBuilt([object],levels.min.y,Math.max(.2,levels.max.y-levels.min.y)+.05);
  },(entry,start)=>{
    const lot=constructionLots(plan)[entry.step];
    if(lot.site==='water'||lot.site==='crossing')return;
    const home=actors[0]?.home,rest=home??{front:plan.camp,node:plan.campKey};
    const route=reroute(plan,start,rest,step);
    if(!route.length && entry.step!==1)return;
    const points=[];
    let from=start;
    for(const to of [...route,rest.front]){
      const count=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z));
      for(let i=1;i<=count;i++){
        const x=T.MathUtils.lerp(from.x,to.x,i/count),z=T.MathUtils.lerp(from.z,to.z,i/count);
        points.push({x,y:walkingGround(x,z),z});
      }
      from=to;
    }
    return {points,indoors:!!home};
  });
  let yardJob,handTimber,sceneryBounds=[];
  let pavement,pavementKey='';
  const objects=new Map(),actors=[],ray=new T.Raycaster(),pointer=new T.Vector2(),matrix=new T.Object3D();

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
    // The thinnest survey ropes are only a few centimetres wide. Give close
    // views their own texel density and keep it fixed while orbiting the site.
    const extent=T.MathUtils.clamp(Math.hypot(h*aspect,h)*1.48,8,city?128:82);
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
    sun.shadow.camera.updateProjectionMatrix();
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
  let overviewPoints=[],overviewDirection,panBounds;
  function surveyOverview(lots){
    const points=[new T.Vector3(plan.camp.x,1,plan.camp.z)];
    for(const lot of lots){
      const b=byId.get(lot.asset)?.bounds;
      if(!b||lot.site==='road')continue;
      addOverviewBuilding(points,lot.x,ground(plan.terrain,lot.x,lot.z),lot.z,
        (b[3]-b[0])*lot.scale,(b[5]-b[2])*lot.scale,b[4]*lot.scale,lot.yaw);
    }
    // The medieval garden lanes extend beyond the original walled-town ring.
    panBounds.setFromPoints(plan.island.ring.map(p=>new T.Vector3(p.x,0,p.z)));
    for(const point of points)panBounds.expandByPoint(point);
    panBounds.expandByScalar(5);
    overviewPoints=points;
    if(!overviewDirection)overviewDirection=measure([plan.camp]).direction;
    whole=townOverview(points,overviewDirection,aspect,city?30:23);
    if(far)overview();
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
    // Six intervals with a far stop fitted to this stage of the settlement.
    const ratio=1.49,full=fullHeight(),level=T.MathUtils.clamp(Math.log(full/height())/Math.log(ratio),0,6);
    const next=T.MathUtils.clamp(inward?Math.floor(level+.001)+1:Math.ceil(level-.001)-1,0,6);
    if(!next){overview();return;}
    far=false;frameWidth=0;frameHeight=full/ratio**next;projectFrame();controls.update();notify();
  }
  function select(e,move=false,present=onInspect){
    if(!e){onInspect(null);return;}
    const actor=e.group==='resident'?actors.find(a=>'resident-'+a.index===e.id):null;
    const obj=actor?.root??objects.get(e.id);
    if(move){
      followedTransport=null;
      const pos=obj?.position??e,dest=new T.Vector3(pos.x,ground(plan.terrain,pos.x,pos.z)+.075,pos.z);
      camera.position.add(dest.clone().sub(controls.target));controls.target.copy(dest);controls.update();
    }
    if(e.site==='road'&&pavement){
      const portion=roadSurface(plan,[e],terrain.roadHeight);present(e,portion,{dispose:()=>disposePrivate(portion)});
    }else present(e,obj,{nativeFollow:()=>Boolean(obj&&followedTransport===obj)});
  }
  function selectPerson(a){
    select({id:'resident-'+a.index,asset:a.asset,group:'resident',x:a.root.position.x,z:a.root.position.z,
      activity:a.job.label??(city?'沿街散步':'沿溪散步'),readActivity:()=>a.job.label});
  }
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);aspect=w/h;
    if(overviewPoints.length){
      whole=townOverview(overviewPoints,overviewDirection,aspect,city?30:23);
      if(far)frame(whole);
    }
    projectFrame();notify();
  });resize.observe(canvas);
  connectInspector({scene,camera,controls,stopTracking(){followedTransport=null;}},()=>{sites.mark(null);select(null);},(i,present)=>select(constructionLots(plan)[i],false,present),sites);
  function pickObject(caster,targets){
    for(const result of caster.intersectObjects(targets,true)){
      let owner,visible=true;
      for(let n=result.object;n;n=n.parent){
        if(!n.visible){visible=false;break;}
        if(n.userData.lot||n.userData.inhabitant)owner??=n;
      }
      if(!visible)continue;
      const {roadAt}=result.object.userData;
      if(roadAt&&roadAt(result.point.x,result.point.z)<.03)return;
      if(roadAt)continue;
      return owner;
    }
  }
  const startPointer={};
  canvas.addEventListener('pointerdown',e=>{startPointer.x=e.clientX;startPointer.y=e.clientY;});
  canvas.addEventListener('pointerup',e=>{
    if(document.documentElement.hasAttribute('data-immersed')||e.button!==0||Math.hypot(e.clientX-startPointer.x,e.clientY-startPointer.y)>5)return;
    const b=canvas.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    followedTransport=null;ray.setFromCamera(pointer,camera);
    const targets=[people,buildings,terrain.land,terrain.water,fixed].filter(Boolean);
    const workStep=sites.hit(ray,targets);
    if(workStep!==null){select(null);sites.mark(workStep);inspectSite(sites.get(workStep),plan.seed);return;}
    const hit=pickObject(ray,targets);
    if(hit?.userData.inhabitant){
      selectPerson(hit.userData.inhabitant);
    }else{
      const lot=hit?.userData.lot;
      select(lot);
      sites.mark(null);
    }
  });
  function clear(){
    environment?.dispose();environment=null;
    disposePrivate(pavement);pavement=null;pavementKey='';
    disposePrivate(terrain?.root);for(const o of fixed.children)o.dispose?.();fixed.clear();
    clearResidents();for(const o of objects.values())removeLot(o);
    objects.clear();select(null);
  }
  function removeLot(o){
    o.getObjectByName('住宅草地')?.geometry.dispose();
    if(followedTransport===o)followedTransport=null;
    if(o.userData.launchRails)disposePrivate(o.userData.launchRails);
    if(o.userData.court){
      for(const prop of [...o.userData.court.children])if(prop.userData.sharedFitting)prop.removeFromParent();
      disposePrivate(o.userData.court);
    }
    if(o.userData.lot.site==='road'){disposePrivate(o);return;}
    o.traverse(m=>m.skeleton?.dispose());o.removeFromParent();
  }
  function clearResidents(){
    for(const a of actors){a.shell.removeFromParent();if(a.parcel.userData.sharedCargo)a.parcel.removeFromParent();else disposePrivate(a.parcel);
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
    else if(!city)sites=[...sites,...ancientOuterGroves(plan)];
    const groups=Map.groupBy(sites,item=>item.id);sceneryBounds=[];
    for(const [id,items] of groups){
      const root=loaded.get(id);root.updateMatrixWorld(true);
      const rooted=city&&(byId.get(id)?.habitat==='tree'||['detail-poplar','detail-apple','detail-hazel'].includes(id));
      if(rooted){
        const box=new T.Box3().setFromObject(root,true),contacts=[];
        root.traverse(m=>{
          if(!m.isMesh)return;const pos=m.geometry.attributes.position,p=new T.Vector3(),cells=new Set();
          for(let i=0;i<pos.count;i++){
            p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
            if(p.y>box.min.y+.10)continue;
            const key=Math.round(p.x*3)+','+Math.round(p.z*3);
            if(!cells.has(key)){contacts.push([p.x,p.z]);cells.add(key);}
          }
        });
        for(const tree of items){
          const c=Math.cos(tree.yaw)*tree.scale,s=Math.sin(tree.yaw)*tree.scale;
          let floor=terrain.treeHeight(tree.x,tree.z);
          for(const [x,z] of contacts){
            const y=terrain.treeHeight(tree.x+c*x+s*z,tree.z-s*x+c*z);
            if(Number.isFinite(y))floor=Number.isFinite(floor)?Math.min(floor,y):y;
          }
          tree.rootHeight=(Number.isFinite(floor)?floor:ground(plan.terrain,tree.x,tree.z))-(box.min.y+.045)*tree.scale;
        }
      }
      if(plan.harborWorks)sceneryBounds.push({items,box:new T.Box3().setFromObject(root,true)});
      root.traverse(m=>{
          if(!m.isMesh)return;
          const trees=new T.InstancedMesh(m.geometry,m.material,items.length);
          trees.userData.sites=items;trees.userData.local=m.matrixWorld.clone();
          trees.castShadow=rooted||!id.startsWith('detail-');trees.receiveShadow=true;fixed.add(trees);
      });
    }
  }
  function revealScenery(at){
    for(const tree of fixed.children){
      let count=0;
      for(const p of tree.userData.sites){
        if(p.clearedAt<=at)continue;
        matrix.position.set(p.x,p.rootHeight??ground(plan.terrain,p.x,p.z),p.z);matrix.rotation.set(0,p.yaw,0);matrix.scale.setScalar(p.scale);matrix.updateMatrix();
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
      if(!city&&e.group==='home'){
        const meta=byId.get(e.asset);
        if(meta&&!meta.courtyard&&meta.collection!=='new')o.scale.y*=1.26;
      }
      if(!city&&dockIds.has(e.asset))o.scale.z=dockDepth(plan.terrain,e);
      if(!city&&e.asset==='fire'){
        const firelight=new T.PointLight(0xff923c,4.6,5.4*e.scale);
        firelight.position.y=.46;o.add(firelight);
        o.userData.life=time=>{firelight.intensity=4.6+.50*Math.sin(time*7.2)+.32*Math.sin(time*11.3);};
      }else if(['home','trade','civic','industry','landmark'].includes(e.group)&&['land','shore'].includes(e.site))dressRoof(o,source);
      if(e.site==='water')o.position.y=-.018;
      if(e.harborRole==='heavy'||city&&byId.get(e.asset).number===112)o.userData.hoist=bindHoist(o);
      if(city){
        const moving=[],hands=[];
        o.traverse(part=>{
          const motion=part.userData.wardMotion;
          if(motion==='mill')moving.push(t=>{part.rotation.z=t*.37;});
          if(motion==='ropeJack'||motion==='winch'){
            const axis=motion==='winch'?'z':'x';
            o.userData.operate=dt=>{part.rotation[axis]+=dt*(motion==='winch'?1.8:3.4);};
          }
          if(motion==='riverWheel')moving.push(t=>{part.rotation.x=-t*.61;});
          if(motion==='hour'||motion==='minute'){
            const a=part.userData.face*Math.PI/2,axis=new T.Vector3(Math.sin(a),0,Math.cos(a));
            hands.push(hour=>part.quaternion.setFromAxisAngle(axis,-hour*Math.PI*(motion==='hour'?1/6:2)));
          }
          if(part.name==='Bronze_hour_bell')moving.push(t=>{
            const minutes=environment.clock.hour%1*60;
            part.rotation.x=minutes<2?.34*Math.sin(t*3.6)*Math.sin(minutes*Math.PI/2):0;
          });
        });
        if(hands.length)o.userData.setClock=hour=>hands.forEach(set=>set(hour));
        if(moving.length)o.userData.life=t=>moving.forEach(move=>move(t));
      }
      if(e.harborRole==='cart')o.userData.timber=o.getObjectByName('PorterTimber');
      if(city&&e.site==='dock')o.position.y=plan.terrain.quayRise-.26;
      if(city&&e.site==='shore'&&[20,28,112].includes(byId.get(e.asset).number))o.position.y=plan.terrain.quayRise-.21;
      if(city&&!e.harborYard&&(e.asset==='09-cart'||byId.get(e.asset).freight))o.userData.cart=horseDelivery(plan,e);
      if(e.site==='water'&&e.group==='transport'){
        o.userData.sail=city?portService(plan,e,byId.get(e.asset)):voyage(plan,{...e,bounds:byId.get(e.asset).bounds});
        if(city)o.userData.row=riverBoatman(o,loaded.get('07-porter'),byId.get(e.asset));
        if(!city){
          o.position.z=launchZ(plan.terrain,e);
          o.rotation.y+=ancientSeats[e.asset].yaw??0;
          const hold=loaded.get('river-freight').clone(true);
          const deck={cargoCanoe:[0,.16,-.67],reedfloat:[-.54,.28,0],'reed-freighter':[0,.30,-.63],
            'log-raft':[0,.29,-.35],'net-coracle':[-.21,.19,-.16],skinboat:[.32,.12,-.16],'bark-boat':[0,.18,.22]};
          hold.position.set(...deck[e.asset]);hold.visible=false;
          o.add(hold);o.userData.freightHold=hold;
        }
      }
      if(city&&plan.harborWorks&&e.site==='water'&&[10,145,undefined].includes(byId.get(e.asset).number)){
        const cargo=loaded.get('detail-handbasket').clone(true);
        const barge=e.asset==='10-barge';cargo.position.set(-.62,barge?.29:.28,0);cargo.scale.setScalar(1.1);
        cargo.visible=false;o.add(cargo);o.userData.yardFreight=cargo;
        const timber=handTimber?.clone(true);if(timber){timber.position.set(0,.035,0);cargo.add(timber);o.userData.yardWood=timber;}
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
        o.userData.graze=pasture(plan,e,byId);
        if(m.geometry.hasAttribute('_part'))o.userData.life=wildlife(m,number)?.tick;
        else if(['43','45','82'].includes(number)){
          const rig=bindActor(m,number);
          o.userData.life=(time,gait)=>{
            rig.b.head.rotation.x=.23+.26*Math.sin(time*1.3);
            for(const [key,bone] of Object.entries(rig.b))if(/^(paw|leg)/.test(key))bone.rotation.x=.31*gait.weight*Math.sin(gait.phase+(key.includes('-')?Math.PI:0));
          };
        }else{
          const parts=[];o.traverse(part=>{if(part.isMesh&&/animal-(head|tail|leg)/.test(part.name))parts.push(part);});
          const joints=parts.map(part=>{
            part.geometry.computeBoundingBox();const pivot=part.geometry.boundingBox.getCenter(new T.Vector3());
            const joint=new T.Group();joint.position.copy(pivot);part.parent.add(joint);joint.add(part);part.position.sub(pivot);
            return {joint,name:part.name};
          });
          o.userData.life=(time,gait)=>{for(const {joint,name} of joints){
            if(name.includes('leg'))joint.rotation.x=.35*gait.weight*Math.sin(gait.phase+Number(name.at(-1))*2.1);
            else joint.rotation.y=.23*Math.sin(time*(name.includes('tail')?2.4:.98));
          }};
        }
      }
      o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true;});
      if(e.site==='land'&&['home','civic','industry','landmark'].includes(e.group)&&
        !/^(fishingNet|fishWeir|boatRepair|drying|baskets|stones|mushrooms|reeds|fire)$/.test(e.asset)){
        const role=e.group==='home'?'residential':e.group==='civic'?'civic':e.group==='landmark'?'landmark':'workshop';
        const seedKey=hash(plan.seed+':'+e.id),assetBounds=byId.get(e.asset).bounds;
        const planting=buildingPlanting(era.id,assetBounds,seedKey,{role});
        if(planting){
          if(o.scale.y!==o.scale.x&&o.scale.y>0)planting.scale.y=o.scale.x/o.scale.y;
          o.updateMatrix();
          const p=planting.position.clone().applyMatrix4(o.matrix);
          planting.position.y+=(ground(plan.terrain,p.x,p.z)-o.position.y)/o.scale.y;
          o.add(planting);
        }
        o.updateMatrix();
        const sample=new T.Vector3();
        const lawn=buildingLawn(era.id,assetBounds,seedKey,{role,groundAt(x,z){
          sample.set(x,0,z).applyMatrix4(o.matrix);
          return (ground(plan.terrain,sample.x,sample.z)-o.position.y)/o.scale.y;
        }});
        if(lawn)o.add(lawn);
      }
    }
    if(e.launchWay?.length>1){
      const rails=launchRails(e);o.updateMatrixWorld(true);o.attach(rails);o.userData.launchRails=rails;
    }else if(city&&e.asset==='item-087'){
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
    actor.shell=o;if(!city){scaleResident(actor,plan.seed,i);actor.showTools=craftTools(actor);}
    actor.routine=dailyRoutine(era.id,plan.seed+'/'+i,i%2?'trader':'resident');
    actor.job.pace=.90*actor.routine.pace;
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
    const looks=city?nextPlan.kit.resident:shuffled([...byId.values()].filter(a=>a.group==='resident'&&a.model).map(a=>a.id),hash(nextPlan.seed+':all-residents'));
    if(city){
      ids.add('detail-handbasket');
      if(visible.some(e=>e.site==='water'&&e.group==='transport'))ids.add('07-porter');
    }
    if(nextPlan.harborWorks&&visible.some(e=>e.harborYard||e.site==='water'&&e.group==='transport'))ids.add('burgh-port-repair-cart');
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
    handTimber=loaded.get('burgh-port-repair-cart')?.getObjectByName('PorterTimber');
    if(fresh){clear();plan=nextPlan;terrain=landscape(plan);terrain.height=(x,z)=>ground(plan.terrain,x,z);
      const roads=Object.values(plan.nodes),xs=roads.map(p=>p.x),zs=roads.map(p=>p.z);
      const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
      const radius=Math.max(Math.max(...xs)-cx,Math.max(...zs)-cz)+12;
      terrain.roadHeight=groundSurvey([terrain.land.geometry],[[cx,cz,radius]],1.6);scene.add(terrain.root);
      if(city)terrain.treeHeight=groundSurvey([terrain.land.geometry],[[0,0,285]],4);
      growScenery(loaded);
      environment=settlementClimate(scene,plan,terrain,sky,sun,sunOffset,fixed);
      environment.clock.sync=notify;setReviewDragMode(controls,environment.clock.state.dragMode);
      overviewDirection=null;panBounds=new T.Box3();
      opening();}
    if(!fresh&&nextStep<step){
      clearResidents();
      for(const o of [...objects.values()])if(o.userData.cart||o.userData.sail){objects.delete(o.userData.lot.id);removeLot(o);}
    }
    if(fresh||nextStep<step){work=villageWork(era.work);clearResidents();select(null);}
    const parked=visible.find(e=>e.harborRole==='cart');
    if(parked&&(fresh||nextStep<step||!visibleLots.some(e=>e.id===parked.id)))work.stock(parked).timber=1;
    surveyOverview(visible);
    step=nextStep;visibleLots=visible;revealScenery(step);const keys=new Set(visible.map(e=>e.id));
    for(const [id,o] of objects)if(!keys.has(id)){removeLot(o);objects.delete(id);}
    for(const e of visible)if(!objects.has(e.id))addLot(e,loaded.get(e.asset),loaded);
    const surfaces=visible.filter(e=>e.site==='road'||city&&e.site==='crossing'||e.forecourt||e.lane||e.doorPath||e.asset==='item-087');
    surfaces.push(...(plan.pavement??[]).filter(e=>e.stage<=step));
    const surfaceKey=surfaces.map(e=>e.id).join('/');
    if(surfaceKey!==pavementKey){
      disposePrivate(pavement);pavement=roadSurface(plan,surfaces,terrain.roadHeight);buildings.add(pavement);
      const pads=visible.filter(e=>['land','shore'].includes(e.site)&&e.group!=='animal'&&byId.get(e.asset)?.bounds).map(e=>({
        x:e.x,z:e.z,r:(e.radius??2)+.4,poly:footprint(byId.get(e.asset),e,e.scale,e.yaw),
      }));
      const roadAt=pavement.userData.roadAt;
      terrain.clearRoadGrass?.((x,z)=>{
        const d=roadAt(x,z);
        if(d<.10)return d;
        for(const pad of pads)if(Math.abs(x-pad.x)<pad.r&&Math.abs(z-pad.z)<pad.r&&polygonDistance({x,z},pad.poly)<.08)return 0;
        return d;
      });
      pavementKey=surfaceKey;
    }
    environment.lights(visible);terrain.updateLots?.(visible);
    workplaces=visible.filter(e=>!['road','crossing'].includes(e.site)&&e.group!=='animal'&&(e.site!=='water'||e.group==='garden'));
    yardJob=plan.harborWorks?harborJobs(workplaces,era.work.recipe):null;
    const neighbors=visible.filter(e=>byId.get(e.asset)?.bounds&&['land','shore'].includes(e.site)&&e.group!=='animal');
    stalls=visible.filter(e=>e.group==='trade').map(e=>{
      const shapes=neighbors.filter(n=>n!==e&&Math.hypot(n.x-e.x,n.z-e.z)<n.radius+e.radius+2)
        .map(n=>footprint(byId.get(n.asset),n,n.scale,n.yaw));
      return merchantPost(e,byId.get(e.asset),p=>Math.min(bankDistance(plan.terrain,p.x,p.z),...shapes.map(shape=>polygonDistance(p,shape))));
    });
    docks=visible.filter(e=>city?e.site==='dock':dockIds.has(e.asset));
    const slip=visible.find(e=>e.harborRole==='slip');
    if(slip&&docks.length&&slip.launchWay?.length){
      const tip=slip.launchWay.at(-1),x=tip.x+Math.cos(slip.yaw)*4.4;
      if(Math.abs(tip.z-stream(plan.terrain,x)-slip.side*bankWidth(plan.terrain,x))<5)docks.push({...slip,x});
    }
    const firstNew=actors.length;
    while(actors.length<count){
      const i=actors.length,id=looks[i%looks.length];inhabit(i,id,loaded.get(id),loaded.get('detail-handbasket'));
      const home=homes[i%Math.max(1,homes.length)];
      const yard=visible.find(e=>i===2?e.harborRole==='cart':i===4&&e.harborRole==='heavy');
      if(i&&home){const a=actors[i];a.here=yard??home;const p=a.here.front;a.root.position.set(p.x,walkingGround(p.x,p.z),p.z);}
    }
    for(const a of actors){
      const home=homes[a.index%Math.max(1,homes.length)];
      if(home!==a.home){a.homeRoute=null;a.home=home;}
    }
    if(!city&&docks.length){
      for(const hull of objects.values()){
        if(!hull.userData.sail||hull.userData.row)continue;
        const available=a=>a.index>0&&!a.crew&&!a.cargo;
        const sailor=actors.findLast(a=>available(a)&&!a.post&&a.index%2===0)??actors.findLast(available);
        if(!sailor)break;
        sailor.post=null;sailor.showTools(null,false);
        const asset=hull.userData.lot.asset;
        hull.userData.row=seatRower(sailor,hull,asset);
      }
    }
    const merchants=actors.filter(a=>a.index%2===1&&!a.crew&&a.asset!=='06-baker');
    const reserves=actors.filter(a=>a.index%2===0&&a.index>0&&!a.crew&&a.asset!=='06-baker');
    const baker=actors.some(a=>a.asset==='06-baker');
    const counters=baker?stalls.filter(e=>e.asset!=='03-bakery'):stalls;
    for(const [i,a] of merchants.concat(reserves).entries())a.post=counters[i];
    for(const a of actors.slice(firstNew)){
      if(a.boat||!a.post||returnProgress(a.routine,environment.clock.hour)!==0)continue;
      if((environment.clock.hour-a.routine.wake+24)%24<.8)continue;
      const p=a.post.servicePath.at(-1);
      a.here=a.post;a.root.position.set(p.x,walkingGround(p.x,p.z),p.z);
      a.yaw=a.root.rotation.y=a.post.yaw;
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
  function streetTraffic(walker){
    const occupied=new Map();
    for(const other of actors){
      if(other===walker||other.boat||other.resting||other.hold>0)continue;
      for(const key of other.streetNodes??[])occupied.set(key,(occupied.get(key)??0)+1);
    }
    return occupied;
  }
  function nextTrip(a){
    const camp={id:'camp',node:plan.campKey,front:plan.camp,...plan.camp};
    const post=a.post;
    const bakery=a.asset==='06-baker'&&workplaces.find(e=>e.asset==='03-bakery');
    let job;
    if(post&&!a.cargo&&a.asset!=='06-baker'){
      const good=(era.work?.serves??serves)(post.asset).find(g=>work.stock(post)[g]>0);
      job={dest:post,action:'tend',good,motion:'trade',label:good?'招呼顾客':'整理摊位'};
    }else if(bakery&&!a.cargo){
      const inventory=work.stock(bakery);
      const mill=workplaces.find(e=>era.work.recipe(e.asset)?.output==='flour'&&work.stock(e).flour>0);
      job=inventory.bread>=4?{dest:stalls.find(e=>e.id===bakery.id)??bakery,action:'tend',good:'bread',motion:'trade',label:'照看面包柜台'}:
        inventory.flour>0?{dest:bakery,action:'make',motion:'bake',label:'烘烤面包'}:
        mill?{dest:mill,action:'pick',good:'flour',forStall:bakery.id,motion:'carry',label:'为烤炉领取面粉'}:
          {dest:bakery,action:'tend',motion:'bake',label:'照看面包炉'};
    }else job=yardJob?.(a,work)??(workplaces.length?work.next(a,workplaces,camp,actors):null);
    const dest=job?.dest,start=a.here??camp,here={x:a.root.position.x,z:a.root.position.z};let points;
    a.streetNodes=null;
    if(!dest){
      const sx=plan.camp.x+1.7;
      const turn={x:sx,z:city?plan.camp.z:stream(plan.terrain,sx)+plan.terrain.bank*(bankWidth(plan.terrain,sx)+1.1)};
      if(Math.hypot(here.x-camp.x,here.z-camp.z)<.1)points=[here,turn];
      else if(Math.hypot(here.x-turn.x,here.z-turn.z)<.1)points=[here,camp.front];
      else {points=reroute(plan,here,camp,step);if(points.length<2)points=[here,camp.front];}
    }
    else if(start.id===dest.id&&start.servicePath&&dest.servicePath)points=[here,dest.servicePath.at(-1)];
    else{
      const exit=start.servicePath?[...start.servicePath].reverse().concat(start.front):[here];
      points=start.id===dest.id?[exit.at(-1),dest.front]:walkingRoute(plan,{...start,front:exit.at(-1)},dest,step,streetTraffic(a));
      if(points.length){
        a.streetNodes=points.streetNodes;
        points=streetLane(points,a.index);
        points.unshift(...exit.slice(0,-1));
        if(dest.servicePath)points.push(...dest.servicePath);
      }
    }

    a.here=dest;a.trip++;a.route=points;a.leg=1;a.walked=0;
    a.remaining=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.z-points[i].z),0);
    a.job.task=job?.motion==='fish'?'harvest':job?.motion??'rest';
    a.job.label=job?.label??(city?'沿街散步':'沿溪散步');a.dest=dest;a.workOrder=job;
    if(city&&a.cargo){
      const wooden=['timber','spars'].includes(a.cargo.good)&&handTimber;
      if(wooden&&!a.timber){a.timber=handTimber.clone(true);a.timber.position.set(0,.03,.04);a.parcel.add(a.timber);}
      for(const child of a.parcel.children)child.visible=child===a.timber?Boolean(wooden):!wooden;
      const kind=['pottery','cloth','fruit'].includes(a.cargo.good)?a.cargo.good:'sack';
      a.parcel.traverse(o=>{if(o.userData.cargoKind)o.visible=o.userData.cargoKind===kind;});
    }
    a.parcel.visible=Boolean(a.cargo);
  }
  function evening(a,progress,dt,clockJump){
    const body=a.root,home=a.home??{id:'camp',node:plan.campKey,front:plan.camp,...plan.camp};
    const returning=a.offDuty&&!a.resting;
    if(progress===0&&(!returning||clockJump)){
      if(a.offDuty){
        if(a.resting&&a.prepare>0){
          a.prepare=Math.max(0,a.prepare-dt);body.visible=!a.home;
          a.job.label='准备出门';return true;
        }
        a.here=home;a.route=null;a.hold=0;a.homeRoute=null;a.speed=0;a.job.label='准备出门';
        body.position.set(home.front.x,walkingGround(home.front.x,home.front.z),home.front.z);
        body.rotation.z=0;a.offDuty=a.resting=false;a.parcel.visible=Boolean(a.cargo);
      }
      return false;
    }
    a.showTools?.(null,false);a.offDuty=true;a.route=null;a.workOrder=null;a.hold=0;a.dest=home;
    a.job.task='rest';a.fishingPole.visible=false;
    if(clockJump)a.resting=progress<0;
    if(!a.resting&&(progress>=0||returning&&!clockJump)){
      if(!a.homeRoute){
        const here={x:body.position.x,z:body.position.z};
        const counter=a.here?.servicePath;
        const atPost=counter&&Math.hypot(here.x-counter.at(-1).x,here.z-counter.at(-1).z)<.15;
        const route=Math.hypot(here.x-home.front.x,here.z-home.front.z)<.1?[]:reroute(plan,atPost?a.here.front:here,home,step,streetTraffic(a));
        if(atPost&&route.length)route.unshift(...[...counter].reverse());
        a.streetNodes=route.streetNodes;
        a.homeRoute=homeWalk(streetLane(route.length>1?route:[here,home.front],a.index));a.homeDistance=0;
      }
      const pace=a.job.pace*(a.cargo ? .77:1);
      const p=a.homeRoute(dt*pace),travel=p.distance-a.homeDistance;
      a.homeDistance=p.distance;a.distance+=travel;a.stridePhase+=travel/(1-.21*a.loadBlend);
      body.position.set(p.x,walkingGround(p.x,p.z),p.z);
      if(travel>0){a.heading=a.yaw=body.rotation.y=p.yaw;a.lookAhead=0;}
      body.rotation.z=0;a.parcel.visible=Boolean(a.cargo);a.job.label=a.home?'收工回家':'返回营地';
      const walk=dt>0?travel/(a.job.pace*dt):a.speed/a.job.pace;
      if(dt>0)a.speed=travel/dt;
      if(city)a.pose(life,walk,a);
      else poseWorker(a,life,{distance:a.distance,walk,working:0,hold:-1,local:life,sign:1},walkingGround);
      if(!p.arrived)return true;
    }
    a.prepare=a.routine.prepare;a.resting=true;a.streetNodes=null;a.homeRoute=null;a.speed=0;
    body.position.set(home.front.x,walkingGround(home.front.x,home.front.z),home.front.z);
    body.visible=!a.home;body.rotation.z=a.home?0:-Math.PI/2;
    if(!a.home)body.position.y+=.19;
    a.job.label=a.home?'在家休息':'在营地歇宿';a.parcel.visible=false;
    return true;
  }
  function tickActor(a,dt){
    const body=a.root;
    if(!a.route)nextTrip(a);
    let walk=0;
    if(a.hold>0){
      if(a.dest)a.heading=a.dest.servicePath?a.dest.yaw:a.workOrder?.motion==='fish'?(a.dest.side===1?Math.PI:0):Math.atan2(a.dest.x-body.position.x,a.dest.z-body.position.z);
      a.hold-=dt;if(a.hold<=0){if(a.workOrder)work.finish(a,a.workOrder);nextTrip(a);}
    }
    else{
      const pace=a.job.pace*(a.cargo ? .77:1);
      const target=Math.min(pace,Math.sqrt(2*1.9*a.remaining));
      a.speed=T.MathUtils.damp(a.speed,target,5.4,dt);
      const fromX=body.position.x,fromZ=body.position.z;
      let amount=dt*a.speed;
      while(a.leg<a.route.length&&amount>0){
        const p=a.route[a.leg-1],q=a.route[a.leg],length=Math.hypot(q.x-p.x,q.z-p.z);
        if(length<.001){a.leg++;continue;}
        const travel=Math.min(amount,length-a.walked);a.walked+=travel;a.distance+=travel;amount-=travel;a.remaining=Math.max(0,a.remaining-travel);walk=Math.min(1,a.speed/a.job.pace);
        a.stridePhase+=travel/(1-.21*a.loadBlend);
        body.position.x=p.x+(q.x-p.x)*a.walked/length;body.position.z=p.z+(q.z-p.z)*a.walked/length;
        if(a.walked>=length-.0001){a.leg++;a.walked=0;}
      }
      const dx=body.position.x-fromX,dz=body.position.z-fromZ;
      if(dx||dz)a.heading=Math.atan2(dx,dz);
      if(a.leg>=a.route.length||a.remaining<.0001){
        a.speed=0;
        a.hold=a.workOrder?.action==='rest'?4+(a.index%7):2.2;
      }
    }
    const turn=(a.heading??a.yaw)-a.yaw;
    const angle=Math.atan2(Math.sin(turn),Math.cos(turn));
    if(walk)a.yaw=walkingYaw(a.yaw,a.heading??a.yaw,1-Math.exp(-dt*11));
    else a.yaw+=T.MathUtils.clamp(angle,-dt*3.7,dt*3.7);
    a.lookAhead=Math.atan2(Math.sin((a.heading??a.yaw)-a.yaw),Math.cos((a.heading??a.yaw)-a.yaw));
    a.loadBlend=T.MathUtils.damp(a.loadBlend,Number(Boolean(a.cargo)),5.4,dt);
    a.parcel.visible=Boolean(a.cargo);
    body.position.y=walkingGround(body.position.x,body.position.z);body.rotation.y=a.yaw;
    a.fishingPole.visible=!walk&&a.workOrder?.motion==='fish'&&a.hold>0;
    if(city){a.pose(life,walk,a);return;}
    a.showTools(a.workOrder,a.hold>0&&!walk);
    poseWorker(a,life,{distance:a.distance,walk,working:a.hold>0?.82:0,hold:walk?-1:0,local:life,sign:1},walkingGround);
  }
  renderer.setAnimationLoop(ms=>{
    const dt=Math.min(.08,(ms-viewTime)/1000);viewTime=ms;
    if(document.hidden||sceneParked()||!plan)return;
    environment.clock.advance(dt);environment.tick();
    const hour=environment.clock.hour;
    const elapsed=environment.clock.state.paused?0:dt*Number(environment.clock.state.speed);
    life=environment.clock.state.time;
    sites.animate(life,hour>=6&&hour<19,elapsed);
    const clockJump=previousClockOffset!==environment.clock.state.offset;
    previousClockOffset=environment.clock.state.offset;
    for(const a of actors){
      const builder=a.index===0 && sites.get(1);
      if(builder){
        // Keep the resident at the visible carpenter's feet until the first
        // commission hands control back to the resident simulation.
        builder.worker.getWorldPosition(a.root.position);
        a.root.parent.worldToLocal(a.root.position);
        a.root.visible=false;a.route=null;a.homeRoute=null;a.hold=0;a.speed=0;
        a.offDuty=hour<6||hour>=19;a.resting=false;
        continue;
      }
      a.root.visible=true;if(a.boat)continue;
      if(evening(a,returnProgress(a.routine,hour),elapsed,clockJump)||elapsed<=0)continue;
      if(a.crew?.dock){
        const dock=a.crew.dock,from=a.root.position;
        if(!a.crew.approach){
          const path=reroute(plan,from,dock,step);
          a.crew.approach=homeWalk(path.length>1?path:[{x:from.x,z:from.z},dock.front]);a.crew.travelled=0;
        }
        const p=a.crew.approach(elapsed*a.job.pace);
        a.root.position.set(p.x,walkingGround(p.x,p.z),p.z);a.yaw=a.root.rotation.y=p.yaw;
        a.stridePhase+=p.distance-a.crew.travelled;a.crew.travelled=p.distance;a.job.label='步行上船';
        poseWorker(a,life,{walk:1,distance:p.distance,working:0,hold:-1,local:life,sign:1},walkingGround);
        if(p.arrived){a.crew.dock=null;a.crew.board();}
      }else tickActor(a,elapsed);
    }
    for(const o of objects.values()){
      o.userData.setClock?.(hour);
      if(!environment.clock.state.paused){
        if(o.userData.timber)o.userData.timber.visible=work.stock(o.userData.lot).timber>0;
        if(o.userData.operate&&actors.some(a=>a.hold>0&&a.dest?.id===o.userData.lot.id&&['make','operate'].includes(a.workOrder?.action)))o.userData.operate(elapsed);
        if(o.userData.hoist){
          const handling=actors.find(a=>a.hold>0&&a.dest?.id===o.userData.lot.id&&['pick','deliver'].includes(a.workOrder?.action));
          o.userData.hoist(handling?1-handling.hold/2.2:0);
        }
        o.userData.cart?.(o,elapsed,visibleLots,step,work,walkingGround,hour>=6&&hour<19);
        o.userData.life?.(life+o.id*.29,o.userData.graze?.(o,elapsed,visibleLots));
        if(o.userData.sail&&(city||o.userData.skipper?.boat)){
          const x=o.position.x,z=o.position.z,yaw=o.rotation.y;
          const sailor=o.userData.skipper,retiring=sailor&&returnProgress(sailor.routine,hour)!==0;
          const landing=o.userData.sail(o,elapsed,life,docks,work,retiring);
          if(landing&&sailor)sailor.crew.ashore(people,landing,walkingGround(landing.front.x,landing.front.z));
          else o.userData.row?.(Math.hypot(x-o.position.x,z-o.position.z,yaw-o.rotation.y)>.000001?life*2.8:0);
        }
        const load=o.userData.yardFreight,good=o.userData.shipyardShipment;
        if(load&&good!==o.userData.shownFreight){
          load.visible=Boolean(good);o.userData.shownFreight=good;
          const timber=o.userData.yardWood,wood=timber&&['timber','spars'].includes(good);
          for(const child of load.children)child.visible=child===timber?Boolean(wood):!wood;
          load.traverse(m=>{const k=m.userData.cargoKind;if(k)m.visible=k===(['pottery','cloth','fruit'].includes(good)?good:'sack');});
        }
      }
    }
    const companion=objects.get(plan.order[0]),dog=companion?.userData.dog,owner=actors[0];
    if(owner&&(dog||companion?.userData.followDog)){
      const target=owner.root.position,resting=owner.offDuty&&!owner.homeRoute;
      const dx=target.x-companion.position.x,dz=target.z-companion.position.z;
      const moving=Math.hypot(dx,dz)>1.05&&Boolean(sites.get(1)||!resting&&(owner.route||owner.homeRoute));
      if(resting&&!sites.get(1)){companion.position.x=target.x+.72;companion.position.z=target.z+.30;}
      else if(moving){
        const gain=Math.min(1,elapsed);
        companion.position.x+=dx*gain;companion.position.z+=dz*gain;
        companion.rotation.y=Math.atan2(dx,dz)+(city?Math.PI/2:0);
      }
      companion.position.y=walkingGround(companion.position.x,companion.position.z);
      companion.userData.followDog?.(life,moving);
      if(dog){
        dog.b.tail.rotation.y=resting?0:.52*Math.sin(life*7);
        for(const s of [-1,1])for(const f of [-1,1])dog.b['paw'+s+','+f].rotation.x=moving?s*f*.50*Math.sin(life*8):0;
      }
    }
    if(followedTransport){
      transportDelta.subVectors(followedTransport.position,lastTransportPosition);
      camera.position.add(transportDelta);controls.target.add(transportDelta);
      lastTransportPosition.copy(followedTransport.position);
    }
    controls.update();
    const center=controls.target,dx=T.MathUtils.clamp(center.x,panBounds.min.x,panBounds.max.x)-center.x;
    const dz=T.MathUtils.clamp(center.z,panBounds.min.z,panBounds.max.z)-center.z;
    const dy=T.MathUtils.clamp(center.y,-1,25)-center.y;
    center.x+=dx;center.z+=dz;center.y+=dy;camera.position.x+=dx;camera.position.z+=dz;camera.position.y+=dy;
    cameraRay.copy(camera.position).sub(center).normalize();
    const rise=Math.max(.16,cameraRay.y),halfLens=camera.top/camera.zoom;
    const distance=Math.max(320,(halfLens*Math.sqrt(1-rise*rise)+46)/rise);
    camera.position.copy(center).addScaledVector(cameraRay,distance);
    scene.fog.near=distance+(environment.foggy?-105:53);scene.fog.far=distance+(environment.foggy?135:360);
    shadowFocus(sun,controls.target,sunOffset,sites.activeSite);
    updateInspector();
    terrain.updateGrass?.(camera);
    renderer.render(scene,camera);
    scenePainted();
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
      const asset=byId.get(lot.asset??lot.id),bounds=asset?.hullBounds??asset?.bounds;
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
  function nearbyObstacles(subject){
    if(!subject)return [];
    const near=e=>e!==subject&&Math.hypot(e.x-subject.x,e.z-subject.z)<22;
    const boxes=visibleLots.filter(e=>near(e)&&e.site!=='road').map(e=>new T.Box3().setFromObject(objects.get(e.id),true));
    for(const {items,box} of sceneryBounds)for(const p of items){
      if(!near(p)||p.clearedAt<=step)continue;
      matrix.position.set(p.x,ground(plan.terrain,p.x,p.z),p.z);matrix.rotation.set(0,p.yaw,0);matrix.scale.setScalar(p.scale);matrix.updateMatrix();
      boxes.push(box.clone().applyMatrix4(matrix.matrix));
    }
    return boxes;
  }
  function streetView(asset,subject){
    if(plan.harborWorks&&(asset==='harbor-works'||subject?.harborYard)){
      const view=harborFrame(plan.harborWorks,visibleLots,objects,subject,nearbyObstacles(subject));
      if(view){far=false;frame(view);notify();}return;
    }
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
    if(asset==='transport'||asset==='river-traffic'){
      const carriers=visibleLots.filter(e=>e.group==='transport'&&(asset!=='river-traffic'||e.site==='water'));
      const waterFleet=city&&[0,3].includes(plan.terrain.reach);
      const specialty=waterFleet?carriers.findLast(e=>e.site==='water'):
        city?carriers.find(e=>byId.get(e.asset).freight):carriers.find(e=>e.asset===plan.kit.transport[1]);
      const lot=subject??specialty??carriers.findLast(e=>{const o=objects.get(e.id);return o?.userData.sail||o?.userData.cart;})??carriers[0];
      const vehicle=lot&&objects.get(lot.id);
      if(!vehicle)return;
      const a=byId.get(lot.asset),b=a.hullBounds??a.bounds,span=Math.max(b[3]-b[0],b[5]-b[2])*lot.scale;
      const center=new T.Box3().setFromObject(vehicle,true).getCenter(new T.Vector3());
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
    if(subject&&(['landmark','trade'].includes(subject.group)||byId.get(subject.asset)?.courtyard)){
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
  function locateWork(index,inspect=true){
    sites.mark(index);const site=sites.get(index),lot=constructionLots(plan)[index];
    if(!lot)return;
    followedTransport=null;
    if(site){
      select(null);if(inspect)inspectSite(site,plan.seed);
      const {center,radius}=constructionBounds(site),size=2.24*radius;
      const angle=site.root.rotation.y+.65;
      far=false;frame({center,direction:new T.Vector3(Math.sin(angle),.74,Math.cos(angle)).normalize(),width:size,height:size});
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
    previewSeason(season){environment.clock.previewSeason(season);},
    jump(hour,day){environment.clock.jump(hour,day);notify();}
  };
}
