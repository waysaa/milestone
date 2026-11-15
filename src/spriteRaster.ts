import type {Sprite} from './pixelAssets.ts';
const rasters=new WeakMap<Sprite,Map<number,Sprite>>();

/** Reuse the sprite plate's existing resolution before lighting and shadows.
 * Large authored atlases no longer allocate full-size lit copies each time.
 * Crop, alpha and every authored anchor undergo the same affine transform. */
export function spriteRaster(source:Sprite,width:number):Sprite{
 const ratio=Math.min(1,2**(Math.ceil(Math.log2(Math.max(width/source.baseW,1/64))*2)/2));
 if(ratio===1)return source;
 let levels=rasters.get(source);if(!levels){levels=new Map();rasters.set(source,levels);}
 const cached=levels.get(ratio);if(cached)return cached;
 const image=document.createElement('canvas');image.width=Math.max(1,Math.ceil(source.w*ratio));image.height=Math.max(1,Math.ceil(source.h*ratio));
 const ctx=image.getContext('2d',{willReadFrequently:true})!;ctx.imageSmoothingEnabled=!!source.smooth;ctx.imageSmoothingQuality='high';ctx.drawImage(source.image,source.x,source.y,source.w,source.h,0,0,source.w*ratio,source.h*ratio);
 const x=(v:number|undefined)=>v===undefined?undefined:(v-source.x)*ratio,y=(v:number|undefined)=>v===undefined?undefined:(v-source.y)*ratio;
 const frame:Sprite={...source,image,x:0,y:0,w:source.w*ratio,h:source.h*ratio,baseW:source.baseW*ratio,baseH:source.baseH*ratio,ax:x(source.ax)!,ay:y(source.ay)!,seatX:x(source.seatX),seatY:y(source.seatY),fireX:x(source.fireX),fireY:y(source.fireY),chimneyX:x(source.chimneyX),chimneyY:y(source.chimneyY),entranceX:x(source.entranceX),entranceY:y(source.entranceY),endA:source.endA?{x:x(source.endA.x)!,y:y(source.endA.y)!}:undefined,endB:source.endB?{x:x(source.endB.x)!,y:y(source.endB.y)!}:undefined};
 levels.set(ratio,frame);while(levels.size>8)levels.delete(levels.keys().next().value!);return frame;
}
