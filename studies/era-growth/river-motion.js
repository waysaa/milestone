import {roundPath} from './streets.js';

// Coordinates on the exported hulls, in the direction the rower faces.
export const ancientSeats={
  cargoCanoe:{aft:.98,seat:.266,deck:.115},
  reedfloat:{aft:.63,seat:.270,deck:.270,yaw:Math.PI/2},
  skinboat:{aft:.09,seat:.350,deck:.070},
  'log-raft':{aft:.71,seat:.335,deck:.240},
  'bark-boat':{aft:.49,seat:.383,deck:.078},
  'net-coracle':{aft:.04,seat:.380,deck:.165},
  'reed-freighter':{aft:1.20,seat:.310,deck:.266,reach:.18},
};

// Leave a berth on a curve that starts along the bow and rejoins the surveyed
// channel. Try the roomier side first on a reversal; narrow bends need a tighter arc.
export function departureCourse(hull,points,bowOffset,radius,waterRoom){
  if(!points.length)return points;
  const start=hull.position,angle=hull.rotation.y-bowOffset;
  let join=0;
  while(join<points.length-1&&Math.hypot(points[join].x-start.x,points[join].z-start.z)<2*radius)join++;
  const end=points[join],dx=end.x-start.x,dz=end.z-start.z,span=Math.hypot(dx,dz);
  if(span<.05)return points;
  const fx=Math.sin(angle),fz=Math.cos(angle),tx=dx/span,tz=dz/span;
  if(!Number.isFinite(angle)||fx*tx+fz*tz>.995)return points;
  let best,score=-Infinity;
  for(const side of [-1,1]){
    for(const size of [1,.65,.38,.21,.12]){
      const r=Math.min(radius,span*.38)*size;
      const cx=start.x+side*r*fz,cz=start.z-side*r*fx;
      const ex=end.x-cx,ez=end.z-cz,range=Math.hypot(ex,ez);
      if(range<=r)continue;
      // A tangent from this circle to the fairway avoids a cusp at the apex.
      const tangent=Math.atan2(ex,ez)+side*Math.asin(r/range);
      const turn=((side*(tangent-angle))%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
      if(turn>Math.PI*1.35)continue;
      const steps=Math.max(1,Math.ceil(turn/.09)),arc=[];
      let clearance=Infinity;
      for(let i=1;i<=steps;i++){
        const h=angle+side*turn*i/steps;
        const x=cx-side*r*Math.cos(h),z=cz+side*r*Math.sin(h);
        arc.push({x,z});clearance=Math.min(clearance,waterRoom(x,z));
      }
      const last=arc.at(-1),n=Math.ceil(Math.hypot(end.x-last.x,end.z-last.z)/.20);
      for(let i=1;i<=n;i++)clearance=Math.min(clearance,waterRoom(last.x+(end.x-last.x)*i/n,last.z+(end.z-last.z)*i/n));
      arc.push(end);
      const quality=Math.min(clearance,0)*100+size*.45-turn*.3;
      if(quality>score){score=quality;best=arc;}
    }
  }
  return best?roundPath(best.concat(points.slice(join+1)),.65):points;
}

export function advanceRowboat(hull,points,index,dt,pace,bowOffset){
  const fromX=hull.position.x,fromZ=hull.position.z;
  let remaining=dt*pace;
  while(index<points.length&&remaining>0){
    const point=points[index],dx=point.x-hull.position.x,dz=point.z-hull.position.z,d=Math.hypot(dx,dz);
    if(d<1e-6){index++;continue;}
    const travel=Math.min(d,remaining);
    hull.position.x+=dx/d*travel;hull.position.z+=dz/d*travel;
    remaining-=travel;
    if(travel===d)index++;
  }
  const dx=hull.position.x-fromX,dz=hull.position.z-fromZ;
  if(dx||dz)hull.rotation.y=Math.atan2(dx,dz)+bowOffset;
  return index;
}
