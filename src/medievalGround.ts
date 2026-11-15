import {isAnimal,isCrossing} from './catalog.ts';
import {elementBoundary,type World} from './world.ts';
import {polygonDistance} from './footprints.ts';
import {distanceToSegment} from './navigation.ts';
import {sampleTerrain,type Point} from './terrain.ts';
import {inPlan} from './worldPlan.ts';
import {clearingDistance} from './villageLandscape.ts';
import {stallKindForElement} from './marketCatalog.ts';

export type UrbanTone='civic'|'market'|'residential';
export type UrbanGroundCell=Point&{size:number;tone:UrbanTone;quarterId:string};
export type UrbanQuarter={id:string;settlementId:string;tone:UrbanTone;anchorIds:string[]};
export type UrbanGround={cells:UrbanGroundCell[];quarters:UrbanQuarter[]};
const cache=new WeakMap<World['elements'],{plan:World['plan'];paths:World['paths'];scenery:World['scenery'];ground:UrbanGround}>();
const EMPTY:UrbanGround={cells:[],quarters:[]};
const SIZE=.6,HALF=SIZE/2,DIAGONAL=SIZE/Math.sqrt(2);
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Static, derived street-front paving. It is not a new buildable object or a
 * task reward, and never changes the archive or terrain/navigation topology.
 * Calling from the terrain cache avoids all work on subsequent render frames. */
export function medievalUrbanGround(world:World):UrbanGround{
 if(world.era!=='medieval'||!world.plan)return EMPTY;
 const cached=cache.get(world.elements);if(cached&&cached.plan===world.plan&&cached.paths===world.paths&&cached.scenery===world.scenery)return cached.ground;
 const anchors=world.elements.flatMap(e=>{
  const market=!!stallKindForElement(e.kind);
  const tone:UrbanTone|null=market?'market':e.kind==='shelter'?'residential':e.landmark||['meetingHouse','tradePost','festivalGround','shrine'].includes(e.kind)?'civic':null;
  if(!tone||!e.access)return[];
  return[{element:e,tone,center:e.access,radius:tone==='civic'?4.6:tone==='market'?3.1:1.65,quarterId:e.settlementId+':'+tone}];
 });
 const quarters:UrbanQuarter[]=[];
 for(const anchor of anchors){let quarter=quarters.find(q=>q.id===anchor.quarterId);if(!quarter){quarter={id:anchor.quarterId,settlementId:anchor.element.settlementId,tone:anchor.tone,anchorIds:[]};quarters.push(quarter);}quarter.anchorIds.push(anchor.element.id);}
 const roadSegments=world.paths.filter(p=>p.kind!=='garden'&&!p.structureId).flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b})));
 const roadBins=new Map<string,typeof roadSegments>();
 for(const edge of roadSegments)for(let x=Math.floor((Math.min(edge.a.x,edge.b.x)-.7)/4);x<=Math.floor((Math.max(edge.a.x,edge.b.x)+.7)/4);x++)for(let z=Math.floor((Math.min(edge.a.z,edge.b.z)-.7)/4);z<=Math.floor((Math.max(edge.a.z,edge.b.z)+.7)/4);z++){
  const key=x+':'+z;roadBins.set(key,[...(roadBins.get(key)??[]),edge]);
 }
 const lots=[...world.plan.lots.map(l=>l.element),...world.elements].filter((e,i,a)=>e.kind!=='person'&&!isAnimal(e.kind)&&!isCrossing(e.kind)&&a.findIndex(o=>o.id===e.id)===i);
 const obstacles=lots.map(e=>({e,polygon:elementBoundary(e),radius:Math.max(...e.boundary.map(p=>Math.hypot(p.x,p.z)))}));
 const trees=world.scenery.filter(t=>!t.botany);
 // Local spatial bins and memoized candidate validity avoid repeated full-map
 // scans where several homes share the same frontage.
 const bins=new Map<string,typeof obstacles>();
 for(const o of obstacles)for(let x=Math.floor((o.e.x-o.radius-1)/4);x<=Math.floor((o.e.x+o.radius+1)/4);x++)for(let z=Math.floor((o.e.z-o.radius-1)/4);z<=Math.floor((o.e.z+o.radius+1)/4);z++){
  const key=x+':'+z;bins.set(key,[...(bins.get(key)??[]),o]);
 }
 const treeBins=new Map<string,typeof trees>();
 for(const t of trees)for(let x=Math.floor((t.x-2)/4);x<=Math.floor((t.x+2)/4);x++)for(let z=Math.floor((t.z-2)/4);z<=Math.floor((t.z+2)/4);z++){
  const key=x+':'+z;treeBins.set(key,[...(treeBins.get(key)??[]),t]);
 }
 const validity=new Map<string,boolean>(),terrainCache=new Map<string,boolean>();
 const terrainSafe=(p:Point)=>{const key=Math.round(p.x/SIZE*2)+':'+Math.round(p.z/SIZE*2);if(terrainCache.has(key))return terrainCache.get(key)!;const t=sampleTerrain(p.x,p.z,world.seed),safe=t.waterDistance>=.6&&t.slope<=.22;terrainCache.set(key,safe);return safe;};
 const safeCell=(p:Point,key:string)=>{
  if(validity.has(key))return validity.get(key)!;
  const localKey=Math.floor(p.x/4)+':'+Math.floor(p.z/4);
  let safe=inPlan(world.plan!,p,DIAGONAL+.5)&&clearingDistance(world.plan!,world.seed,p)>=DIAGONAL+.5;
  if(safe)safe=!(bins.get(localKey)??[]).some(o=>distance(o.e,p)<o.radius+DIAGONAL+.18&&polygonDistance(p,o.polygon)<DIAGONAL+.12);
  if(safe)safe=!(treeBins.get(localKey)??[]).some(t=>distance(t,p)<DIAGONAL+.45+t.scale*.32);
  if(safe)safe=[p,{x:p.x-HALF,z:p.z-HALF},{x:p.x+HALF,z:p.z-HALF},{x:p.x+HALF,z:p.z+HALF},{x:p.x-HALF,z:p.z+HALF}].every(terrainSafe);
  validity.set(key,safe);return safe;
 };
 const candidates=new Map<string,UrbanGroundCell>(),priority={residential:0,market:1,civic:2};
 for(const anchor of anchors){
  const c=anchor.center,r=anchor.radius;
  for(let ix=Math.ceil((c.x-r)/SIZE);ix<=Math.floor((c.x+r)/SIZE);ix++)for(let iz=Math.ceil((c.z-r)/SIZE);iz<=Math.floor((c.z+r)/SIZE);iz++){
   const p={x:ix*SIZE,z:iz*SIZE},key=ix+':'+iz;
   // Squared civic courts, rounded marketplaces, narrow residential frontages.
   if(anchor.tone!=='civic'&&distance(p,c)>r)continue;
   const current=candidates.get(key);if(current&&priority[current.tone]>=priority[anchor.tone])continue;
   if(!safeCell(p,key))continue;
   candidates.set(key,{...p,size:SIZE,tone:anchor.tone,quarterId:anchor.quarterId});
  }
 }
 // Remove isolated decorative islands. Every connected pavement component must
 // meet a real built street, not an invisible future-plan road.
 const keep=new Set<string>(),queue:string[]=[];
 for(const[key,p]of candidates)if((roadBins.get(Math.floor(p.x/4)+':'+Math.floor(p.z/4))??[]).some(s=>distanceToSegment(p,s.a,s.b)<.65)){keep.add(key);queue.push(key);}
 for(let i=0;i<queue.length;i++){
  const[x,z]=queue[i].split(':').map(Number);
  for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const key=(x+dx)+':'+(z+dz);if(!keep.has(key)&&candidates.has(key)){keep.add(key);queue.push(key);}}
 }
 const cells=[...candidates].filter(([key])=>keep.has(key)).map(([,p])=>p).sort((a,b)=>a.z-b.z||a.x-b.x);
 const ground={cells,quarters:quarters.filter(q=>cells.some(c=>c.quarterId===q.id))};cache.set(world.elements,{plan:world.plan,paths:world.paths,scenery:world.scenery,ground});return ground;
}
const cellIndex=new WeakMap<UrbanGround,Set<string>>();
/** O(1) ground-cover exclusion, sharing the same immutable world cache. */
export function pointInsideUrbanGround(world:World,p:Point):boolean{
 const ground=medievalUrbanGround(world);let index=cellIndex.get(ground);
 if(!index){index=new Set(ground.cells.map(c=>Math.round(c.x/SIZE)+':'+Math.round(c.z/SIZE)));cellIndex.set(ground,index);}
 return index.has(Math.round(p.x/SIZE)+':'+Math.round(p.z/SIZE));
}
