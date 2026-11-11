import {bridgeLift} from './navigation';
import type {Sprite} from './pixelAssets';
import {planePoint} from './pixelProjection';

/** The authored bridge and its walkable centerline share the same saved ramp profile. */
function paintBridgeImage(ctx:CanvasRenderingContext2D,frame:Sprite,flip:boolean,rotation:number,ratio:number,mid:{x:number;y:number},rise:number,scale:number,front:boolean){
 const a=frame.endA!,b=frame.endB!,dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),normal={x:-dy/length,y:dx/length},center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},extent=Math.max(frame.w,frame.h)*2;
 // Choose the side toward the viewer after the complete image transform.
 const normalY=Math.sin(rotation)*(flip?-normal.x:normal.x)+Math.cos(rotation)*normal.y,sign=normalY>=0?1:-1;
 const slices=rise>.2?40:1,heightFactor=planePoint(0,1,0).y;
 const intervals=[[-1,0],...Array.from({length:slices},(_,i)=>[i/slices,(i+1)/slices]),[1,2]];
 for(const [u0,u1]of intervals){
  const pad=.0005,p={x:a.x+dx*(u0-pad),y:a.y+dy*(u0-pad)},q={x:a.x+dx*(u1+pad),y:a.y+dy*(u1+pad)},h0=bridgeLift(u0,rise)*heightFactor*scale,h1=bridgeLift(u1,rise)*heightFactor*scale,slope=(h1-h0)/(u1-u0),k=-slope/length;
  const cosine=Math.cos(rotation),sine=Math.sin(rotation),A=(flip?-ratio:ratio)*cosine,B=(flip?-ratio:ratio)*sine,C=-ratio*sine,D=ratio*cosine;
  ctx.save();ctx.translate(mid.x,mid.y);ctx.transform(A,B+k*dx/length,C,D+k*dy/length,0,-h0-slope*(.5-u0));ctx.translate(-center.x,-center.y);
  // Source-space strips bend the complete authored span; piers and rails remain attached.
  ctx.beginPath();ctx.moveTo(p.x-normal.x*extent,p.y-normal.y*extent);ctx.lineTo(q.x-normal.x*extent,q.y-normal.y*extent);ctx.lineTo(q.x+normal.x*extent,q.y+normal.y*extent);ctx.lineTo(p.x+normal.x*extent,p.y+normal.y*extent);ctx.closePath();ctx.clip();
  if(front){const offset=7,nx=normal.x*sign,ny=normal.y*sign;ctx.beginPath();ctx.moveTo(a.x+nx*offset,a.y+ny*offset);ctx.lineTo(b.x+nx*offset,b.y+ny*offset);ctx.lineTo(b.x+nx*extent,b.y+ny*extent);ctx.lineTo(a.x+nx*extent,a.y+ny*extent);ctx.closePath();ctx.clip();}
  ctx.drawImage(frame.image,frame.x,frame.y,frame.w,frame.h,frame.x,frame.y,frame.w,frame.h);ctx.restore();
 }
}

type BridgePlate={image:HTMLCanvasElement;left:number;top:number};
type BridgeCache={entries:Map<string,BridgePlate>;bytes:number};
const plates=new WeakMap<CanvasImageSource,BridgeCache>();
/** Cache the fixed authored span; residents and boats still sort between the two layers. */
export function paintPixelBridge(ctx:CanvasRenderingContext2D,frame:Sprite,flip:boolean,rotation:number,ratio:number,mid:{x:number;y:number},rise:number,scale:number,front:boolean){
 let storage=plates.get(frame.image);if(!storage){storage={entries:new Map(),bytes:0};plates.set(frame.image,storage);}const cache=storage.entries;
 const key=[frame.x,frame.y,frame.w,frame.h,flip,rotation.toFixed(4),ratio.toFixed(4),rise,scale.toFixed(3),front].join(':');let plate=cache.get(key);if(plate){cache.delete(key);cache.set(key,plate);}
 if(!plate){
  const center={x:(frame.endA!.x+frame.endB!.x)/2,y:(frame.endA!.y+frame.endB!.y)/2},co=Math.cos(rotation),si=Math.sin(rotation),corners=[[frame.x,frame.y],[frame.x+frame.w,frame.y],[frame.x,frame.y+frame.h],[frame.x+frame.w,frame.y+frame.h]].map(([x,y])=>{const xx=(x-center.x)*ratio*(flip?-1:1),yy=(y-center.y)*ratio;return{x:co*xx-si*yy,y:si*xx+co*yy};}),left=Math.floor(Math.min(...corners.map(p=>p.x)))-3,top=Math.floor(Math.min(...corners.map(p=>p.y))-rise*scale)-3,right=Math.ceil(Math.max(...corners.map(p=>p.x)))+3,bottom=Math.ceil(Math.max(...corners.map(p=>p.y)))+3,image=document.createElement('canvas');image.width=right-left;image.height=bottom-top;
  const context=image.getContext('2d',{willReadFrequently:true})!;context.imageSmoothingEnabled=false;paintBridgeImage(context,frame,flip,rotation,ratio,{x:-left,y:-top},rise,scale,front);plate={image,left,top};cache.set(key,plate);storage.bytes+=image.width*image.height*4;while(cache.size>256||storage.bytes>64*1024*1024&&cache.size>1){const oldest=cache.keys().next().value!,retired=cache.get(oldest)!;storage.bytes-=retired.image.width*retired.image.height*4;cache.delete(oldest);}
 }
 ctx.drawImage(plate.image,Math.round(mid.x)+plate.left,Math.round(mid.y)+plate.top);
}
