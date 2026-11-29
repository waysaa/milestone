import {random} from './random.ts';
import type {Point} from './terrain.ts';
export type FieldShape='cove'|'contour'|'garden'|'paddy'|'ribbon'|'mixed';
export const FIELD_SHAPES:FieldShape[]=['cove','contour','garden','paddy','ribbon','mixed'];
export function pointInside(p:Point,poly:Point[]){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;}return inside;}
export function edgeDistance(p:Point,a:Point,b:Point){const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);}
export function polygonDistance(p:Point,poly:Point[]){return pointInside(p,poly)?0:Math.min(...poly.map((a,i)=>edgeDistance(p,a,poly[(i+1)%poly.length])));}
export function transformPolygon(poly:Point[],at:Point,rotation:number){const c=Math.cos(rotation),s=Math.sin(rotation);return poly.map(p=>({x:at.x+p.x*c+p.z*s,z:at.z-p.x*s+p.z*c}));}
export function polygonArea(poly:Point[]){return Math.abs(poly.reduce((n,p,i)=>{const q=poly[(i+1)%poly.length];return n+p.x*q.z-q.x*p.z;},0))/2;}
const polygonBounds=new WeakMap<Point[],{minX:number;maxX:number;minZ:number;maxZ:number}>();
function bounds(p:Point[]){let box=polygonBounds.get(p);if(!box){box={minX:Math.min(...p.map(v=>v.x)),maxX:Math.max(...p.map(v=>v.x)),minZ:Math.min(...p.map(v=>v.z)),maxZ:Math.max(...p.map(v=>v.z))};polygonBounds.set(p,box);}return box;}
const cross=(u:Point,v:Point,w:Point)=>(v.x-u.x)*(w.z-u.z)-(v.z-u.z)*(w.x-u.x);
function withinEdgeMargin(p:Point,poly:Point[],margin:number){
 if(pointInside(p,poly))return true;
 const limit=margin*margin;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j],dx=b.x-a.x,dz=b.z-a.z,px=p.x-a.x,pz=p.z-a.z;
  const t=Math.max(0,Math.min(1,(px*dx+pz*dz)/(dx*dx+dz*dz||1)));
  const x=px-dx*t,z=pz-dz*t;
  if(x*x+z*z<limit)return true;
 }
 return false;
}
export function polygonsOverlap(a:Point[],b:Point[],margin=.15){
 const aa=bounds(a),bb=bounds(b);
 if(aa.maxX+margin<bb.minX||bb.maxX+margin<aa.minX||aa.maxZ+margin<bb.minZ||bb.maxZ+margin<aa.minZ)return false;
 if(margin>0&&(a.some(p=>withinEdgeMargin(p,b,margin))||b.some(p=>withinEdgeMargin(p,a,margin))))return true;
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];
  if(cross(p,q,r)*cross(p,q,s)<0&&cross(r,s,p)*cross(r,s,q)<0)return true;
 }
 return false;
}
export function outline(shape:FieldShape,seed:number,radius:number):Point[]{
 const r=random(seed+871),phase=r()*6.28;
 if(shape==='paddy'){const base=[[-1,-.45],[-.7,-.85],[.25,-.88],[.85,-.4],[.75,.15],[1,.57],[.35,.8],[-.55,.7],[-.9,.2]];return base.map(([x,z])=>({x:x*radius*(.95+r()*.1),z:z*radius*(.95+r()*.1)}));}
 if(shape==='ribbon'){const out:Point[]=[];for(const side of[-1,1])for(let i=0;i<9;i++){const t=(side>0?i:8-i)/8,x=(t-.5)*2.25,mid=.3*Math.sin(t*3.3+phase),width=.27+.16*Math.sin(t*Math.PI);out.push({x:x*radius,z:(mid+side*width)*radius});}return out;}
 // Different topologies: bent ribbons, lobed gardens, shoreline crescents and clipped paddies.
 return Array.from({length:18},(_,i)=>{const a=i/18*Math.PI*2,c=Math.cos(a),s=Math.sin(a);let x=c,z=s;
  if(shape==='cove'){x=c*.82+.27*Math.cos(a*2);z=s*(.88+.12*c);}
  if(shape==='contour'){x=c*1.07;z=s*.43+.45*c*c;}
  if(shape==='garden'){const l=1+.24*Math.cos(a*3+phase);x=c*l*.82;z=s*l*.83;}
  if(shape==='mixed'){const l=1+.21*Math.cos(a*2+phase)+.1*Math.sin(a*3);x=c*l*.8;z=s*l*.8;}
  const n=.96+r()*.08;return{x:x*radius*n,z:z*radius*n};
 });
}
export function circleOutline(radius:number,segments=12){return Array.from({length:segments},(_,i)=>({x:Math.cos(i/segments*Math.PI*2)*radius,z:Math.sin(i/segments*Math.PI*2)*radius}));}
