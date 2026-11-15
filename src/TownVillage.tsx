import {MedievalCityScene} from './MedievalCityScene';
import type {RewardGrant} from './townCore';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useProductActive} from './productActivity';
import {retainedRuntimeFor,type VillageRuntime} from './villageRuntime';
import {PixelVillage} from './PixelVillage';
import type {VisualStyle} from './visualStyle';
import type {SceneLocator} from './sceneLocator';
import type {VillageSimulation} from './simulation';
import type {World} from './world';

type VillageProps={grants?:readonly RewardGrant[];locator?:SceneLocator;guideCamera?:boolean;viewRevision?:number;paused?:boolean;onSimulation?:(s:VillageSimulation)=>void;world:World;recent:string|null;onSelect:(a:string,b:string,id?:string)=>void;closeView:boolean;focusId:string;onFocus:(id:string)=>void;visualStyle?:VisualStyle};

export function TownVillage(props:VillageProps){
 if(props.world.era==='medieval')return <MedievalCityScene world={props.world} grants={props.grants} recent={props.recent} locator={props.locator} paused={props.paused} closeView={props.closeView} onSelect={props.onSelect}/>;
 return <AncientTownVillage {...props}/>;
}
function AncientTownVillage(props:VillageProps){
 const {world,onSimulation}=props;
 const productActive=useProductActive(),paused=(props.paused??false)||!productActive;
 const runtime=useMemo(()=>retainedRuntimeFor(world),[world.id,world.seed,world.createdAt]);runtime.sync(world);
 const[viewRevision,setViewRevision]=useState(0);
 useEffect(()=>{const reset=()=>{runtime.view=undefined;setViewRevision(v=>v+1);};addEventListener('village-recenter',reset);return()=>removeEventListener('village-recenter',reset);},[runtime]);
 const [reducedMotion,setReducedMotion]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),root=useRef<HTMLDivElement>(null);
 useEffect(()=>{const q=matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setReducedMotion(q.matches);q.addEventListener('change',change);return()=>q.removeEventListener('change',change);},[]);
 useEffect(()=>{onSimulation?.(runtime.simulation);},[runtime,onSimulation]);
 useEffect(()=>{if(!new URLSearchParams(location.search).has('qa')||!root.current)return;const node=root.current as HTMLDivElement&{__villageRuntime?:VillageRuntime};node.__villageRuntime=runtime;return()=>{delete node.__villageRuntime;};},[runtime]);
 useEffect(()=>{let frame=0,previous=performance.now(),report=0,inspectedWorld:World|undefined;const tick=(now:number)=>{const dt=(now-previous)/1000;previous=now;if(!document.hidden&&!paused&&!reducedMotion)runtime.tick(dt);if(root.current&&now-report>400){root.current.dataset.simTime=runtime.simulation.time.toFixed(3);root.current.dataset.environmentTime=runtime.environmentTime.toFixed(3);root.current.dataset.animationTime=runtime.animationTime.toFixed(3);root.current.dataset.environmentElapsed=runtime.world.environment.elapsed.toFixed(3);root.current.dataset.viewX=String(runtime.view?.x??'');root.current.dataset.viewY=String(runtime.view?.y??'');root.current.dataset.zoom=String(runtime.view?.zoom??'');root.current.dataset.deliveries=String((runtime.simulation as any).report?.deliveries??0);if(import.meta.env.DEV){if(inspectedWorld!==runtime.world){root.current.dataset.worldSnapshot=JSON.stringify(runtime.world);inspectedWorld=runtime.world;}root.current.dataset.lifeSnapshot=JSON.stringify({time:runtime.simulation.time,actors:[...runtime.simulation.actors.values()],merchants:[...runtime.simulation.marketMerchants.values()],inspection:(runtime.simulation as any).inspection});}report=now;}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);const visibility=()=>{previous=performance.now();runtime.clearBacklog();};document.addEventListener('visibilitychange',visibility);return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};},[runtime,paused,reducedMotion]);
 return <div className="village-runtime" ref={root} data-runtime-id={runtime.id} data-style="pixel" data-world-id={world.id} data-world-seed={world.seed} data-growth={world.events.length}><PixelVillage {...props} viewRevision={viewRevision} runtime={runtime} reducedMotion={reducedMotion||paused}/></div>;
}
