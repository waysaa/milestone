import {elementBoundary,type WorldElement} from './world.ts';
import {groundHeight} from './terrain.ts';
import {preciseScreenPoint,type ProjectedCamera} from './pixelProjection.ts';
type Screen={x:number;y:number};
export type IllustratedFenceSegment={a:Screen;b:Screen;topA:Screen;topB:Screen;capA:Screen;capB:Screen;depth:number;stone:boolean;gate:boolean;bounds:{left:number;right:number;top:number;bottom:number}};
/** Visible edges follow the exact saved enclosure, never a generic square. */
export function illustratedFenceSegments(e:WorldElement,camera:ProjectedCamera,seed:number):IllustratedFenceSegment[]{
 const poly=elementBoundary(e),stone=e.kind==='stoneWall',height=stone?.55:e.kind==='gardenFence'?.35:.46,out:IllustratedFenceSegment[]=[];
 let gateEdge=-1,best=Infinity;
 if(e.kind==='corral')poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],dx=b.x-a.x,dz=b.z-a.z,u=Math.max(0,Math.min(1,((e.access.x-a.x)*dx+(e.access.z-a.z)*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(e.access.x-a.x-u*dx,e.access.z-a.z-u*dz);if(d<best){best=d;gateEdge=i;}});
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],length=Math.hypot(b.x-a.x,b.z-a.z);if(length<.001)continue;
  const n=Math.max(1,Math.ceil(length/.85)),nx=-(b.z-a.z)/length*.075,nz=(b.x-a.x)/length*.075;
  for(let j=0;j<n;j++){
   const p={x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n},q={x:a.x+(b.x-a.x)*(j+1)/n,z:a.z+(b.z-a.z)*(j+1)/n};
   const pa=preciseScreenPoint(p,camera,seed),pb=preciseScreenPoint(q,camera,seed),topA=preciseScreenPoint(p,camera,seed,groundHeight(p.x,p.z,seed)+height),topB=preciseScreenPoint(q,camera,seed,groundHeight(q.x,q.z,seed)+height),capA=preciseScreenPoint({x:p.x+nx,z:p.z+nz},camera,seed,groundHeight(p.x,p.z,seed)+height),capB=preciseScreenPoint({x:q.x+nx,z:q.z+nz},camera,seed,groundHeight(q.x,q.z,seed)+height);
   const points=[pa,pb,topA,topB,capA,capB];out.push({a:pa,b:pb,topA,topB,capA,capB,depth:(pa.y+pb.y)/2,stone,gate:i===gateEdge&&j===Math.floor(n/2),bounds:{left:Math.min(...points.map(p=>p.x))-4,right:Math.max(...points.map(p=>p.x))+4,top:Math.min(...points.map(p=>p.y))-4,bottom:Math.max(...points.map(p=>p.y))+4}});
  }
 }
 return out;
}
const lerp=(a:Screen,b:Screen,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function line(ctx:CanvasRenderingContext2D,a:Screen,b:Screen){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
export function paintIllustratedFence(ctx:CanvasRenderingContext2D,s:IllustratedFenceSegment,scale:number){
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.lineJoin='round';ctx.lineCap='round';
 if(s.stone){
  ctx.fillStyle=s.b.y>=s.a.y?'#b3a78e':'#c3b89d';ctx.beginPath();ctx.moveTo(s.a.x,s.a.y);ctx.lineTo(s.b.x,s.b.y);ctx.lineTo(s.topB.x,s.topB.y);ctx.lineTo(s.topA.x,s.topA.y);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e0d5b9';ctx.beginPath();ctx.moveTo(s.topA.x,s.topA.y);ctx.lineTo(s.topB.x,s.topB.y);ctx.lineTo(s.capB.x,s.capB.y);ctx.lineTo(s.capA.x,s.capA.y);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#998f79';ctx.lineWidth=Math.max(.65,scale*.012);ctx.globalAlpha=.35;line(ctx,lerp(s.a,s.topA,.45),lerp(s.b,s.topB,.45));
 }else{
  ctx.strokeStyle='#836b4a';ctx.lineWidth=Math.max(1.2,scale*.065);line(ctx,s.a,s.topA);line(ctx,s.b,s.topB);
  ctx.strokeStyle='#b3966b';ctx.lineWidth=Math.max(1,scale*.052);for(const t of[.35,.78])line(ctx,lerp(s.a,s.topA,t),lerp(s.b,s.topB,t));
  if(s.gate){ctx.strokeStyle='#977b55';ctx.lineWidth=Math.max(.8,scale*.035);line(ctx,lerp(s.a,s.topA,.35),lerp(s.b,s.topB,.78));}
 }
 ctx.restore();
}
