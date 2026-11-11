import {planePoint,fromPlane} from './pixelProjection.ts';
import {inPlan} from './worldPlan.ts';
import {waterDistance} from './terrain.ts';
import type {World,WorldElement} from './world.ts';

/** Retain the surveyed future village, but begin with only two real inhabitants. */
export function withStartingCamp(planned:World):World{
 const main=planned.settlements[0],person=planned.elements.find(e=>e.kind==='person')!,dog=planned.elements.find(e=>e.kind==='dog')??planned.plan!.lots.find(l=>l.element.kind==='dog')?.element;
 if(!person||!dog)throw Error('初始居民与狗缺少可用素材');
 const center=main.center,offset=planePoint(center.x,0,center.z),left=fromPlane(offset.x-.42,offset.y),right=fromPlane(offset.x+.58,offset.y-.06);
 // Reject a seed rather than starting an inhabitant in water or outside the map.
 if([left,right].some(p=>!inPlan(planned.plan!,p,1.3)||waterDistance(p.x,p.z,planned.seed)<1.6))throw Error('营地中心需要连片的干燥草地');
 const relocate=(source:WorldElement,at:{x:number;z:number}):WorldElement=>{
  const {homeId,parentId,enclosureId,targetId,originSettlementId,...e}=source;
  return {...e,...at,access:{...at},settlementId:main.id,createdAt:planned.createdAt,rotation:0};
 };
 const resident={...relocate(person,left),activity:'rest' as const},companion=relocate(dog,right);
 return {...planned,startingCamp:{residentId:resident.id,dogId:companion.id,center:{...center}},elements:[resident,companion],events:[],paths:[],bridges:[],markets:planned.markets?.map(m=>({...m,establishedAt:null,stalls:[],connectors:[]}))};
}
