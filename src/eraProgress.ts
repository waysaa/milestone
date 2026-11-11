import type {World} from './world.ts';

export const ERA_ELEMENT_LIMIT=200;
export const ERA_COMPLETE_TITLE='体验完成';
export const ERA_COMPLETE_MESSAGE='请期待后续内容';
/** Residents and the separate seeded scenery never occupy a material slot. */
export const eraElementCount=(world:Pick<World,'elements'>)=>world.elements.filter(e=>e.kind!=='person').length;
export const eraComplete=(world:Pick<World,'elements'>)=>eraElementCount(world)>=ERA_ELEMENT_LIMIT;
export const eraProsperity=(world:Pick<World,'elements'>)=>Math.min(ERA_ELEMENT_LIMIT,eraElementCount(world));
export const eraProgress=(world:Pick<World,'elements'>)=>eraProsperity(world)/ERA_ELEMENT_LIMIT;
