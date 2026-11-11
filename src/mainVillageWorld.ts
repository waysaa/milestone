import {repairScenery} from './ecology.ts';
import {ensureMarkets,validMarkets,marketBoundary,marketCourt} from './markets.ts';
import {circleOutline,outline,polygonDistance,polygonsOverlap} from './footprints.ts';
import {definition,isField,isAnimal} from './catalog.ts';
import {fromTerrain,toTerrain,terrainAngle,riverX,riverWidth,groundHeight,waterDistance,sampleTerrain,themeFor,shoreX,type Point} from './terrain.ts';
import {settlementPlan,type Landing} from './settlement.ts';
import {initialEnvironment,validEnvironment,normalizeEnvironment} from './environment.ts';
import {seedScenery} from './woodland.ts';
import {elementRadius,HOME_CAPACITIES,type World,type WorldElement,type ElementKind,type Activity} from './world.ts';
import {hash,random} from './random.ts';
import {terrainRoute,segmentClear,distanceToSegment,samplePolyline,type Obstacle} from './navigation.ts';
import {elementBoundary} from './world.ts';

export const SAMPLE_ID='main-village-sample';
export const SAMPLE_STORAGE='little-worlds.main-village-sample.v1';
export const SAMPLE_SEED=192;
export const SAMPLE_PARCELS=[[-15.3,-11.5,-13.7,-11.2],[-10.2,11.7,-9.6,10.1],[-6.7,-15.8,-6.7,-14.2],[-15.5,12.9,-13.6,12.7],[-2.9,13.9,-4.4,12.8],[-18,-3.7,-16.5,-3.7]];
export const isMainVillage=(world:World)=>world.id===SAMPLE_ID;
const banks=new Map<number,number>();
function villageBank(seed:number){
 if(seed===SAMPLE_SEED)return riverX(0,seed)-riverWidth(0,seed);
 // New samples survey the whole working bank before placing the compact core.
 // Saved seed192 coordinates retain their historical bank exactly.
 if(!banks.has(seed))banks.set(seed,Math.min(...Array.from({length:37},(_,i)=>shoreX(i-18,seed)))-1.1);
 return banks.get(seed)!;
}
export const villagePoint=(x:number,z:number,seed=SAMPLE_SEED)=>fromTerrain(villageBank(seed)+x,z,seed);
export function sampleWaterway(seed=SAMPLE_SEED){
 const z=3.8,land=fromTerrain(shoreX(z,seed)-.7,z,seed),water=fromTerrain(riverX(z,seed)-.35,z,seed);
 const dock:Landing={id:'main-dock',land,water};
 const fishing=Array.from({length:27},(_,i)=>{const zz=z-i*.48;return fromTerrain(riverX(zz,seed)-.35,zz,seed);});
 return{dock,fishing};
}
export function createMainVillage(seed=SAMPLE_SEED,createdAt=0):World{
 if(!Number.isSafeInteger(seed)||!Number.isFinite(createdAt))throw Error('Invalid sample seed or creation time');
 const bank=villageBank(seed),atLocal=(x:number,z:number)=>villagePoint(x,z,seed);
 const plan=settlementPlan(seed),s=plan.settlements[0];s.center=atLocal(-7,0);s.name='苇河主村';s.angle=terrainAngle(seed);s.radius=23;s.homeLots=[];
 const world:World={id:SAMPLE_ID,layoutVersion:2,seed,theme:themeFor(seed),name:'苇河主村',createdAt,environment:{...initialEnvironment(),elapsed:475},settlements:plan.settlements,links:[],bridges:[],paths:[],elements:[],events:[],scenery:[]};
 let serial=0;
 function add(id:string,kind:ElementKind,x:number,z:number,accessX:number,accessZ:number,variant=0,model=0){
  const point=atLocal(x,z),access=atLocal(accessX,accessZ),e:WorldElement={id,kind,...point,access,rotation:Math.atan2(access.x-point.x,access.z-point.z),variant,model,boundary:[],districtId:'main-'+definition(kind).zone,settlementId:s.id,createdAt};
  if(isField(kind)){e.shape=kind==='rice'?'cove':variant%2?'contour':'garden';e.rotation=s.angle;e.boundary=outline(e.shape,100+serial++,elementRadius(e));}else e.boundary=circleOutline(elementRadius(e));
  world.elements.push(e);return e;
 }
 // Two short residential lanes meet the working street and the river landing.
 const homes=[add('home-0','shelter',-11.8,-6.6,-10,-6.5,4,1),add('home-1','shelter',-11.7,-2.4,-10,-2.3,1,2),add('home-2','shelter',-11.4,1.2,-9.7,1.1,3,0),add('home-3','shelter',-11.6,5,-9.9,4.8,2,1),add('home-4','shelter',-7.5,-8.6,-7.5,-6.6,0,2),add('home-5','shelter',-7.4,8.3,-7.4,6.5,5,1)];
 s.homeLots=homes.map(h=>({x:h.x,z:h.z}));
 add('grain-field','millet',-3.6,8.3,-4.8,6.8,3);
 add('vegetable-field','vegetables',-4.3,5.5,-5.9,5.1,8);
 add('rice-field','rice',-.8,11.2,-2.5,10.4,5);
 add('main-granary','granary',-5.1,-4.7,-6.5,-3.6,3,1);
 add('main-mill','grindingStone',-6.7,-1.8,-7.4,-.8,2);
 add('main-kitchen','kitchen',-3.8,1.8,-5.5,1.5,2,1);
 add('main-fire','fire',-6.9,2,-7.7,2.9,0);
 add('main-pottery','pottery',-4.7,-8,-5.2,-6.9,1);
 add('main-kiln','kilnHut',-7,-12.1,-7.3,-10.4,1,1);
 add('main-loom','loomHut',-15,-1,-13.3,-1,1,2);
 add('main-tools','toolHut',-15,-5.5,-13.3,-5.5,1,0);
 add('main-smoking','smokingRack',-2.1,4.5,-3.3,4.2,1);
 add('main-pen','corral',-13.7,8,-12,7.4,1);
 add('main-feeder','feeder',-11.1,8.5,-10.1,8.4,1);
 add('main-trough','trough',-14.1,5.1,-13.1,4.9,1);
 const laundryZ=-1.9,laundryX=shoreX(laundryZ,seed)-bank-.9;
 add('main-laundry','laundry',laundryX,laundryZ,laundryX-1.15,laundryZ,1);
 add('main-clothes','clothesline',-3.6,-1.6,-4.9,-1.6,1);
 const stepsZ=.8,stepsX=shoreX(stepsZ,seed)-bank-.8;
 add('main-water','waterSteps',stepsX,stepsZ,stepsX-1.2,stepsZ,1);
 add('main-orchard','orchard',-15,3,-13.7,3.4,1,1);
 add('main-flax','flax',-14.3,-8.6,-13,-8.5,4);
 add('main-baskets','baskets',-8.9,-4.4,-8.7,-3.3,1);
 add('main-reeds','reeds',-.25,6.5,-1.3,6.5,1);
 add('main-flowers','flowers',-13,-11,-11.8,-10.6,3);
 add('main-dog','dog',-8.1,3.8,-8.3,3.7,471);
 for(const [i,kind]of(['sheep','pig','chicken']as const).entries()){const p=add('pen-animal-'+i,kind,-13.7+(i-1)*.52,8,-12,7.4,800+i*23);p.enclosureId='main-pen';p.parentId='main-pen';}
 const road=(id:string,points:number[][])=>world.paths.push({id,kind:'trail',settlementId:s.id,points:points.map(([x,z])=>atLocal(x,z))});
 road('village-lane',[[-10,-9.2],[-10,-6.5],[-9.8,-4.8],[-10,-2.3],[-9.7,1.1],[-9.9,4.8],[-10.1,8.4],[-12,8.8]]);
 road('working-street',[[-10,-3.2],[-8.7,-3.3],[-7,-3.3],[-6.5,-3.6],[-5.3,-3.3],[-4.7,-1.6],[-5.5,1.5],[-6.5,3.2],[-5.9,5.1],[-4.8,6.8],[-3.2,8],[-2.9,9]]);
 road('fire-court',[[-9.7,1.1],[-8.2,1],[-7.4,-.8],[-7,-3.3]]);
 road('village-crossing',[[-9.9,4.8],[-7.4,6.5],[-5.9,5.1],[-6.5,3.2],[-7.7,2.9],[-8.2,1]]);
 road('north-work',[[-10,-6.5],[-7.5,-6.6],[-5.2,-6.9],[-3.4,-6.2],[-3.4,-3.5],[-4.7,-1.6]]);
 road('craft-lane',[[-13.3,-5.5],[-13.3,-3.4],[-13.3,-1],[-13.4,1.2],[-13.7,3.4],[-13.1,4.9],[-12,7.4],[-12,8.8]]);
 road('kiln-access',[[-7.5,-6.6],[-7.5,-9.7],[-7.3,-10.4]]);
 road('fiber-lane',[[-13.3,-5.5],[-13,-8.5],[-13.4,-11.2]]);
 road('paddy-access',[[-4.8,6.8],[-3.2,8],[-2.9,9],[-2.5,10.4]]);
 road('craft-crossing',[[-13.3,-3.4],[-10,-3.2]]);
 const {dock}=sampleWaterway(seed),dockNative=toTerrain(dock.land.x,dock.land.z,seed);
 road('landing-lane',[[-6.5,3.2],[-4.4,3.1],[-3.3,4.2],[-1.6,3.5],[dockNative.x-bank,dockNative.z]]);
 for(const id of['main-laundry','main-water']){const e=world.elements.find(e=>e.id===id)!;world.paths.push({id:'access-'+id,kind:'trail',settlementId:s.id,points:[e.access,atLocal(-4.7,-1.6)]});}
 // Survey the full road width against real parcels, including bends and junctions.
 // Shared authored junctions use the same corrected point in every connected lane.
 const obstacles:Obstacle[]=world.elements.filter(e=>!['dog','sheep','pig','chicken','flowers','reeds'].includes(e.kind)).map(e=>{const poly=elementBoundary(e).map(p=>{const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz)||1;return{x:p.x+dx/d*.22,z:p.z+dz/d*.22};});return{...e,radius:elementRadius(e)+.22,polygon:poly};});
 const corrected=new Map<string,Point>(),clear=(p:Point)=>obstacles.every(o=>polygonDistance(p,o.polygon!)>=.18);
 const safe=(p:Point)=>{const key=p.x.toFixed(5)+','+p.z.toFixed(5);if(corrected.has(key))return corrected.get(key)!;let q=p;if(!clear(q)){outer:for(let r=.14;r<3;r+=.14)for(let i=0;i<32;i++){const candidate={x:p.x+Math.cos(i/32*Math.PI*2)*r,z:p.z+Math.sin(i/32*Math.PI*2)*r};if(clear(candidate)){q=candidate;break outer;}}}if(!clear(q))throw Error('No safe sample entrance');corrected.set(key,q);return q;};
 for(const e of world.elements)if(e.kind!=='dog'&&!e.enclosureId)e.access=safe(e.access);
 world.paths=world.paths.map(path=>{const points=path.points.map(safe),out:Point[]=[points[0]];for(let i=1;i<points.length;i++){const a=out.at(-1)!,b=points[i],route=segmentClear(a,b,seed,'walk',obstacles,[])?[a,b]:terrainRoute(seed,a,b,'walk',obstacles,[],12000);if(!route)throw Error('Sample road cannot reach '+path.id);out.push(...route.slice(1));}return{...path,points:out};});
 const activities:Activity[]=['harvest','harvest','carry','carry','grind','cook','fish','smoke','water','pottery','wash','weave','feed','chop','cook','plant'];
 const occupants=new Map<string,number>();
 for(let i=0;i<16;i++){const home=homes.filter(h=>(occupants.get(h.id)??0)<HOME_CAPACITIES[h.variant%6]).sort((a,b)=>(occupants.get(a.id)??0)-(occupants.get(b.id)??0))[0];occupants.set(home.id,(occupants.get(home.id)??0)+1);world.elements.push({id:'villager-'+i,kind:'person',x:home.access.x,z:home.access.z,access:{...home.access},rotation:home.rotation,variant:9021+i*137,model:i%3,boundary:circleOutline(.25),activity:activities[i],homeId:home.id,archetypeId:i%10,settlementId:s.id,districtId:home.districtId,createdAt});}
 world.scenery=seedScenery(world).filter(t=>{const p=toTerrain(t.x,t.z,seed);return p.x-bank< -17||p.x-bank>2.5||Math.abs(p.z)>12;});
 // Explicit edge trees frame the lanes; no perimeter ring and no changing forest RNG.
 for(const [i,[x,z,species,scale]]of[[-16,-8,0,1],[-16,0,2,1],[-15.8,5.3,3,.9],[-11,-10.2,0,.85],[-10.4,-12.6,6,.9],[-2,-10.4,5,.85],[-4,11.5,8,.75],[-16,10.5,6,.9],[3,-1,4,1.1],[4,7,0,1.2]].entries()){world.scenery.push({id:'sample-tree-'+i,...atLocal(x,z),species,scale,rotation:i*.7,model:i%3});}
 return ensureMarkets(repairScenery(world),SAMPLE_PARCELS.map(([x,z])=>atLocal(x,z)));
}
export function sampleGroundHeight(p:Point,seed=SAMPLE_SEED){return groundHeight(p.x,p.z,seed);}

/** Explicit restart only. Ordinary loading never asks this factory for another seed. */
export function createFreshMainVillage(previousSeed?:number,createdAt=Date.now()):World{
 const first=Math.floor(Math.random()*30000000);
 for(let attempt=0;attempt<96;attempt++){
  let seed=(first+attempt*9973)%30000000;if(seed===previousSeed)seed=(seed+1)%30000000;
  try{
   const world=createMainVillage(seed,createdAt),solid=world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind));
   if(solid.some(e=>samplePolyline([...elementBoundary(e),elementBoundary(e)[0]],.35).some(p=>waterDistance(p.x,p.z,seed)<-.15)))continue;
   if(world.paths.some(path=>samplePolyline(path.points,.25).some(p=>waterDistance(p.x,p.z,seed)<.2)))continue;
   return world;
  }catch{/* A surveyed bank with no safe connected core is not selected for a fresh sample. */}
 }
 throw Error('暂时没有找到能连通主村的新地形，请再试一次');
}

export function parseMainVillage(raw:string|null):World|null{try{if(!raw)return null;const data=JSON.parse(raw),w=data.world as World;if(data.version!==1||w.id!==SAMPLE_ID||!Number.isSafeInteger(w.seed)||themeFor(w.seed)!==w.theme||!Number.isFinite(w.createdAt)||!validEnvironment(w.environment)||!Array.isArray(w.elements)||!Array.isArray(w.paths)||!Array.isArray(w.scenery)||!Array.isArray(w.events)||!w.settlements?.length)return null;const ids=new Set<string>();for(const e of w.elements){if(ids.has(e.id)||![e.x,e.z,e.rotation,e.access?.x,e.access?.z].every(Number.isFinite)||!e.boundary?.length)return null;ids.add(e.id);}for(const p of w.elements.filter(e=>e.kind==='person'))if(!w.elements.some(h=>h.id===p.homeId&&h.kind==='shelter'))return null;if(!validMarkets(w))return null;return ensureMarkets(repairScenery({...w,environment:normalizeEnvironment(w.environment)}),SAMPLE_PARCELS.map(([x,z])=>villagePoint(x,z,w.seed)));}catch{return null;}}
export function growMainVillage(world:World,id:string,at=Date.now()):World{
 if(world.events.some(event=>event.id===id))return world;
 const index=world.events.length,settlement=world.settlements[0];
 const kinds=['granary','earthOven','millet']as const,counts=kinds.map(kind=>world.events.filter(ev=>world.elements.find(e=>e.id===ev.elementId)?.kind===kind).length),choices=kinds.filter((_,i)=>counts[i]===Math.min(...counts));
 const kind=choices[hash(id)%choices.length],variant=hash(id),radius=definition(kind).radius;
 const roads=[...world.paths,...(world.markets??[]).flatMap(m=>m.connectors)].flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b}))),roadSamples=roads.flatMap(({a,b})=>samplePolyline([a,b],.35));
 const nearestRoad=(p:Point)=>{
  let point:Point|undefined,best=Infinity;
  for(const{a,b}of roads){const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))),q={x:a.x+dx*t,z:a.z+dz*t},d=Math.hypot(q.x-p.x,q.z-p.z);if(d<best){point=q;best=d;}}
  if(!point)throw Error('主村还没有可连接的小径');return point;
 };
 const lots=world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)).map(e=>({element:e,poly:elementBoundary(e),radius:elementRadius(e)})),courts=(world.markets??[]).map(marketCourt);
 const obstacles:Obstacle[]=lots.filter(l=>!['flowers','reeds'].includes(l.element.kind)).map(l=>({...l.element,radius:l.radius,polygon:l.poly}));
 obstacles.push(...(world.markets??[]).flatMap(m=>m.stalls.map(s=>({...s,radius:.82,polygon:marketBoundary(s)}))));
 const randomPoint=random(hash(`${world.seed}:${id}:${index}`)),candidates:{point:Point;access?:Point;score:number}[]=[];
 const preferred=SAMPLE_PARCELS[index];if(preferred){const[x,z,ax,az]=preferred;candidates.push({point:villagePoint(x,z,world.seed),access:villagePoint(ax,az,world.seed),score:-1});}
 const extent=Math.max(18,...lots.map(l=>Math.hypot(l.element.x-settlement.center.x,l.element.z-settlement.center.z)));
 // Survey successively wider bands. Their limit follows the saved settlement's
 // actual extent rather than an event-count cap or a repeated placement grid.
 for(let ring=4;ring<=extent+18;ring+=2.6){const count=Math.ceil(ring*5),phase=randomPoint()*Math.PI*2;for(let i=0;i<count;i++){
  const angle=phase+i/count*Math.PI*2,r=ring+(randomPoint()-.5)*1.6,point={x:settlement.center.x+Math.cos(angle)*r,z:settlement.center.z+Math.sin(angle)*r},road=nearestRoad(point);
  candidates.push({point,score:Math.hypot(point.x-road.x,point.z-road.z)+ring*.12+randomPoint()*.3});
 }}
 let routeAttempts=0;
 for(const candidate of candidates.sort((a,b)=>a.score-b.score)){
  const point=candidate.point,terrain=sampleTerrain(point.x,point.z,world.seed);if(terrain.waterDistance<radius+.3||terrain.slope>.28)continue;
  const attach=nearestRoad(point),length=Math.hypot(attach.x-point.x,attach.z-point.z)||1,access=candidate.access??{x:point.x+(attach.x-point.x)/length*(radius+.48),z:point.z+(attach.z-point.z)/length*(radius+.48)};
  const e:WorldElement={id:'sample-growth-'+id,kind,...point,access,rotation:Math.atan2(access.x-point.x,access.z-point.z),variant,model:index%3,boundary:[],settlementId:settlement.id,districtId:'main-extension-'+index,createdAt:at};
  if(isField(kind)){e.shape=index%2?'contour':'garden';e.boundary=outline(e.shape,e.variant,radius);}else e.boundary=circleOutline(radius);
  const poly=elementBoundary(e),bound=Math.max(radius,...e.boundary.map(p=>Math.hypot(p.x,p.z)));
  if(samplePolyline([...poly,poly[0]],.35).some(p=>waterDistance(p.x,p.z,world.seed)<.25||sampleTerrain(p.x,p.z,world.seed).slope>.35))continue;
  if(lots.some(l=>Math.hypot(l.element.x-point.x,l.element.z-point.z)<l.radius+bound+1&&polygonsOverlap(poly,l.poly,.3))||courts.some(court=>polygonsOverlap(poly,court,1)))continue;
  if(roadSamples.some(p=>Math.abs(p.x-point.x)<bound+.45&&Math.abs(p.z-point.z)<bound+.45&&polygonDistance(p,poly)<.35))continue;
  if(waterDistance(access.x,access.z,world.seed)<.25||polygonDistance(access,poly)<.18||obstacles.some(o=>polygonDistance(access,o.polygon!)<.2))continue;
  const blocked=[...obstacles,{...e,radius:bound,polygon:poly}],from=nearestRoad(access);
  const route=segmentClear(from,access,world.seed,'walk',blocked,world.bridges)?[from,access]:routeAttempts++<32?terrainRoute(world.seed,from,access,'walk',blocked,world.bridges,5000):null;
  if(!route||samplePolyline(route,.2).some(p=>waterDistance(p.x,p.z,world.seed)<.2||blocked.some(o=>polygonDistance(p,o.polygon!)<.13)))continue;
  const path={id:'extension-'+id,kind:'trail' as const,settlementId:settlement.id,points:route};
  // Clear only the new parcel and its actual short access corridor, preserving
  // every unaffected saved tree, model and position.
  const scenery=world.scenery.filter(t=>polygonDistance(t,poly)>.8&&route.slice(1).every((b,i)=>distanceToSegment(t,route[i],b)>.7));
  return{...world,elements:[...world.elements,e],paths:[...world.paths,path],scenery,events:[...world.events,{id,at,kind:'element',elementId:e.id,elementIds:[e.id],settlementId:settlement.id,focus:point,message:definition(kind).label+'加入主村的日常劳作',number:index+1}]};
 }
 throw Error('扩建地块暂时没有可达的小径');
}
