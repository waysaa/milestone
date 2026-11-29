const span=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

function segmentAt(table,position){
  let lo=0,hi=table.length-1;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(table[mid]<=position)lo=mid;else hi=mid;}
  return lo;
}

// Map original calls to the surveyed alignment once. The timetable then runs
// entirely in measured metres, even across stretched or compressed districts.
export function surveyedRoute(points,mapped=points){
  const source=[0],metres=[0];
  for(let i=1;i<points.length;i++){
    source.push(source.at(-1)+span(points[i-1],points[i]));
    metres.push(metres.at(-1)+span(mapped[i-1],mapped[i]));
  }
  const length=metres.at(-1),sourceLength=source.at(-1);
  function point(distance,loop){
    const d=loop?((distance%length)+length)%length:Math.max(0,Math.min(length,distance));
    const i=segmentAt(metres,d),f=(d-metres[i])/(metres[i+1]-metres[i]||1);
    const [x,y,z=0]=mapped[i],[nx,ny,nz=0]=mapped[i+1];
    return {x:x+f*(nx-x),y:y+f*(ny-y),z:z+f*(nz-z)};
  }
  return {length,point,distanceAt(station){
    const i=segmentAt(source,station),f=(station-source[i])/(source[i+1]-source[i]||1);
    return metres[i]+f*(metres[i+1]-metres[i]);
  },sample(distance,loop=false,tangent=.75){
    const p=point(distance,loop),front=point(distance+tangent,loop),back=point(distance-tangent,loop);
    return {...p,angle:Math.atan2(front.y-back.y,front.x-back.x),distance};
  }};
}
