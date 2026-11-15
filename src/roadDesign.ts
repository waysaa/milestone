import {definition,isAnimal,isCrossing,isField} from './catalog.ts';
import {activeLinks,activeSettlements} from './settlement.ts';
import {distanceToSegment,onBridge,samplePolyline} from './navigation.ts';
import {polygonDistance,transformPolygon} from './footprints.ts';
import {waterDistance} from './terrain.ts';
import {surfaceForSegment,type PathSurface} from './pathSurface.ts';
import {fieldLayout} from './fieldWork.ts';
import type {Point} from './terrain.ts';
import type {World,VillagePath} from './world.ts';

export type RoadPiece={a:Point;b:Point;width:number;demand:number;surface:PathSurface;pathId:string};
type Edge={a:number;b:number;length:number;path:VillagePath;demand:number};
const cache=new WeakMap<World,RoadPiece[]>();
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
function projection(p:Point,a:Point,b:Point){const dx=b.x-a.x,dz=b.z-a.z,u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));return{u,point:{x:a.x+dx*u,z:a.z+dz*u}};}

/** Medieval streets may broaden only inside their already clear corridor.
 * Planned parcels are included so later growth cannot inherit a paved overlap. */
function medievalWidth(world:World,a:Point,b:Point,demand:number,base:number,parcels:{polygon:Point[];minX:number;maxX:number;minZ:number;maxZ:number}[]){
 const wanted=Math.min(.84,.38+Math.log2(1+demand)*.09);if(wanted<=base)return base;
 const half=wanted/2,near=parcels.filter(p=>p.minX<=Math.max(a.x,b.x)+half+.3&&p.maxX>=Math.min(a.x,b.x)-half-.3&&p.minZ<=Math.max(a.z,b.z)+half+.3&&p.maxZ>=Math.min(a.z,b.z)-half-.3);
 let clearance=Infinity;
 // The sample spacing allowance is conservative between sample locations.
 for(const p of samplePolyline([a,b],.3)){
  for(const q of near)clearance=Math.min(clearance,polygonDistance(p,q.polygon)-.15);
  const bridge=world.bridges.find(v=>onBridge(p,v));
  clearance=Math.min(clearance,bridge?(bridge.width??.92)/2-.08:waterDistance(p.x,p.z,world.seed)-.25);
  if(clearance<=base/2+.1)return base;
 }
 return Math.max(base,Math.min(wanted,2*(clearance-.1)));
}

/** Navigation retains every saved approach. Visible roads serve places, not every object.
 * Trace occupied destinations back through the actual network, retaining shared parts
 * of a plant's approach only when a house or workplace also needs that connection.
 */
export function designedRoads(world:World):RoadPiece[]{
 const old=cache.get(world);if(old)return old;
 const links=activeLinks(world),paths:VillagePath[]=[...world.paths,...links.flatMap(l=>(l.mode==='water'?[l.landA,l.landB]:[l.points]).map((points,i)=>({id:l.id+'-'+i,settlementId:l.from,kind:'trail' as const,points})))];
 const nodes:Point[]=[],bins=new Map<string,number[]>(),edges:Edge[]=[],adj:number[][]=[];
 const add=(p:Point)=>{const bx=Math.floor(p.x/.16),bz=Math.floor(p.z/.16);for(let x=bx-1;x<=bx+1;x++)for(let z=bz-1;z<=bz+1;z++)for(const i of bins.get(x+':'+z)??[])if(distance(p,nodes[i])<.075)return i;const id=nodes.length,key=bx+':'+bz;nodes.push(p);adj.push([]);bins.set(key,[...(bins.get(key)??[]),id]);return id;};
 const endpoints=paths.flatMap(p=>p.points),segments=paths.flatMap(path=>path.points.slice(1).map((b,i)=>({a:path.points[i],b})));
 const unique=new Map<string,number>();
 for(const path of paths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],cuts=[{u:0,point:a},{u:1,point:b}];
  for(const p of endpoints){if(p.x<Math.min(a.x,b.x)-.07||p.x>Math.max(a.x,b.x)+.07||p.z<Math.min(a.z,b.z)-.07||p.z>Math.max(a.z,b.z)+.07)continue;const q=projection(p,a,b);if(q.u>1e-5&&q.u<1-1e-5&&distance(p,q.point)<.06)cuts.push(q);}
  // Saved approaches may cross between their vertices. They are one actual
  // junction, rather than two disconnected lines needing separate detours.
  for(const s of segments){const dx=b.x-a.x,dz=b.z-a.z,ex=s.b.x-s.a.x,ez=s.b.z-s.a.z,det=dx*ez-dz*ex;if(Math.abs(det)<1e-8)continue;const px=s.a.x-a.x,pz=s.a.z-a.z,u=(px*ez-pz*ex)/det,v=(px*dz-pz*dx)/det;if(u>1e-5&&u<1-1e-5&&v>=0&&v<=1)cuts.push({u,point:{x:a.x+u*dx,z:a.z+u*dz}});}
  cuts.sort((a,b)=>a.u-b.u);
  for(let j=1;j<cuts.length;j++){const x=add(cuts[j-1].point),y=add(cuts[j].point);if(x===y)continue;const key=Math.min(x,y)+':'+Math.max(x,y);if(unique.has(key))continue;const id=edges.length;unique.set(key,id);edges.push({a:x,b:y,length:distance(nodes[x],nodes[y]),path,demand:0});adj[x].push(id);adj[y].push(id);}
 }
 const nearest=(p:Point)=>{let best=-1,d=Infinity;nodes.forEach((q,i)=>{const n=distance(p,q);if(n<d){d=n;best=i;}});return best;};
 const forests:{root:number;costs:Float64Array;parents:Int32Array}[]=[];
 for(const settlement of activeSettlements(world)){
  let root=nearest(settlement.center);if(root<0)continue;
  const forest=forests.find(f=>Number.isFinite(f.costs[root]));
  const costs=new Float64Array(nodes.length).fill(Infinity),parents=new Int32Array(nodes.length).fill(-1),heap:{n:number;cost:number}[]=[];costs[root]=0;
  const push=(item:{n:number;cost:number})=>{let i=heap.length;heap.push(item);while(i){const parent=(i-1)>>1;if(heap[parent].cost<=item.cost)break;heap[i]=heap[parent];i=parent;}heap[i]=item;};
  const pop=()=>{const first=heap[0],last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].cost<heap[child].cost)child++;if(heap[child].cost>=last.cost)break;heap[i]=heap[child];i=child;}heap[i]=last;}return first;};push({n:root,cost:0});
  if(forest){root=forest.root;costs.set(forest.costs);parents.set(forest.parents);}else{while(heap.length){const{n,cost}=pop();if(cost!==costs[n])continue;for(const id of adj[n]){const e=edges[id],next=e.a===n?e.b:e.a,score=cost+e.length;if(score<costs[next]){costs[next]=score;parents[next]=id;push({n:next,cost:score});}}}forests.push({root,costs,parents});}
  const trace=(at:Point,weight:number)=>{let n=nearest(at),guard=0;while(n>=0&&n!==root&&guard++<nodes.length){const id=parents[n];if(id<0)break;const e=edges[id];e.demand+=weight;n=e.a===n?e.b:e.a;}};
  for(const e of world.elements){if(e.settlementId!==settlement.id||e.kind==='person'||isAnimal(e.kind)||isCrossing(e.kind))continue;const group=definition(e.kind).group;if(['plant','natural'].includes(group)||e.kind==='cargoCanoe')continue;trace(e.access,e.kind==='shelter'?2:isField(e.kind)?.7:['building','water'].includes(group)?2.5:.65);}
  for(const m of world.markets??[])if(m.settlementId===settlement.id&&m.establishedAt!==null)for(const stall of m.stalls)trace(stall.access,2);
  for(const l of links){if(l.from!==settlement.id&&l.to!==settlement.id)continue;if(l.mode==='water')trace(l.from===settlement.id?l.dockA!.land:l.dockB!.land,3);else{const points=l.points;if(points.length)trace(l.from===settlement.id?points.at(-1)!:points[0],3);}}
 }
 // Settlement links need a readable through route even if their remote end has no
 // local destinations yet. Bridges remain navigation edges, never ground ribbons.
 const parcels=world.era==='medieval'?[...new Map([...(world.plan?.lots.map(l=>l.element)??[]),...world.elements].filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&!isCrossing(e.kind)&&e.boundary?.length>=3&&Number.isFinite(e.x)&&Number.isFinite(e.z)).map(e=>[e.id,e])).values()].map(e=>{const polygon=transformPolygon(e.boundary,e,e.rotation);return{polygon,minX:Math.min(...polygon.map(p=>p.x)),maxX:Math.max(...polygon.map(p=>p.x)),minZ:Math.min(...polygon.map(p=>p.z)),maxZ:Math.max(...polygon.map(p=>p.z))};}):[];
 if(world.era==='medieval')for(const tree of world.scenery??[]){if(tree.botany)continue;const radius=.22,polygon=Array.from({length:8},(_,i)=>({x:tree.x+Math.cos(i*Math.PI/4)*radius,z:tree.z+Math.sin(i*Math.PI/4)*radius}));parcels.push({polygon,minX:tree.x-radius,maxX:tree.x+radius,minZ:tree.z-radius,maxZ:tree.z+radius});}
 const result=edges.filter(e=>e.demand>0).map(e=>{const base=Math.min(.52,.16+Math.log2(1+e.demand)*.068),a=nodes[e.a],b=nodes[e.b];return{a,b,demand:e.demand,width:world.era==='medieval'?medievalWidth(world,a,b,e.demand,base,parcels):base,surface:surfaceForSegment(world,e.path,a,b),pathId:e.path.id};});
 // A reservation's saved gate can lie outside the smaller cultivated patch.
 // Continue with a narrow walked entry to the first real furrow, not a road stub.
 for(const e of world.elements.filter(e=>isField(e.kind))){const first=fieldLayout(e).sites[0];if(first&&distance(first,e.access)>.18)result.push({a:e.access,b:first,demand:.25,width:.17,surface:'earth',pathId:'field-entry-'+e.id});}
 for(const exit of world.plan?.landscape?.exits??[])for(let i=1;i<exit.points.length;i++)result.push({a:exit.points[i-1],b:exit.points[i],demand:1,width:.27,surface:'earth',pathId:exit.id});
 cache.set(world,result);return result;
}

export function roadClearance(p:Point,roads:readonly RoadPiece[]){return roads.every(r=>distanceToSegment(p,r.a,r.b)>r.width/2+.16);}

/** Round a degree-two bend inside a small part of the existing walked corridor.
 * Each incident segment owns exactly half the curve, preserving junctions.
 */
export function roundedRoadPoints(road:RoadPiece,roads:readonly RoadPiece[]):Point[]{
 const bend=(at:Point,towards:Point)=>{
  const others=roads.filter(r=>r!==road&&(distance(r.a,at)<.01||distance(r.b,at)<.01));if(others.length!==1)return;
  const other=others[0],end=distance(other.a,at)<.01?other.b:other.a,d1=distance(at,towards),d2=distance(at,end),r=Math.min(.38,d1*.32,d2*.32),a={x:at.x+(end.x-at.x)*r/d2,z:at.z+(end.z-at.z)*r/d2},b={x:at.x+(towards.x-at.x)*r/d1,z:at.z+(towards.z-at.z)*r/d1};
  if(!r||((towards.x-at.x)*(end.x-at.x)+(towards.z-at.z)*(end.z-at.z))/(d1*d2)>.8)return;
  return{a,b,at};
 };
 const curve=(q:NonNullable<ReturnType<typeof bend>>,t:number)=>({x:(1-t)**2*q.a.x+2*(1-t)*t*q.at.x+t*t*q.b.x,z:(1-t)**2*q.a.z+2*(1-t)*t*q.at.z+t*t*q.b.z});
 const a=bend(road.a,road.b),b=bend(road.b,road.a),out:Point[]=[];
 if(a)for(let i=0;i<=4;i++)out.push(curve(a,.5+i/8));else out.push(road.a);
 if(b)for(let i=4;i>=0;i--)out.push(curve(b,.5+i/8));else out.push(road.b);
 return out;
}
