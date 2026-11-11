import {inPlan} from './worldPlan.ts';
import {definition,isAnimal} from './catalog.ts';
import {elementBoundary,type World,type WorldElement} from './world.ts';
import {fromTerrain,toTerrain,riverX,riverWidth,waterDistance,sampleTerrain,groundHeight,landNear,type Point} from './terrain.ts';
import {terrainRoute,segmentClear,samplePolyline,distanceToSegment,type Bridge} from './navigation.ts';
import {polygonDistance,polygonsOverlap} from './footprints.ts';
import {obstaclesFor,type Settlement} from './settlement.ts';
import {marketCourt,marketsFor} from './markets.ts';

export function appendLanding(world:World,e:WorldElement,s:Settlement):World{
 const seed=world.seed,n=toTerrain(s.center.x,s.center.z,seed),sign=n.x>riverX(n.z,seed)?1:-1,obstacles=obstaclesFor(world),roads=world.paths.filter(p=>p.settlementId===s.id&&p.kind==='trail').flatMap(p=>samplePolyline(p.points,1));
 let routeAttempts=0;
 for(let i=0;i<100;i++){
  const z=n.z+(i%2?1:-1)*Math.ceil(i/2)*.6,cx=riverX(z,seed),land=landNear(seed,fromTerrain(cx+sign*(riverWidth(z,seed)+.65),z,seed),.6),a=toTerrain(land.x,land.z,seed),access=fromTerrain(a.x+sign*.85,a.z,seed),water=fromTerrain(cx+sign*Math.max(0,riverWidth(z,seed)-1.25),z,seed);
  if(world.plan&&![land,access,water].every(p=>inPlan(world.plan!,p,1.4)))continue;
  if(waterDistance(water.x,water.z,seed)>-.65||Math.hypot(land.x-s.center.x,land.z-s.center.z)>s.radius+5||world.elements.some(v=>v.kind==='canoeLanding'&&Math.hypot(v.x-land.x,v.z-land.z)<7))continue;
  e.x=land.x;e.z=land.z;e.access=access;e.rotation=Math.atan2(access.x-land.x,access.z-land.z);e.districtId=s.id+'-shore';e.boundary=[{x:-.6,z:-.35},{x:.6,z:-.35},{x:.6,z:.35},{x:-.6,z:.35}];e.infrastructure={endA:access,endB:water,deckHeight:Math.max(.22,groundHeight(land.x,land.z,seed)+.02)};
  const poly=elementBoundary(e);if(world.elements.filter(v=>['logBridge','steppingStones','wetlandWalk'].includes(v.kind)).some(v=>polygonsOverlap(poly,elementBoundary(v),.5)||polygonDistance(water,elementBoundary(v))<1.4))continue;
  if(world.elements.filter(v=>v.kind!=='person'&&!isAnimal(v.kind)).some(v=>polygonsOverlap(poly,elementBoundary(v),.3))||obstacles.some(o=>o.polygon?polygonsOverlap(poly,o.polygon,.3):polygonDistance(o,poly)<o.radius+.2)||marketsFor(world).some(m=>polygonsOverlap(poly,marketCourt(m),.7)))continue;
  const attach=roads.reduce((best,p)=>Math.hypot(access.x-p.x,access.z-p.z)<Math.hypot(access.x-best.x,access.z-best.z)?p:best,roads[0]??s.center),blocked=[...obstacles,{...e,radius:.85,polygon:poly}],route=segmentClear(attach,access,seed,'walk',blocked,world.bridges)?[attach,access]:routeAttempts++<8?terrainRoute(seed,attach,access,'walk',blocked,world.bridges,4000):null;
  if(!route||world.plan&&!route.every(p=>inPlan(world.plan!,p,.3)))continue;
  return{...world,elements:[...world.elements,e],paths:[...world.paths,{id:'landing-access-'+e.id,settlementId:s.id,kind:'trail',points:route}],scenery:world.scenery.filter(t=>t.id.startsWith('forest-fringe-')||polygonDistance(t,poly)>.8&&!samplePolyline(route,.6).some(p=>Math.hypot(t.x-p.x,t.z-p.z)<.65))};
 }
 throw Error('没有可连接陆路与航道的岸坪');
}

export function appendCargoCanoe(world:World,e:WorldElement,s:Settlement):World{
 for(const dock of world.elements.filter(v=>v.kind==='canoeLanding'&&v.settlementId===s.id&&v.infrastructure)){
  if(world.elements.some(v=>v.kind==='cargoCanoe'&&v.parentId===dock.id))continue;
  const point=dock.infrastructure!.endB,n=toTerrain(point.x,point.z,world.seed),tangent=fromTerrain(riverX(n.z+.1,world.seed),n.z+.1,world.seed),origin=fromTerrain(riverX(n.z,world.seed),n.z,world.seed);
  e.x=point.x;e.z=point.z;e.access={...dock.access};e.rotation=Math.atan2(tangent.x-origin.x,tangent.z-origin.z);e.boundary=[{x:-.27,z:-1.15},{x:.27,z:-1.15},{x:.27,z:1.15},{x:-.27,z:1.15}];e.parentId=dock.id;e.districtId=dock.districtId;
  const poly=elementBoundary(e);if(world.plan&&!poly.every(p=>inPlan(world.plan!,p,.6)))continue;if(poly.some(p=>waterDistance(p.x,p.z,world.seed)>-.32)||world.elements.filter(v=>v.id!==dock.id&&v.kind!=='person'&&!isAnimal(v.kind)).some(v=>polygonsOverlap(poly,elementBoundary(v),.3)))continue;
  return{...world,elements:[...world.elements,e]};
 }
 throw Error('运输舟需要有可航水面的实际码头');
}

/** A crossing is a saved element and an actual addition to the walkable graph. */
export function appendCrossing(world:World,e:WorldElement,s:Settlement):World{
 const seed=world.seed,local=toTerrain(s.center.x,s.center.z,seed),side=local.x>riverX(local.z,seed)?1:-1,kind=e.kind as NonNullable<Bridge['kind']>;
 if(kind==='wetlandWalk'&&world.theme!=='wetland')throw Error('栈道需要实际湿地');
 const maxSpan=kind==='steppingStones'?5.5:kind==='wetlandWalk'?9:10;
 const solid=world.elements.filter(v=>v.kind!=='person'&&!isAnimal(v.kind)),courts=marketsFor(world).map(marketCourt),obstacles=obstaclesFor(world),roads=world.paths.filter(p=>p.settlementId===s.id&&p.kind==='trail');
 const roadPoints=roads.flatMap(p=>samplePolyline(p.points,1));if(!roadPoints.length)throw Error('没有接入道路');
 const candidates=Array.from({length:101},(_,i)=>local.z+(i%2?1:-1)*Math.ceil(i/2)*1.1);
 let routeAttempts=0;
 const shipping=world.links.filter(l=>l.mode==='water').map(l=>l.points);
 for(const canoe of world.elements.filter(v=>v.kind==='cargoCanoe')){const n=toTerrain(canoe.x,canoe.z,seed);shipping.push([canoe,fromTerrain(riverX(n.z-8,seed),n.z-8,seed)]);}
 const shippingSamples=shipping.flatMap(route=>samplePolyline(route,.3));
 for(const z of candidates){
  const cx=riverX(z,seed),half=riverWidth(z,seed),a=landNear(seed,kind==='wetlandWalk'?fromTerrain(riverX(z-2.5,seed)+side*(riverWidth(z-2.5,seed)+.8),z-2.5,seed):fromTerrain(cx+side*(half+.8),z,seed),.65),b=landNear(seed,kind==='wetlandWalk'?fromTerrain(riverX(z+2.5,seed)+side*(riverWidth(z+2.5,seed)+.8),z+2.5,seed):fromTerrain(cx-side*(half+.8),z,seed),.65),length=Math.hypot(a.x-b.x,a.z-b.z);
  if(world.plan&&![a,b].every(p=>inPlan(world.plan!,p,1.2)))continue;
  if(length>maxSpan||length<2||Math.hypot(a.x-s.center.x,a.z-s.center.z)>s.radius+12)continue;
  if([a,b].some(p=>sampleTerrain(p.x,p.z,seed).slope>.3))continue;
  const center={x:(a.x+b.x)/2,z:(a.z+b.z)/2};if(world.bridges.some(v=>Math.hypot(v.x-center.x,v.z-center.z)<8))continue;
  const rotation=Math.atan2(a.z-b.z,b.x-a.x),bridge:Bridge={id:e.id,kind,...center,length,rotation,deckHeight:Math.max(groundHeight(a.x,a.z,seed),groundHeight(b.x,b.z,seed))+(kind==='logBridge'?.8:.12),entryHeights:[groundHeight(a.x,a.z,seed)+.04,groundHeight(b.x,b.z,seed)+.04],rise:kind==='logBridge'?.8:.12,width:.9};
  e.x=center.x;e.z=center.z;e.rotation=rotation;e.access=a;e.districtId=s.id+'-crossing';e.boundary=[{x:-length/2,z:-.48},{x:length/2,z:-.48},{x:length/2,z:.48},{x:-length/2,z:.48}];e.infrastructure={endA:a,endB:b,deckHeight:bridge.deckHeight!,entryHeights:bridge.entryHeights,rise:bridge.rise};
  const poly=elementBoundary(e);if(solid.some(v=>polygonsOverlap(poly,elementBoundary(v),.3))||courts.some(c=>polygonsOverlap(poly,c,.7)))continue;
  if(kind!=='logBridge'&&shippingSamples.some(p=>polygonDistance(p,poly)<.85))continue;
  const attach=roadPoints.reduce((best,p)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(a.x-best.x,a.z-best.z)?p:best),approach=segmentClear(attach,a,seed,'walk',obstacles,world.bridges)?[attach,a]:routeAttempts++<8?terrainRoute(seed,attach,a,'walk',obstacles,world.bridges,5000):null;
  if(world.plan&&approach&&!approach.every(p=>inPlan(world.plan!,p,.3)))continue;
  if(!approach||samplePolyline(approach,.25).some(p=>waterDistance(p.x,p.z,seed)<.17))continue;
  // The far approach opens a real dry parcel; it is not a decorative bridge ending in water.
  const native=toTerrain(b.x,b.z,seed),far=landNear(seed,fromTerrain(native.x+(kind==='wetlandWalk'?side*2:-side*3),native.z+.5,seed),2),exit=segmentClear(b,far,seed,'walk',obstacles,[...world.bridges,bridge])?[b,far]:routeAttempts++<12?terrainRoute(seed,b,far,'walk',obstacles,[...world.bridges,bridge],4000):null;
  if(world.plan&&exit&&!exit.every(p=>inPlan(world.plan!,p,.3)))continue;
  if(!exit||samplePolyline(exit,.25).some(p=>waterDistance(p.x,p.z,seed)<.17))continue;
  const paths=[{id:'bridge-access-'+e.id,settlementId:s.id,kind:'trail' as const,points:approach},{id:'bridge-cross-'+e.id,settlementId:s.id,kind:'trail' as const,structureId:e.id,surface:'boardwalk' as const,points:[a,b]},{id:'bridge-exit-'+e.id,settlementId:s.id,kind:'trail' as const,points:exit}];
  const clearance=paths.flatMap(p=>samplePolyline(p.points,.4));
  const scenery=world.scenery.filter(t=>t.id.startsWith('forest-fringe-')||polygonDistance(t,poly)>.8&&!clearance.some(p=>Math.hypot(p.x-t.x,p.z-t.z)<.7));
  return{...world,elements:[...world.elements,e],bridges:[...world.bridges,bridge],paths:[...world.paths,...paths],scenery};
 }
 throw Error('没有真正可达且适合跨越的水段');
}
