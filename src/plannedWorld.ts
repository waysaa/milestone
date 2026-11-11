import {LANDMARKS,MAX_LANDMARKS,landmarkFor} from './landmarks.ts';
import {eraElementCount} from './eraProgress.ts';
import {seedGarden} from './garden.ts';
import {ensureVillageLandscape} from './villageLandscape.ts';
import {EXPANSION_KINDS,expansionBuilding} from './expansionCatalog.ts';
import {LIVING_RECIPES,recipeInputs} from './livingRecipes.ts';
import {STALL_KINDS,STALL_DESIGNS} from './marketCatalog.ts';
import {stallKindForElement} from './marketCatalog.ts';
import {ELEMENT_KINDS,definition,isField,isAnimal,isCrossing,type ElementKind} from './catalog.ts';
import {appendElement,houseCampResident,capacity,summaries,foodCapacity,elementBoundary,elementRadius,elementName,POPULATION_LIMITS,type World,type WorldElement,type GrowthEvent,type VillagePath} from './world.ts';
import {compactLayout} from './compactLayout.ts';
import {DEFAULT_MAP_FRAME,inPlan,roleFor,type MapFrame,type PlannedLot} from './worldPlan.ts';
import {initialEnvironment} from './environment.ts';
import {ensureMarkets,marketCourt,stallCanGrow} from './markets.ts';
import {seedScenery} from './woodland.ts';
import {activeLinks,type Settlement} from './settlement.ts';
import {samplePolyline,distanceToSegment,onBridge} from './navigation.ts';
import {polygonDistance,pointInside} from './footprints.ts';
import {random,hash,shuffled} from './random.ts';
import {themeFor,waterDistance,toTerrain,riverX} from './terrain.ts';
const INITIAL:ElementKind[]=['fire','vegetables','millet','rice','berries','orchard','granary','pottery','baskets','flax','loomHut','corral','trough','feeder','dog','sheep','waterSteps','laundry','fishingNet','canoeLanding','cargoCanoe'];
const dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function clearParcel(world:World,e:WorldElement,paths:VillagePath[]){const poly=elementBoundary(e),samples=paths.flatMap(p=>samplePolyline(p.points,.5));return world.scenery.filter(t=>t.id.startsWith('forest-fringe-')||polygonDistance(t,poly)>t.scale*.7+.2&&!samples.some(p=>dist(p,t)<.7));}
export function installPlannedLot(world:World,lot:PlannedLot,at:number,connect=false):World{
 if(world.elements.some(e=>e.id===lot.element.id))return world;
 if(connect)for(const id of lot.structures??[]){if(world.bridges.some(b=>b.id===id))continue;const bridge=world.plan!.lots.find(l=>l.element.id===id);if(bridge)world=installPlannedLot(world,bridge,at,true);}
 if((lot.structures??[]).some(id=>!world.bridges.some(b=>b.id===id)))return world;
 let e={...lot.element,createdAt:at,boundary:lot.element.boundary.map(p=>({...p}))};
 if(isField(e.kind)){e={...e,cultivation:{level:1,maximum:4,outline:e.boundary.map(p=>({...p}))},boundary:e.boundary.map(p=>({x:p.x*.55,z:p.z*.55}))};}
 const needed=new Set(lot.paths.map(p=>p.id)),byPath=new Map(world.plan!.lots.flatMap(l=>l.paths.map(p=>[p.id,l]as const)));let changed=true;
 for(const id of lot.dependencies)needed.add(id);
 while(changed){changed=false;for(const id of [...needed])for(const parent of byPath.get(id)?.dependencies??world.plan!.roadDependencies?.[id]??[])if(!needed.has(parent)){needed.add(parent);changed=true;}}
 const paths=[...world.plan!.roads,...world.plan!.lots.flatMap(l=>l.paths)].filter(p=>needed.has(p.id)&&!world.paths.some(old=>old.id===p.id));
 return houseCampResident({...world,elements:[...world.elements,e],paths:[...world.paths,...paths],bridges:[...world.bridges,...(isCrossing(e.kind)?[{id:e.id,kind:e.kind as 'logBridge'|'steppingStones'|'wetlandWalk',x:e.x,z:e.z,length:dist(e.infrastructure!.endA,e.infrastructure!.endB),rotation:e.rotation,deckHeight:e.infrastructure!.deckHeight,entryHeights:e.infrastructure!.entryHeights,rise:e.infrastructure!.rise,width:.9}]:[])],scenery:clearParcel(world,e,paths)});
}
const install=installPlannedLot;
const layoutCache=new Map<string,World>();
export const planningFailures=new Map<string,unknown>();
export function createPlannedWorld(seed:number,frame:MapFrame=DEFAULT_MAP_FRAME,at=Date.now()):World{
 const cacheKey=seed+':'+frame.width.toFixed(6)+':'+frame.height.toFixed(6),cached=layoutCache.get(cacheKey);if(cached){const world=structuredClone(cached);world.createdAt=at;world.elements.forEach(e=>e.createdAt=at);world.settlements[0].foundedAt=at;return world;}
 const layout=compactLayout(seed,frame),allSettlements=layout.settlements.map(s=>({...s,foundedAt:0}));
 let future:World={id:'living-main-village',layoutVersion:2,profile:'living',terrainVersion:2,plan:layout.plan,seed,theme:themeFor(seed),name:allSettlements[0].name,createdAt:at,environment:{...initialEnvironment(),elapsed:480},elements:[],events:[],scenery:[],paths:layout.plan.roads,bridges:[],settlements:allSettlements,links:layout.links};
 if(frame.layout==='watershed')future={...future,markets:allSettlements.map(s=>({version:2,id:'market-'+s.id,settlementId:s.id,center:layout.plan.districts.find(d=>d.settlementId===s.id&&d.role==='civic')?.center??s.center,rotation:0,establishedAt:null,stalls:[],connectors:[]}))};else future=ensureMarkets(future);
 planningFailures.clear();
 const lots:PlannedLot[]=[],counts=new Map<string,number>();
 const add=(s:Settlement,kind:ElementKind,index:number,forced?:number,releaseFutureHomes=false):void=>{
  if(kind==='person'||stallKindForElement(kind)&&future.elements.some(e=>e.kind===kind))return;
  const before=future,id=`parcel-${seed}-${s.id}-${kind}-${index}`;if(future.elements.some(e=>e.id===id))return;
  try{
   // Mandatory civic landmarks are reserved before any homes are built. If a
   // narrow wetland bank cannot fit one between surveyed future home slots,
   // reserve the real landmark first; later housing still checks its footprint.
   const survey=releaseFutureHomes?{...future,settlements:future.settlements.map(site=>site.id===s.id?{...site,homeLots:[]}:site)}:future;
   const placed=appendElement(survey,s,kind,id,at,forced),next=releaseFutureHomes?{...placed,settlements:future.settlements}:placed,e=next.elements.at(-1)!;
   if(!elementBoundary(e).every(p=>inPlan(layout.plan,p,.2))||!inPlan(layout.plan,e.access,.1))return;
   if(e.kind==='cargoCanoe'&&!next.elements.some(d=>d.id===e.parentId&&d.kind==='canoeLanding'))return;
   const shore=layout.plan.districts.find(d=>d.settlementId===s.id&&d.role==='shore');if(e.districtId.endsWith('-crossing')||e.kind==='canoeLanding'||e.kind==='cargoCanoe')e.districtId=shore?.id??e.districtId;
   if(stallKindForElement(kind))e.marketId='market-'+s.id;
   const paths=next.paths.filter(p=>!before.paths.some(old=>old.id===p.id));
   const dependencies=[...new Set(paths.flatMap(path=>{const attach=(isCrossing(kind)||kind==='canoeLanding')?path.points[0]:path.points.at(-1)!;const parent=before.paths.filter(old=>old.points.some((q,i)=>i>0&&distanceToSegment(attach,old.points[i-1],q)<.06)).sort((a,b)=>samplePolyline(a.points,2).length-samplePolyline(b.points,2).length)[0];return parent?[parent.id]:[];}))];
   lots.push({element:e,paths,dependencies});future=next;counts.set(s.id+kind,(counts.get(s.id+kind)??0)+1);

  }catch(error){planningFailures.set(id,error instanceof Error?{message:error.message,cause:error.cause}:String(error));}
 };
 const priority=ELEMENT_KINDS.filter(k=>k!=='shelter'&&k!=='person').sort((a,b)=>(isCrossing(a)?1:0)-(isCrossing(b)?1:0)||definition(b).radius-definition(a).radius);
 if(layout.plan.revision===6)for(const kind of ['meetingHouse','communalGranary','ritualPole'] as ElementKind[])for(let attempt=0;attempt<10&&!future.elements.some(e=>e.kind===kind);attempt++)add(allSettlements[0],kind,attempt,undefined,attempt>=5);
 // Reserve housing and staple support across the entire network first.
 for(const s of allSettlements){
  if(frame.layout==='watershed'){add(s,'canoeLanding',0);add(s,'cargoCanoe',0);}
  const homeCount=s.role==='main'?s.homeLots.length:s.homeLots.length;
  for(let i=0;i<homeCount;i++){const placed=future.elements.filter(e=>e.kind==='shelter'&&e.settlementId===s.id);if(frame.layout==='watershed'&&placed.reduce((n,e)=>n+capacity(e),0)>=POPULATION_LIMITS[s.role])break;const count=placed.length,variant=frame.layout==='watershed'?(s.role==='main'?(count<3?[4,1,3][count]:4):4):[4,1,3,0,2,5][i%6];add(s,'shelter',i,variant);}
  if(frame.layout==='watershed')s.homeLots=s.homeLots.filter(p=>future.elements.some(e=>e.kind==='shelter'&&e.settlementId===s.id&&dist(e,p)<.1));
  for(const kind of (s.role==='main'?['fire','vegetables','millet','rice','berries','orchard','herbs','flax','waterSteps','granary','grainMill']:['fire','vegetables','millet','waterSteps','granary']) as ElementKind[])add(s,kind,0);
 }
 // New workshops are planned before decorative infill. Required workshops stay
 // in the same local supply cluster; placement may choose another viable site.
 const supplies:Record<string,ElementKind[]>={fishDryingHut:['fishingNet'],netMakingHut:['hemp','ropeFrame'],nutCrackingHut:['hazel'],doughHut:['grainMill','waterSteps'],brewingHut:['pottery'],milkingHut:['corral','feeder','trough','cow','flax','waterSteps'],salveHut:['herbs'],sandalHut:['hemp'],bowlHut:['woodYard'],axeHut:['stoneQuarry','woodYard','ropeFrame'],bambooPipeHut:['bamboo'],barkContainerHut:['hollowStump','ropeFrame'],brickDryingHut:['clayPit','flax'],daubHut:['clayPit','flax','waterSteps'],packFrameHut:['woodYard','ropeFrame'],ferryShelter:['canoeLanding']};
 for(const kind of ['nutCrackingHut','oilPressHut','salveHut',...EXPANSION_KINDS.filter(k=>!['nutCrackingHut','oilPressHut','salveHut'].includes(k))] as typeof EXPANSION_KINDS){
  const required=definition(kind).requires??[],owners=[...allSettlements].sort((a,b)=>{const rank=(site:Settlement)=>(kind==='nutCrackingHut'&&site.role==='main'?1000:0)+required.filter(k=>future.elements.some(e=>e.settlementId===site.id&&e.kind===k)).length*100+recipeInputs(LIVING_RECIPES[kind]!).filter(input=>future.elements.some(e=>e.settlementId===site.id&&LIVING_RECIPES[e.kind]?.output===input.kind)).length*50-(hash(kind+site.seed)%37);return rank(b)-rank(a);});
  for(const owner of owners){for(const support of supplies[kind]??[])if(!future.elements.some(e=>e.settlementId===owner.id&&e.kind===support))add(owner,support,0);if(required.some(k=>!future.elements.some(e=>e.settlementId===owner.id&&e.kind===k)))continue;if(recipeInputs(LIVING_RECIPES[kind]!).some(input=>!future.elements.some(e=>e.settlementId===owner.id&&LIVING_RECIPES[e.kind]?.output===input.kind)))continue;const before=lots.length;add(owner,kind,0);if(lots.length>before)break;}
 }
 // Reserve source workspaces before their individual exchange stalls.
 for(const kind of ['fishingNet','beeTree','earthOven','pottery','loomHut','baskets','ropeFrame','toolHut'] as ElementKind[]){
  if(future.elements.some(e=>e.kind===kind))continue;
  for(const site of [...allSettlements].sort((a,b)=>hash(kind+a.seed)%71-hash(kind+b.seed)%71)){const n=lots.length;add(site,kind,0);if(lots.length>n)break;}
 }
 // Each stall is an independent saved parcel, associated with an actual source.
 for(const stall of [...STALL_KINDS].sort((a,b)=>{const owners=(kind:typeof a)=>allSettlements.filter(site=>future.elements.some(e=>e.settlementId===site.id&&LIVING_RECIPES[e.kind]?.output&&(STALL_DESIGNS[kind].goods as readonly string[]).includes(LIVING_RECIPES[e.kind]!.output!))).length;return owners(a)-owners(b);})){const definition=STALL_DESIGNS[stall],owners=[...allSettlements].sort((a,b)=>{const count=(site:Settlement)=>future.elements.filter(e=>e.settlementId===site.id&&stallKindForElement(e.kind)).length;return count(a)-count(b)||hash(stall+a.seed)%31-hash(stall+b.seed)%31;});for(const owner of owners){if(!future.elements.some(e=>e.settlementId===owner.id&&LIVING_RECIPES[e.kind]?.output&&(definition.goods as readonly string[]).includes(LIVING_RECIPES[e.kind]!.output!)))continue;const before=lots.length;for(let attempt=0;attempt<3&&lots.length===before;attempt++)add(owner,definition.elementKind,attempt);if(lots.length>before)break;}}
 for(const site of allSettlements){
  const available=new Set(layout.plan.districts.filter(d=>d.settlementId===site.id).map(d=>d.role));
  for(const kind of priority){if(isAnimal(kind)&&(future.elements.filter(e=>isAnimal(e.kind)).length>=28||future.elements.filter(e=>isAnimal(e.kind)&&e.settlementId===site.id).length>=(site.role==='main'?10:6)))continue;if(expansionBuilding(kind)||stallKindForElement(kind)||!available.has(roleFor(kind))||counts.get(site.id+kind)||definition(kind).resource==='salt'&&future.theme!=='wetland')continue;if(site.role==='satellite'&&definition(kind).group==='building'&&!['grainMill','granary'].includes(kind))continue;add(site,kind,0);}
  for(const kind of ['millet','vegetables','orchard','flowers','berries','flax'] as ElementKind[])add(site,kind,100);
  if(frame.layout==='watershed')for(let i=0;i<(site.role==='main'?10:3);i++)add(site,(['millet','vegetables','wheat','rice','orchard'] as ElementKind[])[i%5],201+i);
 }
 const supported=new Set(allSettlements.filter(s=>s.order===0||lots.some(l=>l.element.settlementId===s.id&&l.element.kind==='shelter')&&lots.some(l=>l.element.settlementId===s.id&&(definition(l.element.kind).food??0)>=2)).map(s=>s.id)),reachable=new Set([allSettlements[0].id]);
 for(let i=0;i<5;i++)for(const l of layout.links)if(reachable.has(l.from)&&supported.has(l.to))reachable.add(l.to);
 const viable=allSettlements.filter(s=>reachable.has(s.id));if(viable.length<3)throw Error('固定范围内可持续生活的小村不足两个');
 if(frame.layout==='watershed'){
  const bank=(s:Settlement)=>{const p=toTerrain(s.center.x,s.center.z,seed);return Math.sign(p.x-riverX(p.z,seed));};
  if(!viable.some(s=>bank(s)!==bank(viable[0])))throw Error('河对岸缺少具备真实住所、食物与交通的营地');
 }
 const pathOwners=new Map(lots.flatMap(l=>l.paths.map(p=>[p.id,l] as const)));for(const lot of lots){const need=new Set(lot.dependencies);let again=true;while(again){again=false;for(const id of [...need])for(const parent of pathOwners.get(id)?.dependencies??[])if(!need.has(parent)){need.add(parent);again=true;}}const routes=[...lot.paths,...[...need].flatMap(id=>pathOwners.get(id)?.paths.filter(p=>p.id===id)??[])];lot.structures=future.bridges.filter(b=>b.id&&routes.some(path=>samplePolyline(path.points,.3).some(p=>onBridge(p,b)))).map(b=>b.id!);if(isCrossing(lot.element.kind))lot.structures=lot.structures.filter(id=>id!==lot.element.id);}
 const plan={...layout.plan,districts:layout.plan.districts.filter(d=>reachable.has(d.settlementId)),lots:lots.filter(l=>reachable.has(l.element.settlementId)),roads:layout.plan.roads.filter(p=>reachable.has(p.settlementId))};
 const settlements=viable.map(s=>({...s,foundedAt:s.order===0?at:null}));
 let world:World={...future,plan,settlements,links:layout.links.filter(l=>reachable.has(l.from)&&reachable.has(l.to)),elements:[],paths:plan.roads.filter(p=>p.id==='hub-'+settlements[0].id),bridges:[],scenery:[],markets:future.markets?.filter(m=>reachable.has(m.settlementId)).map(m=>({...m,establishedAt:null}))};
 const main=settlements[0],homes=lots.filter(l=>l.element.kind==='shelter'&&l.element.settlementId===main.id);if(homes.length<3)throw Error('主村住所不足');
 for(const lot of homes.slice(0,3))world=install(world,lot,at);
 for(const kind of INITIAL){const lot=plan.lots.find(l=>l.element.kind===kind&&l.element.settlementId===main.id);if(lot)world=install(world,lot,at);}
 for(const lot of lots.filter(l=>l.element.settlementId===main.id&&(definition(l.element.kind).food??0)>0))if(foodCapacity(world,main.id)<8)world=install(world,lot,at);
 if(frame.layout==='watershed'||frame.width<=40)for(let i=0;i<12&&foodCapacity(world,main.id)<8;i++){
  const field=world.elements.find(e=>e.settlementId===main.id&&(definition(e.kind).food??0)>0&&e.cultivation&&e.cultivation.level<4);if(!field)break;const level=field.cultivation!.level+1,scale=.4+.15*level;world={...world,elements:world.elements.map(e=>e.id===field.id?{...e,cultivation:{...e.cultivation!,level},boundary:e.cultivation!.outline.map(p=>({x:p.x*scale,z:p.z*scale}))}:e)};
 }
 if(foodCapacity(world,main.id)<8)throw Error('主村食物片区不足 '+JSON.stringify({food:foodCapacity(world,main.id),kinds:lots.filter(l=>l.element.settlementId===main.id).map(l=>l.element.kind),districts:plan.districts.filter(d=>d.settlementId===main.id).map(d=>d.role)}));
 for(let i=0;i<5;i++)world=appendElement(world,main,'person',`resident-${seed}-${i}`,at);
 if(settlements.slice(1).some(s=>!lots.some(l=>l.element.settlementId===s.id&&l.element.kind==='shelter')||!lots.some(l=>l.element.settlementId===s.id&&(definition(l.element.kind).food??0)>=2)))throw Error('小村庄缺少可用的住宅与食物 '+JSON.stringify(settlements.slice(1).map(s=>({id:s.id,food:lots.filter(l=>l.element.settlementId===s.id&&(definition(l.element.kind).food??0)>0).map(l=>l.element.kind),home:lots.filter(l=>l.element.settlementId===s.id&&l.element.kind==='shelter').length}))));
 world.scenery=seedScenery(world).map(t=>t.species===8||t.species===9?{...t,species:[0,1,2,3,6,7][hash(t.id)%6]}:t);
 if(plan.revision===6)world.scenery=seedGarden(world);
 world=ensureVillageLandscape(ensureMarkets(world));if(layoutCache.size>24)layoutCache.clear();layoutCache.set(cacheKey,structuredClone(world));return world;
}
function event(world:World,id:string,at:number,kind:GrowthEvent['kind'],elements:string[],message:string){
 const last=world.elements.find(e=>e.id===world.events.at(-1)?.elementId)?.kind,primary=elements.map(id=>world.elements.find(e=>e.id===id)!).find(e=>e.kind!==last)??world.elements.find(e=>e.id===elements[0])!;
 return ensureMarkets({...world,events:[...world.events,{id,at,kind,elementId:primary.id,elementIds:elements,settlementId:primary.settlementId,focus:{x:primary.x,z:primary.z},message,number:world.events.length+1}]});
}
export function growPlannedWorld(world:World,id:string,at=Date.now(),materialLimit=Infinity):World{
 if(world.events.some(e=>e.id===id)||eraElementCount(world)>=materialLimit)return world;
 const plan=world.plan!;if(!plan)throw Error('Missing fixed layout');const recent=world.events.slice(-12).map(ev=>world.elements.find(e=>e.id===ev.elementId)!.kind),last=recent.at(-1),allowed=(kind:ElementKind)=>!recent.slice(-7).includes(kind),r=random(hash(id)^world.seed),active=world.settlements.filter(s=>s.foundedAt!==null),next=world.settlements.find(s=>s.foundedAt===null);
 if(plan.revision===6&&world.elements.filter(e=>e.landmark).length<MAX_LANDMARKS)for(const [role,landmark]of Object.entries(LANDMARKS)){if(world.events.length+1<landmark.at||world.elements.some(e=>e.landmark===role))continue;const lot=plan.lots.find(l=>l.element.landmark===role);if(lot){const next=install(world,lot,at,true);if(eraElementCount(next)<=materialLimit&&next.elements.some(e=>e.id===lot.element.id))return event(next,id,at,'element',next.elements.filter(e=>!world.elements.some(old=>old.id===e.id)).map(e=>e.id),(landmarkFor(lot.element)?.label??landmark.label)+'建成，成为村里的新地标');}}
 if(next&&world.events.length+1>=[24,56,96,144][next.order-1]){
  let w:World={...world,settlements:world.settlements.map(s=>s.id===next.id?{...s,foundedAt:at}:s),paths:[...world.paths,...plan.roads.filter(p=>p.id==='hub-'+next.id&&!world.paths.some(old=>old.id===p.id))]};
  const added:string[]=[];for(const role of ['shelter','fire','food']){const lot=plan.lots.find(l=>l.element.settlementId===next.id&&(role==='food'?(definition(l.element.kind).food??0)>=2:l.element.kind===role));if(lot){w=install(w,lot,at,true);if(w.elements.some(e=>e.id===lot.element.id))added.push(lot.element.id);}}
  for(const foodLot of plan.lots.filter(l=>l.element.settlementId===next.id&&(definition(l.element.kind).food??0)>0))if(foodCapacity(w,next.id)<3)w=install(w,foodLot,at,true);
  for(let i=0;i<12&&foodCapacity(w,next.id)<3;i++){const field=w.elements.find(e=>e.settlementId===next.id&&(definition(e.kind).food??0)>0&&e.cultivation&&e.cultivation.level<4);if(!field)break;const level=field.cultivation!.level+1,scale=.4+.15*level;w={...w,elements:w.elements.map(e=>e.id===field.id?{...e,cultivation:{...e.cultivation!,level},boundary:e.cultivation!.outline.map(p=>({x:p.x*scale,z:p.z*scale}))}:e)};}
  for(let i=0;i<3;i++){const pid=`pioneer-${id}-${i}`;w=appendElement(w,next,'person',pid,at);w={...w,elements:w.elements.map(e=>e.id===pid?{...e,originSettlementId:world.settlements[0].id}:e)};added.push(pid);}
  if(eraElementCount(w)<=materialLimit){w={...w,bridges:[...w.bridges,...activeLinks(w).flatMap(l=>l.bridge&&!w.bridges.some(b=>b.x===l.bridge!.x&&b.z===l.bridge!.z)?[l.bridge]:[])]};return event(w,id,at,'founding',w.elements.filter(e=>!world.elements.some(old=>old.id===e.id)).map(e=>e.id),next.name+'诞生，三位开拓者正前往新家');}
 }
 const people=active.filter(s=>{const st=summaries(world,s.id);return st.people<POPULATION_LIMITS[s.role]&&st.people<st.beds&&st.people+1<=foodCapacity(world,s.id)&&summaries(world).people<POPULATION_LIMITS.world;});
 if(last!=='person'&&people.length&&!recent.slice(-8).includes('person')){
  const s=people[Math.floor(r()*people.length)],pid='resident-'+id,w=appendElement(world,s,'person',pid,at);return event(w,id,at,'element',[pid],'新邻居入住，开始村里的生活');
 }
 const hungry=active.filter(s=>{const st=summaries(world,s.id);return st.people<POPULATION_LIMITS[s.role]&&st.people+2>foodCapacity(world,s.id)&&!plan.lots.some(l=>l.element.settlementId===s.id&&(definition(l.element.kind).food??0)>0&&!world.elements.some(e=>e.id===l.element.id));});
 const enrich=world.elements.filter(e=>hungry.some(s=>s.id===e.settlementId)&&e.cultivation?.level===4&&(definition(e.kind).food??0)>0&&(e.improvement??0)<4&&allowed(e.kind));
 if(enrich.length){const e=enrich[Math.floor(r()*enrich.length)],changed={...e,improvement:(e.improvement??0)+1},w={...world,elements:world.elements.map(old=>old.id===e.id?changed:old)};return event(w,id,at,'renewal',[e.id],elementName(e)+'疏土、堆肥和补种，已有田地能支持更多邻居');}
 const growable=world.elements.filter(e=>e.cultivation&&e.cultivation.level<e.cultivation.maximum&&allowed(e.kind));
 if(growable.length&&world.events.length%5===4){const e=growable[Math.floor(r()*growable.length)],level=e.cultivation!.level+1,scale=.4+.15*level,w={...world,elements:world.elements.map(old=>old.id===e.id?{...old,cultivation:{...old.cultivation!,level},boundary:old.cultivation!.outline.map(p=>({x:p.x*scale,z:p.z*scale}))}:old)};return event(w,id,at,'expansion',[e.id],elementName(e)+'在原片区扩大了种植范围');}
 const empty=plan.lots.filter(l=>(!l.element.landmark||plan.revision!==6)&&active.some(s=>s.id===l.element.settlementId)&&!world.elements.some(e=>e.id===l.element.id)&&!(l.structures??[]).some(id=>!world.bridges.some(b=>b.id===id))&&allowed(l.element.kind)&&stallCanGrow(world,l.element.kind,l.element.settlementId)&&(definition(l.element.kind).unlockAt??0)<=world.events.length+1&&!(definition(l.element.kind).requires??[]).some(k=>!world.elements.some(e=>e.settlementId===l.element.settlementId&&e.kind===k))&&(!l.element.parentId||world.elements.some(e=>e.id===l.element.parentId)));
 const score=(l:PlannedLot)=>{const k=l.element.kind,d=definition(k),st=summaries(world,l.element.settlementId),novel=!world.elements.some(e=>e.kind===k);return(novel?100:0)+(k==='shelter'?(st.beds-st.people<3&&st.people<POPULATION_LIMITS[world.settlements.find(s=>s.id===l.element.settlementId)!.role]?300:-100):0)+((d.food??0)>0&&foodCapacity(world,l.element.settlementId)<st.people+4?250:0)+hash(id+l.element.id)%47;};
 empty.sort((a,b)=>score(b)-score(a));
 if(empty[0]&&score(empty[0])>0){const lot=empty[0];return event(install(world,lot,at),id,at,'element',[lot.element.id],elementName(lot.element)+'在片区内建成');}
 const expandable=world.elements.filter(e=>e.cultivation&&e.cultivation.level<e.cultivation.maximum&&allowed(e.kind));
 if(expandable.length){const e=expandable[Math.floor(r()*expandable.length)],level=e.cultivation!.level+1,scale=.4+.15*level,changed={...e,cultivation:{...e.cultivation!,level},boundary:e.cultivation!.outline.map(p=>({x:p.x*scale,z:p.z*scale}))},w={...world,elements:world.elements.map(old=>old.id===e.id?changed:old)};return event(w,id,at,'expansion',[e.id],elementName(e)+'扩大了种植范围，村民准备补种');}
 const targets=world.elements.filter(e=>allowed(e.kind)&&e.kind!=='person'&&e.kind!=='cargoCanoe');
 const e=targets[Math.floor(r()*targets.length)]??world.elements.find(e=>e.kind!==last)!;
 const changed={...e,improvement:(e.improvement??0)+1,...(definition(e.kind).group==='building'?{model:((e.model+1)%3)}:{})},w={...world,elements:world.elements.map(old=>old.id===e.id?changed:old)};
 return event(w,id,at,'renewal',[e.id],elementName(e)+'焕新了，邻居们正来照料与修缮');
}
