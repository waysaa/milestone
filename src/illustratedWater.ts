import {preciseScreenPoint,type ProjectedCamera} from './pixelProjection.ts';
import type{Point}from'./terrain.ts';
/** Bounded, quiet water glints reuse cached wet points instead of resampling
 * hundreds of moving particles against procedural terrain every frame. */
export function paintIllustratedWater(ctx:CanvasRenderingContext2D,camera:ProjectedCamera,seed:number,points:Point[],time:number,reduced:boolean){
 ctx.save();ctx.strokeStyle='#cee0cd';ctx.lineWidth=Math.max(.65,camera.scale*.025);ctx.lineCap='round';let count=0;
 for(let i=0;i<points.length&&count<60;i+=3){const p=preciseScreenPoint(points[i],camera,seed,-.1);if(p.x<0||p.x>camera.width||p.y<0||p.y>camera.height)continue;count++;const phase=reduced?.5:(Math.sin(time*.7+i*1.3)+1)/2,w=camera.scale*(.08+phase*.15);ctx.globalAlpha=.12+phase*.13;ctx.beginPath();ctx.moveTo(p.x-w,p.y);ctx.quadraticCurveTo(p.x,p.y-camera.scale*.025,p.x+w,p.y);ctx.stroke();}
 ctx.restore();
}
