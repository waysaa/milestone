import type {TownSnapshot} from './townCore';
import type {World} from './world';
const previewPort=new URLSearchParams(location.search).get('town_port');
let token='',base=previewPort&&/^\d{4,5}$/.test(previewPort)?'http://127.0.0.1:'+previewPort:['5173','5174'].includes(location.port)?'http://127.0.0.1:41831':'';
export type TownConnection={codex:boolean;pending:number;issue:string};
export type TownResponse={snapshot?:TownSnapshot;revision:number;needsImport:boolean;clearedAt:number;connection:TownConnection};
export async function connectTown(){const response=await fetch(base+'/api/session',{signal:AbortSignal.timeout(2500)});if(!response.ok)throw Error('小镇连接尚未启动');token=(await response.json()).token;return readTown();}
async function request<T>(path:string,input?:unknown):Promise<T>{
 const response=await fetch(base+path,{method:input===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(input===undefined?{}:{'Content-Type':'application/json'})},body:input===undefined?undefined:JSON.stringify(input),signal:AbortSignal.timeout(path==='/api/era/advance'?65000:15000),keepalive:path==='/api/checkpoint'}),result=await response.json();
 if(!response.ok)throw Error(result.error??'小镇暂时没有回应');return result;
}
export const readTown=(since?:number)=>request<TownResponse>('/api/state'+(since===undefined?'':'?since='+since));
export const importTown=(world:World)=>request<{snapshot:TownSnapshot}>('/api/import',{world});
export const checkpointTown=(world:World,epoch:string)=>request<{ok:boolean}>('/api/checkpoint',{epoch,environment:world.environment});
export const restartTown=(world:World,epoch:string)=>request<{snapshot:TownSnapshot}>('/api/reset',{world,epoch});

/** The server creates the next era; clients cannot inject a grown world. */
export const advanceTownEra=(epoch:string)=>request<{snapshot:TownSnapshot}>('/api/era/advance',{epoch});
