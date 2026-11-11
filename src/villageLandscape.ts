import {random,hash} from './random.ts';
import {planePoint,fromPlane} from './pixelProjection.ts';
import {sampleTerrain,type Point} from './terrain.ts';
import {elementBoundary,type World} from './world.ts';
import {polygonDistance,edgeDistance} from './footprints.ts';
import {terrainRoute,samplePolyline} from './navigation.ts';
import {isAnimal,isCrossing} from './catalog.ts';
import type {WorldPlan} from './worldPlan.ts';
import type {SceneryItem} from './woodland.ts';
import {LANDMARKS,savedLandmarkDesign,type LandmarkRole} from './landmarks.ts';

export type VillageLandscape={version:1;exits:{id:string;points:Point[]}[]};
/** A wavy, rounded clearing, independent of the rectangular camera envelope.
 * Only new construction uses it; existing saved parcels never move. */
export function clearingDistance(plan:Pick<WorldPlan,'center'|'frame'>,seed:number,p:Point){
 const q=planePoint(p.x,0,p.z),x=q.x-plan.center.x,y=q.y-plan.center.y;
 const dx=plan.frame.width/2-Math.abs(x)-1.2-.85*Math.sin(y*.47+seed)-.5*Math.cos(y*.83+seed*.31);
 const dy=plan.frame.height/2-Math.abs(y)-1.1-.8*Math.sin(x*.36+seed*.7)-.55*Math.cos(x*.71-seed);
 return (dx+dy-Math.hypot(dx-dy,3.4))/2;
}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

function woodlandExits(world:World):VillageLandscape['exits']{
 const plan=world.plan!,r=random(world.seed+hash('woodland-exits')),count=1+Math.floor(r()*2),phase=r(),candidates:{end:Point;side:number}[]=[];
 // Survey actual dry approaches in a seed-specific order, rather than stamping
 // a compass gate onto a river or laying a path straight through a workshop.
 for(let i=0;i<32;i++){
  const a=(phase+i*.61803398875)*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a),d=Math.min((plan.frame.width/2+2.3)/Math.abs(dx),(plan.frame.height/2+2.3)/Math.abs(dy));
  const end=fromPlane(plan.center.x+dx*d,plan.center.y+dy*d),t=sampleTerrain(end.x,end.z,world.seed);if(t.waterDistance>1.2&&t.slope<.2)candidates.push({end,side:a});
 }
 const lots=plan.lots.map(l=>l.element).filter(e=>!isAnimal(e.kind)&&!isCrossing(e.kind)&&e.kind!=='cargoCanoe'),obstacles=lots.map(e=>({...e,radius:Math.max(...e.boundary.map(p=>Math.hypot(p.x,p.z))),polygon:elementBoundary(e)}));
 const anchors=world.paths.flatMap(p=>samplePolyline(p.points,1.3)),exits:VillageLandscape['exits']=[];
 for(const candidate of candidates){
  if(exits.some(e=>dist(e.points.at(-1)!,candidate.end)<16))continue;
  const ranked=[...anchors].sort((a,b)=>dist(a,candidate.end)-dist(b,candidate.end));
  for(const start of ranked.slice(0,3)){
   const route=terrainRoute(world.seed,start,candidate.end,'walk',obstacles,world.bridges,6500);
   if(!route||!samplePolyline(route,.28).every(p=>sampleTerrain(p.x,p.z,world.seed).waterDistance>.25))continue;
   exits.push({id:'woodland-exit-'+exits.length,points:route});break;
  }
  if(exits.length===count)break;
 }
 return exits;
}

/** Add a layered forest to the saved landscape once. Scenery outside a new
 * entrance is retained; paths, homes, gardens and future lots stay clear. */
export function ensureVillageLandscape(world:World):World{
 if(world.plan?.revision!==6)return world;
 // Early v6 data can contain the functional building without its display role.
 // Repair only that metadata, retaining IDs, parcels, residents and inventory.
 const roles=new Map<string,LandmarkRole>(Object.entries(LANDMARKS).map(([role,l])=>[l.kind,role as LandmarkRole]));
 const needsRole=(e:World['elements'][number])=>e.settlementId===world.settlements[0].id&&!e.landmark&&roles.has(e.kind);
 const refine=(e:World['elements'][number])=>{const next=needsRole(e)?{...e,landmark:roles.get(e.kind)}:e;return next.landmark&&!next.landmarkDesign?{...next,landmarkDesign:savedLandmarkDesign(next)}:next;};
 if(world.elements.some(e=>needsRole(e)||e.landmark&&!e.landmarkDesign)||world.plan.lots.some(l=>needsRole(l.element)||l.element.landmark&&!l.element.landmarkDesign))world={...world,elements:world.elements.map(refine),plan:{...world.plan,lots:world.plan.lots.map(l=>({...l,element:refine(l.element)}))}};
 const plan=world.plan!;if(plan.landscape&&world.scenery.length)return world;
 // A former companion-opening bug cleared the forest after saving its exits.
 // Reconstruct only the missing backdrop from the saved seed and plan; retain
 // every established parcel and the exact surveyed entrance corridors.
 const exits=plan.landscape?.exits??woodlandExits(world),routes=[...world.paths,...plan.roads,...plan.lots.flatMap(l=>l.paths),...exits],segments=routes.flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b}))),parcels=plan.lots.filter(l=>!isAnimal(l.element.kind)).map(l=>({e:l.element,poly:elementBoundary(l.element)}));
 const entranceSegments=exits.flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b}))),scenery=world.scenery.filter(t=>!entranceSegments.some(s=>edgeDistance(t,s.a,s.b)<1.05+t.scale*.32)),trees=scenery.filter(t=>!t.botany);
 const added:SceneryItem[]=[],pool=world.theme==='valley'?[0,2,3,6,7]:world.theme==='wetland'?[0,1,4,5,6]:[0,1,2,3,6,7];
 for(let i=0;i<12000&&added.length<460;i++){
  const r=random(world.seed+hash('forest-fringe-'+i)),x=plan.center.x+(r()-.5)*(plan.frame.width+14),y=plan.center.y+(r()-.5)*(plan.frame.height+14),p=fromPlane(x,y),edge=clearingDistance(plan,world.seed,p);
  if(edge>3.4||edge< -8)continue;
  const pocket=Math.sin(p.x*.38+world.seed)*Math.cos(p.z*.31-world.seed),density=Math.max(.06,Math.min(.95,.45-edge*.14+pocket*.18));if(r()>density)continue;
  const scale=(edge>0?.52:.78)+r()*(edge>0?.34:.5),t=sampleTerrain(p.x,p.z,world.seed);if(t.waterDistance<1.4||t.slope>.48)continue;
  if(parcels.some(({e,poly})=>dist(p,e)<9&&polygonDistance(p,poly)<(e.landmark?2.2:.6)+scale*.65))continue;
  if(segments.some(s=>edgeDistance(p,s.a,s.b)<.75+scale*.45))continue;
  if([...trees,...added].some(t=>dist(t,p)<1.35+(t.scale+scale)*.2))continue;
  added.push({id:'forest-fringe-'+i,...p,species:pool[Math.floor(r()*pool.length)],model:Math.floor(r()*3),scale,rotation:r()*Math.PI*2});
 }
 return{...world,plan:{...plan,landscape:plan.landscape??{version:1,exits}},scenery:[...scenery,...added]};
}
