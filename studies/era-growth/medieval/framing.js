import {byId} from './catalog.js';
import {ground} from './river.js';

// The original survey establishes the view once. Use its axes for placing new
// rooflines as well as framing the map so additions consume visible open land.
export function surveyOverview(plan){
  const t=plan.terrain;
  const points=plan.island.ring.flatMap(p=>[{...p,y:0},{...p,y:ground(t,p.x,p.z)+1.3}]);
  const ridge=t.plain?.ridge;
  if(ridge){
    const d=ridge.edge+ridge.depth,x=d*ridge.nx-ridge.center*ridge.nz,z=d*ridge.nz+ridge.center*ridge.nx;
    points.push({x,z,y:ground(t,x,z)});
  }
  for(const e of [...plan.elements,...plan.scenery]){
    const b=byId.get(e.asset??e.id)?.bounds;
    if(b)points.push({x:e.x,z:e.z,y:ground(t,e.x,e.z)+b[4]*e.scale});
  }
  const projected=points.map(p=>({...project(p,p.y),point:p}));
  return ['u','v'].flatMap(key=>[1,-1].map(sign=>projected.reduce((best,q)=>sign*q[key]>sign*best[key]?q:best).point));
}
export const viewAngle=-.16, viewElevation=.76;
const cs=Math.cos(viewAngle),sn=Math.sin(viewAngle),norm=Math.hypot(1,viewElevation);
function project(p,y){return {u:p.x*cs+p.z*sn,v:(y+(p.x*sn-p.z*cs)*viewElevation)/norm};}
export function withinOverview(extremes){
  const [r,l,t,b]=extremes.map(p=>project(p,p.y));
  const dx=(r.u-l.u)*.032,dy=(t.v-b.v)*.040;
  return (point,height)=>{
    const {u,v}=project(point,height);
    return u>l.u-dx&&u<r.u+dx&&v>b.v-dy&&v<t.v+dy;
  };
}
