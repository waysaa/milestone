import {sampleGround} from './terrainRaster.ts';
import {PixelTerrain} from './pixelTerrain.ts';
import {acceptInteractionSpaces,type InteractionSpace} from './interactionSpaces.ts';
import {GroundTiles} from './terrainTiles.ts';
import type {PixelAssets} from './pixelAssets.ts';
import type {ProjectedCamera} from './pixelProjection.ts';
import type {World} from './world.ts';
const tiles=new GroundTiles();
let painter:PixelTerrain,world:World;
const post=(value:unknown,transfer:Transferable[]=[])=>self.postMessage(value,{transfer});
self.onmessage=(event:MessageEvent<{assets?:PixelAssets;id:number;world:World;camera:ProjectedCamera;season:number;spaces:{id:string;space:InteractionSpace}[]}>)=>{
 try{
  const data=event.data;
  if(data.assets){for(const atlas of Object.values(data.assets)){const pixels=(atlas as unknown as{pixels:ImageData}).pixels,canvas=new OffscreenCanvas(pixels.width,pixels.height);canvas.getContext('2d',{willReadFrequently:true})!.putImageData(pixels,0,0);atlas.image=canvas;for(const frame of atlas.frames)frame.image=canvas;}painter=new PixelTerrain(data.assets,camera=>world.era==='medieval'?sampleGround(world.seed,world.profile,camera,6):tiles.raster(world.seed,world.profile,camera));post({ready:true});return;}
  world=data.world;acceptInteractionSpaces(world,data.spaces);const start=performance.now(),canvas=painter.compose(world,data.camera,data.season) as unknown as OffscreenCanvas,pixels=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height);
  post({id:data.id,result:{pixels,stats:painter.stats,cpuMs:performance.now()-start}},[pixels.data.buffer]);
 }catch(error){post({id:event.data.id,error:String(error)});}
};
