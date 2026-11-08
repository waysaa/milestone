import {hash} from './random.ts';
import type {World,WorldElement} from './world.ts';

export const COMMUNAL_STYLES=9;
export function communalStyle(e:WorldElement){return Number.isInteger(e.homeStyle)&&e.homeStyle!>=0&&e.homeStyle!<COMMUNAL_STYLES?e.homeStyle!:hash(e.id)%COMMUNAL_STYLES;}
/** Add appearance only. Residents, capacity, footprints and planned parcels stay put. */
export function diversifyHomes<T extends World>(world:T):T{
 const homes=world.elements.filter(e=>e.kind==='shelter'&&e.variant%6===4),chosen:WorldElement[]=[],updates=new Map<string,WorldElement>(),counts=Array(COMMUNAL_STYLES).fill(0);
 for(const e of homes){
  if(Number.isInteger(e.homeStyle)&&e.homeStyle!>=0&&e.homeStyle!<COMMUNAL_STYLES){chosen.push(e);counts[e.homeStyle!%COMMUNAL_STYLES]++;continue;}
  const start=hash(e.id+':home')%COMMUNAL_STYLES,near=[...chosen].sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z)).slice(0,3);
  const styles=Array.from({length:COMMUNAL_STYLES},(_,i)=>(start+i)%COMMUNAL_STYLES);
  styles.sort((a,b)=>(counts[a]+near.filter(h=>h.homeStyle===a).length*5)-(counts[b]+near.filter(h=>h.homeStyle===b).length*5));
  const next={...e,homeStyle:styles[0]};chosen.push(next);counts[next.homeStyle]++;updates.set(e.id,next);
 }
 return updates.size?{...world,elements:world.elements.map(e=>updates.get(e.id)??e)}:world;
}
