import {activeLinks} from './settlement.ts';
import {groundHeight,type Point} from './terrain.ts';
import {distanceToSegment} from './navigation.ts';
import type {World} from './world.ts';
export type DockSurface={id:string;land:Point;water:Point;center:Point;height:number;elementId?:string};
export function dockSurfaces(world:World):DockSurface[]{
 const elements=world.elements.filter(e=>e.kind==='canoeLanding'&&e.infrastructure).map(e=>{const i=e.infrastructure!;return{id:e.id,elementId:e.id,land:i.endA,water:i.endB,center:{x:(i.endA.x+i.endB.x)/2,z:(i.endA.z+i.endB.z)/2},height:i.deckHeight};});
 const links=activeLinks(world).flatMap(l=>l.mode==='water'?[l.dockA!,l.dockB!]:[]).filter(d=>!elements.some(e=>Math.hypot(e.land.x-d.land.x,e.land.z-d.land.z)<1));
 return[...elements,...links.map(d=>({id:d.id,land:d.land,water:d.water,center:{x:(d.land.x+d.water.x)/2,z:(d.land.z+d.water.z)/2},height:Math.max(.22,groundHeight(d.land.x,d.land.z,world.seed)+.035)}))];
}
export function dockAt(world:World,point:Point){return dockSurfaces(world).filter(d=>distanceToSegment(point,d.land,d.water)<.68).sort((a,b)=>distanceToSegment(point,a.land,a.water)-distanceToSegment(point,b.land,b.water))[0];}
export function boardingHeight(deckHeight:number,u:number,boarding:boolean){
 const t=Math.max(0,Math.min(1,u)),step=boarding?Math.max(0,Math.min(1,(t-.68)/.32)):Math.max(0,Math.min(1,t/.32));
 return boarding?deckHeight*(1-step)-.065*step:-.065*(1-step)+deckHeight*step;
}
