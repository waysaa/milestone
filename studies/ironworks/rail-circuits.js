import region from './region.json' with {type:'json'};
import {timetable} from './timetable.js';

const wrap=(s,length)=>((s%length)+length)%length;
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
