import {createSave,parseSave,STORAGE_KEY,type Save,type World} from './world.ts';
import {createMainVillage,parseMainVillage,SAMPLE_STORAGE} from './mainVillageWorld.ts';

export type VillageStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>;

function assertRetainedPayload(value:unknown):void{
 if(!value||typeof value!=='object')return;
 const data=value as Record<string,unknown>;
 const retiredId=(id:unknown)=>typeof id==='string'&&id.startsWith('slime-');
 if(data.realm==='slime'||Object.hasOwn(data,'slimeVersion')||data.inhabitantKind==='slime'||retiredId(data.id)||retiredId(data.activeId))throw Error('Retired independent village payload');
 if(data.world)assertRetainedPayload(data.world);
 if(Array.isArray(data.worlds))for(const world of data.worlds)assertRetainedPayload(world);
}
function retainedRaw(raw:string|null){if(raw!==null)assertRetainedPayload(JSON.parse(raw));return raw;}

/** Load only the retained human village keys; retired independent saves are never inputs. */
export function loadVillageSave(storage?:VillageStorage):Save{
 try{return parseSave(retainedRaw((storage??localStorage).getItem(STORAGE_KEY)))??createSave();}catch{return createSave();}
}
export function loadMainVillageSave(storage?:VillageStorage):World{
 try{return parseMainVillage(retainedRaw((storage??localStorage).getItem(SAMPLE_STORAGE)))??createMainVillage();}catch{return createMainVillage();}
}
function writeRetained(storage:VillageStorage,key:string,value:unknown,retired:string[]){
 // Fast Refresh may leave an unmounted design's state in a newer component.
 // Reject its raw metadata before it can overwrite the retained human key.
 assertRetainedPayload(value);
 // A failed write must leave every old save available. Cleanup is best effort
 // after the retained world is safely written, so cleanup failure cannot hide it.
 storage.setItem(key,JSON.stringify(value));
 for(const oldKey of retired)try{storage.removeItem(oldKey);}catch{}
}
export function persistVillageSave(storage:VillageStorage,save:Save){
 writeRetained(storage,STORAGE_KEY,save,['little-worlds.poc.v4','little-worlds.slime-worlds.v1']);
}
export function persistMainVillageSave(storage:VillageStorage,world:World){
 writeRetained(storage,SAMPLE_STORAGE,{version:1,world},['little-worlds.slime-main-village.v1']);
}
