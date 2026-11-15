import {designedRoads,type RoadPiece} from './roadDesign.ts';
import {segmentClear} from './navigation.ts';
import {obstaclesFor} from './settlement.ts';
import {hash} from './random.ts';
import type {World,WorldElement} from './world.ts';
import type {Point} from './terrain.ts';

/** Transport is scenery tied to real built destinations, not a task/reward source. */
export const MEDIEVAL_CART_LIMIT=3;
export type MedievalCargo='grain'|'tools'|'cloth'|'goods';
export type MedievalRoute={id:string;sourceId:string;targetId:string;cargo:MedievalCargo;points:Point[];length:number;cumulative:number[];phaseOffset:number};
export type MedievalVehicle=Point&{id:string;routeId:string;sourceId:string;targetId:string;cargo:MedievalCargo;facing:number;moving:boolean;loaded:boolean;phase:'loading'|'outbound'|'unloading'|'returning';wheelDistance:number};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const sources=new Map<string,MedievalCargo>([['granary','grain'],['communalGranary','grain'],['grainMill','grain'],['kitchen','grain'],['toolHut','tools'],['kilnHut','goods'],['loomHut','cloth'],['hideHut','goods'],['rootCellar','grain']]);
const market=(e:WorldElement)=>e.kind.startsWith('stall')||e.kind==='meetingHouse';
type Graph={points:Point[];edges:Map<number,{id:number;length:number}[]>};
function makeGraph(roads:RoadPiece[]):Graph{
 const points:Point[]=[],edges=new Map<number,{id:number;length:number}[]>(),bins=new Map<string,number[]>();
 const node=(p:Point)=>{const bx=Math.floor(p.x/.08),bz=Math.floor(p.z/.08);for(let x=bx-1;x<=bx+1;x++)for(let z=bz-1;z<=bz+1;z++)for(const i of bins.get(`${x}:${z}`)??[])if(distance(points[i],p)<.025)return i;const id=points.length,key=`${bx}:${bz}`;points.push({...p});bins.set(key,[...(bins.get(key)??[]),id]);return id;};
 for(const road of roads){const a=node(road.a),b=node(road.b);if(a===b)continue;const length=distance(road.a,road.b);edges.set(a,[...(edges.get(a)??[]),{id:b,length}]);edges.set(b,[...(edges.get(b)??[]),{id:a,length}]);}
 return{points,edges};
}
function nearest(graph:Graph,point:Point){let best=-1,d=1.7;graph.points.forEach((p,i)=>{const n=distance(p,point);if(n<d){d=n;best=i;}});return best;}
function shortest(graph:Graph,start:number,end:number):Point[]|undefined{
 if(start<0||end<0||start===end)return;
 const costs=new Map<number,number>([[start,0]]),parents=new Map<number,number>(),open=new Set([start]),closed=new Set<number>();let visits=0;
 while(open.size&&visits++<4096){let at=-1,cost=Infinity;for(const id of open)if(costs.get(id)!<cost){cost=costs.get(id)!;at=id;}if(at===end){const result=[graph.points[end]];while(at!==start){at=parents.get(at)!;result.push(graph.points[at]);}return result.reverse();}open.delete(at);closed.add(at);for(const edge of graph.edges.get(at)??[]){if(closed.has(edge.id))continue;const next=cost+edge.length;if(next<(costs.get(edge.id)??Infinity)){costs.set(edge.id,next);parents.set(edge.id,at);open.add(edge.id);}}}
}
type Cache={seed:number;era:World['era'];elements:World['elements'];paths:World['paths'];bridges:World['bridges'];scenery:World['scenery'];markets:World['markets'];settlements:World['settlements'];routes:MedievalRoute[]};
// Environment-clock snapshots reuse these arrays. A small bounded cache prevents
// rebuilding navigation every frame and releases inactive archived worlds.
const cache:Cache[]=[];
export function buildMedievalRoutes(world:World):MedievalRoute[]{
 if(world.era!=='medieval')return [];
 const cached=cache.find(c=>c.seed===world.seed&&c.era===world.era&&c.elements===world.elements&&c.paths===world.paths&&c.bridges===world.bridges&&c.scenery===world.scenery&&c.markets===world.markets&&c.settlements===world.settlements);if(cached)return cached.routes;
 const obstacles=obstaclesFor(world),roads=designedRoads(world).filter(r=>r.width>=.27&&distance(r.a,r.b)>.03&&segmentClear(r.a,r.b,world.seed,'walk',obstacles,world.bridges));
 const graph=makeGraph(roads),active=new Set(world.settlements.filter(s=>s.foundedAt!==null).map(s=>s.id)),destinations=world.elements.filter(e=>active.has(e.settlementId)&&market(e)).sort((a,b)=>a.id.localeCompare(b.id)),origins=world.elements.filter(e=>active.has(e.settlementId)&&sources.has(e.kind)).sort((a,b)=>hash(a.id)-hash(b.id)),routes:MedievalRoute[]=[];
 // Never invent an off-road fallback: disconnected towns simply have no cart
 // until their actual road network connects compatible built destinations.
 for(const source of origins){if(routes.length>=MEDIEVAL_CART_LIMIT)break;const start=nearest(graph,source.access);if(start<0)continue;
  const targets=destinations.filter(e=>e.id!==source.id).sort((a,b)=>distance(source,a)-distance(source,b));
  for(const target of targets){const points=shortest(graph,start,nearest(graph,target.access));if(!points)continue;const cumulative=[0];for(let i=1;i<points.length;i++)cumulative.push(cumulative[i-1]+distance(points[i-1],points[i]));const length=cumulative.at(-1)!;if(length<2||length>100)continue;
   // Avoid stacking multiple vehicles on the same source/market pair.
   if(routes.some(r=>r.targetId===target.id&&r.sourceId===source.id))continue;
   const id=`cart:${source.id}:${target.id}`;routes.push({id,sourceId:source.id,targetId:target.id,cargo:sources.get(source.kind)!,points,cumulative,length,phaseOffset:hash(id)%17});break;
  }
 }
 cache.unshift({seed:world.seed,era:world.era,elements:world.elements,paths:world.paths,bridges:world.bridges,scenery:world.scenery,markets:world.markets,settlements:world.settlements,routes});if(cache.length>4)cache.length=4;return routes;
}
function position(route:MedievalRoute,travelled:number){const d=Math.max(0,Math.min(route.length,travelled));let low=1,high=route.cumulative.length-1;while(low<high){const mid=(low+high)>>1;if(route.cumulative[mid]<d)low=mid+1;else high=mid;}const i=low,a=route.points[i-1],b=route.points[i],length=route.cumulative[i]-route.cumulative[i-1],t=length?(d-route.cumulative[i-1])/length:0;return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,facing:Math.atan2(b.x-a.x,b.z-a.z)};}
/** Call with the shared simulation clock: no wall time, timer, or extra rewards.
 * A frozen clock (pause, archive, reduced motion) yields a frozen vehicle. */
export function sampleMedievalTraffic(world:World,time:number):MedievalVehicle[]{
 const speed=.62,dwell=4,t=Number.isFinite(time)?Math.max(0,time):0;
 return buildMedievalRoutes(world).map(route=>{
  const travel=route.length/speed,cycle=travel*2+dwell*2,at=(t+route.phaseOffset)%cycle;
  const phase=at<dwell?'loading':at<dwell+travel?'outbound':at<2*dwell+travel?'unloading':'returning';
  const travelled=phase==='loading'?0:phase==='outbound'?(at-dwell)*speed:phase==='unloading'?route.length:route.length-(at-2*dwell-travel)*speed,p=position(route,travelled),returning=phase==='returning';
  return{id:route.id,routeId:route.id,sourceId:route.sourceId,targetId:route.targetId,cargo:route.cargo,...p,facing:p.facing+(returning?Math.PI:0),moving:phase==='outbound'||returning,loaded:phase==='outbound'||phase==='unloading',phase,wheelDistance:travelled};
 });
}
