import {loadLivingWorld,LIVING_STORAGE,SUPERSEDED_LIVING_STORAGE,LEGACY_LIVING_STORAGE,PREVIOUS_LIVING_STORAGE,RETIRED_LIVING_STORAGE} from './livingWorld';
import type {World} from './world';
/** Survey and validate off the UI thread; deletions wait for real readback. */
export function loadLivingWorldAsync(onLoad:(world:World)=>void,onError:(message:string)=>void){
 let entries:[string,string][]=[];const keys=[LIVING_STORAGE,SUPERSEDED_LIVING_STORAGE,LEGACY_LIVING_STORAGE,PREVIOUS_LIVING_STORAGE,RETIRED_LIVING_STORAGE];try{entries=keys.flatMap(key=>{const value=localStorage.getItem(key);return value===null?[]:[[key,value] as [string,string]];});}catch{}
 const worker=new Worker(new URL('./livingWorld.worker.ts',import.meta.url),{type:'module'});
 worker.onmessage=event=>{const {world,writes,removed,error}=event.data;if(error){onError(error);worker.terminate();return;}try{for(const[key,value]of writes){localStorage.setItem(key,value);if(localStorage.getItem(key)!==value)throw Error('Save readback failed');}for(const key of removed)localStorage.removeItem(key);}catch{/* The scene can run; its save indicator reports a failed retry. */}onLoad(world);worker.terminate();};
 worker.onerror=()=>{worker.terminate();try{onLoad(loadLivingWorld());}catch(error){onError(String(error));}};
 worker.postMessage({entries});return()=>worker.terminate();
}

export function freshLivingWorldAsync(previousSeed:number,theme:string,frame:unknown,onLoad:(world:World)=>void,onError:()=>void){const worker=new Worker(new URL('./livingWorld.worker.ts',import.meta.url),{type:'module'});worker.onmessage=event=>{if(event.data.error)onError();else onLoad(event.data.world);worker.terminate();};worker.onerror=()=>{worker.terminate();onError();};worker.postMessage({entries:[],fresh:{previousSeed,theme,frame}});return()=>worker.terminate();}
