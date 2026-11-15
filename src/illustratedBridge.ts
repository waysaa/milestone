import {bridgeLift,type Bridge} from './navigation.ts';
import {preciseScreenPoint,type ProjectedCamera} from './pixelProjection.ts';
import type {Point} from './terrain.ts';

type ScreenPoint={x:number;y:number};
export type IllustratedBridgeView={a:ScreenPoint;b:ScreenPoint;mid:ScreenPoint;back:ScreenPoint[];front:ScreenPoint[];deck:ScreenPoint[];frontSide:ScreenPoint[];backSide:ScreenPoint[];frontRail:ScreenPoint[];backRail:ScreenPoint[];posts:{base:ScreenPoint;top:ScreenPoint}[];bounds:{left:number;top:number;right:number;bottom:number};wooden:boolean};
const STEPS=24;
/** Entire span follows the same saved centerline/ramp as navigation. */
export function illustratedBridgeView(bridge:Bridge,camera:ProjectedCamera,seed:number):IllustratedBridgeView{
 const c=Math.cos(bridge.rotation),s=Math.sin(bridge.rotation),half=(bridge.width??.92)/2;
 const point=(u:number,side=0):Point=>({x:bridge.x+(u-.5)*bridge.length*c+side*s,z:bridge.z-(u-.5)*bridge.length*s+side*c});
 const height=(u:number)=>bridge.entryHeights?bridge.entryHeights[0]*(1-u)+bridge.entryHeights[1]*u+bridgeLift(u,bridge.rise??0):bridge.deckHeight??.30;
 const project=(u:number,side=0,lift=0)=>preciseScreenPoint(point(u,side),camera,seed,height(u)+lift);
 const sideSign=project(.5,half).y>=project(.5,-half).y?1:-1;
 const front=Array.from({length:STEPS+1},(_,i)=>project(i/STEPS,half*sideSign));
 const back=Array.from({length:STEPS+1},(_,i)=>project(i/STEPS,-half*sideSign));
 const arches=Math.max(1,Math.min(4,Math.floor(bridge.length/2.2)));
 const sideFace=(side:number)=>{
  const top=Array.from({length:STEPS+1},(_,i)=>project(i/STEPS,side));
  const bottom=Array.from({length:STEPS+1},(_,i)=>{const u=i/STEPS,f=(u*arches)%1,h=height(u),underside=-.38+Math.max(.14,h+.16)*Math.sin(Math.PI*f);return project(u,side,Math.min(h-.16,underside)-h);});
  return [...top,...bottom.reverse()];
 };
 const rail=(side:number)=>[...Array.from({length:STEPS+1},(_,i)=>project(i/STEPS,side,.30)),...Array.from({length:STEPS+1},(_,i)=>project(1-i/STEPS,side,.02))];
 const frontSide=sideFace(half*sideSign),backSide=sideFace(-half*sideSign),frontRail=rail(half*sideSign),backRail=rail(-half*sideSign);
 const posts=[0,.25,.5,.75,1].flatMap(u=>[-1,1].map(side=>({base:project(u,half*side),top:project(u,half*side,.42)})));
 const all=[...frontSide,...backSide,...frontRail,...backRail,...posts.map(p=>p.top)];
 return {a:project(0),b:project(1),mid:project(.5),front,back,deck:[...back,...[...front].reverse()],frontSide,backSide,frontRail,backRail,posts,bounds:{left:Math.min(...all.map(p=>p.x))-3,top:Math.min(...all.map(p=>p.y))-3,right:Math.max(...all.map(p=>p.x))+3,bottom:Math.max(...all.map(p=>p.y))+3},wooden:bridge.kind==='wetlandWalk'};
}
function trace(ctx:CanvasRenderingContext2D,points:ScreenPoint[]){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}
function fill(ctx:CanvasRenderingContext2D,points:ScreenPoint[],color:string){trace(ctx,points);ctx.fillStyle=color;ctx.fill();}
/** Two real layers retain foot traffic between the back wall/deck and front rail. */
export function paintIllustratedBridge(ctx:CanvasRenderingContext2D,view:IllustratedBridgeView,scale:number,front:boolean){
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=Math.max(.6,scale*.018);
 const stone=view.wooden?'#a58256':'#c9bca1',shadow=view.wooden?'#806344':'#a89b83';
 if(!front){
  fill(ctx,view.backSide,shadow);fill(ctx,view.backRail,stone);fill(ctx,view.deck,view.wooden?'#c2a171':'#e0d3b7');
  ctx.strokeStyle=view.wooden?'#816a4b':'#b6aa90';ctx.globalAlpha=.42;
  for(let i=2;i<view.front.length-1;i+=view.wooden?2:4){ctx.beginPath();ctx.moveTo(view.back[i].x,view.back[i].y);ctx.lineTo(view.front[i].x,view.front[i].y);ctx.stroke();}
  ctx.globalAlpha=1;
 }else{
  fill(ctx,view.frontSide,shadow);fill(ctx,view.frontRail,stone);
  ctx.strokeStyle=view.wooden?'#d7bc8d':'#eee2c6';ctx.lineWidth=Math.max(1,scale*.045);ctx.beginPath();view.frontRail.slice(0,STEPS+1).forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
  // A few visible piers mark structure; no noisy brick pattern or merlons.
 }
 ctx.restore();
}
