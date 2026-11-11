import {stallKindForElement} from './marketCatalog.ts';
import {expansionBuilding} from './expansionCatalog.ts';
import type {World,WorldElement,VillagePath} from './world.ts';
import {planePoint,fromPlane} from './pixelProjection.ts';
import {groundHeight,type Point} from './terrain.ts';
import {activeLinks} from './settlement.ts';
import {marketsFor} from './markets.ts';
import type {VillageLandscape} from './villageLandscape.ts';
export type MapFrame={width:number;height:number;referenceWidth:number;referenceHeight:number;layout?:'watershed'};
export type DistrictRole='homes'|'grain'|'garden'|'orchard'|'fiber'|'pasture'|'civic'|'shore'|'woodland'|'stone';
export type PlannedDistrict={id:string;settlementId:string;role:DistrictRole;center:Point;outline:Point[];angle:number;access:Point};
export type PlannedLot={element:WorldElement;paths:VillagePath[];dependencies:string[];structures?:string[]};
export type WorldPlan={version:1|2;revision?:number;frame:MapFrame;center:{x:number;y:number};districts:PlannedDistrict[];lots:PlannedLot[];roads:VillagePath[];roadDependencies?:Record<string,string[]>;landscape?:VillageLandscape};
export const DEFAULT_MAP_FRAME:MapFrame={width:83.2,height:52,referenceWidth:104,referenceHeight:65};
export const ONE_SCREEN_FRAME:MapFrame={width:30.4,height:19,referenceWidth:38,referenceHeight:23.75};
export const V5_MAP_FRAME:MapFrame={width:45.6,height:28.5,referenceWidth:30.4,referenceHeight:19,layout:'watershed'};
export const EXPANDED_MAP_FRAME:MapFrame={width:57,height:35.625,referenceWidth:45.6,referenceHeight:28.5,layout:'watershed'};
export function overviewFrame(world:World):MapFrame{
 if(world.plan)return world.plan.frame;
 const points=[...world.elements,...marketsFor(world).flatMap(m=>m.stalls),...activeLinks(world).flatMap(l=>l.points)].map(p=>planePoint(p.x,groundHeight(p.x,p.z,world.seed)+.1,p.z));
 if(!points.length)return{...DEFAULT_MAP_FRAME};
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y),span=Math.max(30,(Math.max(...ys)-Math.min(...ys)+7)*900/800,(Math.max(...xs)-Math.min(...xs)+9)/1.6);
 return{width:span*1.6*.8,height:span*.8,referenceWidth:span*1.6,referenceHeight:span};
}
export function inPlan(plan:Pick<WorldPlan,'center'|'frame'>,p:Point,margin=0){const q=planePoint(p.x,0,p.z);return Math.abs(q.x-plan.center.x)<=plan.frame.width/2-margin&&Math.abs(q.y-plan.center.y)<=plan.frame.height/2-margin;}
export type ViewWindow={x:number;y:number;width:number;height:number;scale:number;close:boolean};
/** The browseable landscape is the exact rectangle shown at minimum zoom,
 * including its natural margins and the viewport's extra aspect-ratio space. */
export function overviewSpan(frame:MapFrame,width:number,height:number){return Math.max(frame.height+6,(frame.width+8)/(width/height));}
export function explorationFrame(world:World,width:number,height:number){const frame=overviewFrame(world),span=overviewSpan(frame,width,height);return{width:span*width/height,height:span};}
export function clampPlanView(world:World,x:number,y:number,view?:ViewWindow){
 const p=world.plan;if(!p)return{x,y};
 if(view&&(p.frame.layout==='watershed'||p.frame.width<=40&&p.frame.height<=25)){const area=explorationFrame(world,view.width,view.height),rx=Math.max(0,(area.width-view.width/view.scale)/2),ry=Math.max(0,(area.height-view.height/view.scale)/2);return{x:Math.max(p.center.x-rx,Math.min(p.center.x+rx,x)),y:Math.max(p.center.y-ry,Math.min(p.center.y+ry,y))};}
 // A settlement is a compact place to watch. Dragging adjusts its framing a
 // little; selecting a different settlement deliberately changes the place.
 const center=view?.close?view:p.center,rx=view?(view.close?view.width/view.scale*.075:Math.max(0,(p.frame.width-view.width/view.scale)/2)):p.frame.width/2,ry=view?(view.close?view.height/view.scale*.075:Math.max(0,(p.frame.height-view.height/view.scale)/2)):p.frame.height/2;
 return{x:Math.max(center.x-rx,Math.min(center.x+rx,x)),y:Math.max(center.y-ry,Math.min(center.y+ry,y))};
}
export function roleFor(kind:string):DistrictRole{
 if(stallKindForElement(kind))return'civic';
 const extra=expansionBuilding(kind);if(extra)return extra.role;
 if(kind==='shelter'||kind==='person')return'homes';
 if(['rice','millet','wheat','grainMill','granary','communalGranary','grindingStone','mortar','threshingFloor','earthOven','kitchen'].includes(kind))return'grain';
 if(['vegetables','herbs','gourd','taro','lotus','gardenFence','healingHut'].includes(kind))return'garden';
 if(['orchard','beeTree','fermentingJars','restMat'].includes(kind))return'orchard';
 if(['flax','hemp','loomHut','groundLoom','baskets','reedWorkshop','ropeFrame','dyeWorkshop','clothesline'].includes(kind))return'fiber';
 if(['corral','gate','feeder','trough','haystack','bedding','sheep','pig','chicken','cow','horse','donkey'].includes(kind))return'pasture';
 if(['flume','irrigation','waterSteps','laundry','fishingNet','fishTrap','fishWeir','boatRepair','canoeLanding','cargoCanoe','reeds','willow','duck','goose','crane','logBridge','steppingStones','wetlandWalk','clayPit','smokehouse','smokingRack','saltHearth'].includes(kind))return'shore';
 if(['stoneQuarry','ochreWorkshop','toolHut','toolRack','stones','stoneWall','rockShelter','saltHearth'].includes(kind))return'stone';
 if(['berries','mushrooms','hazel','bamboo','fern','moss','fallenLog','hollowStump','birdNest','woodYard','deer','fox','wolf','rabbit','charcoalPit'].includes(kind))return'woodland';
 return'civic';
}

/** Clip only new blueprint outlines. Existing saved worlds never rerun layout planning. */
export function clipPlanOutline(plan:Pick<WorldPlan,'center'|'frame'>,points:Point[]):Point[]{
 let poly=points.map(p=>planePoint(p.x,0,p.z));
 for(const[axis,edge,side]of[['x',plan.center.x-plan.frame.width/2+.1,1],['x',plan.center.x+plan.frame.width/2-.1,-1],['y',plan.center.y-plan.frame.height/2+.1,1],['y',plan.center.y+plan.frame.height/2-.1,-1]] as const){
  const next:{x:number;y:number}[]=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ai=(a[axis]-edge)*side>=0,bi=(b[axis]-edge)*side>=0;if(ai)next.push(a);if(ai!==bi){const u=(edge-a[axis])/(b[axis]-a[axis]);next.push({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});}}poly=next;
 }return poly.map(p=>fromPlane(p.x,p.y));
}
