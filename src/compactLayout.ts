import {makeSettlement,connectSettlements,villagePaths,type Settlement,type TravelLink} from './settlement.ts';
import {fromTerrain,toTerrain,riverX,riverWidth,landNear,settlementCenter,sampleTerrain,waterDistance,type Point} from './terrain.ts';
import {planePoint,fromPlane} from './pixelProjection.ts';
import {random,hash,shuffled} from './random.ts';
import {outline,pointInside,type FieldShape} from './footprints.ts';
import {terrainRoute,samplePolyline} from './navigation.ts';
import {inPlan,clipPlanOutline,type MapFrame,type WorldPlan,type DistrictRole,type PlannedDistrict} from './worldPlan.ts';
import type {VillagePath} from './world.ts';
import {oneScreenLayout} from './oneScreenLayout.ts';
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export function compactLayout(seed:number,frame:MapFrame){
 if(frame.layout==='watershed'||frame.width<=40&&frame.height<=25)return oneScreenLayout(seed,frame);
 const r=random(seed+379),main=makeSettlement(seed,settlementCenter(seed),0),center=planePoint(main.center.x,0,main.center.z),framePlan={frame,center};
 main.radius=Math.min(19,Math.max(9,frame.height*.34));main.patches=[];main.homeLots=[];
 const settlements=[main],links:TravelLink[]=[],native=toTerrain(main.center.x,main.center.z,seed),mainSide=Math.sign(native.x-riverX(native.z,seed)),count=2+Math.floor(r()*3);
 for(let order=1;order<=count;order++){
  let selected:Settlement|undefined,connection:TravelLink|undefined;
  for(let attempt=0;attempt<800;attempt++){
   const side=order===1?-mainSide:order===2?mainSide:r()>.5?1:-1,z=native.z+(r()-.5)*Math.max(42,frame.width*1.15),p=landNear(seed,fromTerrain(riverX(z,seed)+side*(riverWidth(z,seed)+4.5+r()*9),z,seed),4),t=sampleTerrain(p.x,p.z,seed),radius=main.radius*.65;
   if(t.slope>.16||!inPlan(framePlan,p,Math.min(4,radius*.3))||settlements.some(s=>dist(s.center,p)<(s.radius+radius)*.86))continue;
   const s=makeSettlement(seed,p,order);s.radius=radius;s.patches=[];s.homeLots=[];
   const parents=[...settlements].sort((a,b)=>dist(a.center,p)-dist(b.center,p));
   for(const parent of parents){const link=connectSettlements(seed,parent,s,order===1?'water':order===2?'walk':undefined);if(link&&[...link.points,...link.landA,...link.landB].every(q=>inPlan(framePlan,q,1))){selected=s;connection=link;break;}}
   if(selected)break;
  }
  if(!selected||!connection){if(order>2)break;throw Error('固定范围内尚未找到完整村落网络');}
  settlements.push(selected);links.push(connection);
 }
 const districts:PlannedDistrict[]=[],roads:VillagePath[]=[];
 for(const s of settlements){
  const roles:DistrictRole[]=s.role==='main'?['grain','garden','orchard','fiber','pasture','civic','woodland','stone']:['grain','garden','civic',shuffled(['orchard','pasture','fiber','woodland','stone'] as DistrictRole[],s.seed)[0]];
  const rr=random(s.seed+733),rotation=rr()*Math.PI*2,scale=s.radius/18;
  const lots:Point[]=[],needed=s.role==='main'?14:4;
  for(let j=0;j<2400&&lots.length<needed;j++){
   const a=rr()*Math.PI*2,rad=(.24+rr()*.39)*s.radius,p={x:s.center.x+Math.cos(a)*rad,z:s.center.z+Math.sin(a)*rad},t=sampleTerrain(p.x,p.z,seed);
   if(!inPlan(framePlan,p,2.2)||t.slope>.14||t.waterDistance<2.4||lots.some(q=>dist(p,q)<3.35)||settlements.some(other=>other.id!==s.id&&dist(p,other.center)<other.radius*.45))continue;
   if(links.some(l=>[l.points,l.landA,l.landB].some(path=>samplePolyline(path,.6).some(q=>dist(p,q)<1.8))))continue;
   if(dist(p,s.center)<3.7)continue;
   lots.push(p);
  }
  s.homeLots=lots;
  for(let index=0;index<roles.length;index++){
   const role=roles[index],candidates:Point[]=[];
   for(let j=0;j<420;j++){
    const a=rotation+index/roles.length*Math.PI*2+(rr()-.5)*2.1,rad=(.38+rr()*.57)*s.radius,p={x:s.center.x+Math.cos(a)*rad,z:s.center.z+Math.sin(a)*rad},t=sampleTerrain(p.x,p.z,seed);
    if(lots.some(q=>dist(p,q)<3.5)||!inPlan(framePlan,p,2)||t.waterDistance<2||t.slope>(['woodland','stone'].includes(role)?.43:.17)||roles[index]==='grain'&&t.waterDistance>18)continue;
    const n=toTerrain(p.x,p.z,seed),sn=toTerrain(s.center.x,s.center.z,seed);if(Math.sign(n.x-riverX(n.z,seed))!==Math.sign(sn.x-riverX(sn.z,seed)))continue;
    candidates.push(p);
   }
   candidates.sort((a,b)=>{const score=(p:Point)=>districts.filter(d=>d.settlementId===s.id).reduce((v,d)=>v+Math.max(0,4.5*scale-dist(p,d.center))*4,0)+(role==='woodland'&&!sampleTerrain(p.x,p.z,seed).forest?4:0);return score(a)-score(b);});
   for(const p of candidates.slice(0,90)){
   const radius=Math.max(2.4,(role==='civic'?7:role==='grain'?8:7.2)*scale),angle=rotation+(rr()-.5),shape:FieldShape=shuffled(['garden','mixed'] as FieldShape[],s.seed+index)[0],boundary=outline(shape,s.seed+index*79,radius).map(q=>({x:p.x+q.x*Math.cos(angle)+q.z*Math.sin(angle),z:p.z-q.x*Math.sin(angle)+q.z*Math.cos(angle)}));
   const d:PlannedDistrict={id:`${s.id}-${role}`,settlementId:s.id,role,center:p,outline:boundary,angle,access:{x:p.x+(s.center.x-p.x)/Math.max(1,dist(p,s.center))*radius*.84,z:p.z+(s.center.z-p.z)/Math.max(1,dist(p,s.center))*radius*.84}};
   const path=terrainRoute(seed,s.center,d.access,'walk',lots.map(p=>({...p,radius:1.9})),[],2200);if(!path||path.some(q=>!inPlan(framePlan,q,.5)))continue;
   districts.push(d);roads.push({id:'district-road-'+d.id,settlementId:s.id,kind:'trail',points:path});break;
   }
  }
  const n=toTerrain(s.center.x,s.center.z,seed),side=n.x>riverX(n.z,seed)?1:-1,z=n.z,shoreCenter=landNear(seed,fromTerrain(riverX(z,seed)+side*(riverWidth(z,seed)+1.5),z,seed),1.3),bankPoints:Point[]=[];
  for(const bank of[-1,1])for(let i=0;i<=8;i++){const zz=z+((bank>0?i:8-i)/8-.5)*s.radius*1.5;bankPoints.push(fromTerrain(riverX(zz,seed)+bank*(riverWidth(zz,seed)+4.8),zz,seed));}
  districts.push({id:s.id+'-shore',settlementId:s.id,role:'shore',center:shoreCenter,outline:bankPoints,angle:s.angle,access:shoreCenter});
  const shoreRoute=terrainRoute(seed,s.center,shoreCenter,'walk',lots.map(p=>({...p,radius:1.9})),[],2200);if(shoreRoute&&shoreRoute.every(p=>inPlan(framePlan,p,.3)))roads.push({id:'district-road-'+s.id+'-shore',settlementId:s.id,kind:'trail',points:shoreRoute});
  if(lots.length<(s.role==='main'?4:2))throw Error('紧凑布局没有足够的住宅保留地');
  s.homeLots=lots;
  districts.push({id:s.id+'-homes',settlementId:s.id,role:'homes',center:s.center,outline:Array.from({length:24},(_,i)=>({x:s.center.x+Math.cos(i/24*Math.PI*2)*s.radius,z:s.center.z+Math.sin(i/24*Math.PI*2)*s.radius})),angle:s.angle,access:s.center});
  roads.push(...villagePaths(s));
  s.patches=districts.filter(d=>d.settlementId===s.id).map(d=>({id:d.id,center:d.center,angle:d.angle,kind:d.role==='grain'||d.role==='garden'||d.role==='fiber'?'fields':d.role==='homes'?'homes':d.role==='orchard'?'grove':d.role==='woodland'?'forest':d.role==='pasture'?'pasture':d.role==='stone'?'rock':d.role==='shore'?'shore':'craft',shape:'mixed'}));
 }
 for(const district of districts)district.outline=clipPlanOutline(framePlan,district.outline);
 const plan:WorldPlan={version:1,frame:{...frame},center:{x:center.x,y:center.y},districts,lots:[],roads};
 return{settlements,links,plan};
}
