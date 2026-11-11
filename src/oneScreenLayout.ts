import {makeSettlement,connectSettlements,villagePaths,type Settlement,type TravelLink} from './settlement.ts';
import {fromTerrain,toTerrain,riverX,riverWidth,riverPoint,landNear,settlementCenter,sampleTerrain,themeFor,type Point} from './terrain.ts';
import {planePoint,fromPlane} from './pixelProjection.ts';
import {random,hash} from './random.ts';
import {pointInside} from './footprints.ts';
import {terrainRoute,samplePolyline,distanceToSegment} from './navigation.ts';
import {inPlan,type MapFrame,type WorldPlan,type DistrictRole,type PlannedDistrict} from './worldPlan.ts';
import type {VillagePath} from './world.ts';
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Survey a complete small watershed before reserving any object. These are
 * seeded territories, not a scaled-down copy of a previous village or template.
 */
export function oneScreenLayout(seed:number,frame:MapFrame){
 const expanded=frame.layout==='watershed',r=random(seed+8173),old=settlementCenter(seed),native=toTerrain(old.x,old.z,seed),side=Math.sign(native.x-riverX(native.z,seed));
 const survey=(z:number)=>{const mainPoint=landNear(seed,fromTerrain(riverX(z,seed)+side*(riverWidth(z,seed)+4.1),z,seed),4.1),river=riverPoint(z,seed),center=planePoint(mainPoint.x*.45+river.x*.55,0,mainPoint.z*.45+river.z*.55);let dry=0,water=0;for(let y=0;y<9;y++)for(let x=0;x<12;x++){const p=fromPlane(center.x+(x/11-.5)*(frame.width-3),center.y+(y/8-.5)*(frame.height-2)),t=sampleTerrain(p.x,p.z,seed);if(t.waterDistance>1.5&&t.slope<.16)dry++;if(t.waterDistance<0)water++;}return{mainPoint,center,score:dry-Math.abs(water-27)*.6};};
 const selected=(themeFor(seed)==='wetland'?[-24,-16,-8,0,8,16,24]:[0]).map(dz=>survey(native.z+dz)).sort((a,b)=>b.score-a.score)[0],{mainPoint,center}=selected,base={frame,center};
 const main=makeSettlement(seed,mainPoint,0);main.radius=expanded?31:16;main.patches=[];main.homeLots=[];
 const settlements=[main],links:TravelLink[]=[],candidates:Point[]=[];
 for(let i=0;i<(expanded?6500:2600);i++){
  const p=fromPlane(center.x+(r()-.5)*(frame.width-4),center.y+(r()-.5)*(frame.height-3)),t=sampleTerrain(p.x,p.z,seed);
  if(t.waterDistance<3||t.waterDistance>(expanded?22:11)||t.slope>.14||!inPlan(base,p,2))continue;candidates.push(p);
 }
 const bank=(p:Point)=>{const native=toTerrain(p.x,p.z,seed);return Math.sign(native.x-riverX(native.z,seed));};
 const room=new Map<Point,number>();
 if(expanded)for(const p of candidates){let dry=0;for(const dx of [-6,-3,0,3,6])for(const dz of [-6,-3,0,3,6]){const q={x:p.x+dx,z:p.z+dz},t=sampleTerrain(q.x,q.z,seed);if(inPlan(base,q,2.2)&&bank(q)===bank(p)&&t.waterDistance>2.3&&t.slope<.17)dry++;}room.set(p,dry);}
 const mainBank=bank(main.center),hamlets=expanded?2+Math.floor(r()*(themeFor(seed)==='valley'?2:3)):2;
 for(let order=1;order<=hamlets;order++){
  let chosen:Settlement|undefined,link:TravelLink|undefined;
  const ranked=[...candidates].sort((a,b)=>{const score=(p:Point)=>Math.min(...settlements.map(s=>dist(p,s.center)))-Math.abs(sampleTerrain(p.x,p.z,seed).waterDistance-4)*.35+(room.get(p)??0)*1.25;return score(b)-score(a);});
  for(const p of ranked){
   // The first satellite must establish a real settlement across the river;
   // distance alone can otherwise put the complete network on one bank.
   if(expanded&&order===1&&bank(p)===mainBank)continue;
   if(expanded&&(room.get(p)??0)<12)continue;
   if(settlements.some(s=>dist(p,s.center)<(expanded?(s.role==='main'?13:8.5):(s.role==='main'?10.3:8))))continue;
   const s=makeSettlement(seed,p,order);s.radius=expanded?15:9;s.patches=[];s.homeLots=[];
   for(const parent of [...settlements].sort((a,b)=>dist(a.center,p)-dist(b.center,p))){const l=connectSettlements(seed,parent,s,order===1?'water':undefined);if(l&&[...l.points,...l.landA,...l.landB].every(q=>inPlan(base,q,.35))){chosen=s;link=l;break;}}
   if(chosen)break;
  }
  if(!chosen||!link)throw Error('一屏范围内缺少可达的小村');settlements.push(chosen);links.push(link);
 }
 const rectangle=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>fromPlane(center.x+x*(frame.width/2-.45),center.y+y*(frame.height/2-.45)));
 const territory=(s:Settlement)=>{
  let poly=rectangle.map(p=>({...p}));
  for(const other of settlements.filter(o=>o!==s)){
   const ax=2*(other.center.x-s.center.x),az=2*(other.center.z-s.center.z),limit=other.center.x**2+other.center.z**2-s.center.x**2-s.center.z**2+(s.role==='main'?(expanded?110:30):0)-(other.role==='main'?(expanded?110:30):0)-.6;
   const out:Point[]=[];
   for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=a.x*ax+a.z*az-limit,db=b.x*ax+b.z*az-limit;if(da<=0)out.push(a);if((da<0)!==(db<0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}}poly=out;
  }return poly;
 };
 const districts:PlannedDistrict[]=[],roads:VillagePath[]=[];
 const linkSamples=links.flatMap(l=>[l.points,l.landA,l.landB]).flatMap(p=>samplePolyline(p,.5));
 for(const s of settlements){
  const poly=territory(s);if(poly.length<3)throw Error('一屏小村的预留区域不足');const rr=random(s.seed+619),points=candidates.filter(p=>pointInside(p,poly)&&(!expanded||bank(p)===bank(s.center))),homes:Point[]=[],homeRoutes:Point[][]=[];
  const ranked=[...points].sort((a,b)=>{const score=(p:Point)=>Math.abs(dist(p,s.center)-(expanded?(s.role==='main'?10+2.3*Math.sin(Math.atan2(p.z-s.center.z,p.x-s.center.x)*3+s.angle):5.3):(s.role==='main'?5.5:2.9)))+hash(p.x.toFixed(2)+p.z.toFixed(2))%100/180;return score(a)-score(b);});
  for(const p of ranked){
   if(dist(p,s.center)<2.4||homes.some(q=>dist(q,p)<(expanded?5.2:3.45))||linkSamples.some(q=>dist(p,q)<(expanded?2.35:1.85))||sampleTerrain(p.x,p.z,seed).waterDistance<2.3)continue;
   const ring=Array.from({length:12},(_,i)=>({x:p.x+Math.cos(i*Math.PI/6)*1.9,z:p.z+Math.sin(i*Math.PI/6)*1.9}));if(!ring.every(q=>inPlan(base,q,.5)&&pointInside(q,poly)))continue;
   if(expanded&&homeRoutes.some(route=>samplePolyline(route,.5).some(q=>dist(q,p)<2.15)))continue;
   if(expanded){const length=dist(p,s.center),access={x:p.x+(s.center.x-p.x)/length*2.15,z:p.z+(s.center.z-p.z)/length*2.15},anchor=homeRoutes.flatMap(route=>samplePolyline(route,.45)).reduce((best,q)=>dist(q,access)<dist(best,access)?q:best,s.center),route=terrainRoute(seed,anchor,access,'walk',[...homes.map(h=>({...h,radius:1.95})),{...p,radius:1.85}],[],2500);if(!route||!route.every(q=>inPlan(base,q,.3)&&pointInside(q,poly)))continue;homeRoutes.push(route);}
   homes.push(p);if(homes.length>=(expanded?(s.role==='main'?20:9):(s.role==='main'?6:2)))break;
  }
  if(homes.length<(s.role==='main'?3:1))throw Error('一屏范围内没有足够住宅');s.homeLots=homes;
  const roles:DistrictRole[]=expanded||s.role==='main'?['grain','garden','orchard','fiber','pasture','civic','woodland','stone','shore','homes']:['grain','garden','orchard','woodland','civic','shore','homes'];
  const hubs:Point[]=[];
  for(const role of roles){
   const free=points.filter(p=>homes.every(h=>dist(p,h)>3.3)&&dist(p,s.center)>1.8),angle=rr()*Math.PI*2;
   free.sort((a,b)=>{const score=(p:Point)=>{const t=sampleTerrain(p.x,p.z,seed);return(role==='shore'?Math.abs(t.waterDistance-1.2):role==='grain'||role==='garden'?Math.abs(t.waterDistance-4):role==='woodland'?(t.forest?0:3):role==='stone'?Math.abs(t.waterDistance-9):0)+hubs.reduce((n,q)=>n+Math.max(0,5-dist(p,q))*1.4,0)+Math.abs(Math.atan2(p.z-s.center.z,p.x-s.center.x)-angle)*.22;};return score(a)-score(b);});
   const point=role==='homes'?s.center:free[0]??s.center;hubs.push(point);districts.push({id:s.id+'-'+role,settlementId:s.id,role,center:point,outline:poly.map(p=>({...p})),angle,access:point});
  }
  // A few shared corridors form the district skeleton. Individual aprons are
  // derived from the actual complete footprints when lots are reserved.
  roads.push(...villagePaths(s),...homeRoutes.map((points,index)=>({id:`planned-home-${s.id}-${index}`,settlementId:s.id,kind:'trail' as const,points})));
  for(const [i,p]of hubs.filter((p,i)=>[0,5,8].includes(i)&&dist(p,s.center)>2).entries()){
   const anchor=roads.filter(route=>route.settlementId===s.id).flatMap(route=>samplePolyline(route.points,.5)).reduce((best,q)=>dist(q,p)<dist(best,p)?q:best,s.center),route=terrainRoute(seed,anchor,p,'walk',homes.map(p=>({...p,radius:1.9})),[],1800);if(route&&route.every(q=>inPlan(base,q,.3)))roads.push({id:`district-road-${s.id}-${i}`,settlementId:s.id,kind:'trail',points:route});
  }
  s.patches=districts.filter(d=>d.settlementId===s.id).map(d=>({id:d.id,center:d.center,angle:d.angle,kind:d.role==='grain'||d.role==='garden'?'fields':d.role==='homes'?'homes':d.role==='shore'?'shore':'craft',shape:'mixed'}));
 }
 const roadDependencies:Record<string,string[]>={};for(let i=0;i<roads.length;i++){const road=roads[i],at=road.points[0],parent=roads.slice(0,i).filter(p=>p.settlementId===road.settlementId&&p.points.some((q,j)=>j>0&&distanceToSegment(at,p.points[j-1],q)<.08)).at(-1);if(parent)roadDependencies[road.id]=[parent.id];}
 const plan:WorldPlan={version:expanded?2:1,revision:expanded?6:undefined,frame:{...frame},center,districts,lots:[],roads,roadDependencies};return{settlements,links,plan};
}
