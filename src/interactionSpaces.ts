import {INTERACTION_ART} from './interactionArt.ts';
import {structureArt} from './structureArt.ts';
import {groundPlane,fromPlane,planePoint} from './pixelProjection.ts';
import {elementBoundary,type World,type WorldElement} from './world.ts';
import {groundHeight,waterDistance,type Point} from './terrain.ts';
import {polygonDistance} from './footprints.ts';
import {segmentClear,terrainRoute,samplePolyline,type Obstacle} from './navigation.ts';
import {obstaclesFor,roadRoute} from './settlement.ts';
import {inPlan} from './worldPlan.ts';
import {isAnimal,isCrossing} from './catalog.ts';
import {marketObstacles} from './markets.ts';

export type InteractionSpace={point:Point;contact:Point;approach:Point[];registered:boolean};
const cache=new WeakMap<World,Map<string,InteractionSpace>>(),dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const retained=new WeakMap<WorldElement,{seed:number;space:InteractionSpace}>();
const futureObstacles=new WeakMap<object,(Obstacle&{id:string})[]>();
const plannedSpaces=new WeakMap<object,Map<string,InteractionSpace>>();
const plannedFailures=new WeakMap<object,Map<string,{space:InteractionSpace;trees:string}>>();
const mergedObstacles=new WeakMap<World,Obstacle[]>();
function workingObstacles(world:World){
 const actual=obstaclesFor(world);if(!world.plan)return actual;const cached=mergedObstacles.get(world);if(cached)return cached;let future=futureObstacles.get(world.plan);if(!future){future=world.plan.lots.map(l=>l.element).filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&!isCrossing(e.kind)&&!['reeds','flowers','mushrooms','moss','fern'].includes(e.kind)).map(e=>({...e,radius:Math.max(...e.boundary.map(p=>Math.hypot(p.x,p.z))),polygon:elementBoundary(e)}));futureObstacles.set(world.plan,future);}const ids=new Set(future.map(o=>o.id)),result=[...future,...actual.filter(o=>o.tree||!ids.has((o as Obstacle&{id:string}).id)),...marketObstacles(world,true)];mergedObstacles.set(world,result);return result;
}
const towardViewer=fromPlane(0,-1),frontLength=Math.hypot(towardViewer.x,towardViewer.z),front={x:towardViewer.x/frontLength,z:towardViewer.z/frontLength},side={x:front.z,z:-front.x};
function atPlane(world:World,e:WorldElement,dx:number,screenDy:number){const origin=groundPlane(e,world.seed);let p=fromPlane(origin.x+dx,origin.y-screenDy,groundHeight(e.x,e.z,world.seed)+.1);for(let i=0;i<3;i++)p=fromPlane(origin.x+dx,origin.y-screenDy,groundHeight(p.x,p.z,world.seed)+.1);return p;}
function signatureFor(e:WorldElement){return[e.id,e.x,e.z,e.rotation,e.variant,e.model,e.access.x,e.access.z].join(':');}
function nearbyTrees(world:World,e:WorldElement){return world.scenery.filter(t=>Math.abs(t.x-e.x)<16&&Math.abs(t.z-e.z)<16).map(t=>t.id+':'+t.x+':'+t.z).join('|');}
function rememberFailure(world:World,e:WorldElement,space:InteractionSpace){if(!world.plan)return;let map=plannedFailures.get(world.plan);if(!map){map=new Map();plannedFailures.set(world.plan,map);}map.set(signatureFor(e),{space,trees:nearbyTrees(world,e)});}
export function acceptInteractionSpaces(world:World,entries:{id:string;space:InteractionSpace}[]){
 if(!world.plan)return;let plans=plannedSpaces.get(world.plan);if(!plans){plans=new Map();plannedSpaces.set(world.plan,plans);}let local=cache.get(world);if(!local){local=new Map();cache.set(world,local);}for(const entry of entries){const e=world.elements.find(e=>e.id===entry.id);if(e){if(entry.space.registered)plans.set(signatureFor(e),entry.space);else rememberFailure(world,e,entry.space);local.set(e.id,entry.space);}}
}
function clears(points:Point[],obstacles:Obstacle[]){const xs=points.map(p=>p.x),zs=points.map(p=>p.z),minX=Math.min(...xs)-.14,maxX=Math.max(...xs)+.14,minZ=Math.min(...zs)-.14,maxZ=Math.max(...zs)+.14,near=obstacles.filter(o=>o.x+o.radius>=minX&&o.x-o.radius<=maxX&&o.z+o.radius>=minZ&&o.z-o.radius<=maxZ);return samplePolyline(points,.1).every(p=>near.every(o=>Math.abs(o.x-p.x)>o.radius+.14||Math.abs(o.z-p.z)>o.radius+.14||(o.polygon?polygonDistance(p,o.polygon)>.13:dist(p,o)>o.radius+.13)));}
/** Registration and final approach are derived, leaving the saved village intact.
 * The outside route respects the complete target footprint; only the final walk
 * through its open frontage can enter that target's own working space.
 */
export function interactionSpace(world:World,e:WorldElement):InteractionSpace{
 let spaces=cache.get(world);if(!spaces){spaces=new Map();cache.set(world,spaces);}const existing=spaces.get(e.id);if(existing)return existing;
 const fallback={point:e.access,contact:{x:e.x,z:e.z},approach:[e.access],registered:false},art=structureArt(e);
 if(world.profile!=='living'||!art){spaces.set(e.id,fallback);return fallback;}
 const signature=signatureFor(e),planCache=world.plan?plannedSpaces.get(world.plan):undefined,planned=planCache?.get(signature);
 // Complete future footprints are already obstacles. Later growth fills those
 // reservations and only clears scenery, so a successful approach stays valid.
 if(planned){spaces.set(e.id,planned);return planned;}
 const failed=world.plan?plannedFailures.get(world.plan)?.get(signature):undefined;if(failed&&failed.trees===nearbyTrees(world,e)){spaces.set(e.id,failed.space);return failed.space;}
 if(e.kind==='fishingShelter'){
  const others=workingObstacles(world).filter(o=>dist(o,e)>.01),candidates:Point[]=[];
  for(let i=0;i<160;i++){const a=i*.61803398875*Math.PI*2,d=1.3+(i%9)*.3,p={x:e.x+Math.cos(a)*d,z:e.z+Math.sin(a)*d},water=waterDistance(p.x,p.z,world.seed);if(water>.25&&water<.85&&polygonDistance(p,elementBoundary(e))>.15&&(!world.plan||inPlan(world.plan,p,.2)))candidates.push(p);}
  candidates.sort((a,b)=>dist(a,e.access)-dist(b,e.access));
  for(const point of candidates){const dx=waterDistance(point.x+.15,point.z,world.seed)-waterDistance(point.x-.15,point.z,world.seed),dz=waterDistance(point.x,point.z+.15,world.seed)-waterDistance(point.x,point.z-.15,world.seed),n=Math.hypot(dx,dz)||1,contact={x:point.x-dx/n*1.3,z:point.z-dz/n*1.3};if(waterDistance(contact.x,contact.z,world.seed)>-.2)continue;const route=terrainRoute(world.seed,e.access,point,'walk',workingObstacles(world),world.bridges,1800);if(route&&clears(route,others)&&(!world.plan||route.every(p=>inPlan(world.plan!,p,.05)))){const result={point,contact,approach:route,registered:true};spaces.set(e.id,result);return result;}}
 }
 const registration=INTERACTION_ART[art.atlas][art.index];if(!registration){spaces.set(e.id,fallback);return fallback;}
 const obstacles=workingObstacles(world),others=obstacles.filter(o=>dist(o,e)>.01),previous=retained.get(e);
 if(previous?.seed===world.seed&&previous.space.registered){const path=previous.space.approach;if(path.slice(1).every((p,i)=>segmentClear(path[i],p,world.seed,'walk',i===path.length-2?others:obstacles,world.bridges)&&clears([path[i],p],i===path.length-2?others:obstacles))){spaces.set(e.id,previous.space);return previous.space;}}
 const dx=registration.contact.x*art.width*(art.flip?-1:1),dy=registration.contact.y*art.width,preferred=atPlane(world,e,dx+registration.standX,dy+registration.handHeight),contact=atPlane(world,e,dx,dy);
 const own=elementBoundary(e),near=obstacles.filter(o=>dist(o,e)<8+o.radius),nearOthers=others.filter(o=>dist(o,e)<8+o.radius);
 let approach:Point[]|undefined,point=preferred;
 // A small side step preserves contact with the authored work surface when the
 // preferred foot position touches a bank, tree or neighbouring reservation.
 for(const [lateral,forward]of[[0,0],[.2,0],[-.2,0],[0,.2],[.35,0],[-.35,0],[.2,.2],[-.2,.2],[0,.4]]){
 point={x:preferred.x+side.x*lateral+front.x*forward,z:preferred.z+side.z*lateral+front.z*forward};
 if(waterDistance(point.x,point.z,world.seed)<.2||world.plan&&!inPlan(world.plan,point,.1))continue;
 for(const offset of[0,.35,-.35,.7,-.7,1.05,-1.05]){
  let apron:Point|undefined;for(let d=.25;d<4;d+=.18){const p={x:point.x+front.x*d+side.x*offset,z:point.z+front.z*d+side.z*offset};if(polygonDistance(p,own)>.2&&waterDistance(p.x,p.z,world.seed)>.25&&(!world.plan||inPlan(world.plan,p,.2))){apron=p;break;}}
  if(!apron||!segmentClear(apron,point,world.seed,'walk',nearOthers,world.bridges)||!clears([apron,point],others))continue;
  const outside=segmentClear(e.access,apron,world.seed,'walk',near,world.bridges)?[e.access,apron]:terrainRoute(world.seed,e.access,apron,'walk',near,world.bridges,1100);
  if(outside&&(!world.plan||outside.every(p=>inPlan(world.plan!,p,.05)))&&clears(outside,obstacles)&&outside.slice(1).every((p,i)=>segmentClear(outside[i],p,world.seed,'walk',obstacles,world.bridges))){approach=[...outside,point];break;}
 }
 if(approach)break;
 }
 const result=approach?{point,contact,approach,registered:true}:fallback;spaces.set(e.id,result);retained.set(e,{seed:world.seed,space:result});if(world.plan&&result.registered){let map=plannedSpaces.get(world.plan);if(!map){map=new Map();plannedSpaces.set(world.plan,map);}map.set(signature,result);}else rememberFailure(world,e,result);return result;
}
export function departInteraction(world:World,at:Point,target?:WorldElement){const origin={x:at.x,z:at.z};if(!target)return[origin];const space=interactionSpace(world,target);return space.registered&&dist(at,space.point)<.45?[origin,...space.approach.slice(0,-1).reverse()]:[origin];}
export function approachInteraction(world:World,at:Point,target:WorldElement,from?:WorldElement){const departure=departInteraction(world,at,from),space=interactionSpace(world,target);return[...departure,...roadRoute(world,departure.at(-1)!,target.access),...space.approach.slice(1)];}

const aprons=new WeakMap<InteractionSpace,Point[]>();
/** Worn forecourts join doors to the road. The residents' around-the-side walk
 * stays within working ground, rather than drawing a little road loop per hut.
 */
export function frontagePolygon(world:World,e:WorldElement){
 const space=interactionSpace(world,e);if(!space.registered)return[];const cached=aprons.get(space);if(cached)return cached;
 const points=space.approach.flatMap((p,j)=>Array.from({length:8},(_,i)=>({x:p.x+Math.cos(i*Math.PI/4)*(.29+.035*Math.sin(j*3+i*2)),z:p.z+Math.sin(i*Math.PI/4)*(.29+.035*Math.cos(j*2+i*3))}))).sort((a,b)=>a.x-b.x||a.z-b.z),cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x),lower:Point[]=[],upper:Point[]=[];
 for(const p of points){while(lower.length>1&&cross(lower.at(-2)!,lower.at(-1)!,p)<=0)lower.pop();lower.push(p);}for(const p of [...points].reverse()){while(upper.length>1&&cross(upper.at(-2)!,upper.at(-1)!,p)<=0)upper.pop();upper.push(p);}const hull=[...lower.slice(0,-1),...upper.slice(0,-1)];
 const dry=hull.every((p,i)=>segmentClear(p,hull[(i+1)%hull.length],world.seed,'walk',[],world.bridges)),result=dry?hull:[];aprons.set(space,result);return result;
}

export function communityPlaces(world:World,e:WorldElement){
 const space=interactionSpace(world,e);if(!space.registered)return[];const others=workingObstacles(world).filter(o=>dist(o,e)>.01),base=space.point,places:Point[]=[];
 // The open front edge of a fire / longhouse / story circle stays visible in the
 // fixed projection. These are separate places, not multiple people on one node.
 for(const offset of[-.65,.65,0]){const point={x:base.x+side.x*offset+front.x*.3,z:base.z+side.z*offset+front.z*.3},apron=space.approach.at(-2)!;if(waterDistance(point.x,point.z,world.seed)>.25&&(!world.plan||inPlan(world.plan,point,.2))&&segmentClear(apron,point,world.seed,'walk',others,world.bridges)&&clears([apron,point],others))places.push(point);}
 return places;
}

export function waitingPlace(world:World,e:WorldElement,at:Point,people:Point[]){
 const space=interactionSpace(world,e);if(!space.registered)return;const base=space.approach.at(-2)!,obstacles=workingObstacles(world);
 for(const offset of[0,.45,-.45,.9,-.9,1.35,-1.35]){const point={x:base.x+side.x*offset+front.x*.18,z:base.z+side.z*offset+front.z*.18};if(people.some(p=>dist(p,point)<.4)||!segmentClear(at,point,world.seed,'walk',obstacles,world.bridges)||!clears([at,point],obstacles))continue;return point;}
}
export function occupiedWorkpoint(people:{id:string;x:number;z:number;mode:string;targetId?:string;inside?:boolean;seated:boolean}[],id:string,target:string,at:Point){return people.some(p=>p.id!==id&&!p.inside&&!p.seated&&p.targetId===target&&p.mode!=='travel'&&dist(p,at)<.4);}
