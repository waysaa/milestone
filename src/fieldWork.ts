import {isField} from './catalog.ts';
import {elementBoundary,type WorldElement} from './world.ts';
import {edgeDistance,pointInside,transformPolygon} from './footprints.ts';
import {samplePolyline} from './navigation.ts';
import {random} from './random.ts';
import type {Point} from './terrain.ts';

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const layouts=new WeakMap<WorldElement,{sites:Point[];lanes:Point[];crops:Point[]}>();
/** A small walked furrow belongs to each actual cultivated parcel, not its maximum
 * future reservation. Workers and crops consume this exact same geometry.
 */
export function fieldLayout(e:WorldElement){
 const cached=layouts.get(e);if(cached)return cached;
 const poly=e.boundary,xs=poly.map(p=>p.x),zs=poly.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),candidates:Point[]=[];
 for(let x=minX+.12;x<maxX;x+=.24)for(let z=minZ+.12;z<maxZ;z+=.24){const p={x,z};if(pointInside(p,poly)&&poly.every((a,i)=>edgeDistance(p,a,poly[(i+1)%poly.length])>.13))candidates.push(transformPolygon([p],e,e.rotation)[0]);}
 const boundary=elementBoundary(e),insideLine=(a:Point,b:Point)=>samplePolyline([a,b],.1).every(p=>pointInside(p,boundary));
 candidates.sort((a,b)=>distance(a,e.access)-distance(b,e.access));
 const sites:Point[]=[];if(candidates[0])sites.push(candidates[0]);
 for(let i=0;i<2&&sites.length;i++){const last=sites.at(-1)!,next=candidates.filter(p=>sites.every(s=>distance(s,p)>.48)&&insideLine(last,p)).sort((a,b)=>Math.min(...sites.map(s=>distance(s,b)))-Math.min(...sites.map(s=>distance(s,a))))[0];if(next)sites.push(next);}
 if(!sites.length&&pointInside(e,boundary))sites.push({x:e.x,z:e.z});
 const lanes=[e.access,...sites],crops:Point[]=[],grain=['rice','millet','wheat','flax','hemp'].includes(e.kind),spacing=e.kind==='gourd'?1.05:grain?.54:.68,r=random(e.variant+(e.improvement??0)*193);
 for(let x=minX+.12;x<maxX;x+=spacing)for(let z=minZ+.12;z<maxZ;z+=spacing){const local={x:x+(r()-.5)*.13,z:z+(r()-.5)*.12};if(!pointInside(local,poly))continue;const p=transformPolygon([local],e,e.rotation)[0];if(lanes.some((q,i)=>i>0&&edgeDistance(p,lanes[i-1],q)<.17))continue;crops.push(p);}
 const result={sites,lanes,crops};layouts.set(e,result);return result;
}

export function occupiedField(elements:WorldElement[],p:Point){return elements.find(e=>isField(e.kind)&&pointInside(p,elementBoundary(e)));}
/** Follow the saved furrow back to the gate. Never shortcut from inside a crop
 * parcel to an unrelated road through its neighbours.
 */
export function leaveField(e:WorldElement,at:Point){const{sites}=fieldLayout(e);if(!sites.length)return[{x:at.x,z:at.z},e.access];let index=0;sites.forEach((p,i)=>{if(distance(at,p)<distance(at,sites[index]))index=i;});return[{x:at.x,z:at.z},...sites.slice(0,index+1).reverse(),e.access];}
