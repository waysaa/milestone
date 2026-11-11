import {STALL_DESIGNS,STALL_KINDS,stallKindForElement,type StallKind} from './marketCatalog.ts';
import {LIVING_RECIPES} from './livingRecipes.ts';
import {inPlan} from './worldPlan.ts';
import {definition,isAnimal} from './catalog.ts';
import {circleOutline,edgeDistance,polygonDistance,polygonsOverlap,transformPolygon} from './footprints.ts';
import {terrainRoute,type Obstacle,samplePolyline} from './navigation.ts';
import {hash,random} from './random.ts';
import {sampleTerrain,waterDistance,type Point} from './terrain.ts';
import type {Goods} from './goods.ts';
import type {World,VillagePath} from './world.ts';

const LEGACY_MARKET_KINDS=['food','pottery','textiles','tools'] as const;
export type MarketKind=typeof LEGACY_MARKET_KINDS[number]|StallKind;
export const MARKET_KINDS=[...new Set<MarketKind>([...LEGACY_MARKET_KINDS,...STALL_KINDS])];
export const MARKET_NAMES:Record<MarketKind,string>={food:'食物交换摊',pottery:'陶器交换摊',textiles:'草织物交换摊',tools:'石器交换摊',...Object.fromEntries(STALL_KINDS.map(k=>[k,STALL_DESIGNS[k].label]))} as Record<MarketKind,string>;
export const MARKET_GOODS:Record<MarketKind,readonly Goods[]>={"food": ["grain", "vegetables", "fish", "flour", "meal", "fruit", "nuts", "mushrooms", "honey", "salt", "drink"], "pottery": ["pottery", "clay"], "textiles": ["fiber", "cloth", "basket", "rope", "hide", "mat"], "tools": ["tools", "stone", "wood", "charcoal", "pigment"], "grain": ["grain", "flour"], "vegetables": ["vegetables"], "fruit": ["fruit"], "nuts": ["nuts", "kernels"], "freshFish": ["fish"], "driedFish": ["driedFish"], "shellfish": ["shellfish"], "meal": ["meal"], "milk": ["milk"], "cheese": ["cheese"], "honey": ["honey"], "oil": ["oil"], "drinks": ["drink", "grainDrink"], "woven": ["basket", "mat", "containers"], "cordage": ["rope", "net"], "woodenware": ["bowls", "pipes", "packFrame"], "stoneTools": ["tools", "axes"], "sandals": ["sandals"]};
export type MarketStall=Point&{id:string;kind:MarketKind;rotation:number;variant:number;boundary:Point[];access:Point};
export type VillageMarket={version?:2;id:string;settlementId:string;center:Point;rotation:number;establishedAt:number|null;stalls:MarketStall[];connectors:VillagePath[]};
type MarketWorld=Pick<World,'markets'|'elements'|'plan'>;
function stallsFor(world:MarketWorld,market:VillageMarket,reserved=false):MarketStall[]{
 if(market.version!==2)return market.stalls;
 const elements=reserved?world.plan?.lots.map(l=>l.element)??world.elements:world.elements;
 return elements.filter(e=>e.marketId===market.id&&stallKindForElement(e.kind)).map(e=>({...e,kind:stallKindForElement(e.kind)!}));
}
export const marketsFor=(world:MarketWorld):readonly VillageMarket[]=>(world.markets??[]).map(m=>{if(m.version!==2)return m;const stalls=stallsFor(world,m);return{...m,stalls,center:stalls.length?{x:stalls.reduce((n,s)=>n+s.x,0)/stalls.length,z:stalls.reduce((n,s)=>n+s.z,0)/stalls.length}:m.center,establishedAt:stalls.length?world.elements.find(e=>e.id===stalls[0].id)!.createdAt:null};}).filter(m=>m.establishedAt!==null);
export const marketStalls=(world:MarketWorld)=>(world.markets??[]).flatMap(m=>stallsFor(world,m,true));
export function stallCanGrow(world:World,kind:string,settlementId:string){
 const type=stallKindForElement(kind);if(!type)return true;
 const local=world.elements.filter(e=>e.settlementId===settlementId),people=local.filter(e=>e.kind==='person').length,count=local.filter(e=>!!stallKindForElement(e.kind)).length;
 return people>=count+3&&local.some(e=>{const output=LIVING_RECIPES[e.kind]?.output;return !!output&&(STALL_DESIGNS[type].goods as readonly string[]).includes(output);});
}
export const marketBoundary=(stall:MarketStall)=>transformPolygon(stall.boundary,stall,stall.rotation);
export function marketCourt(market:VillageMarket):Point[]{
 const points=market.stalls.flatMap(marketBoundary).sort((a,b)=>a.x-b.x||a.z-b.z),cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x),lower:Point[]=[],upper:Point[]=[];
 for(const p of points){while(lower.length>=2&&cross(lower.at(-2)!,lower.at(-1)!,p)<=0)lower.pop();lower.push(p);}for(const p of[...points].reverse()){while(upper.length>=2&&cross(upper.at(-2)!,upper.at(-1)!,p)<=0)upper.pop();upper.push(p);}return[...lower.slice(0,-1),...upper.slice(0,-1)];
}
export function clearMarketCanopies<T extends World>(world:T):T{
 const courts=marketsFor(world).flatMap(m=>m.version===2?m.stalls.map(marketBoundary):[marketCourt(m)]);if(!courts.length)return world;
 // Only the explicitly occupied civic parcel and workcourt gain a clearing.
 // The rest of the saved forest keeps its exact ids, variants and positions.
 // Saved perimeter trees already avoid every stall and its real access route.
 // Additional canopy clearance must not erase this fixed natural backdrop.
 const scenery=world.scenery.filter(tree=>tree.id.startsWith('forest-fringe-')||!courts.some(court=>polygonDistance(tree,court)<1.4*tree.scale+.35));
 return scenery.length===world.scenery.length?world:{...world,scenery};
}
export const marketStallById=(world:MarketWorld,id:string)=>marketsFor(world).flatMap(m=>m.stalls).find(s=>s.id===id);
export function marketObstacles(world:MarketWorld,includeReserved=false):Obstacle[]{return(includeReserved?world.markets??[]:marketsFor(world)).flatMap(m=>stallsFor(world,m,includeReserved).map(s=>({...s,radius:.82,polygon:marketBoundary(s)})));}
export function marketReservationPaths(world:MarketWorld){return(world.markets??[]).flatMap(m=>m.connectors.map(p=>p.points));}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
function footprint(e:World['elements'][number]){return transformPolygon(e.boundary,e,e.rotation);}
function obstacles(world:World):Obstacle[]{return[
 ...world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&!['flowers','reeds','fern','moss','mushrooms'].includes(e.kind)).map(e=>({...e,radius:e.kind==='shelter'&&e.variant%6===4?1.8:definition(e.kind).radius,polygon:footprint(e)})),
 ...world.scenery.map(t=>({...t,radius:.27,tree:true})),...marketObstacles(world,true)
 ];}
function planMarket(world:World,settlement:World['settlements'][number],extraReserved:Point[]):VillageMarket|null{
 const seed=hash(`market:${world.seed}:${settlement.id}`),r=random(seed),roads=world.paths.filter(p=>p.settlementId===settlement.id&&p.kind==='trail'),roadPoints=roads.flatMap(p=>samplePolyline(p.points,1.1));if(!roadPoints.length)return null;
 const lots=world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)),allRoads=[...world.paths.map(p=>p.points),...world.links.flatMap(l=>[l.points,l.landA,l.landB])],roadSamples=allRoads.flatMap(p=>samplePolyline(p,.3)),reserved=world.settlements.flatMap(s=>s.homeLots),other=marketObstacles(world,true),solid=obstacles(world),candidates:Point[]=[];
 // Candidate RNG is independent from housing, crop and forest generation. It is never re-run for a saved market.
 for(let i=0;i<1000;i++){const a=r()*Math.PI*2,rad=1.5+Math.sqrt(r())*(settlement.role==='main'?18:10),civic=world.plan?.districts.find(d=>d.settlementId===settlement.id&&d.role==='civic'),origin=civic?.center??settlement.center,scale=civic?.45:1;candidates.push({x:origin.x+Math.cos(a)*rad*scale,z:origin.z+Math.sin(a)*rad*scale});}
 candidates.sort((a,b)=>distance(a,settlement.center)-distance(b,settlement.center));
 for(const count of(settlement.role==='main'?[4,3,2]:[2]))for(const center of candidates){
  if(world.plan&&!inPlan(world.plan,center,3))continue;
  if(waterDistance(center.x,center.z,world.seed)<1.3||sampleTerrain(center.x,center.z,world.seed).slope>.13||Math.min(...roadPoints.map(p=>distance(center,p)))>6.5)continue;
  const base=r()*Math.PI*2,spread=1.6+r()*.25,stalls:MarketStall[]=[];
  for(let j=0;j<count;j++){
   const a=base+(j/(count+1))*Math.PI*2,point={x:center.x+Math.sin(a)*spread,z:center.z+Math.cos(a)*spread},rotation=a+Math.PI,boundary=[{x:-.65,z:-.38},{x:.65,z:-.38},{x:.7,z:.32},{x:.55,z:.44},{x:-.6,z:.44}],poly=transformPolygon(boundary,point,rotation),access={x:point.x-Math.sin(a)*.95,z:point.z-Math.cos(a)*.95};
   if(world.plan&&(!poly.every(p=>inPlan(world.plan!,p,1))||!inPlan(world.plan,access,1)))break;
   if(extraReserved.some(p=>distance(p,point)<2.55)||poly.some(p=>waterDistance(p.x,p.z,world.seed)<.4)||waterDistance(access.x,access.z,world.seed)<.45||reserved.some(p=>distance(p,point)<2.25))break;
   if(lots.some(e=>polygonsOverlap(poly,footprint(e),.28))||other.some(o=>polygonsOverlap(poly,o.polygon!,.28))||stalls.some(s=>polygonsOverlap(poly,marketBoundary(s),.3)))break;
   if(world.scenery.some(t=>distance(t,point)<1.7&&polygonDistance(t,poly)<.65)||roadSamples.some(p=>distance(p,point)<1.3&&polygonDistance(p,poly)<.3))break;
   const kind=LEGACY_MARKET_KINDS[j];stalls.push({id:`market-${settlement.id}-${kind}`,kind,...point,rotation,variant:hash(`${seed}:${j}`),boundary,access});
  }
  if(stalls.length!==count)continue;
  const blocked=[...solid,...stalls.map(s=>({...s,radius:.82,polygon:marketBoundary(s)}))],connectors:VillagePath[]=[];let okay=true;
  for(const stall of stalls){const attach=roadPoints.reduce((a,b)=>distance(a,stall.access)<distance(b,stall.access)?a:b),route=terrainRoute(world.seed,stall.access,attach,'walk',blocked,world.bridges,3000);
   if(world.plan&&route&&!route.every(p=>inPlan(world.plan!,p,.3))){okay=false;break;}
   if(!route||samplePolyline(route,.2).some(p=>waterDistance(p.x,p.z,world.seed)<.2)){okay=false;break;}connectors.push({id:`market-access-${stall.id}`,points:route,settlementId:settlement.id,kind:'trail',surface:'pebble'});
  }
  if(okay)return{id:`market-${settlement.id}`,settlementId:settlement.id,center,rotation:base,establishedAt:null,stalls,connectors};
 }
 return null;
}
/** Add compatible explicit civic parcels without replacing any existing element, home or seed. */
export function ensureMarkets<T extends World>(world:T,extraReserved:Point[]=[],forcePlan=true):T{
 if(world.plan?.frame.layout==='watershed')return clearMarketCanopies(world);
 let changed=false,paths=world.paths,markets=[...(world.markets??[])];
 for(const settlement of world.settlements.filter(s=>s.foundedAt!==null)){
  let market=markets.find(m=>m.settlementId===settlement.id);
  if(!market){if(!forcePlan&&world.events.length%8!==0)continue;const planned=planMarket({...world,markets},settlement,extraReserved);if(!planned)continue;market=planned;markets.push(market);changed=true;}
  const people=world.elements.filter(e=>e.kind==='person'&&e.settlementId===settlement.id).length,mature=world.id==='main-village-sample'||(world.events.length>=8&&people>=(settlement.role==='main'?6:4));
  if(market.establishedAt===null&&mature){const active={...market,establishedAt:world.events.at(-1)?.at??world.createdAt};markets=markets.map(m=>m.id===market!.id?active:m);market=active;changed=true;}
  if(market.establishedAt!==null)for(const connector of market.connectors)if(!paths.some(p=>p.id===connector.id)){paths=[...paths,connector];changed=true;}
 }
 return clearMarketCanopies(changed?{...world,markets,paths}:world);
}
export function validMarkets(world:World){
 if(world.markets===undefined)return true;if(!Array.isArray(world.markets))return false;const ids=new Set<string>();
 return world.markets.every(m=>typeof m.id==='string'&&!ids.has(m.id)&&(ids.add(m.id),true)&&world.settlements.some(s=>s.id===m.settlementId)&&[m.center?.x,m.center?.z,m.rotation].every(Number.isFinite)&&(m.establishedAt===null||Number.isFinite(m.establishedAt))&&Array.isArray(m.stalls)&&(m.version===2?m.stalls.length===0:m.stalls.length>=2&&m.stalls.length<=4)&&Array.isArray(m.connectors)&&m.connectors.every(p=>typeof p.id==='string'&&p.settlementId===m.settlementId&&Array.isArray(p.points)&&p.points.length>=2&&p.points.every(q=>[q.x,q.z].every(Number.isFinite)))&&m.stalls.every(s=>typeof s.id==='string'&&!ids.has(s.id)&&(ids.add(s.id),true)&&MARKET_KINDS.includes(s.kind)&&[s.x,s.z,s.rotation,s.variant,s.access?.x,s.access?.z].every(Number.isFinite)&&Array.isArray(s.boundary)&&s.boundary.length>=3&&s.boundary.every(q=>[q.x,q.z].every(Number.isFinite))));
}
