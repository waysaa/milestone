import {PixelFrameSchedule} from './pixelFrameSchedule';
import {markedElement,markerPosition,markerName,type SceneLocator} from './sceneLocator';
import {useProductActive} from './productActivity';
import {groundPlane} from './pixelProjection';
import {stepZoomCamera,revealCameraPoint,MAX_ZOOM} from './cameraControls';
import {clampPlanView} from './worldPlan';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {loadPixelAssets,type PixelAssets} from './pixelAssets';
import {loadPixelActors,type PixelActors} from './pixelActors';
import {loadPixelAnimals,type PixelAnimals} from './pixelAnimals';
import {PixelPainter,fitPixelCamera,screenPoint,type PixelCamera} from './pixelRenderer';
import {elementName,type World} from './world';
import type {VillageRuntime} from './villageRuntime';
import {supportsTerrainComposition} from './terrainCompositor';
import {primeGround} from './terrainRasterCache';
import {primeInteractionSpaces} from './interactionSpaceCache';
// Retain the same raster caches when the shared live village switches to 3D and back.
const retainedPainters=new WeakMap<VillageRuntime,PixelPainter>();
export function PixelVillage({world,runtime,recent,locator,closeView,focusId,onFocus,onSelect,reducedMotion,viewRevision=0,guideCamera=true}:{locator?:SceneLocator;guideCamera?:boolean;viewRevision?:number;world:World;runtime:VillageRuntime;recent:string|null;closeView:boolean;focusId:string;onFocus:(id:string)=>void;onSelect:(a:string,b:string,id?:string)=>void;reducedMotion:boolean}){
 const productActive=useProductActive(),activeRef=useRef(productActive);activeRef.current=productActive;const inputAt=useRef(0);
 const canvas=useRef<HTMLCanvasElement>(null),[assets,setAssets]=useState<PixelAssets|null>(null),[actors,setActors]=useState<PixelActors|null>(null),[animals,setAnimals]=useState<PixelAnimals|null>(null),[error,setError]=useState(false),[preparingLabel,setPreparingLabel]=useState('正在加载城镇素材…'),camera=useRef<PixelCamera|null>(null),painter=useRef<PixelPainter|null>(null),tag=useRef<HTMLDivElement>(null);
 const flushInput=useRef<()=>void>(()=>{});
 const located=useRef<number|undefined>(undefined);
 const live=useRef({world,recent,locator,closeView,focusId,viewRevision,guideCamera,onSelect,reducedMotion});live.current={world,recent,locator,closeView,focusId,viewRevision,guideCamera,onSelect,reducedMotion};
 // Warm only the current viewport. Other zoom levels are ordinary on-demand
 // caches, not prerequisites to opening an unchanged historical world.
 useEffect(()=>{
  let active=true;
  const stage=(label:string)=>{if(!active)return;if(canvas.current)canvas.current.dataset.prepareStage=label;setPreparingLabel(label);};
  const nextFrame=()=>new Promise<boolean>(resolve=>requestAnimationFrame(()=>resolve(active)));
  stage('正在加载城镇素材…');
  Promise.all([loadPixelAssets(),loadPixelActors({version:'v3',manifestUrl:live.current.world.era==='medieval'?'/illustrated/medieval/actors.json':'/pixel/v9/manifest.json'}),loadPixelAnimals(),primeInteractionSpaces(live.current.world)]).then(async ([a,b,c])=>{
   if(!active)return;stage('正在准备城镇地形…');if(!await nextFrame())return;
   const el=canvas.current!;
   const currentCamera=()=>{const l=live.current,view=camera.current?{...camera.current}:fitPixelCamera(l.world,el.width,el.height,l.closeView,l.focusId,null);Object.assign(view,clampPlanView(l.world,view.x,view.y,{...view,close:l.closeView}));return view;};
   if(!supportsTerrainComposition()||live.current.world.era==='medieval'){
    await primeGround(live.current.world.seed,live.current.world.profile,currentCamera());if(!active)return;
   }
   let prepared=retainedPainters.get(runtime);
   if(!prepared||prepared.assets!==a||prepared.actors!==b||prepared.animals!==c){
    prepared=new PixelPainter(a,b,c);retainedPainters.set(runtime,prepared);
    const scratch=document.createElement('canvas');scratch.width=el.width;scratch.height=el.height;
    const ctx=scratch.getContext('2d')!,view=currentCamera();
    stage('正在准备建筑与居民… 当前视角');if(!await nextFrame())return;
    prepared.warmBridges(ctx,live.current.world,[view]);
    prepared.warmSprites(ctx,live.current.world,runtime,view,null,live.current.reducedMotion,performance.now());
    if(!await nextFrame())return;
    stage(live.current.closeView?'正在准备街区近景…':'正在铺设城镇道路…');
    const prepareStarted=performance.now();let prepareFrames=0;
    // Only bound the startup wait. The same pending terrain job continues in
    // normal draws, including frozen archives until pending reaches zero.
    do{
     if(!active)return;
     prepared.prepare(ctx,live.current.world,runtime,view,null,live.current.reducedMotion,performance.now());prepareFrames++;
     if(!prepared.terrainStats.pending||prepareFrames>=12||performance.now()-prepareStarted>=180)break;
     if(!await nextFrame())return;
    }while(active);
    if(canvas.current){canvas.current.dataset.prepareFrames=String(prepareFrames);canvas.current.dataset.preparePending=String(prepared.terrainStats.pending);}
   }
   if(active){stage('ready');setAssets(a);setActors(b);setAnimals(c);}
  }).catch(error=>{console.error('Pixel scene preparation failed',error);if(active)setError(true);});
  return()=>{active=false;};
 },[runtime]);
 useLayoutEffect(()=>{if(!assets||!actors||!animals)return;let retained=retainedPainters.get(runtime);if(!retained||retained.assets!==assets||retained.actors!==actors||retained.animals!==animals){retained=new PixelPainter(assets,actors,animals);retainedPainters.set(runtime,retained);}painter.current=retained;},[assets,actors,animals,runtime]);
 const overviewCamera=()=>{const el=canvas.current!,l=live.current;return fitPixelCamera(l.world,el.width,el.height,false,l.world.settlements[0].id,null);};
 const retainCamera=()=>{const c=camera.current;if(!c)return;runtime.view={context:`${live.current.closeView}:${live.current.focusId}:${live.current.viewRevision}`,x:c.x,y:c.y,zoom:c.scale/overviewCamera().scale};};
 const alignCamera=()=>{const el=canvas.current!,l=live.current,context=`${l.closeView}:${l.focusId}:${l.viewRevision}`,base=overviewCamera(),saved=runtime.view,c=fitPixelCamera(l.world,el.width,el.height,l.closeView,l.focusId,null);
  if(saved?.context===context){c.x=saved.x;c.y=saved.y;c.scale=base.scale*(saved.zoom??c.scale/base.scale);}
  const event=l.locator||l.world.growthBatch||!l.guideCamera?undefined:l.world.events.find(e=>e.id===l.recent);if(event){const at=screenPoint(event.focus,c,l.world.seed);if(at.x<(l.world.profile==='living'?300:80)||at.x>c.width-(l.world.profile==='living'?410:80)||at.y<125||at.y>c.height-150){const target=fitPixelCamera(l.world,c.width,c.height,true,l.focusId,event.id);c.x=target.x;c.y=target.y;}}
  if(l.locator&&l.locator.reveal!==false&&located.current!==l.locator.revision){const element=markedElement(l.world,l.recent,l.locator);if(element){const point=groundPlane(markerPosition(element,runtime),l.world.seed),detail=fitPixelCamera(l.world,c.width,c.height,true,'settlementId'in element?element.settlementId:l.focusId,null);Object.assign(c,revealCameraPoint(l.world,c,point,detail.scale,base.scale*MAX_ZOOM));located.current=l.locator.revision;}}
  Object.assign(c,clampPlanView(l.world,c.x,c.y,{...c,close:l.closeView}));camera.current=c;retainCamera();
 };
 const positionTag=()=>{const c=camera.current,l=live.current,primary=markedElement(l.world,l.recent,l.locator);if(c&&tag.current&&primary){const at=markerPosition(primary,runtime),pos=screenPoint(at,c,l.world.seed,at.y);tag.current.style.visibility='visible';tag.current.style.left=`${pos.x}px`;tag.current.style.top=`${pos.y-90}px`;}};
 const paintCurrent=()=>{const el=canvas.current,c=camera.current,p=painter.current,l=live.current;if(el&&c&&p){const start=performance.now();p.draw(el.getContext('2d')!,l.world,runtime,c,l.recent,l.reducedMotion,start,l.locator);positionTag();el.dataset.viewPaintMs=(performance.now()-start).toFixed(1);el.dataset.terrainStats=JSON.stringify(p.terrainStats);el.dataset.terrainPending=String(p.terrainStats.pending);}};
 const primeFramings=()=>{if(supportsTerrainComposition()&&live.current.world.era!=='medieval')return;const el=canvas.current;if(!el)return;const w=live.current.world;for(const close of[true,false]){const c=fitPixelCamera(w,el.width,el.height,close,live.current.focusId,null);Object.assign(c,clampPlanView(w,c.x,c.y,{...c,close}));void primeGround(w.seed,w.profile,c).catch(()=>{});}};
 // Canvas size assignments clear its bitmap, including assignments of the same size.
 // Growth/focus updates only move the camera; true resize repaints before layout is shown.
 useLayoutEffect(()=>{const el=canvas.current!;const resize=()=>{const rect=el.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));if(el.width===w&&el.height===h)return;if(el.width!==w)el.width=w;if(el.height!==h)el.height=h;alignCamera();primeFramings();paintCurrent();};resize();const observer=new ResizeObserver(resize);observer.observe(el);return()=>observer.disconnect();},[runtime]);
 useLayoutEffect(()=>{alignCamera();paintCurrent();},[runtime,world.id,world.seed,world.elements,closeView,focusId,recent,locator?.revision,guideCamera,viewRevision,assets,actors,animals]);
 // Sample both framings off the main thread while authored atlases are loading.
 // Changing framing can then composite existing masks instead of blocking input.
 useEffect(()=>{primeFramings();},[world.seed,world.plan,focusId]);
 useEffect(()=>{if(!assets||!actors||!animals)return;const el=canvas.current!,ctx=el.getContext('2d')!;let raf=0,previous=0,frames=0,lastStaticKey="",lastStaticWorld:World|undefined;const schedule=new PixelFrameSchedule();const qa=new URLSearchParams(location.search).has('qa'),costs:number[]=[],intervals:number[]=[];const draw=(now:number)=>{raf=0;if(!activeRef.current||document.hidden)return;raf=requestAnimationFrame(draw);flushInput.current();const frameInterval=schedule.interval({input:now-inputAt.current<240,frozen:'paused' in runtime.simulation&&Boolean(runtime.simulation.paused),reducedMotion:live.current.reducedMotion});if(!schedule.due(now,frameInterval))return;if(qa&&previous){intervals.push(now-previous);if(intervals.length>120)intervals.shift();}previous=now;const c=camera.current,p=painter.current,l=live.current;if(!c||!p)return;const frozen=('paused' in runtime.simulation&&Boolean(runtime.simulation.paused))||l.reducedMotion,staticKey=frozen?JSON.stringify([c.x,c.y,c.scale,c.width,c.height,l.recent,l.locator?.revision,l.world.environment]):'';if(frozen&&lastStaticWorld===l.world&&lastStaticKey===staticKey&&!p.terrainStats.pending&&now-inputAt.current>=240)return;lastStaticWorld=l.world;lastStaticKey=staticKey;const paintStart=performance.now();p.draw(ctx,l.world,runtime,c,l.recent,l.reducedMotion,now,l.locator);const paintCost=performance.now()-paintStart;schedule.sample(paintCost+runtime.lastTickCostMs,now);el.dataset.paintMs=paintCost.toFixed(1);el.dataset.targetFrameMs=frameInterval.toFixed(1);el.dataset.terrainPending=String(p.terrainStats.pending);if(qa){costs.push(performance.now()-paintStart);if(costs.length>120)costs.shift();if(frames%30===0){const sorted=[...costs].sort((a,b)=>a-b),gaps=[...intervals].sort((a,b)=>a-b);el.dataset.performance=JSON.stringify({samples:costs.length,simulationMs:runtime.lastTickCostMs,targetFrameMs:frameInterval,paintP50:sorted[Math.floor(sorted.length*.5)],paintP95:sorted[Math.floor(sorted.length*.95)],frameP95:gaps[Math.floor(gaps.length*.95)],maxGap:gaps.at(-1)});el.dataset.terrainStats=JSON.stringify(p.terrainStats);}el.dataset.residentFrames=JSON.stringify(p.activity);el.dataset.boatFrames=JSON.stringify([...runtime.simulation.boats.values()]);el.dataset.marketMerchants=JSON.stringify([...runtime.simulation.marketMerchants.values()]);el.dataset.simulationTime=runtime.simulation.time.toFixed(6);el.dataset.environmentElapsed=l.world.environment.elapsed.toFixed(6);}el.dataset.pixelFrames=String(++frames);el.dataset.residents=String(runtime.simulation.actors.size);el.dataset.boats=String(runtime.simulation.boats.size);
  if(qa){Object.assign(el,{__pixelPainter:p});el.dataset.drawStats=JSON.stringify(p.drawStats);el.dataset.cameraView=JSON.stringify({...c,zoom:c.scale/overviewCamera().scale});}
  positionTag();
 };const visibility=()=>{previous=0;schedule.reset();costs.length=intervals.length=0;if(document.hidden||!activeRef.current){cancelAnimationFrame(raf);raf=0;}else if(!raf)raf=requestAnimationFrame(draw);};document.addEventListener('visibilitychange',visibility);raf=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);};},[assets,actors,animals,runtime,productActive]);
 useEffect(()=>{const el=canvas.current!;let drag:{x:number;y:number;startX:number;startY:number;moved:boolean}|null=null,dx=0,dy=0,zoomSteps=0,primeTimer:ReturnType<typeof setTimeout>|undefined;
  const flush=()=>{if(!dx&&!dy&&!zoomSteps)return;const c=camera.current;if(!c)return;if(dx||dy){c.x-=dx/c.scale;c.y+=dy/c.scale;dx=dy=0;Object.assign(c,clampPlanView(live.current.world,c.x,c.y,{...c,close:live.current.closeView}));}if(zoomSteps){Object.assign(c,stepZoomCamera(live.current.world,c,zoomSteps,overviewCamera().scale));zoomSteps=0;}retainCamera();};
  flushInput.current=flush;
  const schedule=()=>{inputAt.current=performance.now();if(primeTimer)clearTimeout(primeTimer);primeTimer=setTimeout(()=>{const c=camera.current;if(c&&!supportsTerrainComposition())void primeGround(live.current.world.seed,live.current.world.profile,c).catch(()=>{});},180);};
  const hitAt=(e:PointerEvent)=>{const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,hits=painter.current?.hits.slice().reverse().filter(h=>x>=h.left&&x<=h.right&&y>=h.top&&y<=h.bottom)??[];let hit=hits[0];if(hit&&live.current.world.scenery.some(t=>t.id===hit.id))hit=hits.find(h=>live.current.world.elements.some(v=>v.kind==='person'&&v.id===h.id))??hit;return hit;};
  const hover=(e:PointerEvent)=>{el.style.cursor=hitAt(e)?'pointer':'grab';};
  const down=(e:PointerEvent)=>{if(e.button!==0)return;el.focus({preventScroll:true});drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};el.setPointerCapture(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag){hover(e);return;}drag.moved ||= Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>6;if(drag.moved){dx+=e.clientX-drag.x;dy+=e.clientY-drag.y;schedule();el.style.cursor='grabbing';}drag.x=e.clientX;drag.y=e.clientY;};
  const up=(e:PointerEvent)=>{if(!drag)return;flush();const moved=drag.moved;drag=null;hover(e);if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);if(moved)return;const hit=hitAt(e);if(hit)live.current.onSelect(hit.title,hit.detail,hit.id);};
  const zoom=(steps:number)=>{zoomSteps+=Math.sign(steps);schedule();};
  const wheel=(e:WheelEvent)=>e.preventDefault(),gesture=(e:Event)=>e.preventDefault();
  const zoomEvent=(e:Event)=>zoom((e as CustomEvent<{factor:number}>).detail.factor-1);
  const inspect=(e:Event)=>{if(!new URLSearchParams(location.search).has('qa')||!camera.current)return;flush();const detail=(e as CustomEvent).detail,point=groundPlane(detail.point,live.current.world.seed),c=camera.current;c.x=point.x;c.y=point.y;c.scale=overviewCamera().scale*Math.max(1,Math.min(4,detail.zoom??2));Object.assign(c,clampPlanView(live.current.world,c.x,c.y,{...c,close:live.current.closeView}));retainCamera();if(!supportsTerrainComposition())void primeGround(live.current.world.seed,live.current.world.profile,c).catch(()=>{});paintCurrent();};
  const key=(e:KeyboardEvent)=>{if(['+','=','-'].includes(e.key)){e.preventDefault();return;}const c=camera.current;if(!c)return;const moves:Record<string,[number,number]>={ArrowLeft:[-.65,0],ArrowRight:[.65,0],ArrowUp:[0,.65],ArrowDown:[0,-.65]};if(moves[e.key]){e.preventDefault();dx-=moves[e.key][0]*c.scale;dy+=moves[e.key][1]*c.scale;schedule();}else if(e.key==='Home'){e.preventDefault();dispatchEvent(new Event('village-recenter'));}};
  const cancel=()=>{drag=null;el.style.cursor='grab';flush();};
  el.addEventListener('wheel',wheel,{passive:false});for(const type of ['gesturestart','gesturechange','gestureend'])el.addEventListener(type,gesture,{passive:false});addEventListener('village-zoom',zoomEvent);addEventListener('village-inspect-view',inspect);el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('keydown',key);
  return()=>{flushInput.current=()=>{};if(primeTimer)clearTimeout(primeTimer);el.removeEventListener('wheel',wheel);for(const type of ['gesturestart','gesturechange','gestureend'])el.removeEventListener(type,gesture);removeEventListener('village-zoom',zoomEvent);removeEventListener('village-inspect-view',inspect);el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('keydown',key);};
 },[runtime]);
 const event=world.events.find(e=>e.id===recent),primary=markedElement(world,recent,locator);
 return <div className={world.era==='medieval'?'pixel-village illustrated-village':'pixel-village'}><canvas ref={canvas} tabIndex={0} aria-label={(world.era==='medieval'?'手绘中世纪城镇':'像素原野')+'画布，可拖动，使用按钮缩放，方向键探索，Home 键返回主村'}/>{(!assets||!actors||!animals)&&<div className="scene-loading">{error?'场景素材暂时没有加载完整，请刷新重试。':preparingLabel}</div>}{primary&&<div ref={tag} key={locator?.revision??recent} className="spawn-tag" style={{visibility:'hidden'}} data-element-id={primary.id} data-marker-kind={locator?(locator.reveal===false?'selection':'history'):'growth'}><span>{locator?(locator.reveal===false?'已选中':'已定位'):event?.kind==='founding'?'新聚落 · 开拓者正在前往':event?.kind==='expansion'?'片区扩展':event?.kind==='renewal'?'生活焕新':'新出现'}</span><strong>{!locator&&event?.kind==='founding'?world.settlements.find(s=>s.id===event.settlementId)?.name:markerName(primary)}</strong></div>}</div>;
}
