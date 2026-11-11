import {sampleGround,type GroundCamera,type GroundRaster} from './terrainRaster.ts';
/** Canonical world-space masks. All LODs share these samples, so the shoreline
 * never changes geometry when the camera changes scale. Only workers own this cache. */
export const GROUND_TILE_UNITS=8,GROUND_SAMPLES_PER_UNIT=16;
export const GROUND_LODS=[16,32,64,128] as const;
export function groundLOD(scale:number){return [...GROUND_LODS].reverse().find(n=>n<=scale)??16;}
export function groundTileKey(seed:number,profile:string|undefined,x:number,y:number){return`${seed}:${profile}:${x}:${y}`;}
export class GroundTiles{
 private tiles=new Map<string,GroundRaster>();
 get size(){return this.tiles.size;}
 private tile(seed:number,profile:string|undefined,x:number,y:number){const key=groundTileKey(seed,profile,x,y);let tile=this.tiles.get(key);if(!tile){tile=sampleGround(seed,profile,{x:(x+.5)*8,y:(y+.5)*8,scale:GROUND_SAMPLES_PER_UNIT,width:128,height:128},1);this.tiles.set(key,tile);while(this.tiles.size>384)this.tiles.delete(this.tiles.keys().next().value!);}return tile;}
 raster(seed:number,profile:string|undefined,camera:GroundCamera):GroundRaster{
  const width=Math.ceil(camera.width/3),height=Math.ceil(camera.height/3),alpha=new Uint8ClampedArray(width*height*4),color=new Uint8ClampedArray(width*height*4),a=new Uint32Array(alpha.buffer),c=new Uint32Array(color.buffer);
  const xmin=camera.x-camera.width/camera.scale/2,xmax=camera.x+camera.width/camera.scale/2,ymin=camera.y-camera.height/camera.scale/2,ymax=camera.y+camera.height/camera.scale/2,local=new Map<string,{a:Uint32Array;c:Uint32Array}>();
  for(let x=Math.floor(xmin/8);x<=Math.floor(xmax/8);x++)for(let y=Math.floor(ymin/8);y<=Math.floor(ymax/8);y++){const t=this.tile(seed,profile,x,y);local.set(x+':'+y,{a:new Uint32Array(t.alpha.buffer),c:new Uint32Array(t.color.buffer)});}
  for(let y=0;y<height;y++){const wy=camera.y-(y*3+1.5-camera.height/2)/camera.scale,ty=Math.floor(wy/8),iy=Math.max(0,Math.min(127,Math.floor(((ty+1)*8-wy)*16)));for(let x=0;x<width;x++){const wx=camera.x+(x*3+1.5-camera.width/2)/camera.scale,tx=Math.floor(wx/8),ix=Math.max(0,Math.min(127,Math.floor((wx-tx*8)*16))),tile=local.get(tx+':'+ty)!,i=y*width+x,j=iy*128+ix;a[i]=tile.a[j];c[i]=tile.c[j];}}
  return{width,height,alpha,color};
 }
}
