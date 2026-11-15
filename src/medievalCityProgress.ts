import {ERA_ELEMENT_LIMIT,eraElementCount} from './eraProgress.ts';
import type {World} from './world.ts';
import type {RewardGrant} from './townCore.ts';

/** Visual-only addresses. Never world parcel IDs, rewards or new saved objects. */
export const MEDIEVAL_CITY_BUILDING_IDS=['townhall','stone-house','merchant-house','smithy','inn','garden-house','river-house','warehouse','church','gatehouse','bridge','harbor','civic-garden','orchard-court'];
export const MEDIEVAL_CITY_STALL_IDS=['market-produce','market-cloth','market-bakery'];
export type MedievalCityProgress=ReturnType<typeof cityProgress>;
export type CityCategory='building'|'stall'|'floor'|'roof'|'courtyard'|'facility'|'district';
export type CityAssignment={id:string;plotId:string;category:CityCategory;level:number;sourceIds:string[];eventIds:string[];provenance:{elementId:string;eventIds:string[];grants:{id:string;taskKeys:string[];debug:boolean}[];taskLink:'recorded'|'unavailable'}[]};
const plots=[...MEDIEVAL_CITY_BUILDING_IDS,...MEDIEVAL_CITY_STALL_IDS];
/** Required real construction count. Zero means the first paid visual slot,
 * never a free building in an empty world. Later landmarks span the whole era. */
export const MEDIEVAL_CITY_UNLOCKS:Readonly<Record<string,number>>=Object.freeze(Object.fromEntries(plots.map((id,i)=>[id,[0,7,15,25,40,55,70,85,100,115,130,145,160,180,35,75,120][i]])));
const slots=(()=>{
 const counts=new Map<string,number>(),levels=new Map<string,number>();
 return Array.from({length:ERA_ELEMENT_LIMIT},(_,i)=>{
  const bodyPlot=plots.find(id=>Math.max(0,MEDIEVAL_CITY_UNLOCKS[id]-1)===i);
  const unlocked=plots.filter(id=>MEDIEVAL_CITY_UNLOCKS[id]<=i+1);
  // Give newly unlocked plots their missing detail first, with stable plot order
  // as tie-break. No detail can appear before its own construction milestone.
  const plotId=bodyPlot??unlocked.reduce((best,id)=>(counts.get(id)??0)<(counts.get(best)??0)?id:best);
  const count=counts.get(plotId)??0;
  let category:CityCategory=bodyPlot?(MEDIEVAL_CITY_STALL_IDS.includes(plotId)?'stall':'building'):count===0?'floor':count===1?'roof':(['courtyard','facility','district'] as const)[(count-2)%3];
  if(!bodyPlot){
   if((['bridge','harbor','civic-garden','orchard-court',...MEDIEVAL_CITY_STALL_IDS].includes(plotId))&&(category==='floor'||category==='roof'))category=plotId.endsWith('garden')||plotId.endsWith('court')?'courtyard':'facility';
   counts.set(plotId,count+1);
  }
  const key=plotId+':'+category,level=(levels.get(key)??0)+1;levels.set(key,level);
  return {id:`city-item-${i+1}`,plotId,category,level};
 });
})();

/** Pure presentation projection. Existing non-resident elements pay for every
 * visual item exactly once; residents, events and task claims award nothing.
 * Chronological order (ID tie-break) survives reload, element-array reorder and
 * ordinary append growth. Imported earlier history is intentionally reprojected.
 * World alone cannot prove task provenance: optional actual grants supply links,
 * not a claim of independent verification or a new goods/transport simulation.
 */
export function cityProgress(world:World,grants:readonly RewardGrant[]=[]){
 const built=world.elements.filter(e=>e.kind!=='person').slice().sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
 const eventIds=new Map<string,string[]>(),grantLinks=new Map<string,RewardGrant[]>();
 for(const event of world.events)for(const id of new Set([event.elementId,...event.elementIds])){const list=eventIds.get(id)??[];list.push(event.id);eventIds.set(id,list);}
 for(const grant of grants)for(const id of new Set(grant.elementIds)){const list=grantLinks.get(id)??[];list.push(grant);grantLinks.set(id,list);}
 const assignments:CityAssignment[]=slots.slice(0,Math.min(built.length,ERA_ELEMENT_LIMIT)).map(slot=>({...slot,sourceIds:[],eventIds:[],provenance:[]}));
 for(let i=0;i<built.length;i++){
  // Preserve over-cap imported provenance without constructing extra buildings.
  const target=assignments[Math.min(i,ERA_ELEMENT_LIMIT-1)],element=built[i],events=[...new Set(eventIds.get(element.id)??[])].sort();
  const links=(grantLinks.get(element.id)??[]).map(g=>({id:g.id,taskKeys:[...new Set([g.taskKey,...(g.taskKeys??[])])].sort(),debug:g.debug===true})).sort((a,b)=>a.id.localeCompare(b.id));
  target.sourceIds.push(element.id);target.eventIds=[...new Set([...target.eventIds,...events])].sort();target.provenance.push({elementId:element.id,eventIds:events,grants:links,taskLink:links.length?'recorded':'unavailable'});
 }
 const totalBuilt=eraElementCount(world),progress=Math.min(totalBuilt,ERA_ELEMENT_LIMIT)/ERA_ELEMENT_LIMIT;
 const phase=totalBuilt===0?'empty':totalBuilt<25?'foundations':totalBuilt<60?'structure':totalBuilt<100?'courtyards':totalBuilt<150?'facilities':totalBuilt<200?'districts':'complete';
 const completedPlots=plots.filter(id=>{let last=-1;slots.forEach((slot,i)=>{if(slot.plotId===id)last=i;});return totalBuilt>last;});
 return {totalBuilt,capacity:ERA_ELEMENT_LIMIT,progress,phase,completedPlots,detailLevel:[25,60,100,150,200].filter(threshold=>totalBuilt>=threshold).length,assignments};
}
