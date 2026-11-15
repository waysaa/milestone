import type {ActorFrame} from './pixelActors';

/** A material treatment of the existing complete authored pose, not a segmented
 * character. Original heads, hands, tools, feet, transparency and anchors survive.
 * The source residents already wear short linen tunics; pale cloth looked like
 * bare skin at town scale. Dyed wool makes that authored garment legible. */
const dyes=[[65,102,130],[94,112,65],[131,78,63],[115,75,110],[61,112,107],[78,95,135],[140,105,59],[103,90,128],[85,113,98],[131,83,76]] as const;
const cache=new WeakMap<CanvasImageSource,Map<string,ActorFrame>>();
export function clothingRows(action:string):readonly[number,number]{
 if(['bend','milk','rest'].includes(action))return[51,58];
 if(['sit','paddle','boatFish'].includes(action))return[48,57];
 if(action==='hang')return[48,56];
 return[46,55];
}
/** Deliberately exclude warm skin, dark outlines/hair and saturated tool wood.
 * Selection remains within the authored garment area for this pose family. */
export function isLinenPixel(r:number,g:number,b:number,y:number,action:string){
 const[lo,hi]=clothingRows(action);
 return y>=lo&&y<=hi&&r>105&&g>85&&b>65&&r-g<30&&g-b<42&&b-r<20;
}
export function dyeClothingPixels(data:Uint8ClampedArray,width:number,height:number,action:string,identity:number){
 const id=((identity%10)+10)%10;
 // Ochre, russet and brown identities already have unambiguous warm cloth.
 // Their cloth overlaps skin chroma, so leave them intact rather than recolor
 // occasional highlights differently from pose to pose.
 if([2,3,4,7].includes(id))return 0;
 const dye=dyes[id];let changed=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];
  if(data[i+3]<220||!isLinenPixel(r,g,b,y,action))continue;
  // Preserve the source's light/shadow modeling. Never alter alpha or silhouette.
  const light=(r*.24+g*.56+b*.2)/195;
  data[i]=Math.min(255,Math.round(dye[0]*light));data[i+1]=Math.min(255,Math.round(dye[1]*light));data[i+2]=Math.min(255,Math.round(dye[2]*light));changed++;
 }
 return changed;
}
export function medievalActorFrame(frame:ActorFrame|undefined,identity:number):ActorFrame|undefined{
 if(!frame||typeof document==='undefined')return frame;
 let entries=cache.get(frame.image);if(!entries){entries=new Map();cache.set(frame.image,entries);}
 const key=[frame.x,frame.y,frame.w,frame.h,frame.ax,frame.ay,frame.action,identity].join(':');
 let result=entries.get(key);
 if(!result){
  const image=document.createElement('canvas');image.width=frame.w;image.height=frame.h;
  const ctx=image.getContext('2d',{willReadFrequently:true})!;ctx.imageSmoothingEnabled=false;
  ctx.drawImage(frame.image,frame.x,frame.y,frame.w,frame.h,0,0,frame.w,frame.h);
  const pixels=ctx.getImageData(0,0,frame.w,frame.h);dyeClothingPixels(pixels.data,frame.w,frame.h,frame.action.replace(/^(carry|hold)-.*/, '$1'),identity);ctx.putImageData(pixels,0,0);
  const local=(p:{x:number;y:number})=>({x:p.x-frame.x,y:p.y-frame.y});
  result={...frame,image,x:0,y:0,ax:frame.ax-frame.x,ay:frame.ay-frame.y,grip:local(frame.grip),seat:local(frame.seat),feetGround:local(frame.feetGround)};
  // At most 96 complete poses per source identity (~1.2 MB), then LRU recycle.
  if(entries.size>=96)entries.delete(entries.keys().next().value!);entries.set(key,result);
 }else{entries.delete(key);entries.set(key,result);}
 return result.flip===frame.flip&&result.direction===frame.direction?result:{...result,flip:frame.flip,direction:frame.direction};
}
