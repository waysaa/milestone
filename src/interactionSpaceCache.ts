import {acceptInteractionSpaces,type InteractionSpace} from './interactionSpaces.ts';
import type {World} from './world.ts';
let worker:Worker|undefined,serial=0,failed=false;
const pending=new Map<number,{world:World;resolve:()=>void;timeout:ReturnType<typeof setTimeout>}>(),primed=new WeakMap<object,Promise<void>>();
export const INTERACTION_PRIME_TIMEOUT_MS=10_000;
/** Priming is optional. A failed or stalled worker must never block scene startup;
 * interactionSpace still computes the same valid geometry on demand. */
function failWorker(){
 failed=true;worker?.terminate();worker=undefined;
 for(const source of pending.values()){clearTimeout(source.timeout);source.resolve();}
 pending.clear();
}
/** Geometry only: this worker never receives or advances resident / cargo state. */
export function primeInteractionSpaces(world:World){
 if(!world.plan||typeof Worker==='undefined'||failed)return Promise.resolve();const previous=primed.get(world.plan);if(previous)return previous;
 try{
  if(!worker){
   const current=worker=new Worker(new URL('./interactionSpaces.worker.ts',import.meta.url),{type:'module'});
   current.onmessage=(event:MessageEvent<{job:number;entries:{id:string;space:InteractionSpace}[]}>)=>{
    if(worker!==current||failed)return;
    const source=pending.get(event.data?.job);if(!source)return;
    try{if(!Array.isArray(event.data.entries))throw Error('Invalid interaction-space worker response');acceptInteractionSpaces(source.world,event.data.entries);}
    catch{failWorker();return;}
    clearTimeout(source.timeout);pending.delete(event.data.job);source.resolve();
   };
   current.onerror=()=>{if(worker===current)failWorker();};
   current.onmessageerror=()=>{if(worker===current)failWorker();};
  }
  const job=++serial,ready=new Promise<void>(resolve=>pending.set(job,{world,resolve,timeout:setTimeout(failWorker,INTERACTION_PRIME_TIMEOUT_MS)}));
  primed.set(world.plan,ready);worker.postMessage({job,world});return ready;
 }catch{failWorker();return Promise.resolve();}
}
