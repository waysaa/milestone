import {GroundTiles} from './terrainTiles.ts';
import type {GroundCamera} from './terrainRaster.ts';
const tiles=new GroundTiles();
// Immutable geometry only. No simulation, clock or save is cloned here.
self.onmessage=(event:MessageEvent<{key:string;seed:number;profile?:string;camera:GroundCamera}>)=>{const{key,seed,profile,camera}=event.data,raster=tiles.raster(seed,profile,camera);(self as unknown as{postMessage:(value:unknown,transfer:Transferable[])=>void}).postMessage({key,raster,tiles:tiles.size},[raster.alpha.buffer,raster.color.buffer]);};
