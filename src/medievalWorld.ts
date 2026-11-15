import {createLivingWorld,validPlan} from './livingWorld.ts';
import {hash} from './random.ts';
import {densifyMedievalLayout} from './medievalLayout.ts';
import {LIVING_SEED_BASE} from './terrain.ts';
import {EXPANDED_MAP_FRAME} from './worldPlan.ts';
import {installPlannedLot} from './plannedWorld.ts';
import {ensureMarkets} from './markets.ts';
import {definition} from './catalog.ts';
import {stallKindForElement} from './marketCatalog.ts';
import {getMedievalStyles,MEDIEVAL_CRAFT_KINDS,type MedievalStyle} from './medievalArt.ts';
import type {World,WorldElement,VillagePath} from './world.ts';

/** Independent generation: never transform, reuse or mutate the earned old town. */
export function createMedievalWorld(previous:World,at=Date.now()):World{
 if(!Number.isFinite(at)||at<0)throw Error('Invalid era creation time');
 const seeds=[LIVING_SEED_BASE+(hash(previous.seed+':medieval')%9000000),LIVING_SEED_BASE+8016,LIVING_SEED_BASE+3247,LIVING_SEED_BASE+6179];
 let next:World|undefined;
 for(const seed of seeds){if(seed===previous.seed)continue;try{next=createLivingWorld(seed,at,EXPANDED_MAP_FRAME);if(validPlan(next))break;next=undefined;}catch{/* Bounded deterministic fallback; no mutation of the archive. */}}
 if(!next)throw Error('暂时无法找到可达的中世纪城址，请重试');
 // Clone even cached generator output: its survey and the old map are immutable inputs.
 let world=structuredClone(next);
 world.era='medieval';world.name='苇河新城';world.createdAt=at;
 world.environment={...previous.environment};world.growthBatch=undefined;
 world=densifyMedievalLayout(world);
 const quarterNames=['河桥集市城','北岸工坊区','果园居住区','南岸商埠','城外田庄'];
 world.settlements=world.settlements.map((s,i)=>({...s,name:quarterNames[i]??'河岸街区'}));
 const pave=(p:VillagePath):VillagePath=>({...p,surface:p.kind==='garden'?'earth':p.structureId?'boardwalk':'stone'});
 world.paths=world.paths.map(pave);
 world.plan={...world.plan!,roads:world.plan!.roads.map(pave),lots:world.plan!.lots.map(l=>({...l,paths:l.paths.map(pave)}))};
 // A bounded starter civic building makes the era legible immediately. It is
 // era founding infrastructure, not an earned real-task grant.
 const hall=world.plan.lots.find(l=>l.element.kind==='meetingHouse'&&l.element.settlementId===world.settlements[0].id);
 if(hall)world=installPlannedLot(world,hall,at,true);
 world=assignMedievalStyles(world);
 // Keep recognizable pioneers without copying source IDs, home assignments,
 // construction provenance or all 200 objects into the new map.
 const pioneers=previous.elements.filter(e=>e.kind==='person').slice(0,5);let person=0;
 world.elements=world.elements.map(e=>{if(e.kind!=='person')return e;const source=pioneers[person++];return source?{...e,displayName:source.displayName,archetypeId:source.archetypeId,variant:source.variant,eraOrigin:{worldEpoch:`${previous.id}:${previous.seed}:${previous.createdAt}`,residentId:source.id}}:e;});
 world.events=[];
 return ensureMarkets(world);
}

/** Stable per-parcel architecture; palette-only variation never counts as a shape. */
export function assignMedievalStyles(world:World):World{
 if(world.era!=='medieval')return world;
 const assigned=new Map<string,WorldElement>(),counts=new Map<string,number>(),chosen:WorldElement[]=[];
 const candidates=[...(world.plan?.lots.map(l=>l.element)??[]),...world.elements];
 for(const e of candidates){
  if(assigned.has(e.id))continue;
  const d=definition(e.kind);
  if(!(['home','building'].includes(d.group)||d.covered||e.landmark||e.kind==='fire'||MEDIEVAL_CRAFT_KINDS.includes(e.kind)))continue;
  let styles=getMedievalStyles(e.kind);
  // A water-dependent design may only occur on an explicitly surveyed shore lot.
  styles=styles.filter(id=>id!=='watermill'&&id!=='riverside-house'||e.districtId.includes('shore'));
  if(!styles.length)styles=getMedievalStyles(e.kind).filter(id=>id!=='watermill');
  if(!styles.length)continue;
  const near=chosen.filter(n=>n.settlementId===e.settlementId).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z)).slice(0,3);
  const score=(id:MedievalStyle)=>(counts.get(id)??0)*10+near.filter(n=>n.medievalStyle===id).length*100+hash(e.id+id)%7;
  styles.sort((a,b)=>score(a)-score(b));
  const style=e.medievalStyle&&styles.includes(e.medievalStyle as MedievalStyle)?e.medievalStyle:styles[0];
  const item={...e,era:'medieval' as const,medievalStyle:style};assigned.set(e.id,item);chosen.push(item);counts.set(style,(counts.get(style)??0)+1);
 }
 return {...world,elements:world.elements.map(e=>({...e,era:'medieval' as const,medievalStyle:assigned.get(e.id)?.medievalStyle})),plan:world.plan?{...world.plan,lots:world.plan.lots.map(l=>({...l,element:{...l.element,era:'medieval' as const,medievalStyle:assigned.get(l.element.id)?.medievalStyle}}))}:undefined};
}
