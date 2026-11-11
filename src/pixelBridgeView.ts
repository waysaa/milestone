import {preciseScreenPoint,type ProjectedCamera} from './pixelProjection.ts';
import type {Sprite} from './pixelAssets.ts';
import type {World} from './world.ts';
/** Only the final bitmap origin is pixel-snapped. Shape cannot depend on panning. */
export function pixelBridgeView(b:World['bridges'][number],camera:ProjectedCamera,seed:number,frames:Sprite[]){
 const c=Math.cos(b.rotation),s=Math.sin(b.rotation),left={x:b.x-c*b.length/2,z:b.z+s*b.length/2},right={x:b.x+c*b.length/2,z:b.z-s*b.length/2},a=preciseScreenPoint(left,camera,seed,b.entryHeights?.[0]??b.deckHeight??.3),bb=preciseScreenPoint(right,camera,seed,b.entryHeights?.[1]??b.deckHeight??.3),from=a.x<=bb.x?a:bb,to=a.x<=bb.x?bb:a,targetAngle=Math.atan2(to.y-from.y,to.x-from.x),targetLength=Math.hypot(to.x-from.x,to.y-from.y),row=b.kind==='steppingStones'?1:b.kind==='wetlandWalk'?2:0;
 const choices=frames.slice(row*4,row*4+4).flatMap(frame=>{const ea=frame.endA!,eb=frame.endB!,r=Math.atan2(eb.y-ea.y,eb.x-ea.x);return[{frame,flip:false,angle:r},{frame,flip:true,angle:-r}];}),chosen=choices.reduce((best,next)=>Math.abs(next.angle-targetAngle)<Math.abs(best.angle-targetAngle)?next:best),frame=chosen.frame,ea=frame.endA!,eb=frame.endB!,ratio=targetLength/Math.hypot(eb.x-ea.x,eb.y-ea.y),mid={x:(from.x+to.x)/2,y:(from.y+to.y)/2};
 return{a,bb,chosen,frame,ratio,mid,rotation:targetAngle-chosen.angle};
}
