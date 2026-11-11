import {elementName,elementRadius,type World,type WorldElement} from './world.ts';
import type {VillageRuntime} from './villageRuntime.ts';
import type {SceneryItem} from './woodland.ts';
import {sceneryName} from './sceneInfo.ts';

export type SceneLocator={elementId:string;revision:number;reveal?:boolean};
export type SceneTarget=WorldElement|SceneryItem;
export const markerName=(element:SceneTarget)=>'kind'in element?elementName(element):sceneryName(element);
export const markerRadius=(element:SceneTarget)=>'kind'in element?elementRadius(element):(element.botany==='flower'?.35:.8)*element.scale;

/** A history row identifies its own element, including a member of grouped growth. */
export function markedElement(world:World,recent:string|null,locator?:SceneLocator){
 const id=locator?.elementId??world.events.find(event=>event.id===recent)?.elementId;
 return world.elements.find(element=>element.id===id)??world.scenery?.find(element=>element.id===id);
}

/** Moving inhabitants and transport keep their marker at their live position. */
export function markerPosition(element:SceneTarget,runtime:Pick<VillageRuntime,'simulation'|'animals'>):{x:number;z:number;y?:number}{
 return ('kind'in element&&element.kind==='person'?runtime.simulation.actors.get(element.id):runtime.animals.get(element.id)??runtime.simulation.boats.get(element.id))??element;
}
