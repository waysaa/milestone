import {definition,isAnimal,isCrossing} from './catalog.ts';
import {appendElement,elementRadius,type World,type WorldElement} from './world.ts';
import {distanceToSegment,onBridge,samplePolyline} from './navigation.ts';
import {inPlan,type PlannedLot} from './worldPlan.ts';
import {sampleTerrain,type Point} from './terrain.ts';
import {hash} from './random.ts';
import {LIVING_RECIPES,recipeInputs} from './livingRecipes.ts';

const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const MEDIEVAL_HOUSING_TARGET=24;
export const MEDIEVAL_INFILL_MIN_SPACING=3.8;
const OPTIONAL_DECOR=new Set(['flowers','fern','moss','birdNest','clothesline','drying','haystack','bedding','storyCircle','restMat','scrapingBeam']);
/** Fresh-era-only spacious urban survey. The approved composition reserves
 * gardens and a readable central court instead of maximizing house count. Existing/built objects and every production
 * recipe family remain intact; new houses use the same full parcel/route validator. */
export function densifyMedievalLayout(source:World):World{
 if(source.era!=='medieval'||!source.plan)return source;
 if(source.plan.lots.some(l=>l.element.id.startsWith('medieval-infill-')))return source;
 const world=structuredClone(source),built=new Set(world.elements.map(e=>e.id));
 const referenced=new Set(world.plan!.lots.flatMap(l=>l.element.parentId?[l.element.parentId]:[]));
 const required=new Set(world.plan!.lots.flatMap(l=>(definition(l.element.kind).requires??[]).map(k=>l.element.settlementId+':'+k)));
 const removeIds=new Set<string>();
 for(const l of world.plan!.lots){const e=l.element,d=definition(e.kind);
  if(built.has(e.id)||referenced.has(e.id)||required.has(e.settlementId+':'+e.kind)||e.landmark||d.covered||d.group==='building')continue;
  if(OPTIONAL_DECOR.has(e.kind)){removeIds.add(e.id);continue;}
  const recipe=LIVING_RECIPES[e.kind];if(!recipe?.output||!['craft','field','plant','natural','water'].includes(d.group))continue;
  const inputs=recipeInputs(recipe).map(i=>i.kind).sort().join(':');
  const replacement=world.plan!.lots.some(other=>{const o=other.element,r=LIVING_RECIPES[o.kind];return !!r&&o.id!==e.id&&!removeIds.has(o.id)&&o.settlementId===e.settlementId&&r?.output===recipe.output&&recipeInputs(r).map(i=>i.kind).sort().join(':')===inputs;});
  if(replacement)removeIds.add(e.id);
 }
 const removed=world.plan!.lots.filter(l=>removeIds.has(l.element.id));
 const removedIds=new Set(removed.map(l=>l.element.id));
 const lots=world.plan!.lots.filter(l=>!removedIds.has(l.element.id));
 // Retain connectors and dependency edges even when an optional decorative
 // destination is omitted. Future workshops may legitimately use these lanes.
 const roads=[...world.plan!.roads];const roadIds=new Set(roads.map(p=>p.id));
 const roadDependencies={...world.plan!.roadDependencies};
 const removedPathOwners=new Map(removed.flatMap(l=>l.paths.map(p=>[p.id,l] as const)));
 const needed=new Set([...world.paths.map(p=>p.id),...lots.flatMap(l=>l.dependencies),...Object.values(roadDependencies).flat()]);
 // Only retain an abandoned yard's connector if a surviving parcel actually
 // depends on it. Dead-end garden tracks otherwise fragment future blocks.
 const queue=[...needed];for(let i=0;i<queue.length;i++){
  const owner=removedPathOwners.get(queue[i]);if(!owner)continue;
  for(const dep of owner.dependencies)if(!needed.has(dep)){needed.add(dep);queue.push(dep);}
 }
 for(const l of removed)for(const p of l.paths)if(needed.has(p.id)){
  if(!roadIds.has(p.id)){roads.push(p);roadIds.add(p.id);}roadDependencies[p.id]=[...l.dependencies];
 }
 world.plan={...world.plan!,lots,roads,roadDependencies};
 const allPaths=[...roads,...lots.flatMap(l=>l.paths)].filter((p,i,a)=>a.findIndex(q=>q.id===p.id)===i);
 const structural=lots.map(l=>l.element).filter(e=>!isAnimal(e.kind)&&e.kind!=='person');
 // Survey against every future building, not only the sparse opening.
 let future:World={...world,elements:structural,paths:allPaths,settlements:world.settlements.map(s=>({...s,foundedAt:world.createdAt})),scenery:world.scenery};
 const newLots:PlannedLot[]=[],target=Math.max(0,MEDIEVAL_HOUSING_TARGET-structural.filter(e=>e.kind==='shelter').length);
 for(const site of world.settlements){
  if(newLots.length>=target)break;
  const street=allPaths.filter(p=>p.settlementId===site.id&&p.kind==='trail'&&!p.structureId);
  const candidates:Point[]=[],seen=new Set<string>();
  for(const path of street)for(let i=1;i<path.points.length;i++){
   const a=path.points[i-1],b=path.points[i],length=dist(a,b);if(length<.6)continue;
   const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
   const steps=Math.min(16,Math.max(1,Math.ceil(length/1.6)));
   for(let n=0;n<=steps;n++)for(const side of[-1,1])for(const offset of[1.8,2.35,3,3.7]){
    const t=n/steps,p={x:a.x+(b.x-a.x)*t-dz*offset*side,z:a.z+(b.z-a.z)*t+dx*offset*side},key=Math.round(p.x*3)+':'+Math.round(p.z*3);
    if(seen.has(key)||!inPlan(world.plan!,p,1.6)||dist(p,site.center)>site.radius+2||dist(p,site.center)<4.2)continue;
    const terrain=sampleTerrain(p.x,p.z,world.seed);if(terrain.waterDistance<1.5||terrain.slope>.17)continue;
    if(structural.some(e=>dist(e,p)<elementRadius(e)+1.8))continue;
    if(world.scenery.some(t=>!t.botany&&dist(t,p)<1.35))continue;
    seen.add(key);candidates.push(p);
   }
  }
  // Include cleared old work yards and a bounded grid between existing lanes.
  for(let x=site.center.x-site.radius;x<=site.center.x+site.radius;x+=1.2)for(let z=site.center.z-site.radius;z<=site.center.z+site.radius;z+=1.2){
   const p={x,z},t=sampleTerrain(x,z,world.seed);
   if(!inPlan(world.plan!,p,1.6)||dist(p,site.center)<4.2||t.waterDistance<1.5||t.slope>.17)continue;
   if(structural.some(e=>dist(e,p)<elementRadius(e)+1.6))continue;
   if(!street.some(path=>path.points.some((b,i)=>i>0&&distanceToSegment(p,path.points[i-1],b)<4.5)))continue;
   candidates.push(p);
  }
  const residential=structural.filter(e=>e.kind==='shelter'&&e.settlementId===site.id);
  // Grow recognizable residential quarters outward from existing homes rather
  // than distributing every new house evenly across the remaining grass.
  const score=(p:Point)=>Math.min(...residential.map(e=>dist(p,e)),10)*1.8+dist(p,site.center)*.25;
  candidates.sort((a,b)=>score(a)-score(b)||hash(a.x+':'+a.z)-hash(b.x+':'+b.z));
  // Limit candidates and successful parcels, never search indefinitely.
  let pool=candidates.slice(0,1000),count=0;
  while(pool.length&&newLots.length<target&&count<5){
   // Survey one parcel at a time: reserving the whole candidate grid
   // would incorrectly turn every unused candidate into a routing obstacle.
   const surveySite={...site,homeLots:[pool[0]]};
   const survey={...future,settlements:future.settlements.map(s=>s.id===site.id?{...surveySite,foundedAt:world.createdAt}:s)};
   let next:World;try{next=appendElement(survey,surveySite,'shelter',`medieval-infill-${world.seed}-${site.id}-${count}`,world.createdAt,0);}catch{pool=pool.slice(1);continue;}
   const e=next.elements.at(-1)!;const paths=next.paths.filter(p=>!future.paths.some(q=>q.id===p.id));
   const dependencies=[...new Set(paths.flatMap(p=>{const end=p.points.at(-1)!;return future.paths.filter(q=>q.points.some((b,i)=>i>0&&distanceToSegment(end,q.points[i-1],b)<.07)).map(q=>q.id);}))];
   const structures=lots.filter(l=>isCrossing(l.element.kind)).filter(l=>{
    const infra=l.element.infrastructure;if(!infra)return false;
    return paths.some(p=>samplePolyline(p.points,.3).some(q=>onBridge(q,{id:l.element.id,kind:l.element.kind as 'logBridge',x:l.element.x,z:l.element.z,length:dist(infra.endA,infra.endB),rotation:l.element.rotation,deckHeight:infra.deckHeight,width:.9})));
   }).map(l=>l.element.id);
   newLots.push({element:e,paths,dependencies,structures});
   future={...next,settlements:future.settlements};structural.push(e);
   pool=pool.filter(p=>dist(p,e)>MEDIEVAL_INFILL_MIN_SPACING);count++;
  }
 }
 const additions=new Map<string,Point[]>();for(const l of newLots)additions.set(l.element.settlementId,[...(additions.get(l.element.settlementId)??[]),{x:l.element.x,z:l.element.z}]);
 return {...world,plan:{...world.plan!,lots:[...lots,...newLots]},settlements:world.settlements.map(s=>({...s,homeLots:[...s.homeLots,...(additions.get(s.id)??[])]}))};
}
