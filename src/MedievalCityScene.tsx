import {stepCityClock} from './medievalCityClock';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {World} from './world';
import type {RewardGrant} from './townCore';
import type {SceneLocator} from './sceneLocator';
import {useProductActive} from './productActivity';
import {cityProgress} from './medievalCityProgress';
import {CITY_WIDTH,CITY_HEIGHT,CITY_TRAFFIC_ROUTES} from './medievalCityLayout';
import {sampleCityTraffic} from './medievalCityTraffic';
import {loadCityAssets,MedievalCityPainter,type CityAssets} from './medievalCityRenderer';
import './medievalCity.css';
export type MedievalCitySceneProps={world:World;grants?:readonly RewardGrant[];recent?:string|null;paused?:boolean;closeView?:boolean;locator?:SceneLocator;onSelect?:(title:string,detail:string,id?:string)=>void};
/** The medieval era owns its camera, authored city, pavement and traffic.
 * It shares task provenance, never ancient terrain, parcel positions or renderer. */
export function MedievalCityScene({world,grants,paused=false,closeView=false,locator,recent,onSelect}:MedievalCitySceneProps){
 const canvas=useRef<HTMLCanvasElement>(null),[assets,setAssets]=useState<CityAssets>(),[error,setError]=useState('');
 const active=useProductActive(),progress=useMemo(()=>cityProgress(world,grants),[world.elements,world.events,grants]);
 const painter=useMemo(()=>assets?new MedievalCityPainter(assets,progress):undefined,[assets,progress]);
 const sourceId=locator?.elementId??world.events.find(e=>e.id===recent)?.elementId;
 const selected=sourceId?.startsWith('city:')?sourceId.slice(5):sourceId?progress.assignments.find(a=>a.sourceIds.includes(sourceId))?.plotId:undefined;
 const compare=typeof location!=='undefined'&&(new URLSearchParams(location.search).has('city-compare')||new URLSearchParams(location.search).has('screenshot'));
 const live=useRef({painter,progress,paused,active,selected,onSelect,compare,environment:world.environment});live.current={painter,progress,paused,active,selected,onSelect,compare,environment:world.environment};
 const camera=useRef({zoom:1,panX:0,panY:0,width:1,height:1,dpr:1,fit:1}),life=useRef(0),dirty=useRef(true);
 useEffect(()=>{let alive=true;loadCityAssets().then(a=>{if(alive)setAssets(a);}).catch(e=>{if(alive)setError(String(e.message??e));});return()=>{alive=false;};},[]);
 useEffect(()=>{dirty.current=true;},[painter,selected,paused]);
 useEffect(()=>{Object.assign(camera.current,{zoom:compare?1:closeView?1.35:1,panX:0,panY:0});dirty.current=true;},[closeView,compare]);
 useLayoutEffect(()=>{const el=canvas.current!;const resize=()=>{const rect=el.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),width=Math.max(1,rect.width),height=Math.max(1,rect.height);el.width=Math.round(width*dpr);el.height=Math.round(height*dpr);Object.assign(camera.current,{width,height,dpr,fit:Math.min(width/CITY_WIDTH,height/CITY_HEIGHT)});dirty.current=true;};resize();const ro=new ResizeObserver(resize);ro.observe(el);return()=>ro.disconnect();},[]);
 useEffect(()=>{const el=canvas.current!,ctx=el.getContext('2d',{alpha:false})!;let raf=0,previous=0,lastPaint=0,frames=0;const costs:number[]=[],gaps:number[]=[];
  const draw=(now:number)=>{raf=0;const l=live.current;if(document.hidden||!l.active){previous=0;return;}raf=requestAnimationFrame(draw);const dt=previous?Math.min((now-previous)/1000,.1):0;previous=now;life.current=stepCityClock(l.environment,life.current,dt,{paused:l.paused,visible:!document.hidden&&l.active,compare:l.compare});if(!l.painter)return;if(!dirty.current&&(l.paused||l.compare))return;if(!dirty.current&&now-lastPaint<32)return;
   const start=performance.now(),cam=camera.current,scale=cam.fit*cam.zoom;ctx.setTransform(cam.dpr,0,0,cam.dpr,0,0);ctx.fillStyle='#a8b66d';ctx.fillRect(0,0,cam.width,cam.height);ctx.translate(cam.width/2+cam.panX,cam.height/2+cam.panY);ctx.scale(scale,scale);ctx.translate(-CITY_WIDTH/2,-CITY_HEIGHT/2);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
   const builtIds=new Set(l.progress.assignments.filter(a=>a.category==='building'||a.category==='stall').map(a=>a.plotId)),traffic=sampleCityTraffic(l.compare?35:life.current,{routes:CITY_TRAFFIC_ROUTES},{builtIds});
   l.painter.draw(ctx,life.current,traffic,l.selected);const elapsed=performance.now()-start;costs.push(elapsed);if(costs.length>120)costs.shift();if(lastPaint&&now-lastPaint<250){gaps.push(now-lastPaint);if(gaps.length>120)gaps.shift();}lastPaint=now;dirty.current=false;el.dataset.cityReady='true';el.dataset.cityRenderer='independent-authored';el.dataset.cityBuilt=String(l.progress.totalBuilt);el.dataset.cityPhase=l.progress.phase;el.dataset.cityPlots=String(builtIds.size);el.dataset.cityTraffic=String(traffic.length);el.dataset.cityZoom=cam.zoom.toFixed(2);el.dataset.cityLifeSeconds=life.current.toFixed(2);
   if(++frames%15===0||frames===1){const a=[...costs].sort((a,b)=>a-b),g=[...gaps].sort((a,b)=>a-b);el.dataset.performance=JSON.stringify({samples:a.length,paintP50:a[Math.floor(a.length*.5)],paintP95:a[Math.floor(a.length*.95)],frameP95:g[Math.floor(g.length*.95)]??null,objects:l.painter.hits.length,traffic:traffic.length});}
  };
  const resume=()=>{previous=0;dirty.current=true;if(!document.hidden&&live.current.active&&!raf)raf=requestAnimationFrame(draw);};resume();document.addEventListener('visibilitychange',resume);return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',resume);};
 },[active,painter]);
 useEffect(()=>{const el=canvas.current!;let drag:{x:number;y:number;startX:number;startY:number;moved:boolean}|undefined;
  const clamp=()=>{const c=camera.current;c.panX=Math.max(-c.width*.35,Math.min(c.width*.35,c.panX));c.panY=Math.max(-c.height*.35,Math.min(c.height*.35,c.panY));dirty.current=true;};
  const zoom=(event:Event)=>{const factor=(event as CustomEvent<{factor:number}>).detail?.factor??1,c=camera.current;c.zoom=Math.max(1,Math.min(2.2,c.zoom*(factor>1?1.2:1/1.2)));if(c.zoom===1)c.panX=c.panY=0;clamp();};
  const recenter=()=>{Object.assign(camera.current,{zoom:1,panX:0,panY:0});dirty.current=true;};
  const down=(e:PointerEvent)=>{if(e.button!==0)return;el.focus({preventScroll:true});drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};el.setPointerCapture(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag)return;drag.moved ||=Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5;if(drag.moved){camera.current.panX+=e.clientX-drag.x;camera.current.panY+=e.clientY-drag.y;clamp();}drag.x=e.clientX;drag.y=e.clientY;};
  const up=(e:PointerEvent)=>{if(!drag)return;const moved=drag.moved;drag=undefined;if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);if(moved)return;const c=camera.current,r=el.getBoundingClientRect(),x=(e.clientX-r.left-c.width/2-c.panX)/(c.fit*c.zoom)+CITY_WIDTH/2,y=(e.clientY-r.top-c.height/2-c.panY)/(c.fit*c.zoom)+CITY_HEIGHT/2,hit=live.current.painter?.hits.slice().reverse().find(h=>x>=h.x&&x<=h.x+h.width&&y>=h.y&&y<=h.y+h.height);if(hit){const sources=new Set(live.current.progress.assignments.filter(a=>a.plotId===hit.id).flatMap(a=>a.sourceIds));live.current.onSelect?.(hit.label,`这处城市地块关联 ${sources.size} 项建设记录。`, 'city:'+hit.id);}};
  const cancel=()=>{drag=undefined;};const key=(e:KeyboardEvent)=>{if(e.key==='Home'){e.preventDefault();recenter();}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();camera.current.panX+=e.key==='ArrowLeft'?50:e.key==='ArrowRight'?-50:0;camera.current.panY+=e.key==='ArrowUp'?50:e.key==='ArrowDown'?-50:0;clamp();}};
  const wheel=(e:WheelEvent)=>e.preventDefault();el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('keydown',key);el.addEventListener('wheel',wheel,{passive:false});addEventListener('village-zoom',zoom);addEventListener('village-recenter',recenter);return()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('keydown',key);el.removeEventListener('wheel',wheel);removeEventListener('village-zoom',zoom);removeEventListener('village-recenter',recenter);};
 },[]);
 return <div className="medieval-city-scene" data-city-ready={!!painter}><canvas ref={canvas} tabIndex={0} aria-label="中世纪城市：中央广场、钟楼、城墙与河港，可拖动和缩放"/>{!painter&&<div className="medieval-city-loading">{error||'正在打开中世纪新城…'}</div>}</div>;
}
