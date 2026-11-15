import {medievalStructure} from './medievalArt.ts';
import {landmarkFor} from './landmarks.ts';
import {communalStyle} from './homeAppearance.ts';
import {EXPANSION_ART_KINDS} from './expansionArt.ts';
import {definition,type ElementKind} from './catalog.ts';
import type {WorldElement} from './world.ts';
import {STRUCTURE_FRAMES,LIVING_FACILITIES,LIVING_OBJECTS,shelterSpriteIndex} from './pixelStructures.ts';
import {INTERACTION_ART} from './interactionArt.ts';
export const LIFE_PROP_FRAMES:Partial<Record<ElementKind,number>>={trough:0,feeder:1,waterSteps:2,earthOven:3,irrigation:4,flume:5,fishingNet:6,boatRepair:7,mortar:8,toolRack:9,scrapingBeam:10,groundLoom:11,fishWeir:12,bedding:13,hollowStump:14,birdNest:15,rockShelter:16,stones:17};
export function structureArt(e:WorldElement){const medieval=medievalStructure(e);if(medieval)return medieval;const art=authoredStructure(e);return art?{...art,width:art.width*buildingScale(e)}:undefined;}
/** Display and contact registration must always use the same physical scale. */
export function buildingScale(e:WorldElement){return !e.landmark&&['home','building'].includes(definition(e.kind).group)?.84:1;}
function authoredStructure(e:WorldElement):{atlas:keyof typeof INTERACTION_ART;index:number;width:number;flip?:boolean}|undefined{
 const landmark=landmarkFor(e);if(landmark)return{atlas:landmark.atlas,index:landmark.index,width:landmark.width};
 const extra=EXPANSION_ART_KINDS.indexOf(e.kind as typeof EXPANSION_ART_KINDS[number]);if(extra>=0)return{atlas:'expansionStructures',index:extra,width:3.2};
 if(e.kind==='shelter'&&e.variant%6===4)return{atlas:'communalHomes',index:communalStyle(e),width:4.05};
 if(e.kind==='shelter')return{atlas:'livingShelters',index:shelterSpriteIndex(e.variant,e.model),width:e.variant%6===4?4.05:3.2};
 if(e.kind==='grainMill')return{atlas:'compactMill',index:0,width:3.35};
 const facility=(LIVING_FACILITIES as Partial<Record<string,number>>)[e.kind];if(facility!==undefined)return{atlas:'livingFacilities',index:facility+e.model*8,width:e.kind==='meetingHouse'?3.5:2.8};
 const object=(LIVING_OBJECTS as Partial<Record<string,number>>)[e.kind];if(object!==undefined&&!['cargoCanoe','canoeLanding','logBridge','steppingStones','wetlandWalk'].includes(e.kind))return{atlas:'livingObjects',index:object,width:definition(e.kind).radius*1.8+.35};
 if(e.kind==='fire')return{atlas:'facilities',index:28,width:1.65};
 const original=(STRUCTURE_FRAMES as Partial<Record<string,number>>)[e.kind];if(original!==undefined)return{atlas:'facilities',index:original,width:definition(e.kind).group==='building'?3.25:e.kind==='laundry'?2:1.8};
 const prop=LIFE_PROP_FRAMES[e.kind];if(prop!==undefined)return{atlas:'props-life',index:prop,width:e.kind==='rockShelter'?2.8:1.6,flip:e.model===1};
}
