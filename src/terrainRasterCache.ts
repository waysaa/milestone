import {sampleGround,paddedGroundCamera,type GroundCamera,type GroundRaster} from './terrainRaster.ts';
type Request={seed:number;profile:string|undefined;camera:GroundCamera};
const rasters=new Map<string,GroundRaster>(),pending=new Map<string,Request>(),references=new Map<string,Request&{raster:GroundRaster}>();let worker:Worker|undefined,unavailable=false;
const keyFor=(seed:number,profile:string|undefined,c:GroundCamera)=>[seed,profile,c.x,c.y,c.scale,c.width,c.height].join(':');
function keep(key:string,raster:GroundRaster,request?:Request){rasters.delete(key);rasters.set(key,raster);while(rasters.size>4)rasters.delete(rasters.keys().next().value!);if(request&&!raster.provisional){const id=request.seed+':'+request.profile,old=references.get(id),area=(c:GroundCamera)=>c.width*c.height/(c.scale*c.scale);if(!old||area(request.camera)>area(old.camera)){references.set(id,{...request,raster});while(references.size>3)references.delete(references.keys().next().value!);}}}
export function primeGround(seed:number,profile:string|undefined,camera:GroundCamera){
 const padding=Math.min(400,Math.max(240,Math.round(camera.width*.22))),c=paddedGroundCamera(camera,padding);requestGround(seed,profile,c);
}
function requestGround(seed:number,profile:string|undefined,camera:GroundCamera,key=keyFor(seed,profile,camera)){
 if(rasters.has(key)||pending.has(key)||unavailable||typeof Worker==='undefined')return;
 try{
  if(!worker){worker=new Worker(new URL('./terrainRaster.worker.ts',import.meta.url),{type:'module'});worker.onmessage=e=>{const request=pending.get(e.data.key);pending.delete(e.data.key);keep(e.data.key,e.data.raster,request);};worker.onerror=()=>{unavailable=true;worker?.terminate();pending.clear();};}
  pending.set(key,{seed,profile,camera});worker.postMessage({key,seed,profile,camera});
 }catch{unavailable=true;}
}
export function fullGroundReady(seed:number,profile:string|undefined,camera:GroundCamera){const key=keyFor(seed,profile,camera);if(unavailable&&(!rasters.get(key)||rasters.get(key)!.provisional))keep(key,sampleGround(seed,profile,camera),{seed,profile,camera});else if(!rasters.has(key))requestGround(seed,profile,camera,key);return !!rasters.get(key)&&!rasters.get(key)!.provisional;}
export function groundRaster(seed:number,profile:string|undefined,camera:GroundCamera){
 const key=keyFor(seed,profile,camera),cached=rasters.get(key);if(cached)return cached;requestGround(seed,profile,camera,key);
 // Never display a coarse temporary shoreline. Its later replacement moved
 // whole riverbanks and produced spikes while dragging. Exact masks are primed
 // off-thread; a cold uncovered visit uses the same deterministic sampler.
 const raster=sampleGround(seed,profile,camera);keep(key,raster,{seed,profile,camera});return raster;
}
