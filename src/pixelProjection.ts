import {groundHeight,type Point} from './terrain.ts';
// The same world yaw and orthographic viewing basis as the retained Three.js camera.
const yaw=-.16,cy=Math.cos(yaw),sy=Math.sin(yaw),length=Math.hypot(55,80),distance=Math.hypot(length,66);
export function planePoint(x:number,y:number,z:number){const xx=x*cy+z*sy,zz=-x*sy+z*cy;return{x:(80*xx-55*zz)/length,y:y*length/distance-(55*xx+80*zz)*66/(length*distance)};}
export function groundPlane(point:Point,seed:number){return planePoint(point.x,groundHeight(point.x,point.z,seed)+.1,point.z);}
export function fromPlane(x:number,y:number,height=0):Point{const x0=80/length,x1=-55/length,y0=-55*66/(length*distance),y1=-80*66/(length*distance),yy=y-height*length/distance,det=x0*y1-x1*y0,xx=(x*y1-x1*yy)/det,zz=(x0*yy-x*y0)/det;return{x:xx*cy-zz*sy,z:xx*sy+zz*cy};}
export function shiftedWorld(dx:number,dy:number,scale:number):Point{const a=fromPlane(0,0),b=fromPlane(-dx/scale,dy/scale);return{x:b.x-a.x,z:b.z-a.z};}

export type ProjectedCamera={x:number;y:number;scale:number;width:number;height:number};
export function preciseScreenPoint(point:Point,camera:ProjectedCamera,seed:number,height?:number){const p=height===undefined?groundPlane(point,seed):planePoint(point.x,height+.1,point.z);return{x:camera.width/2+(p.x-camera.x)*camera.scale,y:camera.height/2-(p.y-camera.y)*camera.scale};}
export function screenPoint(point:Point,camera:ProjectedCamera,seed:number,height?:number){const p=preciseScreenPoint(point,camera,seed,height);return{x:Math.round(p.x),y:Math.round(p.y)};}
