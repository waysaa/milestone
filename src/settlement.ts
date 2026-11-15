import {expansionBuilding} from './expansionCatalog.ts';
import {stallKindForElement} from './marketCatalog.ts';
import {inPlan,roleFor} from './worldPlan.ts';
import {clearingDistance} from './villageLandscape.ts';
import {marketObstacles,marketReservationPaths} from './markets.ts';
import {definition,isField,isAnimal,isWild,isCrossing,type PlacementZone} from './catalog.ts';
import {circleOutline,outline,FIELD_SHAPES,polygonsOverlap,polygonDistance,edgeDistance,pointInside,transformPolygon,type FieldShape} from './footprints.ts';
import {elementRadius,elementBoundary,type World,type WorldElement,type ElementKind,type VillagePath} from './world.ts';
import {random,hash} from './random.ts';
import {isLivingTerrain,fromTerrain,toTerrain,riverX,riverWidth,terrainAngle,landNear,sampleTerrain,waterDistance,settlementCenter,type Point} from './terrain.ts';
import {terrainRoute,distanceToSegment,samplePolyline,segmentClear,type Bridge,type Obstacle} from './navigation.ts';
export {distanceToSegment} from './navigation.ts';
export type Patch={id:string;kind:PlacementZone;center:Point;angle:number;shape?:FieldShape};
export type Settlement={id:string;name:string;role:'main'|'satellite';center:Point;angle:number;habitat:'shore'|'forest'|'foothill';seed:number;order:number;foundedAt:number|null;patches:Patch[];homeLots:Point[];radius:number};
export type Landing={id:string;land:Point;water:Point};
export type TravelLink={id:string;from:string;to:string;mode:'walk'|'water'|'bridge';points:Point[];landA:Point[];landB:Point[];dockA?:Landing;dockB?:Landing;bridge?:Bridge};
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export function localPoint(center:Point,angle:number,x:number,z:number):Point{return{x:center.x+Math.cos(angle)*x+Math.sin(angle)*z,z:center.z-Math.sin(angle)*x+Math.cos(angle)*z};}
function makePatches(s:Settlement,seed:number){const r=random(s.seed+14),patches:Patch[]=[];for(const[kind,count]of[['homes',3],['fields',5],['wetfields',3],['craft',6],['grove',12],['pasture',4],['forest',6],['rock',3]]as const){for(let i=0;i<count;i++){let best:Point|undefined;for(let attempt=0;attempt<250;attempt++){const angle=r()*Math.PI*2,rad=kind==='craft'?2+r()*8:kind==='homes'?3+r()*5:kind==='forest'?12+r()*12:kind==='grove'||kind==='rock'?(s.role==='main'?7+r()*14:6+r()*9):s.role==='main'?6+r()*12:5+r()*9;const p={x:s.center.x+Math.cos(angle)*rad,z:s.center.z+Math.sin(angle)*rad},t=sampleTerrain(p.x,p.z,seed);if(t.waterDistance<(kind==='wetfields'?2.5:2.3)||t.slope>(['grove','forest','rock'].includes(kind)?.5:.16))continue;if(kind==='wetfields'&&t.waterDistance>5.7)continue;if(patches.some(q=>q.kind===kind&&dist(p,q.center)<4.2))continue;best=p;break;}if(best)patches.push({id:`${s.id}-${kind}-${i}`,kind,center:best,angle:s.angle+(r()-.5)*1.4,shape:FIELD_SHAPES[(i+Math.floor(r()*6))%6]});}}
 return patches;
}
export function makeSettlement(seed:number,center:Point,order:number):Settlement{const r=random(seed+order*917),t=sampleTerrain(center.x,center.z,seed),habitat=t.height>.55?'foothill':t.waterDistance<8?'shore':'forest';const names={shore:['苇湾','浅滩','柳汀','溪口','白沙'],forest:['林泉','松间','果林','青苔','花谷'],foothill:['石隘','山麓','向阳','石泉','风谷']};const s:Settlement={id:`village-${order}`,name:order===0?['长火','溪石','松荫','谷风','晴湾'][Math.floor(random(seed+97)()*5)]+'聚落':names[habitat][(Math.floor(random(seed+97)()*5)+order)%5]+'营地',role:order===0?'main':'satellite',center,angle:r()*Math.PI*2,habitat,seed:seed+order*917,order,foundedAt:order===0?0:null,patches:[],homeLots:[],radius:order===0?(isLivingTerrain(seed)?29:23):(isLivingTerrain(seed)?19:16)};s.patches=makePatches(s,seed);return s;}
function landing(seed:number,s:Settlement):Landing|null{const n=toTerrain(s.center.x,s.center.z,seed),side=n.x>=riverX(n.z,seed)?1:-1;const candidates:Landing[]=[];for(let dz=-12;dz<=12;dz+=3){const z=n.z+dz,base=riverX(z,seed)+side*riverWidth(z,seed),land=landNear(seed,fromTerrain(base,z,seed),1);let q=toTerrain(land.x,land.z,seed),water:Point|undefined;for(let i=0;i<180;i++){q.x-=side*.18;const p=fromTerrain(q.x,q.z,seed);if(waterDistance(p.x,p.z,seed)<-1.05){water=p;break;}}if(water&&sampleTerrain(land.x,land.z,seed).slope<.5)candidates.push({id:`${s.id}-landing`,land,water});}return candidates.sort((a,b)=>dist(a.land,s.center)-dist(b.land,s.center))[0]??null;}
export function connectSettlements(seed:number,a:Settlement,b:Settlement,force?:'walk'|'water'):TravelLink|null{
 const base={id:`link-${a.id}-${b.id}`,from:a.id,to:b.id},r=random(seed+b.order*71+a.order*911),land=force==='water'?null:terrainRoute(seed,a.center,b.center);
 if(land&&force!=='water')return{...base,mode:'walk',points:land,landA:[],landB:[]};
 if(force!=='water'&&r()<.4){const n=toTerrain((a.center.x+b.center.x)/2,(a.center.z+b.center.z)/2,seed),width=riverWidth(n.z,seed);if(width*2<3.5){const p=fromTerrain(riverX(n.z,seed),n.z,seed),bridge={...p,length:width*2+1.8,rotation:terrainAngle(seed)},path=terrainRoute(seed,a.center,b.center,'walk',[],[bridge]);if(path)return{...base,mode:'bridge',points:path,landA:[],landB:[],bridge};}}
 const da=landing(seed,a),db=landing(seed,b);if(!da||!db)return null;const water=terrainRoute(seed,da.water,db.water,'water'),landA=terrainRoute(seed,a.center,da.land),landB=terrainRoute(seed,b.center,db.land);if(!water||!landA||!landB)return null;return{...base,mode:'water',points:water,landA,landB,dockA:da,dockB:db};
}
function surveyHomes(seed:number,s:Settlement,links:TravelLink[]){const r=random(s.seed+613),lots:Point[]=[],reserved=links.flatMap(l=>l.mode==='water'?[l.landA,l.landB]:[l.points]).flatMap(p=>p.slice(1).map((b,i)=>({a:p[i],b}))).filter(v=>distanceToSegment(s.center,v.a,v.b)<15);const points:Point[]=[];for(const patch of s.patches.filter(p=>p.kind==='homes'))for(let i=0;i<90;i++){const a=r()*Math.PI*2,d=Math.sqrt(r())*3.3;points.push({x:patch.center.x+Math.cos(a)*d,z:patch.center.z+Math.sin(a)*d});}for(let i=0;i<1400;i++){const a=r()*Math.PI*2,d=3+Math.sqrt(r())*(s.role==='main'?(isLivingTerrain(seed)?15:10):(isLivingTerrain(seed)?9:6));points.push({x:s.center.x+Math.cos(a)*d,z:s.center.z+Math.sin(a)*d});}for(const p of points){const t=sampleTerrain(p.x,p.z,seed);if(dist(p,s.center)<(s.role==='main'?5:4.2)||dist(p,s.center)>(s.role==='main'?(isLivingTerrain(seed)?18:13):(isLivingTerrain(seed)?13:10))||t.waterDistance<2.1||t.slope>.11||lots.some(q=>dist(p,q)<3.9)||reserved.some(v=>distanceToSegment(p,v.a,v.b)<1.8))continue;lots.push(p);if(lots.length>=(s.role==='main'?(isLivingTerrain(seed)?18:11):(isLivingTerrain(seed)?6:4)))break;}if(lots.length<(s.role==='main'?4:2))throw Error('没有足够的可居住地块');return lots;}
const plans=new Map<number,{settlements:Settlement[];links:TravelLink[]}>();
export function settlementPlan(seed:number){
 if(plans.has(seed))return structuredClone(plans.get(seed)!);const r=random(seed+779),count=2+Math.floor(r()*3),main=makeSettlement(seed,settlementCenter(seed),0),settlements=[main],links:TravelLink[]=[];const mn=toTerrain(main.center.x,main.center.z,seed),mainSide=mn.x>riverX(mn.z,seed)?1:-1;
 for(let order=1;order<=count;order++){let placed=false;for(let attempt=0;attempt<400;attempt++){const side=order===1?-mainSide:order===2?mainSide:r()>.5?1:-1,z=(r()-.5)*124,offset=5+r()*9;const center=landNear(seed,fromTerrain(riverX(z,seed)+side*(riverWidth(z,seed)+offset),z,seed),3.3),t=sampleTerrain(center.x,center.z,seed);if(t.slope>.13||t.height>2||dist(center,main.center)>82||settlements.some(s=>dist(center,s.center)<(s.role==='main'?33:28)))continue;const s=makeSettlement(seed,center,order);const parents=[...settlements].filter(p=>order!==2||Math.sign(toTerrain(p.center.x,p.center.z,seed).x-riverX(toTerrain(p.center.x,p.center.z,seed).z,seed))===mainSide).sort((a,b)=>dist(a.center,center)-dist(b.center,center));let link:TravelLink|null=null;for(const parent of parents){link=connectSettlements(seed,parent,s,order===1?'water':order===2?'walk':undefined);if(link)break;}if(!link)continue;settlements.push(s);links.push(link);placed=true;break;}if(!placed){if(order>2)break;throw new Error(`无法为种子 ${seed} 规划第 ${order} 个可达聚落`);}}
 if(settlements.length>=4&&r()<.55){const a=settlements[0],b=settlements.at(-1)!;if(!links.some(l=>l.from===a.id&&l.to===b.id)){const loop=connectSettlements(seed,a,b);if(loop)links.push(loop);}}
 for(const s of settlements)s.homeLots=surveyHomes(seed,s,links);const plan={settlements,links};if(plans.size>80)plans.clear();plans.set(seed,structuredClone(plan));return plan;
}
export function activeSettlements(world:World){return world.settlements.filter(s=>s.foundedAt!==null);}
export function activeLinks(world:World){const ids=new Set(activeSettlements(world).map(s=>s.id));return world.links.filter(l=>ids.has(l.from)&&ids.has(l.to));}
export function villagePaths(s:Settlement):VillagePath[]{const p=localPoint(s.center,s.angle,.6,0),q=localPoint(s.center,s.angle,-.6,0);return[{id:`hub-${s.id}`,points:[p,s.center,q],settlementId:s.id,kind:'trail'}];}
const obstacleCache=new WeakMap<World,{elements:World['elements'];scenery:World['scenery'];markets:World['markets'];elementCount:number;treeCount:number;obstacles:Obstacle[]}>();
export function obstaclesFor(world:World):Obstacle[]{const cached=obstacleCache.get(world);if(cached&&cached.elements===world.elements&&cached.scenery===world.scenery&&cached.markets===world.markets&&cached.elementCount===world.elements.length&&cached.treeCount===world.scenery.length)return cached.obstacles;const obstacles=[...world.elements.filter(e=>e.kind!=='person'&&!isAnimal(e.kind)&&!isCrossing(e.kind)&&!['reeds','flowers','mushrooms','moss','fern'].includes(e.kind)).map(e=>({...e,radius:Math.max(elementRadius(e),...e.boundary.map(p=>Math.hypot(p.x,p.z))),polygon:elementBoundary(e)})),...world.scenery.filter(t=>!t.botany).map(t=>({...t,radius:.22,tree:true})),...marketObstacles(world).filter(o=>!world.elements.some(e=>e.id===(o as {id?:string}).id))];obstacleCache.set(world,{elements:world.elements,scenery:world.scenery,markets:world.markets,elementCount:world.elements.length,treeCount:world.scenery.length,obstacles});return obstacles;}
function reservedPaths(world:World){return[...world.links.flatMap(l=>l.mode==='water'?[l.landA,l.landB]:[l.points]),...marketReservationPaths(world)];}
type RoadSegment={x:number;z:number;dx:number;dz:number;lengthSquared:number};
const nearestRoadCache=new WeakMap<World,Map<string,RoadSegment[]>>();
function nearestRoad(world:World,s:Settlement,p:Point){
 let cache=nearestRoadCache.get(world);if(!cache){cache=new Map();nearestRoadCache.set(world,cache);}let segments=cache.get(s.id);
 if(!segments){segments=world.paths.filter(v=>v.settlementId===s.id&&v.kind==='trail').flatMap(path=>path.points.slice(1).map((b,i)=>{const a=path.points[i],dx=b.x-a.x,dz=b.z-a.z;return{x:a.x,z:a.z,dx,dz,lengthSquared:dx*dx+dz*dz||1};}));cache.set(s.id,segments);}
 let best=s.center,bestSquared=(p.x-best.x)**2+(p.z-best.z)**2;
 for(const a of segments){const t=Math.max(0,Math.min(1,((p.x-a.x)*a.dx+(p.z-a.z)*a.dz)/a.lengthSquared)),x=a.x+a.dx*t,z=a.z+a.dz*t,squared=(p.x-x)**2+(p.z-z)**2;if(squared<bestSquared){best={x,z};bestSquared=squared;}}
 return best;
}
function candidates(world:World,e:WorldElement,s:Settlement){
 const def=definition(e.kind),kind=def.zone,r=random(s.seed+hash(e.id)),out:{point:Point;patch:Patch;score:number}[]=[];
 if(e.kind==='shelter')return s.homeLots.map((point,i)=>({point,patch:{id:world.plan?s.id+'-homes':`${s.id}-family-${Math.floor(i/3)}`,kind:'homes' as const,center:point,angle:s.angle,shape:undefined},score:i}));
 if(world.plan){
  const parents=world.elements.filter(v=>v.settlementId===s.id&&def.near?.includes(v.kind)),role=roleFor(e.kind),districts=world.plan.districts.filter(d=>d.settlementId===s.id&&(d.role===role||['rice','taro','lotus'].includes(e.kind)&&d.role==='shore'));
  for(const district of districts){
   const xs=district.outline.map(p=>p.x),zs=district.outline.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   for(let i=0;i<(stallKindForElement(e.kind)?1600:560);i++){const point={x:minX+r()*(maxX-minX),z:minZ+r()*(maxZ-minZ)};if(!pointInside(point,district.outline)||!inPlan(world.plan,point,.6))continue;out.push({point,patch:{id:district.id,kind,center:district.center,angle:district.angle,shape:FIELD_SHAPES[(hash(district.id)+e.variant)%6]},score:dist(point,district.center)*.25+(parents.length?Math.min(...parents.map(parent=>dist(parent,point)))*.65:0)+r()*1.8});}
  }
  return out.sort((a,b)=>a.score-b.score);
 }
 const parents=world.elements.filter(v=>v.settlementId===s.id&&def.near?.includes(v.kind));
 for(const patch of s.patches.filter(p=>p.kind===kind||kind==='craft'&&p.kind==='grove'||kind==='rock'&&p.kind==='grove')){
  const used=world.elements.filter(v=>v.districtId===patch.id),fieldCount=used.filter(v=>isField(v.kind)).length;if(isField(e.kind)&&fieldCount>=6)continue;
  for(let i=0;i<80;i++){
   const a=r()*Math.PI*2,rad=Math.sqrt(r())*(kind==='craft'?3.6:kind==='fields'||kind==='wetfields'?4.3:5.2),point={x:patch.center.x+Math.cos(a)*rad,z:patch.center.z+Math.sin(a)*rad};
   const peer=used.length?Math.min(...used.map(v=>dist(v,point))):0,near=parents.length?Math.min(...parents.map(v=>dist(v,point))):0;
   out.push({point,patch,score:(isField(e.kind)&&fieldCount>0?-6:0)+near*.8+peer*.35+dist(point,s.center)*.09+r()*2});
  }
 }
 if(['shore','flow','aquatic'].includes(kind)){
  for(let i=0;i<1800;i++){const a=r()*Math.PI*2,rad=Math.sqrt(r())*(s.radius+3),point={x:s.center.x+Math.cos(a)*rad,z:s.center.z+Math.sin(a)*rad},d=waterDistance(point.x,point.z,world.seed);
   if(d<(kind==='aquatic'?-.65:.28)||d>(kind==='aquatic'?-.08:kind==='flow'?1.1:2.4))continue;
   const p=toTerrain(point.x,point.z,world.seed);if(kind==='flow'&&Math.abs(p.x-riverX(p.z,world.seed))>riverWidth(p.z,world.seed)+1.3)continue;
   out.push({point,patch:{id:`${s.id}-${kind}`,kind,center:point,angle:s.angle},score:dist(point,s.center)*.13+r()*2});
  }
 }
 return out.sort((a,b)=>a.score-b.score);
}
export function placeElement(world:World,e:WorldElement){
 const s=world.settlements.find(s=>s.id===e.settlementId)!,radius=elementRadius(e),seed=world.seed,def=definition(e.kind),shore=['shore','flow','aquatic'].includes(def.zone);
 if(!e.boundary.length)e.boundary=circleOutline(radius);
 if(e.kind==='person'){const home=world.elements.find(h=>h.id===e.homeId)!,n=world.elements.filter(p=>p.homeId===home.id).length;e.x=home.access.x+(n%2?-.3:.3);e.z=home.access.z+Math.floor(n/2)*.32;e.access={x:e.x,z:e.z};e.districtId=home.districtId;return null;}
 if(['sheep','pig','chicken','cow','horse','donkey'].includes(e.kind)){
  const pens=world.elements.filter(v=>v.kind==='corral'&&v.settlementId===s.id);
  for(const pen of pens){const poly=elementBoundary(pen),animals=world.elements.filter(v=>v.enclosureId===pen.id),r=random(e.variant+51);if(animals.length>=5)continue;
   for(let i=0;i<30;i++){const angle=r()*Math.PI*2,rad=Math.sqrt(r())*1.05,p={x:pen.x+Math.cos(angle)*rad,z:pen.z+Math.sin(angle)*rad};
    const border=Math.min(...poly.map((a,j)=>edgeDistance(p,a,poly[(j+1)%poly.length])));if(!pointInside(p,poly)||border<radius+.15||animals.some(v=>dist(v,p)<elementRadius(v)+radius+.12))continue;
    e.x=p.x;e.z=p.z;e.access=pen.access;e.parentId=pen.id;e.enclosureId=pen.id;e.districtId=pen.districtId;return null;
   }
  }
 }
 const obstacles=[...obstaclesFor(world),...marketObstacles(world,true)].filter(o=>dist(o,s.center)<s.radius+8),collision=world.elements.filter(o=>o.kind!=='person'&&!isAnimal(o.kind)).map(o=>({element:o,polygon:elementBoundary(o)}));
 const unbuiltHomes=world.settlements.flatMap(v=>v.homeLots).filter(p=>!world.elements.some(e=>e.kind==='shelter'&&dist(e,p)<.1));
 const reserved=reservedPaths(world).flatMap(path=>path.slice(1).map((b,i)=>({a:path[i],b}))),waterRoutes=world.links.filter(l=>l.mode==='water').flatMap(l=>l.points.slice(1).map((b,i)=>({a:l.points[i],b}))),nearPaths=world.paths.filter(p=>p.settlementId===s.id);
 const rejected:Record<string,number>={},reject=(reason:string)=>{rejected[reason]=(rejected[reason]??0)+1;};
 let searches=0;for(const c of candidates(world,e,s)){
  const p=c.point,t=sampleTerrain(p.x,p.z,seed);if(dist(p,s.center)>s.radius+(world.plan?5:isWild(e.kind)?7:shore?3:0)||dist(p,s.center)<radius+1.05)continue;
  if(world.plan?.frame.layout==='watershed'&&!['aquatic','flow'].includes(def.zone)){
   const local=toTerrain(p.x,p.z,seed),home=toTerrain(s.center.x,s.center.z,seed);
   if(Math.sign(local.x-riverX(local.z,seed))!==Math.sign(home.x-riverX(home.z,seed)))continue;
  }
  if(def.resource==='clay'&&t.waterDistance>4||def.resource==='wood'&&!t.forest||def.resource==='stone'&&(t.waterDistance<3||Math.sin(p.x*.19+p.z*.13+seed)<-.4)||def.resource==='ochre'&&(t.waterDistance<3||Math.cos(p.x*.16-p.z*.17+seed)<-.25)||def.resource==='salt'&&(world.theme!=='wetland'||t.waterDistance>8||Math.sin(p.x*.17+p.z*.23+seed)<.1))continue;
  if(e.kind!=='shelter'&&unbuiltHomes.some(l=>dist(l,p)<1.7+radius)){reject('reserved-home');continue;}
  if(t.slope>(isField(e.kind)||e.kind==='shelter'?.17:.5))continue;
  if(def.zone==='wetfields'&&t.waterDistance>8)continue;
  if(isWild(e.kind)&&dist(p,s.center)<(world.plan?s.radius*.55:13))continue;
  const road=nearestRoad(world,s,p),rotation=shore?Math.atan2(waterDistance(p.x+.2,p.z,seed)-waterDistance(p.x-.2,p.z,seed),waterDistance(p.x,p.z+.2,seed)-waterDistance(p.x,p.z-.2,seed))+Math.PI:def.zone==='wetfields'?Math.atan2(waterDistance(p.x+.2,p.z,seed)-waterDistance(p.x-.2,p.z,seed),waterDistance(p.x,p.z+.2,seed)-waterDistance(p.x,p.z-.2,seed))+Math.PI/2:(e.kind==='shelter'||def.group==='building')?Math.atan2(road.x-p.x,road.z-p.z):c.patch.angle+(e.model-1)*.17;
  if(isField(e.kind)){
   e.shape=def.zone==='wetfields'?(['cove','paddy','contour'] as FieldShape[])[(e.variant+hash(c.patch.id))%3]:c.patch.shape??e.shape;
   // Legacy worlds have no reserved planting plan. Avoid letting the few most
   // accessible patches repeat one outline throughout an otherwise varied town.
   // Existing fields stay intact; wet-field contours still follow the bank.
   if(!world.plan&&def.zone!=='wetfields'){
    const fields=world.elements.filter(v=>isField(v.kind)),seen=new Set(fields.map(v=>v.shape));
    if(seen.size<4&&fields.filter(v=>v.shape===e.shape).length>=2){const missing=FIELD_SHAPES.filter(shape=>!seen.has(shape));e.shape=missing[hash(c.patch.id+e.id)%missing.length];}
   }
   e.boundary=outline(e.shape!,e.variant,radius);
  }
  if(e.kind==='fishWeir')e.boundary=[{x:-.78,z:-.03},{x:.78,z:-.03},{x:.78,z:.56},{x:-.78,z:.56}];
  if(e.kind==='fishTrap')e.boundary=[{x:-.23,z:-.34},{x:.23,z:-.34},{x:.23,z:.34},{x:-.23,z:.34}];
  const poly=transformPolygon(e.boundary,p,rotation),minimum=def.zone==='aquatic'?-.95:def.zone==='flow'?-.65:shore?-.1:.25;
  if(poly.some(v=>waterDistance(v.x,v.z,seed)<minimum)){reject('wet-footprint');continue;}
  if(world.plan&&!poly.every(q=>inPlan(world.plan!,q,.5))){reject('frame');continue;}
  if(world.plan?.revision===6&&['building','home','field'].includes(def.group)&&!poly.every(q=>clearingDistance(world.plan!,seed,q)>.35)){reject('natural-clearing');continue;}
  if(world.plan&&e.kind!=='shelter'){const district=world.plan.districts.find(d=>d.id===c.patch.id);if(!district||!poly.every(q=>pointInside(q,district.outline)))continue;}
  if(!shore&&t.waterDistance<radius*.6+.3)continue;
  if(collision.some(o=>dist(o.element,p)<elementRadius(o.element)+radius+2.6&&polygonsOverlap(poly,o.polygon,world.plan?.revision===6&&(e.landmark||o.element.landmark)?1.15:world.plan?.revision===6&&['building','home'].includes(def.group)&&['building','home'].includes(definition(o.element.kind).group)?roleFor(o.element.kind)===roleFor(e.kind)?(world.era==='medieval'?.45:.8):(world.era==='medieval'?.7:1.35):.28))||marketObstacles(world,true).some(o=>polygonsOverlap(poly,o.polygon!,.28))){reject('occupied');continue;}
  if(['plant','natural'].includes(def.group)&&world.scenery.some(o=>Math.abs(o.x-p.x)<radius+.5&&Math.abs(o.z-p.z)<radius+.5&&polygonDistance(o,poly)<.35))continue;
  if(reserved.some(v=>distanceToSegment(p,v.a,v.b)<radius+.65&&(poly.some(q=>distanceToSegment(q,v.a,v.b)<.4)||distanceToSegment(p,v.a,v.b)<.5))){reject('travel-corridor');continue;}
  if(shore&&waterRoutes.some(v=>distanceToSegment(p,v.a,v.b)<radius+1&&(poly.some(q=>distanceToSegment(q,v.a,v.b)<.85))))continue;
  if(nearPaths.some(path=>path.points.some((b,i)=>i>0&&distanceToSegment(p,path.points[i-1],b)<radius+.5&&(poly.some(q=>distanceToSegment(q,path.points[i-1],b)<.23)||distanceToSegment(p,path.points[i-1],b)<.35)))){reject('road-footprint');continue;}
  const parents=world.elements.filter(v=>v.settlementId===s.id&&def.near?.includes(v.kind)).sort((a,b)=>dist(a,p)-dist(b,p));
  if(parents[0]&&['flume','clothesline','gate'].includes(e.kind)&&dist(parents[0],p)>7)continue;
  const length=dist(road,p)||1;let access={x:p.x+(road.x-p.x)/length*(radius+.32),z:p.z+(road.z-p.z)/length*(radius+.32)};
  if(shore){const dx=waterDistance(p.x+.2,p.z,seed)-waterDistance(p.x-.2,p.z,seed),dz=waterDistance(p.x,p.z+.2,seed)-waterDistance(p.x,p.z-.2,seed),n=Math.hypot(dx,dz)||1;access={x:p.x+dx/n*(radius+.45),z:p.z+dz/n*(radius+.45)};}
  if(waterDistance(access.x,access.z,seed)<.2||world.plan&&!inPlan(world.plan,access,.2))continue;
  const parcels=unbuiltHomes.filter(l=>dist(l,p)>1).map(l=>({...l,radius:world.plan?.frame.layout==='watershed'?1.9:1.6})),blocked=[...obstacles.filter(o=>!(o.tree&&polygonDistance(o,poly)<.65)),...parcels,{...p,radius,polygon:poly}];
  let path:Point[]|null=null;if(segmentClear(access,road,seed,'walk',blocked,world.bridges))path=[access,road];else if(searches++<(world.plan?.frame.layout==='watershed'?(stallKindForElement(e.kind)?64:expansionBuilding(e.kind)||e.kind==='shelter'?12:isField(e.kind)?6:3):5))path=terrainRoute(seed,access,road,'walk',blocked,world.bridges,world.plan?.frame.layout==='watershed'?1800:700);
  if(!path||world.plan&&!path.every(q=>inPlan(world.plan!,q,.15))){reject('access-route');continue;}e.x=p.x;e.z=p.z;e.access=access;e.districtId=c.patch.id;e.rotation=rotation;if(parents[0])e.parentId=parents[0].id;
  return{id:`access-${e.id}`,points:path,settlementId:s.id,kind:['plant','natural','animal'].includes(def.group)?'garden':'trail'} as VillagePath;
 }throw new Error(`没有适合 ${e.kind} 的地块`,{cause:rejected});
}
// Residents route through the same connected paths that are drawn on the ground.
const graphCache=new WeakMap<World,{points:Point[];edges:Map<number,{id:number;cost:number}[]>}>();
function roadGraph(world:World){if(graphCache.has(world))return graphCache.get(world)!;const points:Point[]=[],edges=new Map<number,{id:number;cost:number}[]>(),bins=new Map<string,number[]>();const add=(p:Point)=>{const key=`${Math.floor(p.x/.6)},${Math.floor(p.z/.6)}`;let id=points.length;for(const i of bins.get(key)??[])if(dist(points[i],p)<.12){id=i;break;}if(id===points.length){points.push(p);bins.set(key,[...(bins.get(key)??[]),id]);}return id;};const connect=(a:number,b:number)=>{if(a===b)return;const cost=dist(points[a],points[b]);edges.set(a,[...(edges.get(a)??[]),{id:b,cost}]);edges.set(b,[...(edges.get(b)??[]),{id:a,cost}]);};const routes=[...world.paths.map(p=>p.points),...activeLinks(world).flatMap(l=>l.mode==='water'?[l.landA,l.landB]:[l.points])];for(const route of routes){const sampled=samplePolyline(route,.5);let prev=-1;for(const p of sampled){const id=add(p);if(prev>=0)connect(prev,id);prev=id;}}
 const obstacles=obstaclesFor(world);for(let i=0;i<points.length;i++){const p=points[i],bx=Math.floor(p.x/.6),bz=Math.floor(p.z/.6);for(let z=bz-1;z<=bz+1;z++)for(let x=bx-1;x<=bx+1;x++)for(const j of bins.get(`${x},${z}`)??[])if(j>i&&dist(p,points[j])<.65&&segmentClear(p,points[j],world.seed,'walk',obstacles,world.bridges))connect(i,j);}
 const graph={points,edges};graphCache.set(world,graph);return graph;}
export function roadRoute(world:World,a:Point,b:Point):Point[]{a={x:a.x,z:a.z};b={x:b.x,z:b.z};const g=roadGraph(world);if(!g.points.length)return[a,b];const nearest=(p:Point)=>g.points.reduce((best,q,i)=>dist(p,q)<dist(p,g.points[best])?i:best,0),start=nearest(a),end=nearest(b),cost=new Map<number,number>([[start,0]]),parent=new Map<number,number>(),open=new Set([start]),closed=new Set<number>();while(open.size){let current=-1,best=Infinity;for(const n of open){const value=cost.get(n)!+dist(g.points[n],g.points[end]);if(value<best){best=value;current=n;}}if(current===end){const route:Point[]=[b];let n=end;while(n!==start){route.push(g.points[n]);n=parent.get(n)!;}route.push(g.points[start],a);return route.reverse();}open.delete(current);closed.add(current);for(const next of g.edges.get(current)??[]){if(closed.has(next.id))continue;const value=cost.get(current)!+next.cost;if(value<(cost.get(next.id)??Infinity)){cost.set(next.id,value);parent.set(next.id,current);open.add(next.id);}}}const fallback=terrainRoute(world.seed,a,b,'walk',obstaclesFor(world),world.bridges);return fallback&&(!world.plan||fallback.every(p=>inPlan(world.plan!,p,.05)))?fallback:[a];}
