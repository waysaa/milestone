import {mappedParcel,overlaps} from './factory-estates.js';
import {originalChannel} from './river-survey.js';

// Worker courts and the mill frontage have their own street bearings. Fit the
// short connecting streets through gaps in the existing, seed-specific blocks.
const courts=[
  [-175,-105,126.7,165,4.5],[-110,-36,165,187,4.45],
  [-137,-58,-175,-135,4.55],[-204,-137,-199,-175,4.45]
];
const row=(a,b,width)=>({raw:[a,b],width});
export function districtStreets(plan){
  const streets=courts.map(([l,r,b,t,w])=>[
    row([l,b],[r,b],w),row([r,b],[r,t],w),row([r,t],[l,t],w),row([l,t],[l,b],w)
  ]);
  streets.push([row([189.6,51],[283.8,51],4.1)]);
  const parcels=plan.items.filter(item=>!item.service&&['住宅','工矿','城镇','商铺'].includes(item.group))
    .flatMap(item=>item.places.map(place=>mappedParcel(item.key,place,plan.pose)));
  const trunks=plan.roads.flatMap(edge=>edge.points.flatMap((p,i)=>{
    if(i%3||!i)return [];
    const a=edge.points[i-1],d=Math.hypot(p[0]-a[0],p[1]-a[1])||1;
    return [{p,raw:edge.raw[i],dx:(p[0]-a[0])/d,dy:(p[1]-a[1])/d}];
  }));
  const links=[];
  for(const block of streets){
    const candidates=[];
    for(const {raw:[a,b]} of block){
      const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6);
      for(let i=0;i<=n;i++){
        const raw=a.map((v,j)=>v+(b[j]-v)*i/n),p=plan.map(...raw);
        for(const end of trunks){
          const [x,y]=end.p,dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
          if(d<5||d>45||Math.abs(dx*end.dy-dy*end.dx)<d*.60)continue;
          if(Math.sign(raw[0]-originalChannel(raw[1]))!==Math.sign(end.raw[0]-originalChannel(end.raw[1])))continue;
          candidates.push({raw:[raw,end.raw],points:[p,end.p],width:4.25,d,box:{x:(p[0]+x)/2,y:(p[1]+y)/2,c:dx/d,s:dy/d,w:d/2,h:2.15}});
        }
      }
    }
    candidates.sort((a,b)=>a.d-b.d);
    const joins=[];
    for(const link of candidates){
      if(joins.some(other=>Math.hypot(link.box.x-other.box.x,link.box.y-other.box.y)<36))continue;
      if(parcels.some(parcel=>overlaps(parcel,link.box,.45)))continue;
      joins.push(link);if(joins.length===2)break;
    }
    links.push(...joins);
  }
  return [...streets.flat(),...links];
}
