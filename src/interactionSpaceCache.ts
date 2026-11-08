import {acceptInteractionSpaces,type InteractionSpace} from './interactionSpaces.ts';
import type {World} from './world.ts';
let worker:Worker|undefined,serial=0,failed=false;const pending=new Map<number,{world:World;resolve:()=>void}>(),primed=new WeakMap<object,Promise<void>>();
/** Geometry only: this worker never receives or advances resident / cargo state. */
export function primeInteractionSpaces(world:World){
 if(!world.plan||typeof Worker==='undefined'||failed)return Promise.resolve();const previous=primed.get(world.plan);if(previous)return previous;
 try{
  if(!worker){worker=new Worker(new URL('./interactionSpaces.worker.ts',import.meta.url),{type:'module'});worker.onmessage=(event:MessageEvent<{job:number;entries:{id:string;space:InteractionSpace}[]}>)=>{const source=pending.get(event.data.job);if(source){acceptInteractionSpaces(source.world,event.data.entries);source.resolve();}pending.delete(event.data.job);};worker.onerror=()=>{failed=true;worker?.terminate();for(const source of pending.values())source.resolve();pending.clear();};}
  const job=++serial,ready=new Promise<void>(resolve=>pending.set(job,{world,resolve}));primed.set(world.plan,ready);worker.postMessage({job,world});return ready;
 }catch{failed=true;for(const source of pending.values())source.resolve();pending.clear();return Promise.resolve();}
}
