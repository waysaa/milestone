import type {World} from './world.ts';
import {growLivingWorld} from './livingWorld.ts';
import {eraComplete} from './eraProgress.ts';
export type GrowthCount=1|5|10;
export type GrowthBatch={id:string;total:GrowthCount;completed:number;startedAt:number};
export function validGrowthBatch(batch:GrowthBatch|undefined){return batch===undefined||typeof batch.id==='string'&&batch.id.length>0&&[1,5,10].includes(batch.total)&&Number.isInteger(batch.completed)&&batch.completed>=0&&batch.completed<batch.total&&Number.isFinite(batch.startedAt);}
export function beginGrowthBatch(world:World,total:GrowthCount,id:string,at=Date.now()):World{
 if(world.growthBatch||eraComplete(world))return world;
 return{...world,growthBatch:{id,total,completed:0,startedAt:at}};
}
/** Stable event ids and a single saved World make reload replay idempotent. */
export function stepGrowthBatch(world:World,at=Date.now()):World{
 const batch=world.growthBatch;if(!batch)return world;
 if(eraComplete(world))return{...world,growthBatch:undefined};
 const next=growLivingWorld(world,`${batch.id}:${batch.completed}`,at),completed=batch.completed+1;
 return{...next,growthBatch:completed<batch.total&&!eraComplete(next)?{...batch,completed}:undefined};
}
