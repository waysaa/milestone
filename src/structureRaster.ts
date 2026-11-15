import type {Sprite} from './pixelAssets';

const cache=new WeakMap<Sprite,Map<number,Sprite>>();
/** Buildings use one world pixel density at every zoom, like the authored
 * people. Keep the complete silhouette and the exact original foot anchor. */
export function structureRaster(source:Sprite,worldWidth:number):Sprite{
 if(source.smooth)return source;
 const base=Math.max(24,Math.round(worldWidth*32));let sizes=cache.get(source);if(!sizes){sizes=new Map();cache.set(source,sizes);}const old=sizes.get(base);if(old)return old;
 const ratio=base/source.baseW,image=document.createElement('canvas');image.width=Math.max(1,Math.ceil(source.w*ratio));image.height=Math.max(1,Math.ceil(source.h*ratio));
 const c=image.getContext('2d',{willReadFrequently:true})!;c.imageSmoothingEnabled=false;c.drawImage(source.image,source.x,source.y,source.w,source.h,0,0,source.w*ratio,source.h*ratio);
 const pixels=c.getImageData(0,0,image.width,image.height);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]<96?0:255;c.putImageData(pixels,0,0);
 const at=(value:number|undefined,origin:number)=>value===undefined?undefined:(value-origin)*ratio;
 const result:Sprite={...source,image,x:0,y:0,w:image.width,h:image.height,baseW:base,baseH:source.baseH*ratio,ax:(source.ax-source.x)*ratio,ay:(source.ay-source.y)*ratio,entranceX:at(source.entranceX,source.x),entranceY:at(source.entranceY,source.y),fireX:at(source.fireX,source.x),fireY:at(source.fireY,source.y),chimneyX:at(source.chimneyX,source.x),chimneyY:at(source.chimneyY,source.y)};
 sizes.set(base,result);return result;
}
