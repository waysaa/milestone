import {groundLOD} from './terrainTiles.ts';
import {paddedGroundCamera,resampleGround,type GroundCamera,type GroundRaster} from './terrainRaster.ts';
type Request={key:string;seed:number;profile:string|undefined;camera:GroundCamera;prime?:boolean};
type Waiter={resolve:()=>void;reject:(error:Error)=>void};
const rasters=new Map<string,GroundRaster>(),references=new Map<string,Request&{raster:GroundRaster}>(),waiting=new Map<string,Waiter[]>();let worker:Worker|undefined,unavailable=false,active:Request|undefined,queue:Request[]=[];
const keyFor=(seed:number,profile:string|undefined,c:GroundCamera)=>[seed,profile,c.x,c.y,c.scale,c.width,c.height].join(':');
function keep(request:Request,raster:GroundRaster){rasters.delete(request.key);rasters.set(request.key,raster);while(rasters.size>6)rasters.delete(rasters.keys().next().value!);const id=request.seed+':'+request.profile,old=references.get(id),area=(c:GroundCamera)=>c.width*c.height/(c.scale*c.scale);if(!old||area(request.camera)>=area(old.camera)){references.set(id,{...request,raster});while(references.size>3)references.delete(references.keys().next().value!);}}
function pump(){if(active||!queue.length||unavailable)return;active=queue.shift()!;worker!.postMessage(active);}
function requestGround(seed:number,profile:string|undefined,camera:GroundCamera,prime=false){
 const key=keyFor(seed,profile,camera);if(rasters.has(key)||active?.key===key||queue.some(q=>q.key===key)||unavailable||typeof Worker==='undefined')return key;
 try{if(!worker){worker=new Worker(new URL('./terrainRaster.worker.ts',import.meta.url),{type:'module'});worker.onmessage=e=>{const request=active;active=undefined;if(request&&request.key===e.data.key){keep(request,e.data.raster);for(const done of waiting.get(request.key)??[])done.resolve();waiting.delete(request.key);}pump();};worker.onerror=()=>{unavailable=true;active=undefined;queue=[];for(const callbacks of waiting.values())callbacks.forEach(f=>f.reject(Error('Terrain worker unavailable')));waiting.clear();worker?.terminate();};}
 // Keep priming tasks, but a moving camera has just one pending view per world.
 queue=queue.filter(q=>q.prime||q.seed!==seed||q.profile!==profile);queue.push({key,seed,profile,camera,prime});pump();
 }catch{unavailable=true;}return key;
}
export function primeGround(seed:number,profile:string|undefined,camera:GroundCamera):Promise<void>{
 const padding=Math.min(480,Math.max(320,Math.round(camera.width*.25))),c=paddedGroundCamera({...camera,scale:groundLOD(camera.scale)},padding),key=requestGround(seed,profile,c,true);if(rasters.has(key))return Promise.resolve();if(unavailable||typeof Worker==='undefined')return Promise.reject(Error('Terrain worker unavailable'));return new Promise((resolve,reject)=>waiting.set(key,[...(waiting.get(key)??[]),{resolve,reject}]));
}
export function fullGroundReady(seed:number,profile:string|undefined,camera:GroundCamera){const key=keyFor(seed,profile,camera);if(!rasters.has(key))requestGround(seed,profile,camera);return !!rasters.get(key);}
export function groundRaster(seed:number,profile:string|undefined,camera:GroundCamera):GroundRaster|undefined{
 const key=keyFor(seed,profile,camera),cached=rasters.get(key);if(cached)return cached;requestGround(seed,profile,camera);
 const reference=references.get(seed+':'+profile);return reference?resampleGround(reference.raster,reference.camera,camera):undefined;
}
