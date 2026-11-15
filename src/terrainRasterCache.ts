import {groundLOD} from './terrainTiles.ts';
import {paddedGroundCamera,resampleGround,sampleGround,type GroundCamera,type GroundRaster} from './terrainRaster.ts';
type Request={key:string;seed:number;profile:string|undefined;camera:GroundCamera;prime?:boolean};
type Waiter={resolve:()=>void;reject:(error:Error)=>void};
const rasters=new Map<string,GroundRaster>(),references=new Map<string,Request&{raster:GroundRaster}>(),waiting=new Map<string,Waiter[]>();
let worker:Worker|undefined,unavailable=false,active:Request|undefined,queue:Request[]=[],watchdog:ReturnType<typeof setTimeout>|undefined;
const keyFor=(seed:number,profile:string|undefined,c:GroundCamera)=>[seed,profile,c.x,c.y,c.scale,c.width,c.height].join(':');
function keep(request:Request,raster:GroundRaster){rasters.delete(request.key);rasters.set(request.key,raster);while(rasters.size>6)rasters.delete(rasters.keys().next().value!);const id=request.seed+':'+request.profile,old=references.get(id),area=(c:GroundCamera)=>c.width*c.height/(c.scale*c.scale);if(!old||area(request.camera)>=area(old.camera)){references.set(id,{...request,raster});while(references.size>3)references.delete(references.keys().next().value!);}}
function finish(request:Request,raster:GroundRaster){if(active!==request)return;clearTimeout(watchdog);watchdog=undefined;keep(request,raster);active=undefined;for(const done of waiting.get(request.key)??[])done.resolve();waiting.delete(request.key);pump();}
/** Exact original sampler, one raster row at a time. No worker support or a
 * dead worker therefore never leaves PixelTerrain's raster wait unresolved. */
function fallback(request:Request){
 const c=request.camera,width=Math.ceil(c.width/3),height=Math.ceil(c.height/3),alpha=new Uint8ClampedArray(width*height*4),color=new Uint8ClampedArray(width*height*4);let row=0;
 const step=()=>{if(active!==request)return;try{
  const start=performance.now();do{
   const stripe=sampleGround(request.seed,request.profile,{...c,height:3,y:c.y+(c.height/2-row*3-1.5)/c.scale});
   alpha.set(stripe.alpha,row*width*4);color.set(stripe.color,row*width*4);row++;
  }while(row<height&&performance.now()-start<4);
  if(row<height)setTimeout(step,0);else finish(request,{width,height,alpha,color});
 }catch(error){active=undefined;for(const done of waiting.get(request.key)??[])done.reject(error instanceof Error?error:Error(String(error)));waiting.delete(request.key);pump();}};
 setTimeout(step,0);
}
function failWorker(){if(unavailable)return;unavailable=true;clearTimeout(watchdog);watchdog=undefined;worker?.terminate();worker=undefined;if(active)fallback(active);else pump();}
function pump(){
 if(active||!queue.length)return;active=queue.shift()!;
 if(unavailable||typeof Worker==='undefined'){fallback(active);return;}
 try{watchdog=setTimeout(failWorker,20000);worker!.postMessage(active);}catch{failWorker();}
}
function requestGround(seed:number,profile:string|undefined,camera:GroundCamera,prime=false){
 const key=keyFor(seed,profile,camera);if(rasters.has(key)||active?.key===key||queue.some(q=>q.key===key))return key;
 if(!unavailable&&typeof Worker!=='undefined')try{
  if(!worker){const current=worker=new Worker(new URL('./terrainRaster.worker.ts',import.meta.url),{type:'module'});
   current.onmessage=e=>{if(unavailable||current!==worker)return;const request=active;if(request&&request.key===e.data.key)finish(request,e.data.raster);};current.onerror=failWorker;
  }
 }catch{failWorker();}
 // Keep priming tasks, but a moving camera has just one pending view per world.
 queue=queue.filter(q=>q.prime||q.seed!==seed||q.profile!==profile);queue.push({key,seed,profile,camera,prime});pump();return key;
}
export function primeGround(seed:number,profile:string|undefined,camera:GroundCamera):Promise<void>{
 const padding=Math.min(480,Math.max(320,Math.round(camera.width*.25))),c=paddedGroundCamera({...camera,scale:groundLOD(camera.scale)},padding),key=requestGround(seed,profile,c,true);if(rasters.has(key))return Promise.resolve();return new Promise((resolve,reject)=>waiting.set(key,[...(waiting.get(key)??[]),{resolve,reject}]));
}
export function fullGroundReady(seed:number,profile:string|undefined,camera:GroundCamera){const key=keyFor(seed,profile,camera);if(!rasters.has(key))requestGround(seed,profile,camera);return !!rasters.get(key);}
export function groundRaster(seed:number,profile:string|undefined,camera:GroundCamera):GroundRaster|undefined{
 const key=keyFor(seed,profile,camera),cached=rasters.get(key);if(cached)return cached;requestGround(seed,profile,camera);
 const reference=references.get(seed+':'+profile);return reference?resampleGround(reference.raster,reference.camera,camera):undefined;
}
