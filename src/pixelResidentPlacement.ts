import {groundHeight} from './terrain.ts';
import {pathHeight} from './navigation.ts';
import {dockAt} from './waterfront.ts';
import {preciseScreenPoint,type ProjectedCamera} from './pixelProjection.ts';
import type {ResidentState} from './simulation.ts';
import type {World} from './world.ts';

/** Occlusion and the painted body must use the same real support surface.
 * Keep fractional depth; pixel snapping belongs only to the final image. */
export function pixelResidentPlacement(world:World,state:Pick<ResidentState,'x'|'z'|'y'|'seated'>,camera:ProjectedCamera,simple=true){
 const terrain=groundHeight(state.x,state.z,world.seed),dock=!state.seated?dockAt(world,state):undefined,route=dock?.height??pathHeight(state,world.seed,world.bridges),height=state.y??(simple&&route<=terrain+.07?terrain:route);
 return{height,dock,screen:preciseScreenPoint(state,camera,world.seed,height)};
}
