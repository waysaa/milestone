import {sampleTerrain,type Point} from './terrain.ts';
import type {VillagePath,World} from './world.ts';

export const PATH_SURFACES=['earth','pebble','stone','boardwalk'] as const;
export type PathSurface=typeof PATH_SURFACES[number];
export const PATH_SURFACE_PRIORITY:Record<PathSurface,number>={earth:0,pebble:1,stone:2,boardwalk:3};
export const PATH_SURFACE_NAMES:Record<PathSurface,string>={earth:'夯土小径',pebble:'卵石小路',stone:'散石步道',boardwalk:'原木栈道'};
export function junctionSurface(surfaces:readonly PathSurface[]):PathSurface{return surfaces.reduce((a,b)=>PATH_SURFACE_PRIORITY[b]>PATH_SURFACE_PRIORITY[a]?b:a,'earth');}
/** Existing paths derive a stable material; explicit saved choices always win. */
export function surfaceForSegment(world:Pick<World,'seed'|'settlements'|'era'>,path:Pick<VillagePath,'id'|'kind'|'settlementId'|'surface'>,a:Point,b:Point):PathSurface{
 if(path.surface&&PATH_SURFACES.includes(path.surface))return path.surface;
 const middle={x:(a.x+b.x)/2,z:(a.z+b.z)/2},terrain=sampleTerrain(middle.x,middle.z,world.seed),wet=Math.min(terrain.waterDistance,sampleTerrain(a.x,a.z,world.seed).waterDistance,sampleTerrain(b.x,b.z,world.seed).waterDistance)<1.05;
 if(wet&&(path.id.includes('landing')||path.id.includes('water')||path.id.includes('laundry')))return'boardwalk';
 // Synthesized settlement links have no saved surface. Their era must still
 // follow the paved town streets rather than falling back to primitive mud.
 if(world.era==='medieval')return path.kind==='garden'?'earth':path.id.startsWith('hub-')||path.id.includes('market')||path.id.startsWith('link-')?'stone':'pebble';
 if(terrain.slope>.13||path.id.includes('kiln')||path.id.includes('tools'))return'stone';
 if(path.id.includes('market'))return'pebble';
 if(path.kind==='garden')return'earth';
 // A road's purpose and terrain choose its construction. Random material changes
 // at each parcel used to make one connected village read as unrelated stripes.
 return'earth';
}
export function surfaceForPath(world:Pick<World,'seed'|'settlements'|'era'>,path:VillagePath):PathSurface{
 return junctionSurface(path.points.slice(1).map((p,i)=>surfaceForSegment(world,path,path.points[i],p)));
}
export function validPathSurface(value:unknown):value is PathSurface{return typeof value==='string'&&PATH_SURFACES.includes(value as PathSurface);}
