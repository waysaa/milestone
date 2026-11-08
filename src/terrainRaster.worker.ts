import {sampleGround,type GroundCamera} from './terrainRaster.ts';
// Only the immutable height/water sampler runs here. No world, clock or save is copied.
self.onmessage=(event:MessageEvent<{key:string;seed:number;profile?:string;camera:GroundCamera}>)=>{
 const{key,seed,profile,camera}=event.data,raster=sampleGround(seed,profile,camera);
 (self as unknown as {postMessage:(value:unknown,transfer:Transferable[])=>void}).postMessage({key,raster},[raster.alpha.buffer,raster.color.buffer]);
};
