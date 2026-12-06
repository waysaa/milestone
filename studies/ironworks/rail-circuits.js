import region from './region.json' with {type:'json'};
import {timetable} from './timetable.js';
import {stripSections} from '../creek-hamlet/source/paved-strip.js';
import {surveyedRoute} from './surveyed-route.js';
import {railDirection,railGrade,railLink,railRadius,railSpan} from './rail-links.js';

const wrap=(s,length)=>((s%length)+length)%length;

// Where a seed compresses a bend below the width of the track, both offset
// rails would fold back. Round just that reach, retaining its approach tangents.
export function fairRailAlignment(input,minRadius=4){
  const step=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  function tight(a,b,c){
    const ab=step(a,b),bc=step(b,c);
    if(Math.min(ab,bc)<1e-6)return true;
    const dot=((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(ab*bc);
    const turn=Math.acos(Math.min(1,Math.max(-1,dot)));
    if(minRadius===4)return turn>1e-4&&(ab+bc)<8*turn;
    return turn>Math.PI/8||railRadius(a,b,c)<minRadius;
  }
  let points=input;
  for(let i=1;i+1<points.length;i++){
    if(!tight(points[i-1],points[i],points[i+1]))continue;
    let lo=i-1,hi=i+1,reach=4;
    for(;;reach*=1.6){
      let d=0;while(lo>0&&d<reach){d+=step(points[lo],points[lo-1]);lo--;}
      d=0;while(hi+1<points.length&&d<reach){d+=step(points[hi],points[hi+1]);hi++;}
      const a=points[lo],b=points[hi],length=step(a,b);
      if(!lo&&hi===points.length-1){
        if(minRadius===4)return [a,b];
        const count=Math.ceil(length/2);
        return Array.from({length:count+1},(_,i)=>a.map((v,k)=>v+(b[k]-v)*i/count));
      }
      const before=points[lo-1]??a,after=points[hi+1]??b;
      const tangent=(p,q)=>[(q[0]-p[0])/(step(p,q)||1),(q[1]-p[1])/(step(p,q)||1)];
      const from=lo?tangent(before,a):tangent(a,b),to=hi+1<points.length?tangent(b,after):tangent(a,b);
      const rounded=[],steps=Math.max(3,Math.ceil(length));
      for(let j=1;j<steps;j++){
        const t=j/steps,u=1-t;
        rounded.push([0,1].map(k=>(u*u*(1+2*t))*a[k]+(t*t*(3-2*t))*b[k]+
          (u*u*t*from[k]-t*t*u*to[k])*length).concat(a.slice(2).map((v,k)=>v+t*(b[k+2]-v))));
      }
      const check=[...(lo?[before]:[]),a,...rounded,b,...(hi+1<points.length?[after]:[])];
      if(check.some((p,j)=>j&&j+1<check.length&&tight(check[j-1],p,check[j+1])))continue;
      points=[...points.slice(0,lo+1),...rounded,...points.slice(hi)];i=lo+rounded.length;
      break;
    }
  }
  return points;
}

// Survey the terminal bends after mapping the valley. A bend in the original
// grid can fold inward where the seed squeezes the riverbank or the yard.
export function mineralApproach(start,near,end,side){
  const [dx,dy]=railDirection(near,start);
  const along=(x,y)=>[start[0]+dx*x-dy*y,start[1]+dy*x+dx*y];
  const ex=(end[0]-start[0])*dx+(end[1]-start[1])*dy;
  const ey=-(end[0]-start[0])*dy+(end[1]-start[1])*dx;
  const bend=Math.sign(ey)||side,depth=Math.max(40,Math.abs(ey));
  const radius=Math.min(36,depth/2),outer=Math.max(21,ex+68);
  const path=[start.slice(0,2)];
  function reach(length,point){
    const n=Math.max(1,Math.ceil(length/1.6));
    for(let i=1;i<=n;i++)path.push(along(...point(i/n)));
  }
  reach(outer,t=>[outer*t,0]);
  reach(radius*Math.PI/2,t=>{
    const a=t*Math.PI/2;return [outer+radius*Math.sin(a),bend*radius*(1-Math.cos(a))];
  });
  const straight=depth-2*radius;
  if(straight>.01)reach(straight,t=>[outer+radius,bend*(radius+straight*t)]);
  reach(radius*Math.PI/2,t=>{
    const a=t*Math.PI/2;return [outer+radius*Math.cos(a),bend*(depth-radius+radius*Math.sin(a))];
  });
  reach(outer-ex,t=>{
    const fade=t**3*(10+t*(-15+t*6));
    return [outer+(ex-outer)*t,bend*depth+(ey-bend*depth)*fade];
  });
  let distance=0;
  const metres=path.map((p,i)=>i?(distance+=railSpan(path[i-1],p)):0);
  return path.map((p,i)=>{
    const f=metres[i]/distance;
    return [...p,start[2]+railGrade(f)*(end[2]-start[2])];
  });
}

// Project the authored mineral embankment and its bridges by distance along and
// across the final alignment. The fourth coordinate records the original easting.
export function mineralBedSurvey(chart,alignment){
  const sections=stripSections(alignment,1);
  // A wide earth bank must taper on the inside of a tight curve. Otherwise
  // the toe of the slope passes its own centre of curvature and folds over.
  const widths=alignment.map((b,i)=>{
    const a=alignment[i-1],c=alignment[i+1],both=[11,11];
    if(!a||!c)return both;
    const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    if(Math.abs(cross)>1e-7){
      const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
      const radius=d(a,b)*d(b,c)*d(a,c)/(2*Math.abs(cross));
      both[cross>0?0:1]=Math.max(1.7,Math.min(11,radius*.75));
    }
    return both;
  });
  function segmentAt(rows,x,component){
    let lo=0,hi=rows.length-1;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(rows[mid][component]<=x)lo=mid;else hi=mid;}
    return lo;
  }
  return (x,y)=>{
    // The widest loading bank extends 10.2 metres either side of the centre.
    let best=Infinity,station,offset,along,elevation;
    for(let i=segmentAt(chart,x-12,0);i+1<chart.length&&(chart[i][0]<=x+12||!i);i++){
      const [ax,ay]=chart[i],[bx,by]=chart[i+1],dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(length*length)));
      const rx=x-ax-dx*t,ry=y-ay-dy*t,d=rx*rx+ry*ry;
      if(d>=best)continue;
      best=d;station=ax+t*dx;offset=(ry*dx-rx*dy)/length;along=(rx*dx+ry*dy)/length;
      elevation=chart[i][2]+t*(chart[i+1][2]-chart[i][2]);
    }
    const j=segmentAt(alignment,station,3),a=alignment[j],b=alignment[j+1];
    const f=(station-a[3])/(b[3]-a[3]),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    const side=offset>=0?0:1,limit=(1-f)*widths[j][side]+f*widths[j+1][side];
    offset=Math.sign(offset)*Math.min(Math.abs(offset),limit);
    const lateral=k=>(1-f)*(sections[j].left[k]-a[k])+f*(sections[j+1].left[k]-b[k]);
    return [a[0]+f*dx+along*dx/length+offset*lateral(0),a[1]+f*dy+along*dy/length+offset*lateral(1),
      a[2]+f*(b[2]-a[2])-elevation];
  };
}
export function circuit({points,turns:[west,east]}){
  const path=[...points,...east.slice(1),...points.slice(0,-1).reverse(),...west.slice(1)];
  const distances=[0];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    distances.push(distances[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1]));
  }
  const length=distances.at(-1),straight=distances[points.length-1];
  const returningAt=distances[points.length+east.length-2];
  function point(s){
    s=wrap(s,length);
    let lo=0,hi=distances.length-1;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(distances[mid]<=s)lo=mid;else hi=mid;
    }
    const a=path[lo],b=path[lo+1],u=(s-distances[lo])/(distances[lo+1]-distances[lo]);
    return {x:a[0]+u*(b[0]-a[0]),y:a[1]+u*(b[1]-a[1]),z:a[2]+u*(b[2]-a[2])};
  }
  return {length,inbound:s=>returningAt+straight-s,sample(distance){
    const p=point(distance),front=point(distance+.85),back=point(distance-.85);
    return {...p,angle:Math.atan2(front.y-back.y,front.x-back.x),distance};
  }};
}
const main=circuit(region.circuits.main);
export const mainPeriod=main.length/4.1;
export const mainPose=(t,behind=0)=>main.sample(t*4.1+133-behind);

export const passengerTrack=circuit(region.circuits.passenger);
const westEnd=region.circuits.passenger.points[0][0];
// Time the first coach door to the platform on both passes through the station.
const west=-113-westEnd,central=-20.45-westEnd,east=104.55-westEnd;
export const passengerSchedule=timetable([west,central,east,passengerTrack.inbound(central),passengerTrack.length+west],5.65,6.8);
export function passengerPose(time,behind=0){
  const t=time+23,lap=Math.floor(t/passengerSchedule.duration);
  return passengerTrack.sample(lap*passengerTrack.length+passengerSchedule.at(t).distance+8.45-behind);
}
const mineral=circuit(region.rail);
const [pit,works,mill]=region.rail.stops;
const calls=[pit,works,mill,works,pit];
const mineralSchedule=timetable([pit.distance,works.distance,mill.distance,mineral.inbound(works.distance),mineral.length+pit.distance],7.4,6,2.9);
export const mineralPeriod=mineralSchedule.duration;
export function mineralPose(time,behind=0){
  const s=mineralSchedule.at(time),lap=Math.floor(time/mineralPeriod);
  return {...mineral.sample(lap*mineral.length+s.distance-behind),from:calls[s.index].node,to:calls[s.index+1].node,stopped:s.stopped,eta:s.eta};
}

// Use the final rail distance for the timetable and every coupling offset.
export function surveyCityTrains(map,archived=false,reservationsOnly=false){
  const lines=[];
  const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  function project(raw){
    const [first,last]=raw.points,y=first[1],height=first[2];
    const points=[first];
    // Keep joints at the bridge abutments as well as at both switch toes.
    for(const end of [36,60,last[0]]){
      const start=points.at(-1)[0],count=Math.ceil((end-start)/2);
      for(let i=1;i<=count;i++)points.push([start+(end-start)*i/count,y,height]);
    }
    const trunk=points.map(([x,y,z])=>{
      // The archived west halt has a shorter approach beside the public road.
      const shift=archived&&y===-23?8*Math.max(0,(-113-x)/12):0;
      return [...map(x+shift,y),z];
    });
    if(reservationsOnly){
      const smooth=fairRailAlignment(trunk.map((p,i)=>[...p,points[i][0]]),18);
      const [a,b]=smooth, end=smooth.at(-1), startDirection=railDirection(b,a),
        endDirection=railDirection(smooth.at(-2),end);
      const lead=(end,dir,offset)=>[end[0]+dir[0]*offset,end[1]+dir[1]*offset,end[2]];
      const stakes=[lead(a,startDirection,54),...smooth.map(p=>p.slice(0,3)),lead(end,endDirection,31)];
      lines.push({points:stakes,bridge:true});
      return {points:stakes};
    }
    // Each return loop is a full-size railway curve tangent to its approach.
    const turns=raw.turns.map((path,i)=>{
      const end=i?trunk.at(-1):trunk[0],near=i?trunk.at(-2):trunk[1];
      const angle=i?Math.atan2(end[1]-near[1],end[0]-near[0]):Math.atan2(near[1]-end[1],near[0]-end[0]);
      const c=Math.cos(angle),s=Math.sin(angle),[x,y]=path[0];
      return path.map(([px,py,z])=>[end[0]+(px-x)*c-(py-y)*s,end[1]+(px-x)*s+(py-y)*c,z]);
    });
    lines.push({points:trunk,bridge:true},...turns.map(points=>({points})));
    const route=(p,t)=>[...p,...t[1].slice(1),...p.slice(0,-1).reverse(),...t[0].slice(1)];
    const track=circuit({points:trunk,turns});
    const mileage=surveyedRoute(route(points,raw.turns),route(trunk,turns));
    return {...track,distanceAt:mileage.distanceAt};
  }
  const main=project(region.circuits.main),passenger=project(region.circuits.passenger);
  if(reservationsOnly){
    for(const [start,y,end] of [[-83,-10,20],[-68,-14.2,26]]){
      const a=main.points.reduce((best,p)=>Math.abs(p[0]-map(start,-19)[0])<Math.abs(best[0]-map(start,-19)[0])?p:best);
      const i=main.points.indexOf(a),b=[...map(start+30,y),.76],stop=[...map(end,y),.76];
      const spur=railLink(a,b,railDirection(a,main.points[i+1]),railDirection(b,stop));
      const points=[...spur,stop];
      lines.push({points:fairRailAlignment(points,14)});
    }
    return {lines,mainline:main.points,passengerLine:passenger.points};
  }
  const startMain=main.distanceAt(133),startPassenger=passenger.distanceAt(west);
  const schedule=timetable([startPassenger,...passengerSchedule.sections.slice(1).map(s=>passenger.distanceAt(s.a)),passenger.length+startPassenger],5.65,6.8);
  for(const [start,y,end] of [[-83,-10,20],[-68,-14.2,26]]){
    const a=map(start,-19),b=map(start+30,y),stop=map(end,y),points=[];
    const count=Math.ceil(distance(a,b)/1.2);
    for(let i=0;i<=count;i++){
      const t=i/count;points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t*t*(3-2*t),.76]);
    }
    points.push([...stop,.76]);lines.push({points});
  }
  return {lines,schedule,mainPeriod:main.length/4.1,main:(time,behind=0)=>main.sample(time*4.1+startMain-behind),
    passenger(time,behind=0){
      const t=time+23,lap=Math.floor(t/schedule.duration);
      return passenger.sample(lap*passenger.length+schedule.at(t).distance+8.45-behind);
    }};
}
