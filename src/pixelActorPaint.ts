import type {Sprite} from './pixelAssets';
import {paintSprite} from './pixelTerrain';
import {uniformActorPlateLayout} from './actorMotion';

type Plate={sprite:Sprite;left:number;top:number;nativeWidth:number;nativeHeight:number};
const plates=new WeakMap<CanvasImageSource,Map<string,Plate>>();

/** Copy a complete authored pose onto a shared pixel grid; never redraw a part. */
export function actorPlate(frame:Sprite,width:number){
 if(frame.smooth){const ratio=width/frame.baseW;return {sprite:frame,left:frame.x-frame.ax,top:frame.y-frame.ay,nativeWidth:frame.w,nativeHeight:frame.h,ratio,drawWidth:width,destination:{x:(frame.x-frame.ax)*ratio,y:(frame.y-frame.ay)*ratio,width:frame.w*ratio,height:frame.h*ratio}};}
 const layout=uniformActorPlateLayout(frame,width),key=[frame.x,frame.y,frame.w,frame.h,frame.ax,frame.ay,frame.baseW,layout.nativeSize].join(':');
 let cache=plates.get(frame.image);if(!cache){cache=new Map();plates.set(frame.image,cache);}
 let plate=cache.get(key);
 if(!plate){
  const image=document.createElement('canvas');image.width=image.height=layout.nativeSize;
  const ctx=image.getContext('2d',{willReadFrequently:true})!;ctx.imageSmoothingEnabled=false;
  const at=layout.sourceDestination;ctx.drawImage(frame.image,frame.x,frame.y,frame.w,frame.h,at.x,at.y,frame.w,frame.h);
  plate={sprite:{image,x:0,y:0,w:layout.nativeSize,h:layout.nativeSize,ax:layout.nativeAnchor.x,ay:layout.nativeAnchor.y,baseW:frame.baseW,baseH:frame.baseH},left:at.x-layout.nativeAnchor.x,top:at.y-layout.nativeAnchor.y,nativeWidth:frame.w,nativeHeight:frame.h};
  cache.set(key,plate);
 }
 return{...plate,ratio:layout.ratio,drawWidth:layout.ratio*frame.baseW,destination:layout.destination};
}

/** The full plate, root, silhouette and cargo all use one uniform scale. */
export function paintActorSprite(ctx:CanvasRenderingContext2D,frame:Sprite,p:{x:number;y:number},width:number,flip=false,filter='none'){
 if(frame.smooth)return paintSprite(ctx,frame,p,width,flip,filter);
 const plate=actorPlate(frame,width),d=plate.destination,x=Math.round(p.x),y=Math.round(p.y);
 ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.filter=filter;
 ctx.drawImage(plate.sprite.image,0,0,plate.sprite.w,plate.sprite.h,d.x,d.y,d.width,d.height);ctx.restore();
 const left=plate.left*plate.ratio,right=(plate.left+plate.nativeWidth)*plate.ratio;
 return{left:x+(flip?-right:left),right:x+(flip?-left:right),top:y+plate.top*plate.ratio,bottom:y+(plate.top+plate.nativeHeight)*plate.ratio};
}
