import {scenePointer} from './scenePointer';
import {markedElement,markerPosition,markerName,type SceneLocator} from './sceneLocator';
import {useProductActive} from './productActivity';
import {stepZoomCamera,revealCameraPoint,MAX_ZOOM} from './cameraControls';
import {planePoint,groundPlane} from './pixelProjection';
import {Sculpt,ART_MATERIAL} from './art';
import {fromPlane} from './pixelProjection';
import {designedRoads} from './roadDesign';
import {fitPixelCamera} from './pixelRenderer';
import {clampPlanView} from './worldPlan';
import {VillageRuntime,retainedRuntimeFor} from './villageRuntime';
import {PixelVillage} from './PixelVillage';
import {MarketView} from './MarketView';
import {marketsFor} from './markets';
import type {VisualStyle} from './visualStyle';
import {isMainVillage} from './mainVillageWorld';
import type {VillageSimulation} from './simulation';
import {VillageGround} from './VillageGround';
import {FieldCommons} from './FieldCommons';
import {Environment} from './Atmosphere';
import {Component,Suspense,useEffect,useMemo,useRef,useState,type ReactNode,type RefObject} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Terrain,Stream,Scenery,GroundCover,Part,groundHeight} from './Landscape';
import {ElementView,SpawnBeacon} from './Elements';
import {Residents} from './Residents';
import {settlementCenter} from './terrain';
import {activeLinks} from './settlement';
import {samplePolyline,pathHeight,onBridge} from './navigation';
import {Landings} from './Transport';
import {elementName,type World,type GrowthEvent} from './world';
const CAMERA_OFFSET=new THREE.Vector3(55,66,80),Y_AXIS=new THREE.Vector3(0,1,0);
function scenePoint(x:number,y:number,z:number){return new THREE.Vector3(x,y+.1,z).applyAxisAngle(Y_AXIS,-.16);}
function Camera({world,closeView,focusId,event,locator,reducedMotion,runtime,viewRevision=0,guideCamera=true}:{locator?:SceneLocator;guideCamera?:boolean;viewRevision?:number;runtime:VillageRuntime;world:World;closeView:boolean;focusId:string;event:GrowthEvent|undefined;reducedMotion:boolean}){
 const{camera,size,invalidate,gl}=useThree(),focus=useRef(new THREE.Vector3()),goal=useRef<THREE.Vector3|null>(null),initialized=useRef(false);
 useEffect(()=>{if(!new URLSearchParams(location.search).has('qa'))return;const node=gl.domElement as HTMLCanvasElement&{__villageCamera?:THREE.Camera};node.__villageCamera=camera;return()=>{delete node.__villageCamera;};},[camera,gl]);
 const located=useRef<number|undefined>(undefined);
 const live=useRef({world,closeView,focusId,event,viewRevision});live.current={world,closeView,focusId,event,viewRevision};
 const targetFor=(x:number,y:number)=>{const p=fromPlane(x,y);return scenePoint(p.x,-.1,p.z);};
 const base=()=>fitPixelCamera(live.current.world,size.width,size.height,false,live.current.world.settlements[0].id,null);
 const current=()=>{const saved=runtime.view,b=base();return{x:saved?.x??b.x,y:saved?.y??b.y,scale:b.scale*(saved?.zoom??1),width:size.width,height:size.height};};
 const setView=(view:{x:number;y:number;scale:number;width:number;height:number},animate=false)=>{const l=live.current,bounded=clampPlanView(l.world,view.x,view.y,{...view,close:l.closeView}),target=targetFor(bounded.x,bounded.y);runtime.view={context:`${l.closeView}:${l.focusId}:${l.viewRevision}`,x:bounded.x,y:bounded.y,zoom:view.scale/base().scale};if(new URLSearchParams(location.search).has('qa'))gl.domElement.dataset.cameraView=JSON.stringify({...view,...bounded,zoom:runtime.view.zoom});
  if(camera instanceof THREE.OrthographicCamera){camera.zoom=view.scale;camera.updateProjectionMatrix();}
  if(animate&&!reducedMotion&&initialized.current)goal.current=target;else{focus.current.copy(target);goal.current=null;}
  initialized.current=true;camera.position.copy(CAMERA_OFFSET).add(focus.current);camera.lookAt(focus.current);camera.updateMatrixWorld();invalidate();
 };
 useEffect(()=>{const context=`${closeView}:${focusId}:${viewRevision}`,saved=runtime.view,view=saved?.context===context?current():fitPixelCamera(world,size.width,size.height,closeView,focusId,null);
  if(event&&!locator&&!world.growthBatch&&guideCamera){const p=planePoint(event.focus.x,groundHeight(event.focus.x,event.focus.z,world.seed)+.1,event.focus.z),x=size.width/2+(p.x-view.x)*view.scale,y=size.height/2-(p.y-view.y)*view.scale;if(x<(world.profile==='living'?300:80)||x>size.width-(world.profile==='living'?410:80)||y<125||y>size.height-150){view.x=p.x;view.y=p.y;}}
  if(locator&&locator.reveal!==false&&located.current!==locator.revision){const element=markedElement(world,event?.id??null,locator);if(element){const point=groundPlane(markerPosition(element,runtime),world.seed),detail=fitPixelCamera(world,size.width,size.height,true,'settlementId'in element?element.settlementId:focusId,null);Object.assign(view,revealCameraPoint(world,view,point,detail.scale,base().scale*MAX_ZOOM));located.current=locator.revision;}}
  setView(view,true);
 },[world.seed,world.elements,runtime,closeView,focusId,event?.id,locator?.revision,guideCamera,viewRevision,size.width,size.height]);
 useFrame((_,dt)=>{if(!goal.current)return;focus.current.lerp(goal.current,1-Math.exp(-Math.min(dt,.08)*8));camera.position.copy(CAMERA_OFFSET).add(focus.current);camera.lookAt(focus.current);camera.updateMatrixWorld();if(focus.current.distanceTo(goal.current)<.01)goal.current=null;invalidate();});
 useEffect(()=>{const canvas=gl.domElement;let drag:{id:number;x:number;y:number;startX:number;startY:number;moved:boolean}|null=null,suppress=false;
  const down=(e:PointerEvent)=>{if(e.button!==0)return;canvas.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};};
  const move=(e:PointerEvent)=>{if(!drag||drag.id!==e.pointerId)return;drag.moved ||=Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>6;if(drag.moved){const c=current();setView({...c,x:c.x-(e.clientX-drag.x)/c.scale,y:c.y+(e.clientY-drag.y)/c.scale});canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';e.preventDefault();e.stopImmediatePropagation();}drag.x=e.clientX;drag.y=e.clientY;};
  const up=(e:PointerEvent)=>{if(!drag)return;suppress=drag.moved;drag=null;canvas.style.cursor=canvas.dataset.sceneHover?'pointer':'grab';if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);};
  const click=(e:MouseEvent)=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}};
  const zoom=(steps:number)=>setView(stepZoomCamera(live.current.world,current(),steps,base().scale));
  const wheel=(e:WheelEvent)=>e.preventDefault(),gesture=(e:Event)=>e.preventDefault();
  const zoomEvent=(e:Event)=>zoom(Math.sign((e as CustomEvent<{factor:number}>).detail.factor-1));
  const key=(e:KeyboardEvent)=>{const c=current(),moves:Record<string,[number,number]>={ArrowLeft:[-.65,0],ArrowRight:[.65,0],ArrowUp:[0,.65],ArrowDown:[0,-.65]};if(moves[e.key]){e.preventDefault();setView({...c,x:c.x+moves[e.key][0],y:c.y+moves[e.key][1]});}else if(['+','=','-'].includes(e.key)){e.preventDefault();}else if(e.key==='Home'){e.preventDefault();dispatchEvent(new Event('village-recenter'));}};
  canvas.style.cursor='grab';canvas.tabIndex=0;canvas.setAttribute('aria-label','原野画布，可拖动，使用按钮缩放，方向键探索，Home 键返回主村');
  canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move,true);canvas.addEventListener('pointerup',up,true);canvas.addEventListener('pointercancel',up,true);canvas.addEventListener('click',click,true);canvas.addEventListener('wheel',wheel,{passive:false});for(const type of ['gesturestart','gesturechange','gestureend'])canvas.addEventListener(type,gesture,{passive:false});canvas.addEventListener('keydown',key);addEventListener('village-zoom',zoomEvent);
  return()=>{canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move,true);canvas.removeEventListener('pointerup',up,true);canvas.removeEventListener('pointercancel',up,true);canvas.removeEventListener('click',click,true);canvas.removeEventListener('wheel',wheel);for(const type of ['gesturestart','gesturechange','gestureend'])canvas.removeEventListener(type,gesture);canvas.removeEventListener('keydown',key);removeEventListener('village-zoom',zoomEvent);};
 },[camera,gl,runtime,size.width,size.height,reducedMotion]);return null;
}

function FrameClock({ reducedMotion }: { reducedMotion: boolean }) {
  const invalidate = useThree(state => state.invalidate),samples=useRef<number[]>([]),reportAt=useRef(0);
  useFrame(({gl,clock},dt)=>{if(dt>0&&dt<.2)samples.current.push(dt*1000);if(clock.elapsedTime-reportAt.current>2&&samples.current.length>15){const values=samples.current.splice(0).sort((a,b)=>a-b),canvas=gl.domElement;canvas.dataset.frameMedian=values[Math.floor(values.length*.5)].toFixed(1);canvas.dataset.frameP95=values[Math.floor(values.length*.95)].toFixed(1);canvas.dataset.drawCalls=String(gl.info.render.calls);canvas.dataset.triangles=String(gl.info.render.triangles);reportAt.current=clock.elapsedTime;}});
  useEffect(() => {
    if (reducedMotion) return;
    const tick = () => { if (!document.hidden) invalidate(); };
    const timer = setInterval(tick, 33);
    return () => clearInterval(timer);
  }, [invalidate, reducedMotion]);
  return null;
}


function Trails({world}:{world:World}){
 const geometry=useMemo(()=>{const positions:number[]=[],colors:number[]=[],routes=designedRoads(world);const earth=new THREE.Color('#baa987'),verge=new THREE.Color(world.theme==='wetland'?'#9fb886':world.theme==='valley'?'#a8bc88':'#afc38b');
  for(const route of routes){const path=samplePolyline([route.a,route.b],.45);for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(world.bridges.some(bridge=>onBridge({x:(a.x+b.x)/2,z:(a.z+b.z)/2},bridge)))continue;const d=Math.hypot(b.x-a.x,b.z-a.z)||1,width=route.width/2,nx=-(b.z-a.z)/d*width,nz=(b.x-a.x)/d*width,ys=[pathHeight(a,world.seed,world.bridges)-.018,pathHeight(b,world.seed,world.bridges)-.018],edges=[-1.3,-.65,.65,1.3];
   for(let j=0;j<3;j++){const samples=[[0,edges[j]],[1,edges[j]],[0,edges[j+1]],[0,edges[j+1]],[1,edges[j]],[1,edges[j+1]]];for(const [end,offset]of samples){const p=end?b:a,c=Math.abs(offset)>1?verge:earth;positions.push(p.x+nx*offset,ys[end],p.z+nz*offset);colors.push(c.r,c.g,c.b);}}
  }}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('foliage',new THREE.Float32BufferAttribute(new Array(positions.length/3).fill(-2),1));g.computeVertexNormals();return g;},[world.paths,world.links,world.settlements,world.seed]);useEffect(()=>()=>geometry.dispose(),[geometry]);return <mesh geometry={geometry} material={ART_MATERIAL} receiveShadow/>;
}
function Crossing({world,onSelect}:{world:World;onSelect:(title:string,detail:string,id?:string)=>void}){const geometry=useMemo(()=>{const merged=new Sculpt();for(const b of world.bridges){const builder=new Sculpt(),height=(u:number)=>b.entryHeights?b.entryHeights[0]*(1-u)+b.entryHeights[1]*u+Math.max(0,Math.min(1,u/.22,(1-u)/.22))*(b.rise??0):b.deckHeight??.2;
 if(b.kind==='steppingStones'){const n=Math.ceil(b.length/.44);for(let i=0;i<n;i++)builder.rock(i%2?'#9aa6a0':'#b6b9aa',[((i+.5)/n-.5)*b.length,height((i+.5)/n)-.08,(i%2-.5)*.12],[.24,.09,.29]);}
 else{for(let i=0;i<18;i++){const u=i/18,v=(i+1)/18;for(let z=0;z<7;z++)builder.beam([(u-.5)*b.length,height(u),(z-3)*.105],[(v-.5)*b.length,height(v),(z-3)*.105],.045,z%2?'#9e7d50':'#8b6c46');}for(const u of[0,.22,.78,1])for(const z of[-.4,.4])builder.beam([(u-.5)*b.length,-.25,z],[(u-.5)*b.length,height(u)+(b.kind==='logBridge'?.58:.08),z],.045,'#80694e');if(b.kind==='logBridge')for(const z of[-.4,.4])for(let i=0;i<3;i++){const a=[0,.22,.78,1][i],c=[0,.22,.78,1][i+1];builder.beam([(a-.5)*b.length,height(a)+.56,z],[(c-.5)*b.length,height(c)+.56,z],.025,'#a38a62');}}
 for(const part of builder.parts){part.rotateY(b.rotation);part.translate(b.x,0,b.z);merged.parts.push(part);}}
 return merged.finish();},[world.bridges]);return <mesh {...scenePointer} geometry={geometry} material={ART_MATERIAL} castShadow receiveShadow onClick={event=>{event.stopPropagation();const p=event.object.worldToLocal(event.point.clone()),bridge=world.bridges.find(b=>onBridge({x:p.x,z:p.z},b))??world.bridges[0],element=world.elements.find(e=>e.id===bridge?.id);if(element)onSelect(elementName(element),'',element.id);else if(bridge)onSelect(bridge.kind==='steppingStones'?'涉水汀步':'原木小桥','初始景观');}}/>;}
function Scene({world,recent,locator,onSelect,reducedMotion,closeView,focusId,label,speechLayer,journeyStatus,runtime,cameraReducedMotion,viewRevision,guideCamera}:{locator?:SceneLocator;guideCamera?:boolean;viewRevision?:number;runtime:VillageRuntime;cameraReducedMotion?:boolean;journeyStatus:RefObject<HTMLDivElement|null>;world:World;recent:string|null;onSelect:(a:string,b:string,id?:string)=>void;reducedMotion:boolean;closeView:boolean;focusId:string;label:RefObject<HTMLDivElement|null>;speechLayer:RefObject<HTMLDivElement|null>}){
 const event=world.events.find(e=>e.id===recent),newIds=new Set(event?.elementIds??[]),primary=markedElement(world,recent,locator);
 return <><Camera locator={locator} guideCamera={guideCamera} viewRevision={viewRevision} runtime={runtime} world={world} closeView={closeView} focusId={focusId} event={event} reducedMotion={cameraReducedMotion??reducedMotion}/><FrameClock reducedMotion={reducedMotion}/><Environment world={world} reducedMotion={cameraReducedMotion??reducedMotion} runtime={runtime}/>
 <group rotation={[0,-.16,0]} position={[0,.1,0]}><Terrain seed={world.seed}/><Stream seed={world.seed} reducedMotion={reducedMotion}/>{isMainVillage(world)&&<VillageGround world={world}/>}<Trails world={world}/><MarketView world={world} simulation={runtime.simulation} onSelect={onSelect} recent={recent} reducedMotion={reducedMotion}/><Crossing world={world} onSelect={onSelect}/><Landings world={world} onSelect={onSelect}/><Scenery world={world} reducedMotion={reducedMotion} onSelect={onSelect}/><GroundCover world={world}/><FieldCommons world={world}/>{world.elements.filter(e=>e.kind!=='person'&&!['logBridge','steppingStones','wetlandWalk'].includes(e.kind)&&!(e.kind==='cargoCanoe'&&runtime.simulation.boats.has(e.id))).map(e=><ElementView animalState={runtime.animals.get(e.id)} key={e.id} world={world} element={e} seed={world.seed} recent={newIds.has(e.id)?e.id:null} reducedMotion={reducedMotion} onSelect={onSelect}/>)}<Suspense fallback={null}><Residents simulation={runtime.simulation} journeyStatus={journeyStatus} speechLayer={speechLayer} world={world} recent={event?.elementIds??[]} reducedMotion={reducedMotion} onSelect={onSelect}/></Suspense>{primary&&<SpawnBeacon key={locator?locator.revision:event!.id} element={primary} seed={world.seed} reducedMotion={reducedMotion} label={label} position={()=>markerPosition(primary,runtime)} persistent={!!locator}/>}</group></>;
}
class SceneBoundary extends Component<{children:ReactNode},{error:boolean}>{state={error:false};static getDerivedStateFromError(){return{error:true};}render(){return this.state.error?<div className="scene-error"><strong>小世界暂时没有加载完整</strong><button onClick={()=>location.reload()}>重新打开</button></div>:this.props.children;}}
type VillageProps={locator?:SceneLocator;guideCamera?:boolean;viewRevision?:number;paused?:boolean;onSimulation?:(s:VillageSimulation)=>void;world:World;recent:string|null;onSelect:(a:string,b:string,id?:string)=>void;closeView:boolean;focusId:string;onFocus:(id:string)=>void;visualStyle?:VisualStyle};
function ThreeVillage({world,recent,locator,onSelect,closeView,focusId,onFocus,paused=false,runtime,reducedMotion,viewRevision,guideCamera}:{runtime:VillageRuntime;reducedMotion:boolean}&VillageProps){
 const label=useRef<HTMLDivElement>(null),speechLayer=useRef<HTMLDivElement>(null),journeyStatus=useRef<HTMLDivElement>(null),event=world.events.find(e=>e.id===recent),primary=markedElement(world,recent,locator);
 const[ready,setReady]=useState(false);
 return <SceneBoundary>{!ready&&<div className="scene-loading">正在唤醒这个小世界…</div>}<Canvas shadows orthographic frameloop="demand" dpr={[1,1.6]} camera={{position:[55,66,80],zoom:48,near:.1,far:600}} gl={{antialias:true,alpha:false,powerPreference:'high-performance'}} onCreated={({gl})=>{gl.setClearColor('#cbd3a6',1);gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;gl.shadowMap.type=THREE.PCFSoftShadowMap;setReady(true);}}><Scene locator={locator} guideCamera={guideCamera} viewRevision={viewRevision} cameraReducedMotion={reducedMotion} runtime={runtime} key={`${world.id}-${world.seed}`} world={world} recent={recent} onSelect={onSelect} reducedMotion={reducedMotion||paused} closeView={closeView} focusId={focusId} label={label} speechLayer={speechLayer} journeyStatus={journeyStatus}/></Canvas><div ref={speechLayer} className="speech-layer"/><div ref={journeyStatus} className="journey-status" role="status" aria-label="聚落往来"/>{primary&&<div ref={label} key={locator?.revision??recent} className="spawn-tag" style={{visibility:'hidden'}} data-element-id={primary.id} data-marker-kind={locator?(locator.reveal===false?'selection':'history'):'growth'}><span>{locator?(locator.reveal===false?'已选中':'已定位'):event?.kind==='founding'?'新聚落 · 开拓者正在前往':event?.kind==='expansion'?'片区扩展':event?.kind==='renewal'?'生活焕新':'新出现'}</span><strong>{!locator&&event?.kind==='founding'?world.settlements.find(s=>s.id===event.settlementId)?.name:markerName(primary)}</strong></div>}</SceneBoundary>;
}

export function Village(props:VillageProps){
 const {world,onSimulation,visualStyle='pixel'}=props;
 const productActive=useProductActive(),paused=(props.paused??false)||!productActive;
 const runtime=useMemo(()=>retainedRuntimeFor(world),[world.id,world.seed,world.createdAt]);runtime.sync(world);
 const[viewRevision,setViewRevision]=useState(0);
 useEffect(()=>{const reset=()=>{runtime.view=undefined;setViewRevision(v=>v+1);};addEventListener('village-recenter',reset);return()=>removeEventListener('village-recenter',reset);},[runtime]);
 const [reducedMotion,setReducedMotion]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),root=useRef<HTMLDivElement>(null);
 useEffect(()=>{const q=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReducedMotion(q.matches);q.addEventListener('change',change);return()=>q.removeEventListener('change',change);},[]);
 useEffect(()=>{onSimulation?.(runtime.simulation);},[runtime,onSimulation]);
 useEffect(()=>{if(!new URLSearchParams(location.search).has('qa')||!root.current)return;const node=root.current as HTMLDivElement&{__villageRuntime?:VillageRuntime};node.__villageRuntime=runtime;return()=>{delete node.__villageRuntime;};},[runtime]);
 useEffect(()=>{let frame=0,previous=performance.now(),report=0,inspectedWorld:World|undefined;const tick=(now:number)=>{const dt=(now-previous)/1000;previous=now;const tickStart=performance.now();if(!document.hidden&&!paused&&!reducedMotion)runtime.tick(dt);runtime.lastTickCostMs=performance.now()-tickStart;if(root.current&&now-report>400){root.current.dataset.simTime=runtime.simulation.time.toFixed(3);root.current.dataset.environmentTime=runtime.environmentTime.toFixed(3);root.current.dataset.animationTime=runtime.animationTime.toFixed(3);root.current.dataset.environmentElapsed=runtime.world.environment.elapsed.toFixed(3);root.current.dataset.viewX=String(runtime.view?.x??'');root.current.dataset.viewY=String(runtime.view?.y??'');root.current.dataset.zoom=String(runtime.view?.zoom??'');root.current.dataset.deliveries=String((runtime.simulation as any).report?.deliveries??0);if(import.meta.env.DEV){if(inspectedWorld!==runtime.world){root.current.dataset.worldSnapshot=JSON.stringify(runtime.world);inspectedWorld=runtime.world;}root.current.dataset.lifeSnapshot=JSON.stringify({time:runtime.simulation.time,actors:[...runtime.simulation.actors.values()],merchants:[...runtime.simulation.marketMerchants.values()],inspection:(runtime.simulation as any).inspection});}report=now;}frame=document.hidden?0:requestAnimationFrame(tick);};if(!document.hidden)frame=requestAnimationFrame(tick);const visibility=()=>{previous=performance.now();runtime.clearBacklog();if(document.hidden){cancelAnimationFrame(frame);frame=0;}else if(!frame)frame=requestAnimationFrame(tick);};document.addEventListener('visibilitychange',visibility);return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};},[runtime,paused,reducedMotion]);
 return <div className="village-runtime" ref={root} data-runtime-id={runtime.id} data-style={visualStyle} data-world-id={world.id} data-world-seed={world.seed} data-growth={world.events.length}>{visualStyle==='pixel'?<PixelVillage {...props} viewRevision={viewRevision} runtime={runtime} reducedMotion={reducedMotion}/>:<ThreeVillage {...props} paused={paused} viewRevision={viewRevision} runtime={runtime} reducedMotion={reducedMotion}/>}</div>;
}
